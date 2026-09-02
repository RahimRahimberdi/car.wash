package vels.group.car.wash.service.implement;

import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vels.group.car.wash.exception.BadRequestException;
import vels.group.car.wash.exception.ConflictException;
import vels.group.car.wash.exception.NotFoundException;
import vels.group.car.wash.model.dto.vehicle.VehicleRequest;
import vels.group.car.wash.model.dto.vehicle.VehicleResponse;
import vels.group.car.wash.model.entity.Company;
import vels.group.car.wash.model.entity.Vehicle;
import vels.group.car.wash.model.enums.VehicleType;
import vels.group.car.wash.repository.VehicleRepository;
import vels.group.car.wash.service.interfaces.VehicleService;
import vels.group.car.wash.util.SecurityUtil;

import java.util.List;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@Transactional
public class VehicleServiceImpl implements VehicleService {

    private final VehicleRepository vehicleRepository;
    private final SecurityUtil securityUtil;

    @Override
    public VehicleResponse save(VehicleRequest request) {
        if (request.getModel() == null) {
            throw new BadRequestException("Model is required");
        }
        if (request.getType() == null) {
            throw new BadRequestException("Type is required");
        }

        Company company = securityUtil.getCurrentCompany();
        if (vehicleRepository.existsByModelIgnoreCaseAndCompanyIdAndIsActiveTrue(request.getModel(), company.getId())) {
            throw new ConflictException("Vehicle already exists");
        }

        Vehicle vehicle = Vehicle.builder().model(request.getModel()).type(request.getType()).company(company).build();
        return toDTO(vehicleRepository.save(vehicle));
    }

    @Override
    public VehicleResponse update(Long id, VehicleRequest request) {
        if (request.getModel() == null) {
            throw new BadRequestException("Model is required");
        }
        if (request.getType() == null) {
            throw new BadRequestException("Type is required");
        }

        Company company = securityUtil.getCurrentCompany();
        Vehicle vehicle = vehicleRepository.findByIdAndCompanyIdAndIsActiveTrue(id, company.getId()).orElseThrow(() -> new NotFoundException("Vehicle not found"));
        if (vehicleRepository.existsByModelIgnoreCaseAndCompanyIdAndIdNotAndIsActiveTrue(request.getModel(), company.getId(), id)) {
            throw new ConflictException("Vehicle already exists");
        }

        vehicle.setModel(request.getModel());
        vehicle.setType(request.getType());
        return toDTO(vehicleRepository.save(vehicle));
    }

    @Override
    public void delete(Long id) {
        Company company = securityUtil.getCurrentCompany();
        Vehicle vehicle = vehicleRepository.findByIdAndCompanyIdAndIsActiveTrue(id, company.getId()).orElseThrow(() -> new NotFoundException("Vehicle not found"));
        vehicle.setActive(false);
        vehicleRepository.save(vehicle);
    }

    @Override
    @Transactional(readOnly = true)
    public List<VehicleResponse> findAll() {
        return vehicleRepository.findAllByCompanyIdAndIsActiveTrue(securityUtil.getCurrentCompany().getId()).stream().map(this::toDTO).collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    @Override
    public List<VehicleResponse> findAllByType(VehicleType type) {
        return vehicleRepository.findAllByType(type).stream().map(this::toDTO).collect(Collectors.toList());
    }

    @Override
    @Transactional(readOnly = true)
    public VehicleResponse findById(Long id) {
        return vehicleRepository.findByIdAndCompanyIdAndIsActiveTrue(id, securityUtil.getCurrentCompany().getId()).stream().map(this::toDTO).findFirst().orElseThrow(() -> new NotFoundException("Vehicle not found"));
    }

    private VehicleResponse toDTO(Vehicle vehicle) {
        return VehicleResponse.builder().id(vehicle.getId()).model(vehicle.getModel()).type(vehicle.getType()).build();
    }
}