package vels.group.car.wash.controller.api;

import lombok.RequiredArgsConstructor;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import vels.group.car.wash.model.dto.response.SuccessResponse;
import vels.group.car.wash.model.dto.user.EmployeePaymentStats;
import vels.group.car.wash.model.dto.user.UserRequest;
import vels.group.car.wash.service.interfaces.UserService;

@RestController
@RequestMapping("/api/user")
@RequiredArgsConstructor
public class UserResource {

    private final UserService userService;

    @GetMapping("/payment/stats")
    public ResponseEntity<SuccessResponse<EmployeePaymentStats>> getPaymentStats() {
        return ResponseEntity.ok(SuccessResponse.of("Success", userService.getPaymentStats()));
    }

    @PostMapping(consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<SuccessResponse<?>> save(@ModelAttribute UserRequest request) {
        return ResponseEntity.ok(SuccessResponse.of("Saved successfully", userService.save(request)));
    }

    @PutMapping(value = "/{id}", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<SuccessResponse<?>> update(@PathVariable Long id, @ModelAttribute UserRequest request) {
        return ResponseEntity.ok(SuccessResponse.of("Updated successfully", userService.update(id, request)));
    }

    @GetMapping("/{id}")
    public ResponseEntity<SuccessResponse<?>> findById(@PathVariable Long id) {
        return ResponseEntity.ok(SuccessResponse.of("Success", userService.findById(id)));
    }

    @GetMapping
    public ResponseEntity<SuccessResponse<?>> findAll() {
        return ResponseEntity.ok(SuccessResponse.of("Success", userService.findAll()));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<SuccessResponse<?>> delete(@PathVariable Long id) {
        userService.delete(id);
        return ResponseEntity.ok(SuccessResponse.of("Deleted successfully", null));
    }
}