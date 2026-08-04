package vels.group.car.wash.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;
import vels.group.car.wash.model.entity.Service;

@Repository
public interface ServiceRepository extends JpaRepository<Service, Long> {
}