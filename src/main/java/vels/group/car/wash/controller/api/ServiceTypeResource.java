package vels.group.car.wash.controller.api;

import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import vels.group.car.wash.model.dto.response.SuccessResponse;
import vels.group.car.wash.model.dto.serviceType.ServiceTypeRequest;
import vels.group.car.wash.model.dto.serviceType.ServiceTypeResponse;
import vels.group.car.wash.service.interfaces.ServiceTypeService;

import java.util.List;

@RestController
@RequestMapping("/api/service/type")
@RequiredArgsConstructor
public class ServiceTypeResource {

    private final ServiceTypeService serviceTypeService;

    @PostMapping("/save")
    public ResponseEntity<SuccessResponse<ServiceTypeResponse>> save(@RequestBody ServiceTypeRequest request) {
        return ResponseEntity.ok(SuccessResponse.of("Saved successfully", serviceTypeService.save(request)));
    }

    @PutMapping("/update/{id}")
    public ResponseEntity<SuccessResponse<ServiceTypeResponse>> update(@PathVariable Long id, @RequestBody ServiceTypeRequest request) {
        return ResponseEntity.ok(SuccessResponse.of("Updated successfully", serviceTypeService.update(id, request)));
    }

    @DeleteMapping("/delete/{id}")
    public ResponseEntity<SuccessResponse<Void>> delete(@PathVariable Long id) {
        serviceTypeService.delete(id);
        return ResponseEntity.ok(SuccessResponse.of("Deleted successfully"));
    }

    @GetMapping
    public ResponseEntity<SuccessResponse<List<ServiceTypeResponse>>> findAll() {
        return ResponseEntity.ok(SuccessResponse.of("Success", serviceTypeService.findAll()));
    }

    @GetMapping("/by/active")
    public ResponseEntity<SuccessResponse<List<ServiceTypeResponse>>> findAllByActive(@RequestParam boolean active) {
        return ResponseEntity.ok(SuccessResponse.of("Success", serviceTypeService.findAllByActive(active)));
    }

    @GetMapping("/{id}")
    public ResponseEntity<SuccessResponse<ServiceTypeResponse>> findById(@PathVariable Long id) {
        return ResponseEntity.ok(SuccessResponse.of("Success", serviceTypeService.findById(id)));
    }
}