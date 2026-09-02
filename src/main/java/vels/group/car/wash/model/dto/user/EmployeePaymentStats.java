package vels.group.car.wash.model.dto.user;

import lombok.*;
import lombok.experimental.FieldDefaults;

import java.math.BigDecimal;
import java.util.List;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE)
public class EmployeePaymentStats {
    Integer employeesCount;
    BigDecimal employeesNoDebt;
    BigDecimal employeesDebt;
    BigDecimal totalDebt;
    List<EmployeePaymentData> employees;
}