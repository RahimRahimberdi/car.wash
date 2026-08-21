package vels.group.car.wash.service.implement;

import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vels.group.car.wash.exception.ConflictException;
import vels.group.car.wash.model.dto.serviceType.ServiceTypeRequest;
import vels.group.car.wash.model.dto.serviceType.ServiceTypeResponse;
import vels.group.car.wash.model.entity.ServiceType;
import vels.group.car.wash.repository.ServiceTypeRepository;
import vels.group.car.wash.service.interfaces.ServiceTypeService;
import vels.group.car.wash.util.SecurityUtil;

import java.util.List;

@Service
@RequiredArgsConstructor
@Transactional
public class ServiceTypeServiceImpl implements ServiceTypeService {

    private final ServiceTypeRepository serviceTypeRepository;
    private final SecurityUtil securityUtil;

    @Override
    public ServiceTypeResponse save(ServiceTypeRequest request) {
        Long companyId = securityUtil.getCurrentCompany().getId();
        if (serviceTypeRepository.existsByTitleIgnoreCaseAndCompanyId(request.getTitle(), companyId)) {
            throw new ConflictException("Service type with this title already exists");
        }

        ServiceType serviceType = ServiceType.builder().title(request.getTitle()).company(securityUtil.getCurrentCompany()).build();
        return toResponse(serviceTypeRepository.save(serviceType));
    }

    @Override
    public ServiceTypeResponse update(Long id, ServiceTypeRequest request) {
        Long companyId = securityUtil.getCurrentCompany().getId();

        ServiceType serviceType = serviceTypeRepository.findByIdAndCompanyId(id, companyId).orElseThrow(() -> new RuntimeException("Service type not found"));
        if (serviceTypeRepository.existsByTitleIgnoreCaseAndCompanyIdAndIdNot(request.getTitle(), companyId, id)) {
            throw new RuntimeException("Service type with this title already exists");
        }

        serviceType.setTitle(request.getTitle());
        return toResponse(serviceTypeRepository.save(serviceType));
    }

    @Override
    public void delete(Long id) {
        Long companyId = securityUtil.getCurrentCompany().getId();
        ServiceType serviceType = serviceTypeRepository.findByIdAndCompanyId(id, companyId).orElseThrow(() -> new RuntimeException("Service type not found"));
        serviceType.setActive(false);
        serviceTypeRepository.save(serviceType);
    }

    @Override
    @Transactional(readOnly = true)
    public List<ServiceTypeResponse> findAll() {
        Long companyId = securityUtil.getCurrentCompany().getId();
        return serviceTypeRepository.findAllByCompanyId(companyId).stream().map(this::toResponse).toList();
    }

    @Override
    @Transactional(readOnly = true)
    public List<ServiceTypeResponse> findAllByActive(boolean active) {
        Long companyId = securityUtil.getCurrentCompany().getId();
        return serviceTypeRepository.findAllByCompanyIdAndActive(companyId, active).stream().map(this::toResponse).toList();
    }

    @Override
    @Transactional(readOnly = true)
    public ServiceTypeResponse findById(Long id) {
        Long companyId = securityUtil.getCurrentCompany().getId();
        ServiceType serviceType = serviceTypeRepository.findByIdAndCompanyId(id, companyId).orElseThrow(() -> new RuntimeException("Service type not found"));
        return toResponse(serviceType);
    }

    private ServiceTypeResponse toResponse(ServiceType serviceType) {
        return ServiceTypeResponse.builder().id(serviceType.getId()).title(serviceType.getTitle()).active(serviceType.isActive()).build();
    }
}