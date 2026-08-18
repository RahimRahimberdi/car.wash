package vels.group.car.wash.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;
import vels.group.car.wash.model.entity.Vehicle;
import vels.group.car.wash.model.enums.VehicleType;

import java.util.List;
import java.util.Optional;

@Repository
public interface VehicleRepository extends JpaRepository<Vehicle, Long> {

    List<Vehicle> findAllByCompanyIdAndIsActiveTrue(Long companyId);

    Optional<Vehicle> findByIdAndCompanyIdAndIsActiveTrue(Long id, Long companyId);

    boolean existsByModelIgnoreCaseAndCompanyIdAndIsActiveTrue(String model, Long companyId);

    boolean existsByModelIgnoreCaseAndCompanyIdAndIdNotAndIsActiveTrue(String model, Long companyId, Long id);

    List<Vehicle> findAllByType(VehicleType type);

    Optional<Vehicle> findByIdAndCompanyId(Long vehicleId, Long companyId);
}