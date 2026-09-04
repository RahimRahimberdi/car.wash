package vels.group.car.wash.model.dto.orders;

import lombok.*;
import lombok.experimental.FieldDefaults;
import org.springframework.data.domain.Page;

import java.math.BigDecimal;
import java.util.List;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE)
public class OrdersDashboardStats {
    BigDecimal totalAmount;
    BigDecimal workersShare;
    BigDecimal workersDebt;
    Integer debtWorkers;
    BigDecimal profit;
    Integer totalOrders;
    Integer canceledOrders;
    Integer finishedOrders;
    List<OrderDashboardProgress> workersProgress;
    Page<OrdersResponse> orders;
}