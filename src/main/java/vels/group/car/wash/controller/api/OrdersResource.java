package vels.group.car.wash.controller.api;

import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import vels.group.car.wash.model.dto.orders.*;
import vels.group.car.wash.model.dto.response.SuccessResponse;
import vels.group.car.wash.service.interfaces.OrdersService;

import java.util.List;

@RestController
@RequestMapping("/api/orders")
@RequiredArgsConstructor
public class OrdersResource {

    private final OrdersService ordersService;

    // TODO Dashboard uchun api (start, end & condition bo'yicha filter bilan)
    @PostMapping("/dashboard")
    public ResponseEntity<SuccessResponse<OrdersDashboardStats>> getDashboardInfo(@RequestBody OrdersDashboardFilterRequest request) {
        return ResponseEntity.ok(SuccessResponse.of("Success", null));
    }

    // TODO Dashboard diagrammasi uchun api (isMonthly & condition bo'yicha filter)
    @GetMapping("/diagram")
    public ResponseEntity<SuccessResponse<OrderDashboardProgress>> getDashboardStats(@RequestBody OrdersDashboardFilterRequest request) {
        return ResponseEntity.ok(SuccessResponse.of("Success", null));
    }

    @PostMapping
    public ResponseEntity<SuccessResponse<OrdersResponse>> save(@RequestBody OrderRequest request) {
        return ResponseEntity.ok(SuccessResponse.of("Saved successfully", ordersService.create(request)));
    }

    @GetMapping("/{id}")
    public ResponseEntity<SuccessResponse<OrdersResponse>> getById(@PathVariable Long id) {
        return ResponseEntity.ok(SuccessResponse.of("Success", ordersService.getById(id)));
    }

    @GetMapping
    public ResponseEntity<SuccessResponse<List<OrdersResponse>>> getAll() {
        return ResponseEntity.ok(SuccessResponse.of("Success", ordersService.getAll()));
    }

    @GetMapping("/mine")
    public ResponseEntity<SuccessResponse<List<OrdersResponse>>> getMine() {
        return ResponseEntity.ok(SuccessResponse.of("Success", ordersService.getMine()));
    }

    @GetMapping("/status")
    public ResponseEntity<SuccessResponse<List<OrdersResponse>>> getByStatus(@RequestParam(required = false) Boolean finished, @RequestParam(required = false) Boolean canceled) {
        return ResponseEntity.ok(SuccessResponse.of("Success", ordersService.getByStatus(finished, canceled)));
    }

    @PatchMapping("/{id}/finish")
    public ResponseEntity<SuccessResponse<OrdersResponse>> finish(@PathVariable Long id) {
        return ResponseEntity.ok(SuccessResponse.of("Finished successfully", ordersService.finish(id)));
    }

    @PatchMapping("/{id}/cancel")
    public ResponseEntity<SuccessResponse<OrdersResponse>> cancel(@PathVariable Long id) {
        return ResponseEntity.ok(SuccessResponse.of("Canceled successfully", ordersService.cancel(id)));
    }
}