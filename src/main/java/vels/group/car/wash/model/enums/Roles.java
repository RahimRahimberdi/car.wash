package vels.group.car.wash.model.enums;

import lombok.AccessLevel;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.experimental.FieldDefaults;

@Getter
@AllArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE)
public enum Roles {
    SUPER_ADMIN("Super Admin", "Супер Админ", "Super Admin"),
    COMPANY_MANAGER("Rahbar", "Лидер", "Manager"),
    EMPLOYEE("Ishchi", "Рабочий", "Employee");

    String uz;
    String ru;
    String en;
}