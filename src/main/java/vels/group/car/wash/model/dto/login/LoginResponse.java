package vels.group.car.wash.model.dto.login;

import lombok.*;
import lombok.experimental.FieldDefaults;
import vels.group.car.wash.model.enums.Roles;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE)
public class LoginResponse {
    String accessToken;
    String refreshToken;
    String fullName;
    String company;
    String username;
    String phoneNumber;
    Roles role;
}