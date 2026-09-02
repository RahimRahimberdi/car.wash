package vels.group.car.wash.service.interfaces;

import org.springframework.transaction.annotation.Transactional;
import vels.group.car.wash.model.dto.vehicle.VehicleRequest;
import vels.group.car.wash.model.dto.vehicle.VehicleResponse;
import vels.group.car.wash.model.entity.Vehicle;
import vels.group.car.wash.model.enums.VehicleType;

import java.util.List;

public interface VehicleService {

    VehicleResponse save(VehicleRequest request);

    VehicleResponse update(Long id, VehicleRequest request);

    void delete(Long id);

    List<VehicleResponse> findAll();

    @Transactional(readOnly = true)
    List<VehicleResponse> findAllByType(VehicleType type);

    VehicleResponse findById(Long id);
}