package vels.group.car.wash.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import vels.group.car.wash.model.entity.Discounts;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

public interface DiscountsRepository extends JpaRepository<Discounts, Long> {

    Optional<Discounts> findByIdAndCompanyId(Long id, Long companyId);

    List<Discounts> findAllByCompanyIdOrderByStartDateDesc(Long companyId);

    List<Discounts> findAllByCompanyIdAndActiveTrueOrderByStartDateDesc(Long companyId);

    List<Discounts> findAllByCompanyIdAndActiveTrueAndStartDateLessThanEqualAndEndDateGreaterThanEqualOrderByStartDateDesc(Long companyId, LocalDate start, LocalDate end);

    boolean existsByTitleIgnoreCaseAndCompanyId(String title, Long companyId);

    boolean existsByTitleIgnoreCaseAndCompanyIdAndIdNot(String title, Long companyId, Long id);

    @Query("""
            SELECT d
            FROM Discounts d
            WHERE d.company.id = :companyId
            AND d.active = true
            AND :date BETWEEN d.startDate AND d.endDate
            """)
    List<Discounts> findActiveDiscounts(@Param("companyId") Long companyId, @Param("date") LocalDate date);
}