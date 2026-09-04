package vels.group.car.wash.model.dto.user;

import lombok.*;
import lombok.experimental.FieldDefaults;

import java.math.BigDecimal;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE)
public class EmployeePaymentData {
    Long id;
    Long employeePaymentId;
    String fullName;
    BigDecimal totalRevenue;
    BigDecimal share;
    BigDecimal totalDebt;
}