package vels.group.car.wash.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;
import vels.group.car.wash.model.entity.PaymentHistory;

import java.time.LocalDateTime;
import java.util.List;

@Repository
public interface PaymentHistoryRepository extends JpaRepository<PaymentHistory, Long> {

    List<PaymentHistory> findAllByEmployeePaymentIdOrderByPaymentAtDesc(Long employeePaymentId);

    @Query("""
            SELECT ph
            FROM PaymentHistory ph
            JOIN FETCH ph.employeePayment ep
            WHERE ep.user.id = :userId
            AND (:start IS NULL OR ph.paymentAt >= :start)
            AND (:end IS NULL OR ph.paymentAt <= :end)
            ORDER BY ph.paymentAt DESC
            """)
    List<PaymentHistory> findMineHistory(@Param("userId") Long userId, @Param("start") LocalDateTime start, @Param("end") LocalDateTime end);

}