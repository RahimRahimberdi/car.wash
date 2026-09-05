package vels.group.car.wash.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;
import vels.group.car.wash.model.entity.EmployeePayment;

import java.util.Collection;
import java.util.List;

@Repository
public interface EmployeePaymentRepository extends JpaRepository<EmployeePayment, Long> {

    List<EmployeePayment> findAllByUserCompanyId(Long companyId);

    List<EmployeePayment> findAllByUserIdIn(Collection<Long> userIds);
}