package vels.group.car.wash.service.implement;

import lombok.RequiredArgsConstructor;
import org.springframework.transaction.annotation.Transactional;
import vels.group.car.wash.model.dto.discount.DiscountRequest;
import vels.group.car.wash.model.dto.discount.DiscountResponse;
import vels.group.car.wash.model.entity.*;
import vels.group.car.wash.model.enums.DiscountType;
import vels.group.car.wash.repository.DiscountsRepository;
import vels.group.car.wash.repository.ServiceRepository;
import vels.group.car.wash.repository.ServiceTypeRepository;
import vels.group.car.wash.repository.VehicleRepository;
import vels.group.car.wash.service.interfaces.DiscountService;
import vels.group.car.wash.util.SecurityUtil;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

@org.springframework.stereotype.Service
@RequiredArgsConstructor
public class DiscountServiceImpl implements DiscountService {


    private final SecurityUtil securityUtil;
    private final DiscountsRepository discountsRepository;
    private final VehicleRepository vehicleRepository;
    private final ServiceRepository serviceRepository;
    private final ServiceTypeRepository serviceTypeRepository;

    @Override
    @Transactional
    public DiscountResponse save(DiscountRequest request) {
        Company company = securityUtil.getCurrentCompany();
        Long companyId = company.getId();

        validateRequest(request);

        Vehicle vehicle = getVehicle(request.getVehicleId(), companyId);
        Service service = getService(request.getServiceId(), companyId);
        ServiceType serviceType = getServiceType(request.getServiceTypeId(), companyId);

        Discounts discount = Discounts.builder().title(request.getTitle()).company(company).vehicle(vehicle).vehicleType(request.getVehicleType()).service(service).serviceType(serviceType).vehicleNumber(normalizeVehicleNumber(request.getVehicleNumber())).startDate(request.getStartDate()).endDate(request.getEndDate()).discountType(request.getDiscountType()).value(request.getValue()).active(request.getActive() == null || request.getActive()).build();
        return toResponse(discountsRepository.save(discount));
    }

    @Override
    @Transactional
    public DiscountResponse update(Long id, DiscountRequest request) {
        Company company = securityUtil.getCurrentCompany();
        Long companyId = company.getId();

        Discounts discount = discountsRepository.findByIdAndCompanyId(id, companyId).orElseThrow(() -> new RuntimeException("Discount not found"));

        validateRequest(request);

        Vehicle vehicle = getVehicle(request.getVehicleId(), companyId);
        Service service = getService(request.getServiceId(), companyId);
        ServiceType serviceType = getServiceType(request.getServiceTypeId(), companyId);

        discount.setTitle(request.getTitle());
        discount.setVehicle(vehicle);
        discount.setVehicleType(request.getVehicleType());
        discount.setService(service);
        discount.setServiceType(serviceType);
        discount.setVehicleNumber(normalizeVehicleNumber(request.getVehicleNumber()));
        discount.setStartDate(request.getStartDate());
        discount.setEndDate(request.getEndDate());
        discount.setDiscountType(request.getDiscountType());
        discount.setValue(request.getValue());

        if (request.getActive() != null) {
            discount.setActive(request.getActive());
        }

        return toResponse(discountsRepository.save(discount));
    }

    @Override
    @Transactional
    public void delete(Long id) {
        Company company = securityUtil.getCurrentCompany();
        Long companyId = company.getId();
        Discounts discount = discountsRepository.findByIdAndCompanyId(id, companyId).orElseThrow(() -> new RuntimeException("Discount not found"));
        discountsRepository.delete(discount);
    }

    @Override
    @Transactional(readOnly = true)
    public DiscountResponse getById(Long id) {
        Company company = securityUtil.getCurrentCompany();
        Discounts discount = discountsRepository.findByIdAndCompanyId(id, company.getId()).orElseThrow(() -> new RuntimeException("Discount not found"));
        return toResponse(discount);
    }

    @Override
    @Transactional(readOnly = true)
    public List<DiscountResponse> getAll() {
        Company company = securityUtil.getCurrentCompany();
        return discountsRepository.findAllByCompanyIdOrderByStartDateDesc(company.getId()).stream().map(this::toResponse).toList();
    }

    @Override
    @Transactional(readOnly = true)
    public List<DiscountResponse> getAllActive() {
        Company company = securityUtil.getCurrentCompany();
        return discountsRepository.findAllByCompanyIdAndActiveTrueOrderByStartDateDesc(company.getId()).stream().map(this::toResponse).toList();
    }

    @Override
    @Transactional(readOnly = true)
    public List<DiscountResponse> getAllActiveToday() {
        Company company = securityUtil.getCurrentCompany();
        LocalDate today = LocalDate.now();
        return discountsRepository.findAllByCompanyIdAndActiveTrueAndStartDateLessThanEqualAndEndDateGreaterThanEqualOrderByStartDateDesc(company.getId(), today, today).stream().map(this::toResponse).toList();
    }

    @Override
    @Transactional
    public DiscountResponse activate(Long id) {
        Company company = securityUtil.getCurrentCompany();
        Discounts discount = discountsRepository.findByIdAndCompanyId(id, company.getId()).orElseThrow(() -> new RuntimeException("Discount not found"));
        discount.setActive(true);
        return toResponse(discountsRepository.save(discount));
    }

    @Override
    @Transactional
    public DiscountResponse deactivate(Long id) {
        Company company = securityUtil.getCurrentCompany();
        Discounts discount = discountsRepository.findByIdAndCompanyId(id, company.getId()).orElseThrow(() -> new RuntimeException("Discount not found"));
        discount.setActive(false);
        return toResponse(discountsRepository.save(discount));
    }

    private void validateRequest(DiscountRequest request) {
        if (request.getTitle() == null || request.getTitle().isBlank()) {
            throw new RuntimeException("Discount title is required");
        }

        if (request.getStartDate() == null) {
            throw new RuntimeException("Start date is required");
        }

        if (request.getEndDate() == null) {
            throw new RuntimeException("End date is required");
        }

        if (request.getEndDate().isBefore(request.getStartDate())) {
            throw new RuntimeException("End date cannot be before start date");
        }

        if (request.getDiscountType() == null) {
            throw new RuntimeException("Discount type is required");
        }

        if (request.getValue() == null) {
            throw new RuntimeException("Discount value is required");
        }

        if (request.getValue().compareTo(BigDecimal.ZERO) <= 0) {
            throw new RuntimeException("Discount value must be greater than zero");
        }

        if (request.getDiscountType() == DiscountType.PERCENTAGE && request.getValue().compareTo(BigDecimal.valueOf(100)) > 0) {
            throw new RuntimeException("Percentage discount cannot be greater than 100");
        }

        boolean hasVehicle = request.getVehicleId() != null;
        boolean hasVehicleType = request.getVehicleType() != null;

        boolean hasService = request.getServiceId() != null;
        boolean hasServiceType = request.getServiceTypeId() != null;

        if (hasVehicle && hasVehicleType) {
            throw new RuntimeException("Specify either vehicle or vehicleType, not both");
        }

        if (hasService && hasServiceType) {
            throw new RuntimeException("Specify either service or serviceType, not both");
        }

        if (!hasVehicle && !hasVehicleType && !hasService && !hasServiceType && (request.getVehicleNumber() == null || request.getVehicleNumber().isBlank())) {
            throw new RuntimeException("At least one discount condition is required");
        }
    }

    private Vehicle getVehicle(Long vehicleId, Long companyId) {
        if (vehicleId == null) {
            return null;
        }

        return vehicleRepository.findByIdAndCompanyId(vehicleId, companyId).orElseThrow(() -> new RuntimeException("Vehicle not found"));
    }

    private Service getService(Long serviceId, Long companyId) {
        if (serviceId == null) {
            return null;
        }

        return serviceRepository.findByIdAndCompanyId(serviceId, companyId).orElseThrow(() -> new RuntimeException("Service not found"));
    }

    private ServiceType getServiceType(Long serviceTypeId, Long companyId) {
        if (serviceTypeId == null) {
            return null;
        }

        return serviceTypeRepository.findByIdAndCompanyId(serviceTypeId, companyId).orElseThrow(() -> new RuntimeException("Service type not found"));
    }

    private String normalizeVehicleNumber(String vehicleNumber) {
        if (vehicleNumber == null || vehicleNumber.isBlank()) {
            return null;
        }

        return vehicleNumber.trim().toUpperCase();
    }

    private DiscountResponse toResponse(Discounts discount) {
        Vehicle vehicle = discount.getVehicle();
        Service service = discount.getService();
        ServiceType serviceType = discount.getServiceType();
        return DiscountResponse.builder().id(discount.getId()).title(discount.getTitle()).vehicleId(vehicle != null ? vehicle.getId() : null).vehicleModel(vehicle != null ? vehicle.getModel() : null).vehicleType(discount.getVehicleType()).serviceId(service != null ? service.getId() : null).serviceTitle(service != null ? service.getTitle() : null).serviceTypeId(serviceType != null ? serviceType.getId() : null).serviceTypeTitle(serviceType != null ? serviceType.getTitle() : null).vehicleNumber(discount.getVehicleNumber()).startDate(discount.getStartDate()).endDate(discount.getEndDate()).discountType(discount.getDiscountType()).value(discount.getValue()).active(discount.isActive()).build();
    }
}