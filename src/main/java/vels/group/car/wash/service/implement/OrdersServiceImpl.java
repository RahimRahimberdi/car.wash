package vels.group.car.wash.service.implement;

import lombok.RequiredArgsConstructor;
import org.springframework.transaction.annotation.Transactional;
import vels.group.car.wash.exception.BadRequestException;
import vels.group.car.wash.exception.ConflictException;
import vels.group.car.wash.exception.NotFoundException;
import vels.group.car.wash.model.dto.orders.OrderRequest;
import vels.group.car.wash.model.dto.orders.OrdersResponse;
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
import java.util.Comparator;
import java.util.List;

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
        return OrdersResponse.builder().id(order.getId()).vehicleNumber(order.getVehicleNumber()).vehicleId(order.getVehicle().getId()).vehicle(order.getVehicle().getModel()).services(services).realPrice(order.getRealPrice()).discountPrice(order.getDiscountPrice()).workerShare(order.getWorkerShare()).createdAt(order.getCreatedAt()).finishedAt(order.getFinishedAt()).finished(order.isFinished()).canceled(order.isCanceled()).build();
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
}