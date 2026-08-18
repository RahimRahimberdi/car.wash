package vels.group.car.wash.service.implement;

import lombok.RequiredArgsConstructor;
import org.springframework.transaction.annotation.Transactional;
import vels.group.car.wash.model.dto.service.ServicePriceRequest;
import vels.group.car.wash.model.dto.service.ServicePriceResponse;
import vels.group.car.wash.model.dto.service.ServiceRequest;
import vels.group.car.wash.model.dto.service.ServiceResponse;
import vels.group.car.wash.model.entity.*;
import vels.group.car.wash.repository.ServiceRepository;
import vels.group.car.wash.repository.ServiceTypeRepository;
import vels.group.car.wash.repository.VehicleRepository;
import vels.group.car.wash.service.interfaces.ServicesService;
import vels.group.car.wash.util.SecurityUtil;

import java.util.List;

@org.springframework.stereotype.Service
@RequiredArgsConstructor
@Transactional
public class ServiceServiceImpl implements ServicesService {

    private final ServiceRepository serviceRepository;
    private final ServiceTypeRepository serviceTypeRepository;
    private final VehicleRepository vehicleRepository;
    private final SecurityUtil securityUtil;

    @Override
    public ServiceResponse save(ServiceRequest request) {
        Company company = securityUtil.getCurrentCompany();
        Long companyId = company.getId();

        if (serviceRepository.existsByTitleIgnoreCaseAndCompanyId(request.getTitle(), companyId)) {
            throw new RuntimeException("Service with this title already exists");
        }

        ServiceType serviceType = serviceTypeRepository.findByIdAndCompanyId(request.getServiceTypeId(), companyId).orElseThrow(() -> new RuntimeException("Service type not found"));
        Service service = Service.builder().title(request.getTitle()).serviceType(serviceType).company(company).build();

        if (request.getServicePrice() != null) {
            for (ServicePriceRequest priceRequest : request.getServicePrice()) {
                ServicePrice servicePrice = createServicePrice(priceRequest, service, companyId);
                service.getPrices().add(servicePrice);
            }
        }

        return toResponse(serviceRepository.save(service));
    }

    @Override
    public ServiceResponse update(Long id, ServiceRequest request) {
        Company company = securityUtil.getCurrentCompany();
        Long companyId = company.getId();

        Service service = serviceRepository.findByIdAndCompanyId(id, companyId).orElseThrow(() -> new RuntimeException("Service not found"));
        if (serviceRepository.existsByTitleIgnoreCaseAndCompanyIdAndIdNot(request.getTitle(), companyId, id)) {
            throw new RuntimeException("Service with this title already exists");
        }

        ServiceType serviceType = serviceTypeRepository.findByIdAndCompanyId(request.getServiceTypeId(), companyId).orElseThrow(() -> new RuntimeException("Service type not found"));
        service.setTitle(request.getTitle());
        service.setServiceType(serviceType);
        service.getPrices().clear();
        if (request.getServicePrice() != null) {
            for (ServicePriceRequest priceRequest : request.getServicePrice()) {
                ServicePrice servicePrice = createServicePrice(priceRequest, service, companyId);
                service.getPrices().add(servicePrice);
            }
        }

        return toResponse(serviceRepository.save(service));
    }

    @Override
    public void delete(Long id) {
        Company company = securityUtil.getCurrentCompany();
        Service service = serviceRepository.findByIdAndCompanyId(id, company.getId()).orElseThrow(() -> new RuntimeException("Service not found"));
        serviceRepository.delete(service);
    }

    @Override
    @Transactional(readOnly = true)
    public List<ServiceResponse> findAll() {
        Company company = securityUtil.getCurrentCompany();
        return serviceRepository.findAllByCompanyId(company.getId()).stream().map(this::toResponse).toList();
    }

    @Override
    @Transactional(readOnly = true)
    public ServiceResponse findById(Long id) {
        Company company = securityUtil.getCurrentCompany();
        Service service = serviceRepository.findByIdAndCompanyId(id, company.getId()).orElseThrow(() -> new RuntimeException("Service not found"));
        return toResponse(service);
    }

    private ServicePrice createServicePrice(ServicePriceRequest request, Service service, Long companyId) {
        if (request.getVehicleId() != null && request.getVehicleType() != null) {
            throw new RuntimeException("Specify either vehicleId or vehicleType, not both");
        }

        if (request.getVehicleId() == null && request.getVehicleType() == null) {
            throw new RuntimeException("Either vehicleId or vehicleType must be specified");
        }

        Vehicle vehicle = null;
        if (request.getVehicleId() != null) {
            vehicle = vehicleRepository.findByIdAndCompanyId(request.getVehicleId(), companyId).orElseThrow(() -> new RuntimeException("Vehicle not found"));
        }

        return ServicePrice.builder().price(request.getPrice()).vehicleType(request.getVehicleType()).vehicle(vehicle).service(service).build();
    }

    private ServiceResponse toResponse(Service service) {
        List<ServicePriceResponse> prices = service.getPrices().stream().map(this::toPriceResponse).toList();
        return ServiceResponse.builder().id(service.getId()).title(service.getTitle()).serviceTypeId(service.getServiceType().getId()).serviceTypeTitle(service.getServiceType().getTitle()).servicePrices(prices).build();
    }

    private ServicePriceResponse toPriceResponse(ServicePrice price) {
        return ServicePriceResponse.builder().id(price.getId()).vehicleId(price.getVehicle() != null ? price.getVehicle().getId() : null).vehicleModel(price.getVehicle() != null ? price.getVehicle().getModel() : null).vehicleType(price.getVehicleType() != null ? price.getVehicleType() : null).price(price.getPrice()).build();
    }
}