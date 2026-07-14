package vels.group.car.wash.controller.api;

import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import vels.group.car.wash.model.dto.company.CompanyRequest;
import vels.group.car.wash.model.dto.company.CompanyResponse;
import vels.group.car.wash.model.dto.response.SuccessResponse;
import vels.group.car.wash.service.interfaces.CompanyService;

import java.util.List;

@RestController
@RequestMapping("/api/company")
@RequiredArgsConstructor
public class CompanyResource {

    private final CompanyService companyService;

    @PostMapping("/save")
    public ResponseEntity<SuccessResponse<CompanyResponse>> saveCompany(@RequestBody CompanyRequest request) {
        return ResponseEntity.ok(SuccessResponse.of("Saved successfully", companyService.save(request)));
    }

    @PutMapping("/{id}")
    public ResponseEntity<SuccessResponse<CompanyResponse>> update(@PathVariable Long id, @RequestBody CompanyRequest request) {
        return ResponseEntity.ok(SuccessResponse.of("Updated successfully", companyService.update(id, request)));
    }

    @GetMapping("/{id}")
    public ResponseEntity<SuccessResponse<CompanyResponse>> findById(@PathVariable Long id) {
        return ResponseEntity.ok(SuccessResponse.of("Success", companyService.findById(id)));
    }

    @GetMapping
    public ResponseEntity<SuccessResponse<List<CompanyResponse>>> findAll() {
        return ResponseEntity.ok(SuccessResponse.of("Success", companyService.findAll()));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<SuccessResponse<?>> delete(@PathVariable Long id) {
        companyService.delete(id);
        return ResponseEntity.ok(SuccessResponse.of("Deleted successfully"));
    }
}