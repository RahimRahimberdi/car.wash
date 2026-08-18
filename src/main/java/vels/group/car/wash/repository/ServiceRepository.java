package vels.group.car.wash.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;
import vels.group.car.wash.model.entity.Service;

import java.util.List;
import java.util.Optional;

@Repository
public interface ServiceRepository extends JpaRepository<Service, Long> {
    Optional<Service> findByIdAndCompanyId(Long id, Long companyId);

    List<Service> findAllByCompanyId(Long companyId);

    boolean existsByTitleIgnoreCaseAndCompanyId(String title, Long companyId);

    boolean existsByTitleIgnoreCaseAndCompanyIdAndIdNot(String title, Long companyId, Long id);

    List<Service> findAllByIdInAndCompanyId(List<Long> ids, Long companyId);
}