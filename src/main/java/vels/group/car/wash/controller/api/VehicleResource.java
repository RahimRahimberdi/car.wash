package vels.group.car.wash.controller.api;

import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import vels.group.car.wash.model.dto.response.SuccessResponse;
import vels.group.car.wash.model.dto.vehicle.VehicleRequest;
import vels.group.car.wash.model.dto.vehicle.VehicleResponse;
import vels.group.car.wash.model.entity.Vehicle;
import vels.group.car.wash.model.enums.VehicleType;
import vels.group.car.wash.service.interfaces.VehicleService;

import java.util.Arrays;
import java.util.List;

@RestController
@RequestMapping("/api/vehicle")
@RequiredArgsConstructor
public class VehicleResource {

    private final VehicleService vehicleService;

    @PostMapping("/save")
    public ResponseEntity<SuccessResponse<VehicleResponse>> save(@RequestBody VehicleRequest request) {
        return ResponseEntity.ok(SuccessResponse.of("Saved successfully", vehicleService.save(request)));
    }

    @PutMapping("/update/{id}")
    public ResponseEntity<SuccessResponse<VehicleResponse>> update(@PathVariable Long id, @RequestBody VehicleRequest request) {
        return ResponseEntity.ok(SuccessResponse.of("Updated successfully", vehicleService.update(id, request)));
    }

    @DeleteMapping("/delete/{id}")
    public ResponseEntity<SuccessResponse<Void>> delete(@PathVariable Long id) {
        vehicleService.delete(id);
        return ResponseEntity.ok(SuccessResponse.of("Deleted successfully"));
    }

    @GetMapping
    public ResponseEntity<SuccessResponse<List<VehicleResponse>>> findAll() {
        return ResponseEntity.ok(SuccessResponse.of("Success", vehicleService.findAll()));
    }

    @GetMapping("/by/type")
    public ResponseEntity<SuccessResponse<List<VehicleResponse>>> findAllByType(@RequestParam VehicleType type) {
        return ResponseEntity.ok(SuccessResponse.of("Success", vehicleService.findAllByType(type)));
    }

    @GetMapping("/{id}")
    public ResponseEntity<SuccessResponse<VehicleResponse>> findById(@PathVariable Long id) {
        return ResponseEntity.ok(SuccessResponse.of("Success", vehicleService.findById(id)));
    }

    @GetMapping("/types")
    public ResponseEntity<SuccessResponse<List<VehicleType>>> findAllTypes() {
        return ResponseEntity.ok(SuccessResponse.of("Success", Arrays.asList(VehicleType.values())));
    }
}