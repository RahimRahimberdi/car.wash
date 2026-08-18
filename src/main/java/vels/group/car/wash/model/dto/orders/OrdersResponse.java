package vels.group.car.wash.model.dto.orders;

import lombok.*;
import lombok.experimental.FieldDefaults;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE)
public class OrdersResponse {
    Long id;
    String vehicleNumber;
    Long vehicleId;
    String vehicle;
}