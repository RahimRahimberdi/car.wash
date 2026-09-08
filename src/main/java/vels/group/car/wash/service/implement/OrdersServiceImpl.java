package vels.group.car.wash.service.implement;

import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.Pageable;
import org.springframework.transaction.annotation.Transactional;
import vels.group.car.wash.exception.BadRequestException;
import vels.group.car.wash.exception.ConflictException;
import vels.group.car.wash.exception.NotFoundException;
import vels.group.car.wash.model.dto.orders.*;
import vels.group.car.wash.model.dto.service.OrderServices;
import vels.group.car.wash.model.entity.*;
import vels.group.car.wash.model.enums.DiscountType;
import vels.group.car.wash.model.enums.VehicleType;
import vels.group.car.wash.repository.*;
import vels.group.car.wash.service.interfaces.OrdersService;
import vels.group.car.wash.util.SecurityUtil;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.YearMonth;
import java.time.format.DateTimeFormatter;
import java.util.*;
import java.util.function.Function;
import java.util.stream.Collectors;

@org.springframework.stereotype.Service
@RequiredArgsConstructor
@Transactional
public class OrdersServiceImpl implements OrdersService {

    private final OrdersRepository ordersRepository;
    private final VehicleRepository vehicleRepository;
    private final ServiceRepository serviceRepository;
    private final SecurityUtil securityUtil;
    private final DiscountsRepository discountsRepository;
    private final EmployeePaymentRepository employeePaymentRepository;

    @Override
    @Transactional
    public OrdersResponse create(OrderRequest request) {
        Company company = securityUtil.getCurrentCompany();
        Users user = securityUtil.getCurrentUser();

        Vehicle vehicle = vehicleRepository.findByIdAndCompanyIdAndIsActiveTrue(request.getVehicleId(), company.getId()).orElseThrow(() -> new NotFoundException("Vehicle not found"));
        if (request.getServices() == null || request.getServices().isEmpty()) {
            throw new BadRequestException("Services cannot be empty");
        }

        List<Service> services = serviceRepository.findAllByIdInAndCompanyId(request.getServices(), company.getId());
        if (services.size() != request.getServices().size()) {
            throw new BadRequestException("One or more services not found");
        }

        BigDecimal realPrice = calculatePrice(services, vehicle);
        BigDecimal discountPrice = calculateDiscount(company, vehicle, request.getVehicleNumber(), services);

        BigDecimal finalPrice = realPrice.subtract(discountPrice).max(BigDecimal.ZERO);
        BigDecimal workerShare = calculateWorkerShare(finalPrice, user.getSharePercent());

        Orders order = Orders.builder().vehicleNumber(request.getVehicleNumber()).vehicle(vehicle).services(services).user(user).realPrice(realPrice).discountPrice(discountPrice).workerShare(workerShare).company(company).build();

        return toResponse(ordersRepository.save(order));
    }

    @Override
    @Transactional(readOnly = true)
    public OrdersResponse getById(Long id) {
        Company company = securityUtil.getCurrentCompany();
        Orders order = ordersRepository.findByIdAndCompanyId(id, company.getId()).orElseThrow(() -> new NotFoundException("Order not found"));
        return toResponse(order);
    }

    @Override
    @Transactional(readOnly = true)
    public List<OrdersResponse> getAll() {
        Company company = securityUtil.getCurrentCompany();
        return ordersRepository.findAllByCompanyId(company.getId()).stream().map(this::toResponse).toList();
    }

    @Override
    @Transactional(readOnly = true)
    public List<OrdersResponse> getMine() {
        Company company = securityUtil.getCurrentCompany();
        Users user = securityUtil.getCurrentUser();
        return ordersRepository.findAllByUserIdAndCompanyId(user.getId(), company.getId()).stream().map(this::toResponse).toList();
    }

    @Override
    @Transactional(readOnly = true)
    public List<OrdersResponse> getByStatus(Boolean finished, Boolean canceled) {
        Company company = securityUtil.getCurrentCompany();
        if (finished == null || canceled == null) {
            return getAll();
        }

        return ordersRepository.findAllByCompanyIdAndStatus(company.getId(), finished, canceled).stream().map(this::toResponse).toList();
    }

    @Override
    @Transactional
    public OrdersResponse finish(Long id) {
        Company company = securityUtil.getCurrentCompany();

        Orders order = ordersRepository.findByIdAndCompanyId(id, company.getId()).orElseThrow(() -> new NotFoundException("Order not found"));
        if (order.isCanceled()) {
            throw new BadRequestException("Canceled order cannot be finished");
        }

        if (order.isFinished()) {
            throw new ConflictException("Order already finished");
        }

        order.setFinished(true);
        order.setFinishedAt(LocalDateTime.now());
        createEmployeePayment(order);
        return toResponse(ordersRepository.save(order));
    }

    private void createEmployeePayment(Orders order) {
        Users user = order.getUser();
        if (user == null) {
            return;
        }

        BigDecimal totalRevenue = order.getDiscountPrice();
        BigDecimal employeeShare = order.getWorkerShare();
        BigDecimal debt = totalRevenue.subtract(employeeShare);
        EmployeePayment employeePayment = EmployeePayment.builder().user(user).totalRevue(totalRevenue).employeeShare(employeeShare).debt(debt).paid(false).build();
        employeePaymentRepository.save(employeePayment);
    }

    @Override
    public OrdersResponse cancel(Long id) {
        Company company = securityUtil.getCurrentCompany();
        Orders order = ordersRepository.findByIdAndCompanyId(id, company.getId()).orElseThrow(() -> new NotFoundException("Order not found"));
        if (order.isFinished()) {
            throw new BadRequestException("Finished order cannot be canceled");
        }

        if (order.isCanceled()) {
            throw new ConflictException("Order already canceled");
        }

        order.setCanceled(true);
        return toResponse(ordersRepository.save(order));
    }

    private BigDecimal calculatePrice(List<Service> services, Vehicle vehicle) {
        BigDecimal total = BigDecimal.ZERO;
        for (Service service : services) {
            ServicePrice price = service.getPrices().stream().filter(p -> p.getVehicleType() == vehicle.getType()).findFirst().orElseThrow(() -> new NotFoundException("Price not found for service: " + service.getTitle()));
            total = total.add(price.getPrice());
        }
        return total;
    }

    private OrdersResponse toResponse(Orders order) {
        List<OrderServices> services = order.getServices().stream().map(service -> OrderServices.builder().id(service.getId()).title(service.getTitle()).build()).toList();
        return OrdersResponse.builder().id(order.getId()).vehicleNumber(order.getVehicleNumber()).vehicleId(order.getVehicle().getId()).vehicle(order.getVehicle().getModel()).services(services).realPrice(order.getRealPrice()).discountPrice(order.getDiscountPrice()).workerShare(order.getWorkerShare()).createdAt(order.getCreatedAt()).finishedAt(order.getFinishedAt()).build();
    }

    private BigDecimal calculateWorkerShare(BigDecimal finalPrice, Integer sharePercent) {
        if (finalPrice == null || finalPrice.compareTo(BigDecimal.ZERO) <= 0) {
            return BigDecimal.ZERO;
        }

        if (sharePercent == null || sharePercent <= 0) {
            return BigDecimal.ZERO;
        }

        return finalPrice.multiply(BigDecimal.valueOf(sharePercent)).divide(BigDecimal.valueOf(100), 2, RoundingMode.HALF_UP);
    }

    private BigDecimal calculateDiscount(Company company, Vehicle vehicle, String vehicleNumber, List<Service> services) {
        List<Discounts> discounts = discountsRepository.findActiveDiscounts(company.getId(), LocalDate.now());
        if (discounts.isEmpty()) {
            return BigDecimal.ZERO;
        }

        BigDecimal totalDiscount = BigDecimal.ZERO;
        for (Service service : services) {
            BigDecimal servicePrice = getServicePrice(service, vehicle.getType());
            Discounts discount = findBestDiscount(discounts, vehicle, vehicleNumber, service);
            if (discount == null) {
                continue;
            }

            BigDecimal discountAmount = calculateDiscountAmount(servicePrice, discount);
            totalDiscount = totalDiscount.add(discountAmount);
        }

        return totalDiscount;
    }

    private Discounts findBestDiscount(List<Discounts> discounts, Vehicle vehicle, String vehicleNumber, Service service) {
        return discounts.stream().filter(discount -> matchesDiscount(discount, vehicle, vehicleNumber, service)).max(Comparator.comparingInt(this::getDiscountPriority)).orElse(null);
    }

    private boolean matchesDiscount(Discounts discount, Vehicle vehicle, String vehicleNumber, Service service) {
        if (discount.getVehicleNumber() != null && !discount.getVehicleNumber().equalsIgnoreCase(vehicleNumber)) {
            return false;
        }

        if (discount.getVehicle() != null && !discount.getVehicle().getId().equals(vehicle.getId())) {
            return false;
        }

        if (discount.getVehicleType() != null && discount.getVehicleType() != vehicle.getType()) {
            return false;
        }

        if (discount.getService() != null && !discount.getService().getId().equals(service.getId())) {
            return false;
        }

        if (discount.getServiceType() != null && !discount.getServiceType().getId().equals(service.getServiceType().getId())) {
            return false;
        }
        return true;
    }

    private int getDiscountPriority(Discounts discount) {
        int priority = 0;
        if (discount.getVehicleNumber() != null) {
            priority += 100;
        }

        if (discount.getVehicle() != null) {
            priority += 50;
        }

        if (discount.getService() != null) {
            priority += 50;
        }

        if (discount.getVehicleType() != null) {
            priority += 20;
        }

        if (discount.getServiceType() != null) {
            priority += 20;
        }

        return priority;
    }

    private BigDecimal calculateDiscountAmount(BigDecimal servicePrice, Discounts discount) {
        if (servicePrice == null || servicePrice.compareTo(BigDecimal.ZERO) <= 0) {
            return BigDecimal.ZERO;
        }

        BigDecimal discounts;
        if (discount.getDiscountType() == DiscountType.PERCENTAGE) {
            discounts = servicePrice.multiply(discount.getValue()).divide(BigDecimal.valueOf(100), 2, RoundingMode.HALF_UP);
        } else if (discount.getDiscountType() == DiscountType.AMOUNT) {
            discounts = discount.getValue();
        } else {
            return BigDecimal.ZERO;
        }

        return discounts.min(servicePrice).max(BigDecimal.ZERO);
    }

    private BigDecimal getServicePrice(Service service, VehicleType vehicleType) {
        return service.getPrices().stream().filter(price -> price.getVehicleType() == vehicleType).map(ServicePrice::getPrice).findFirst().orElseThrow(() -> new NotFoundException("Price not found for service: " + service.getTitle()));
    }


    @Transactional(readOnly = true)
    @Override
    public List<OrderDashboardProgress> getDashboardDiagram(OrdersDashboardFilterRequest request) {
        Company company = securityUtil.getCurrentCompany();

        Integer year = request.getYear();
        Integer month = request.getMonth();
        Integer condition = request.getCondition();

        validateRequest(year, month, condition, request.getIsMonthly());

        boolean isMonthly = Boolean.TRUE.equals(request.getIsMonthly());

        if (isMonthly) {
            YearMonth yearMonth = YearMonth.of(year, month);
            LocalDateTime start = yearMonth.atDay(1).atStartOfDay();
            LocalDateTime end = yearMonth.atEndOfMonth().atTime(LocalTime.MAX);
            List<Orders> orders = ordersRepository.findDashboardOrders(company.getId(), start, end);
            Map<Long, EmployeePayment> employeePaymentMap = getEmployeePaymentMap(orders, condition);
            return getDailyDashboardProgress(orders, employeePaymentMap, yearMonth, condition);
        }

        LocalDateTime start = LocalDate.of(year, 1, 1).atStartOfDay();
        LocalDateTime end = LocalDate.of(year, 12, 31).atTime(LocalTime.MAX);

        List<Orders> orders = ordersRepository.findDashboardOrders(company.getId(), start, end);
        Map<Long, EmployeePayment> employeePaymentMap = getEmployeePaymentMap(orders, condition);
        return getMonthlyDashboardProgress(orders, employeePaymentMap, condition);
    }

    private void validateRequest(Integer year, Integer month, Integer condition, Boolean isMonthly) {
        if (year == null) {
            throw new IllegalArgumentException("Year is required");
        }

        if (year < 2000 || year > 2100) {
            throw new IllegalArgumentException("Invalid year");
        }

        if (condition == null) {
            throw new IllegalArgumentException("Condition is required");
        }

        if (condition < 0 || condition > 4) {
            throw new IllegalArgumentException("Condition must be between 0 and 4");
        }

        if (Boolean.TRUE.equals(isMonthly)) {
            if (month == null) {
                throw new IllegalArgumentException("Month is required when isMonthly=true");
            }

            if (month < 1 || month > 12) {
                throw new IllegalArgumentException("Month must be between 1 and 12");
            }
        }
    }

    private Map<Long, EmployeePayment> getEmployeePaymentMap(List<Orders> orders, Integer condition) {
        if (condition != 2 && condition != 3) {
            return Collections.emptyMap();
        }

        Set<Long> userIds = orders.stream().map(Orders::getUser).filter(Objects::nonNull).map(Users::getId).filter(Objects::nonNull).collect(Collectors.toSet());
        if (userIds.isEmpty()) {
            return Collections.emptyMap();
        }

        List<EmployeePayment> payments = employeePaymentRepository.findAllByUserIdIn(userIds);
        return payments.stream().collect(Collectors.toMap(payment -> payment.getUser().getId(), Function.identity(), (first, second) -> first));
    }

    private List<OrderDashboardProgress> getDailyDashboardProgress(List<Orders> orders, Map<Long, EmployeePayment> employeePaymentMap, YearMonth yearMonth, Integer condition) {
        Map<LocalDate, BigDecimal> result = new TreeMap<>();
        for (Orders order : orders) {
            if (order.getCreatedAt() == null) {
                continue;
            }

            LocalDate date = order.getCreatedAt().toLocalDate();
            BigDecimal value = calculateOrderValue(order, employeePaymentMap, condition);
            result.merge(date, value, BigDecimal::add);
        }

        List<OrderDashboardProgress> response = new ArrayList<>();

        LocalDate current = yearMonth.atDay(1);
        LocalDate end = yearMonth.atEndOfMonth();

        DateTimeFormatter formatter = DateTimeFormatter.ofPattern("dd-MM");

        while (!current.isAfter(end)) {
            BigDecimal value = result.getOrDefault(current, BigDecimal.ZERO);
            response.add(OrderDashboardProgress.builder().key(current.format(formatter)).value(value).build());
            current = current.plusDays(1);
        }

        return response;
    }

    private List<OrderDashboardProgress> getMonthlyDashboardProgress(List<Orders> orders, Map<Long, EmployeePayment> employeePaymentMap, Integer condition) {
        Map<Integer, BigDecimal> result = new TreeMap<>();
        for (Orders order : orders) {
            if (order.getCreatedAt() == null) {
                continue;
            }

            int month = order.getCreatedAt().getMonthValue();
            BigDecimal value = calculateOrderValue(order, employeePaymentMap, condition);
            result.merge(month, value, BigDecimal::add);
        }

        List<OrderDashboardProgress> response = new ArrayList<>();
        for (int month = 1; month <= 12; month++) {
            BigDecimal value = result.getOrDefault(month, BigDecimal.ZERO);
            response.add(OrderDashboardProgress.builder().key(getUzbekMonthName(month)).value(value).build());
        }
        return response;
    }

    private BigDecimal calculateOrderValue(Orders order, Map<Long, EmployeePayment> employeePaymentMap, Integer condition) {
        if (condition == 4) {
            return BigDecimal.ONE;
        }

        BigDecimal discountPrice = order.getDiscountPrice() != null ? order.getDiscountPrice() : BigDecimal.ZERO;
        BigDecimal workerShare = order.getWorkerShare() != null ? order.getWorkerShare() : BigDecimal.ZERO;
        BigDecimal debt = BigDecimal.ZERO;
        if (condition == 2 || condition == 3) {
            Users user = order.getUser();
            if (user != null && user.getId() != null) {
                EmployeePayment employeePayment = employeePaymentMap.get(user.getId());
                if (employeePayment != null && employeePayment.getDebt() != null) {
                    debt = employeePayment.getDebt();
                }
            }
        }

        return switch (condition) {
            case 0 -> discountPrice;
            case 1 -> workerShare;
            case 2 -> debt;
            case 3 -> discountPrice.subtract(debt);
            case 4 -> BigDecimal.ONE;
            default -> BigDecimal.ZERO;
        };
    }

    private String getUzbekMonthName(int month) {
        return switch (month) {
            case 1 -> "Yanvar";
            case 2 -> "Fevral";
            case 3 -> "Mart";
            case 4 -> "Aprel";
            case 5 -> "May";
            case 6 -> "Iyun";
            case 7 -> "Iyul";
            case 8 -> "Avgust";
            case 9 -> "Sentabr";
            case 10 -> "Oktabr";
            case 11 -> "Noyabr";
            case 12 -> "Dekabr";
            default -> "";
        };
    }

    @Transactional(readOnly = true)
    @Override
    public OrdersDashboardStats getDashboardStats(OrdersDashboardFilterRequest request) {
        validateDashboardStatsRequest(request);
        Company company = securityUtil.getCurrentCompany();
        Integer condition = request.getCondition();

        List<Orders> orders = ordersRepository.findDashboardOrders(company.getId(), request.getStart(), request.getEnd());

        Map<Long, EmployeePayment> employeePaymentMap = getEmployeePaymentMap(orders);

        BigDecimal totalAmount = BigDecimal.ZERO;
        BigDecimal workersShare = BigDecimal.ZERO;

        for (Orders order : orders) {
            totalAmount = totalAmount.add(defaultValue(order.getDiscountPrice()));
            workersShare = workersShare.add(defaultValue(order.getWorkerShare()));
        }

        BigDecimal workersDebt = calculateWorkersDebt(employeePaymentMap);
        int debtWorkers = calculateDebtWorkers(employeePaymentMap);
        BigDecimal profit = totalAmount.subtract(workersDebt);

        List<OrderDashboardProgress> workersProgress = buildWorkersProgress(orders, employeePaymentMap, condition);

        Page<OrdersResponse> ordersPage = buildOrdersPage(orders, request);
        return OrdersDashboardStats.builder().totalAmount(totalAmount).workersShare(workersShare).workersDebt(workersDebt).debtWorkers(debtWorkers).profit(profit).totalOrders(orders.size()).workersProgress(workersProgress).orders(ordersPage).build();
    }

    private void validateDashboardStatsRequest(OrdersDashboardFilterRequest request) {
        if (request == null) {
            throw new IllegalArgumentException("Request is required");
        }

        Integer condition = request.getCondition();
        if (condition == null) {
            throw new IllegalArgumentException("Condition is required");
        }

        if (condition < 0 || condition > 4) {
            throw new IllegalArgumentException("Condition must be between 0 and 4");
        }

        LocalDateTime start = request.getStart();
        LocalDateTime end = request.getEnd();

        if (start != null && end != null && start.isAfter(end)) {
            throw new IllegalArgumentException("Start date must be before end date");
        }
    }

    private Map<Long, EmployeePayment> getEmployeePaymentMap(List<Orders> orders) {
        Set<Long> userIds = orders.stream().map(Orders::getUser).filter(Objects::nonNull).map(Users::getId).filter(Objects::nonNull).collect(Collectors.toSet());
        if (userIds.isEmpty()) {
            return Collections.emptyMap();
        }

        List<EmployeePayment> payments = employeePaymentRepository.findAllByUserIdIn(userIds);
        return payments.stream().filter(payment -> payment.getUser() != null).filter(payment -> payment.getUser().getId() != null).collect(Collectors.toMap(payment -> payment.getUser().getId(), Function.identity(), (first, second) -> first));
    }

    private BigDecimal calculateWorkerProgressValue(Orders order, EmployeePayment employeePayment, Integer condition) {
        BigDecimal discountPrice = defaultValue(order.getDiscountPrice());
        BigDecimal workerShare = defaultValue(order.getWorkerShare());
        BigDecimal debt = employeePayment != null ? defaultValue(employeePayment.getDebt()) : BigDecimal.ZERO;

        return switch (condition) {
            case 0 -> discountPrice;
            case 1 -> workerShare;
            case 2 -> debt;
            case 3 -> discountPrice.subtract(debt);
            case 4 -> BigDecimal.ONE;
            default -> BigDecimal.ZERO;
        };
    }

    private BigDecimal calculateWorkersDebt(Map<Long, EmployeePayment> employeePaymentMap) {
        return employeePaymentMap.values().stream().map(EmployeePayment::getDebt).filter(Objects::nonNull).reduce(BigDecimal.ZERO, BigDecimal::add);
    }

    private int calculateDebtWorkers(Map<Long, EmployeePayment> employeePaymentMap) {
        return (int) employeePaymentMap.values().stream().filter(payment -> defaultValue(payment.getDebt()).compareTo(BigDecimal.ZERO) > 0).count();
    }

    private List<OrderDashboardProgress> buildWorkersProgress(List<Orders> orders, Map<Long, EmployeePayment> employeePaymentMap, Integer condition) {
        Map<Long, BigDecimal> progressMap = new LinkedHashMap<>();
        Map<Long, String> namesMap = new LinkedHashMap<>();
        for (Orders order : orders) {
            Users user = order.getUser();
            if (user == null || user.getId() == null) {
                continue;
            }

            Long userId = user.getId();
            namesMap.putIfAbsent(userId, user.getFullName());

            BigDecimal value;
            if (condition == 2) {
                continue;
            }

            value = switch (condition) {
                case 0 -> defaultValue(order.getDiscountPrice());
                case 1 -> defaultValue(order.getWorkerShare());
                case 3 -> defaultValue(order.getDiscountPrice()).subtract(defaultValue(order.getWorkerShare()));
                case 4 -> BigDecimal.ONE;
                default -> BigDecimal.ZERO;
            };

            progressMap.merge(userId, value, BigDecimal::add);
        }

        if (condition == 2) {
            for (Map.Entry<Long, EmployeePayment> entry : employeePaymentMap.entrySet()) {
                BigDecimal debt = defaultValue(entry.getValue().getDebt());
                progressMap.put(entry.getKey(), debt);
            }
        }

        return progressMap.entrySet().stream().map(entry -> OrderDashboardProgress.builder().key(namesMap.get(entry.getKey())).value(entry.getValue()).build()).toList();
    }

    private BigDecimal defaultValue(BigDecimal value) {
        return value != null ? value : BigDecimal.ZERO;
    }

    private Page<OrdersResponse> buildOrdersPage(List<Orders> orders, OrdersDashboardFilterRequest request) {
        List<OrdersResponse> content = orders.stream().map(this::mapToOrdersResponse).toList();
        return new PageImpl<>(content, Pageable.unpaged(), content.size());
    }

    private OrdersResponse mapToOrdersResponse(Orders order) {
        List<OrderServices> services = order.getServices() == null ? Collections.emptyList() : order.getServices().stream().map(service -> OrderServices.builder().id(service.getId()).title(service.getTitle()).build()).toList();
        return OrdersResponse.builder().id(order.getId()).vehicleNumber(order.getVehicleNumber()).vehicleId(order.getVehicle() != null ? order.getVehicle().getId() : null).vehicle(order.getVehicle() != null ? order.getVehicle().getModel() : null).services(services).realPrice(order.getRealPrice()).discountPrice(order.getDiscountPrice()).workerShare(order.getWorkerShare()).createdAt(order.getCreatedAt()).finishedAt(order.getFinishedAt()).build();
    }
}