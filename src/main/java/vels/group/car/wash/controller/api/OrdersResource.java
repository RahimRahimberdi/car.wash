package vels.group.car.wash.controller.api;

import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import vels.group.car.wash.model.dto.orders.*;
import vels.group.car.wash.model.dto.response.SuccessResponse;
import vels.group.car.wash.service.interfaces.OrdersService;

import java.time.LocalDateTime;
import java.util.List;

@RestController
@RequestMapping("/api/orders")
@RequiredArgsConstructor
public class OrdersResource {

    private final OrdersService ordersService;

    @PostMapping("/dashboard")
    public ResponseEntity<SuccessResponse<OrdersDashboardStats>> getDashboardStats(@RequestBody OrdersDashboardFilterRequest request) {
        return ResponseEntity.ok(SuccessResponse.of("Success", ordersService.getDashboardStats(request)));
    }

    @PostMapping("/diagram")
    public ResponseEntity<SuccessResponse<List<OrderDashboardProgress>>> getDashboardDiagram(@RequestBody OrdersDashboardFilterRequest request) {
        return ResponseEntity.ok(SuccessResponse.of("Success", ordersService.getDashboardDiagram(request)));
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
    public ResponseEntity<SuccessResponse<List<OrdersResponse>>> getMine(@RequestParam(required = false) LocalDateTime start, @RequestParam(required = false) LocalDateTime end) {
        return ResponseEntity.ok(SuccessResponse.of("Success", ordersService.getMine(start, end)));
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