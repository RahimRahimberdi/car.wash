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
    Integer year; // 2026
    Integer month; // if month is null filter by year
    Integer condition; // 0 jami, 1 ishchi ulushi, 2 qarz xodim, 3 foyda, 4 order
    Boolean isMonthly; // true = kunlar, false = oylar
    LocalDateTime start;
    LocalDateTime end;
}