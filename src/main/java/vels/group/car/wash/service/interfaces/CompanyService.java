package vels.group.car.wash.service.interfaces;

import vels.group.car.wash.model.dto.company.CompanyRequest;
import vels.group.car.wash.model.dto.company.CompanyResponse;

import java.util.List;

public interface CompanyService {

    CompanyResponse save(CompanyRequest request);

    CompanyResponse update(Long id, CompanyRequest request);

    CompanyResponse findById(Long id);

    List<CompanyResponse> findAll();

    void delete(Long id);
}