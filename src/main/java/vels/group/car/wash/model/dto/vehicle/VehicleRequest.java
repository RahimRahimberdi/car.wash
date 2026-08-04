package vels.group.car.wash.model.dto.vehicle;

import lombok.AccessLevel;
import lombok.Data;
import lombok.experimental.FieldDefaults;
import vels.group.car.wash.model.enums.VehicleType;

@Data
@FieldDefaults(level = AccessLevel.PRIVATE)
public class VehicleRequest {
    String model;
    VehicleType type;
}