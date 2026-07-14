package vels.group.car.wash.model.enums;

import lombok.AccessLevel;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.experimental.FieldDefaults;

@Getter
@AllArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE)
public enum SubscriptionType {
    WEEKLY("Haftalik", "Haftalik", "Haftalik", 7, 0.0),
    MONTHLY("Oylik", "Ежемесячный", "Monthly", 30, 98000.0),
    YEARLY("Yillik", "Ежегодный", "Yearly", 365, 1089000.0),
    FOREVER("Abadiy", "Навсегда", "Forever", null, 2640000.0);

    String uz;
    String ru;
    String en;

    Integer period;

    Double price;
}