package vels.group.car.wash.model.enums;

import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;

@Getter
@AllArgsConstructor
@NoArgsConstructor
public enum Roles {
    SUPER_ADMIN("Super Admin", "Супер Админ", "Super Admin"),
    COMPANY_MANAGER("Rahbar", "Лидер", "Manager"),
    EMPLOYEE("Ishchi", "Рабочий", "Employee");

    private String uz;
    private String ru;
    private String en;
}