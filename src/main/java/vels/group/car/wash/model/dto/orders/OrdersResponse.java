package vels.group.car.wash.model.dto.orders;

import lombok.*;
import lombok.experimental.FieldDefaults;
import vels.group.car.wash.model.dto.service.OrderServices;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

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
    List<OrderServices> services;
    BigDecimal realPrice;
    BigDecimal discountPrice;
    BigDecimal workerShare;
    LocalDateTime createdAt;
    LocalDateTime finishedAt;
    boolean finished;
    boolean canceled;
}