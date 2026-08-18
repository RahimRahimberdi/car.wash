package vels.group.car.wash.model.dto.discount;

import lombok.*;
import lombok.experimental.FieldDefaults;
import vels.group.car.wash.model.enums.DiscountType;
import vels.group.car.wash.model.enums.VehicleType;

import java.math.BigDecimal;
import java.time.LocalDate;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE)
public class DiscountResponse {

    Long id;

    String title;

    Long vehicleId;

    String vehicleModel;

    VehicleType vehicleType;

    Long serviceId;

    String serviceTitle;

    Long serviceTypeId;

    String serviceTypeTitle;

    String vehicleNumber;

    LocalDate startDate;

    LocalDate endDate;

    DiscountType discountType;

    BigDecimal value;

    boolean active;
}