package vels.group.car.wash.model.dto.serviceType;

import lombok.AccessLevel;
import lombok.Data;
import lombok.experimental.FieldDefaults;

@Data
@FieldDefaults(level = AccessLevel.PRIVATE)
public class ServiceTypeRequest {
    String title;
}