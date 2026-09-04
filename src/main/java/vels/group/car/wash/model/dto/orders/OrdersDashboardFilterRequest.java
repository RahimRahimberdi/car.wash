package vels.group.car.wash.model.dto.orders;

import lombok.AccessLevel;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.experimental.FieldDefaults;

import java.time.LocalDateTime;

@Getter
@NoArgsConstructor
@AllArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE)
public class OrdersDashboardFilterRequest {
    LocalDateTime start;
    LocalDateTime end;
    Integer condition; // filter 0,1,2,3,4 (jami, ishchi ulushi, qarz xodim, foyda, order)
    Boolean isMonthly; // diagram uchun
}