package vels.group.car.wash.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;
import vels.group.car.wash.model.entity.EmployeePayment;

import java.math.BigDecimal;
import java.util.Collection;
import java.util.List;

@Repository
public interface EmployeePaymentRepository extends JpaRepository<EmployeePayment, Long> {

    List<EmployeePayment> findAllByUserCompanyId(Long companyId);

    List<EmployeePayment> findAllByUserIdIn(Collection<Long> userIds);

    @Query("""
            SELECT COALESCE(SUM(ep.debt), 0)
            FROM EmployeePayment ep
            WHERE ep.user.id = :userId
            """)
    BigDecimal getCurrentDebt(@Param("userId") Long userId);
}