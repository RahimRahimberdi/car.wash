package vels.group.car.wash.service.interfaces;

import vels.group.car.wash.model.dto.orders.OrderRequest;
import vels.group.car.wash.model.dto.orders.OrdersResponse;

import java.util.List;

public interface OrdersService {

    OrdersResponse create(OrderRequest request);

    OrdersResponse getById(Long id);

    List<OrdersResponse> getAll();

    List<OrdersResponse> getMine();

    List<OrdersResponse> getByStatus(Boolean finished, Boolean canceled);

    OrdersResponse finish(Long id);

    OrdersResponse cancel(Long id);
}