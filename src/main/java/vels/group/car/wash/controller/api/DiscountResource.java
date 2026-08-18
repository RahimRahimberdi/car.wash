package vels.group.car.wash.controller.api;

import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import vels.group.car.wash.model.dto.discount.DiscountRequest;
import vels.group.car.wash.model.dto.discount.DiscountResponse;
import vels.group.car.wash.model.dto.response.SuccessResponse;
import vels.group.car.wash.service.interfaces.DiscountService;

import java.util.List;

@RestController
@RequestMapping("/api/discounts")
@RequiredArgsConstructor
public class DiscountResource {

    private final DiscountService discountService;

    @PostMapping
    public ResponseEntity<SuccessResponse<DiscountResponse>> save(@RequestBody DiscountRequest request) {
        return ResponseEntity.ok(SuccessResponse.of("Saved successfully", discountService.save(request)));
    }

    @PutMapping("/{id}")
    public ResponseEntity<SuccessResponse<DiscountResponse>> update(@PathVariable Long id, @RequestBody DiscountRequest request) {
        return ResponseEntity.ok(SuccessResponse.of("Updated successfully", discountService.update(id, request)));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<SuccessResponse<Void>> delete(@PathVariable Long id) {
        discountService.delete(id);
        return ResponseEntity.ok(SuccessResponse.of("Deleted successfully"));
    }

    @GetMapping("/{id}")
    public ResponseEntity<SuccessResponse<DiscountResponse>> getById(@PathVariable Long id) {
        return ResponseEntity.ok(SuccessResponse.of("Success", discountService.getById(id)));
    }

    @GetMapping
    public ResponseEntity<SuccessResponse<List<DiscountResponse>>> getAll() {
        return ResponseEntity.ok(SuccessResponse.of("Success", discountService.getAll()));
    }

    @GetMapping("/active")
    public ResponseEntity<SuccessResponse<List<DiscountResponse>>> getAllActive() {
        return ResponseEntity.ok(SuccessResponse.of("Success", discountService.getAllActive()));
    }

    @GetMapping("/active/today")
    public ResponseEntity<SuccessResponse<List<DiscountResponse>>> getAllActiveToday() {
        return ResponseEntity.ok(SuccessResponse.of("Success", discountService.getAllActiveToday()));
    }

    @PatchMapping("/{id}/activate")
    public ResponseEntity<SuccessResponse<DiscountResponse>> activate(@PathVariable Long id) {
        return ResponseEntity.ok(SuccessResponse.of("Activated successfully", discountService.activate(id)));
    }

    @PatchMapping("/{id}/deactivate")
    public ResponseEntity<SuccessResponse<DiscountResponse>> deactivate(@PathVariable Long id) {
        return ResponseEntity.ok(SuccessResponse.of("Deactivated successfully", discountService.deactivate(id)));
    }
}