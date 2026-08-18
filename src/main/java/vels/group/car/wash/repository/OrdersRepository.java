package vels.group.car.wash.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;
import vels.group.car.wash.model.entity.Orders;

@Repository
public interface OrdersRepository extends JpaRepository<Orders, Long> {
}