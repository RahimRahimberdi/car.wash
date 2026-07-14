package vels.group.car.wash.model.dto.user;

import lombok.AccessLevel;
import lombok.Data;
import lombok.experimental.FieldDefaults;
import org.springframework.web.multipart.MultipartFile;

@Data
@FieldDefaults(level = AccessLevel.PRIVATE)
public class UserRequest {

    String fullName;

    String phoneNumber;

    MultipartFile avatar;

    String username;

    String password;
}