package vels.group.car.wash.model.dto.service;

import lombok.*;
import lombok.experimental.FieldDefaults;
import vels.group.car.wash.model.enums.VehicleType;

import java.math.BigDecimal;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
@FieldDefaults(level = AccessLevel.PRIVATE)
public class ServicePriceResponse {
    Long id;
    Long vehicleId;
    String vehicleModel;
    VehicleType vehicleType;
    BigDecimal price;
}