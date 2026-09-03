package vels.group.car.wash.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;
import vels.group.car.wash.model.entity.PaymentHistory;

import java.util.List;

@Repository
public interface PaymentHistoryRepository extends JpaRepository<PaymentHistory, Long> {

    List<PaymentHistory> findAllByEmployeePaymentIdOrderByPaymentAtDesc(Long employeePaymentId);

}