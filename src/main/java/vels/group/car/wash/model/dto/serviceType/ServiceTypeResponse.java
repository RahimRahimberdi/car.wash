package vels.group.car.wash.model.dto.serviceType;

import lombok.*;
import lombok.experimental.FieldDefaults;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE)
public class ServiceTypeResponse {
    Long id;
    String title;
    boolean active;
}