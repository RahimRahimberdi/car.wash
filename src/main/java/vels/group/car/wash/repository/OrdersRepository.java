package vels.group.car.wash.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;
import vels.group.car.wash.model.entity.Orders;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

@Repository
public interface OrdersRepository extends JpaRepository<Orders, Long> {
    @Query("""
            SELECT DISTINCT o
            FROM Orders o
            LEFT JOIN FETCH o.vehicle
            LEFT JOIN FETCH o.services
            WHERE o.company.id = :companyId
            ORDER BY o.createdAt DESC
            """)
    List<Orders> findAllByCompanyId(@Param("companyId") Long companyId);

    @Query("""
            SELECT DISTINCT o
            FROM Orders o
            LEFT JOIN FETCH o.vehicle
            LEFT JOIN FETCH o.services
            WHERE o.id = :id
            AND o.company.id = :companyId
            """)
    Optional<Orders> findByIdAndCompanyId(@Param("id") Long id, @Param("companyId") Long companyId);

    @Query("""
            SELECT DISTINCT o
            FROM Orders o
            LEFT JOIN FETCH o.vehicle
            LEFT JOIN FETCH o.services
            WHERE o.user.id = :userId
            AND o.company.id = :companyId
            AND (:start IS NULL OR o.createdAt >= :start)
            AND (:end IS NULL OR o.createdAt <= :end)
            ORDER BY o.createdAt DESC
            """)
    List<Orders> findAllByUserIdAndCompanyId(@Param("userId") Long userId, @Param("companyId") Long companyId, @Param("start") LocalDateTime start, @Param("end") LocalDateTime end);

    @Query("""
            SELECT DISTINCT o
            FROM Orders o
            LEFT JOIN FETCH o.vehicle
            LEFT JOIN FETCH o.services
            WHERE o.company.id = :companyId
            AND o.finished = :finished
            AND o.canceled = :canceled
            ORDER BY o.createdAt DESC
            """)
    List<Orders> findAllByCompanyIdAndStatus(@Param("companyId") Long companyId, @Param("finished") boolean finished, @Param("canceled") boolean canceled);

    @Query("""
            SELECT DISTINCT o
            FROM Orders o
            JOIN FETCH o.user u
            LEFT JOIN FETCH o.vehicle
            LEFT JOIN FETCH o.services
            WHERE o.company.id = :companyId
              AND o.createdAt >= :start
              AND o.createdAt <= :end
              AND o.finished = true
              AND o.canceled = false
            ORDER BY o.createdAt DESC
            """)
    List<Orders> findDashboardOrders(@Param("companyId") Long companyId, @Param("start") LocalDateTime start, @Param("end") LocalDateTime end);
}