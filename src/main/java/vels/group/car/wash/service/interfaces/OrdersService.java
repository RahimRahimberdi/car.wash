package vels.group.car.wash.service.interfaces;

import vels.group.car.wash.model.dto.orders.*;

import java.time.LocalDateTime;
import java.util.List;

public interface OrdersService {

    OrdersResponse create(OrderRequest request);

    OrdersResponse getById(Long id);

    List<OrdersResponse> getAll();

    List<OrdersResponse> getMine(LocalDateTime start, LocalDateTime end);

    List<OrdersResponse> getByStatus(Boolean finished, Boolean canceled);

    OrdersResponse finish(Long id);

    OrdersResponse cancel(Long id);

    OrdersDashboardStats getDashboardStats(OrdersDashboardFilterRequest request);

    List<OrderDashboardProgress> getDashboardDiagram(OrdersDashboardFilterRequest request);
}