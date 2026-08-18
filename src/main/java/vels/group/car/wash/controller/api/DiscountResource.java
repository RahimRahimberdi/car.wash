package vels.group.car.wash.controller.api;

import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;
import vels.group.car.wash.model.dto.discount.DiscountRequest;
import vels.group.car.wash.model.dto.discount.DiscountResponse;
import vels.group.car.wash.service.interfaces.DiscountService;

import java.util.List;

@RestController
@RequestMapping("/api/discounts")
@RequiredArgsConstructor
public class DiscountResource {

    private final DiscountService discountService;

    @PostMapping
    public DiscountResponse save(@RequestBody DiscountRequest request) {
        return discountService.save(request);
    }

    @PutMapping("/{id}")
    public DiscountResponse update(
            @PathVariable Long id,
            @RequestBody DiscountRequest request
    ) {
        return discountService.update(id, request);
    }

    @DeleteMapping("/{id}")
    public void delete(
            @PathVariable Long id
    ) {
        discountService.delete(id);
    }

    @GetMapping("/{id}")
    public DiscountResponse getById(
            @PathVariable Long id
    ) {
        return discountService.getById(id);
    }

    @GetMapping
    public List<DiscountResponse> getAll() {
        return discountService.getAll();
    }

    @GetMapping("/active")
    public List<DiscountResponse> getAllActive() {
        return discountService.getAllActive();
    }

    @GetMapping("/active/today")
    public List<DiscountResponse> getAllActiveToday() {
        return discountService.getAllActiveToday();
    }

    @PatchMapping("/{id}/activate")
    public DiscountResponse activate(
            @PathVariable Long id
    ) {
        return discountService.activate(id);
    }

    @PatchMapping("/{id}/deactivate")
    public DiscountResponse deactivate(
            @PathVariable Long id
    ) {
        return discountService.deactivate(id);
    }
}