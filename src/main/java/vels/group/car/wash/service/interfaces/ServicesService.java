package vels.group.car.wash.service.interfaces;

import vels.group.car.wash.model.dto.service.ServiceRequest;
import vels.group.car.wash.model.dto.service.ServiceResponse;

import java.util.List;

public interface ServicesService {

    ServiceResponse save(ServiceRequest request);

    ServiceResponse update(Long id, ServiceRequest request);

    void delete(Long id);

    List<ServiceResponse> findAll();

    ServiceResponse findById(Long id);
}