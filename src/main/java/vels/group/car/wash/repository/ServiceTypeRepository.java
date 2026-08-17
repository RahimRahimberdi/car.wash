package vels.group.car.wash.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;
import vels.group.car.wash.model.entity.ServiceType;

import java.util.List;
import java.util.Optional;

@Repository
public interface ServiceTypeRepository extends JpaRepository<ServiceType, Long> {

    Optional<ServiceType> findByIdAndCompanyId(Long id, Long companyId);

    List<ServiceType> findAllByCompanyId(Long companyId);

    List<ServiceType> findAllByCompanyIdAndActive(Long companyId, boolean active);

    boolean existsByTitleIgnoreCaseAndCompanyId(String title, Long companyId);

    boolean existsByTitleIgnoreCaseAndCompanyIdAndIdNot(String title, Long companyId, Long id);
}