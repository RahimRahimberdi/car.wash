package vels.group.car.wash.model.dto.user;

import lombok.*;
import lombok.experimental.FieldDefaults;
import vels.group.car.wash.model.enums.Roles;

import java.time.LocalDateTime;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE)
public class UserResponse {
    Long id;

    String fullName;

    String phoneNumber;

    Roles role;

    String username;

    Long companyId;

    String companyTitle;

    LocalDateTime createdAt;

    boolean active;
}