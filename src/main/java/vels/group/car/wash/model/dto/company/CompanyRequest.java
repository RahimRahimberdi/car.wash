package vels.group.car.wash.model.dto.company;

import lombok.AccessLevel;
import lombok.Data;
import lombok.experimental.FieldDefaults;
import vels.group.car.wash.model.dto.coordinate.Coordinates;

@Data
@FieldDefaults(level = AccessLevel.PRIVATE)
public class CompanyRequest {
    String title;

    String phoneNumber;

    String address;

    Coordinates coordinates;
}