package vels.group.car.wash.service.interfaces;

import vels.group.car.wash.model.dto.serviceType.ServiceTypeRequest;
import vels.group.car.wash.model.dto.serviceType.ServiceTypeResponse;

import java.util.List;

public interface ServiceTypeService {

    ServiceTypeResponse save(ServiceTypeRequest request);

    ServiceTypeResponse update(Long id, ServiceTypeRequest request);

    void delete(Long id);

    List<ServiceTypeResponse> findAll();

    List<ServiceTypeResponse> findAllByActive(boolean active);

    ServiceTypeResponse findById(Long id);
}