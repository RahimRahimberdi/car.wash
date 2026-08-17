package vels.group.car.wash.model.dto.service;

import lombok.AccessLevel;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;
import lombok.experimental.FieldDefaults;
import vels.group.car.wash.model.enums.VehicleType;

import java.math.BigDecimal;

@Data
@NoArgsConstructor
@AllArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE)
public class ServicePriceRequest {
    Long vehicleId;
    VehicleType vehicleType;
    BigDecimal price;
}