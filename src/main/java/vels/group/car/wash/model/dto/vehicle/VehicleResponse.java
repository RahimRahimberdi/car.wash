package vels.group.car.wash.model.dto.vehicle;

import lombok.*;
import lombok.experimental.FieldDefaults;
import vels.group.car.wash.model.enums.VehicleType;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE)
public class VehicleResponse {
    Long id;
    String model;
    VehicleType type;
}