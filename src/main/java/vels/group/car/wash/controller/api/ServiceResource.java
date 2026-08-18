package vels.group.car.wash.controller.api;

import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import vels.group.car.wash.model.dto.response.SuccessResponse;
import vels.group.car.wash.model.dto.service.ServiceRequest;
import vels.group.car.wash.model.dto.service.ServiceResponse;
import vels.group.car.wash.service.interfaces.ServicesService;

import java.util.List;

@RestController
@RequestMapping("/api/service")
@RequiredArgsConstructor
public class ServiceResource {

    private final ServicesService service;

    @PostMapping("/save")
    public ResponseEntity<SuccessResponse<ServiceResponse>> save(@RequestBody ServiceRequest request) {
        return ResponseEntity.ok(SuccessResponse.of("Saved successfully", service.save(request)));
    }

    @PutMapping("/update/{id}")
    public ResponseEntity<SuccessResponse<ServiceResponse>> update(@PathVariable Long id, @RequestBody ServiceRequest request) {
        return ResponseEntity.ok(SuccessResponse.of("Updated successfully", service.update(id, request)));
    }

    @DeleteMapping("/delete/{id}")
    public ResponseEntity<SuccessResponse<Void>> delete(@PathVariable Long id) {
        service.delete(id);
        return ResponseEntity.ok(SuccessResponse.of("Deleted successfully"));
    }

    @GetMapping
    public ResponseEntity<SuccessResponse<List<ServiceResponse>>> findAll() {
        return ResponseEntity.ok(SuccessResponse.of("Success", service.findAll()));
    }

    @GetMapping("/{id}")
    public ResponseEntity<SuccessResponse<ServiceResponse>> findById(@PathVariable Long id) {
        return ResponseEntity.ok(SuccessResponse.of("Success", service.findById(id)));
    }
}