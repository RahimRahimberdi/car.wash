package vels.group.car.wash.model.dto.company;

import lombok.*;
import lombok.experimental.FieldDefaults;
import vels.group.car.wash.model.dto.coordinate.Coordinates;

import java.time.LocalDateTime;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE)
public class CompanyResponse {
    Long id;
    String title;
    String phoneNumber;
    String address;
    LocalDateTime createdAt;
    Coordinates coordinates;
    boolean active;
}