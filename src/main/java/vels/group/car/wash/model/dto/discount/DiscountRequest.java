package vels.group.car.wash.model.dto.discount;

import lombok.AccessLevel;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;
import lombok.experimental.FieldDefaults;
import vels.group.car.wash.model.enums.DiscountType;
import vels.group.car.wash.model.enums.VehicleType;

import java.math.BigDecimal;
import java.time.LocalDate;

@Data
@NoArgsConstructor
@AllArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE)
public class DiscountRequest {

    String title;

    Long vehicleId;

    VehicleType vehicleType;

    Long serviceId;

    Long serviceTypeId;

    String vehicleNumber;

    LocalDate startDate;

    LocalDate endDate;

    DiscountType discountType;

    BigDecimal value;

    Boolean active;
}