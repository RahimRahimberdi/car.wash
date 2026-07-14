package vels.group.car.wash.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import vels.group.car.wash.model.entity.Subscription;
import vels.group.car.wash.model.enums.SubscriptionType;

import java.util.List;
import java.util.Optional;

public interface SubscriptionRepository extends JpaRepository<Subscription, Long> {

    @Modifying
    @Query("""
                update Subscription s
                set s.active = false
                where s.active = true
                  and s.type <> vels.group.car.wash.model.enums.SubscriptionType.FOREVER
                  and s.finishedAt <= CURRENT_TIMESTAMP
            """)
    void deactivateExpiredSubscriptions();

    Optional<Subscription> findByCompanyIdAndActiveTrue(Long companyId);

    List<Subscription> findAllByActiveTrueAndTypeNot(SubscriptionType type);
}