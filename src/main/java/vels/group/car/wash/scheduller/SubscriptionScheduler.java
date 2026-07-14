package vels.group.car.wash.scheduller;

import lombok.RequiredArgsConstructor;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;
import vels.group.car.wash.repository.SubscriptionRepository;

@Component
@RequiredArgsConstructor
public class SubscriptionScheduler {

    private final SubscriptionRepository subscriptionRepository;

    @Scheduled(cron = "0 0 0 * * *")
    @Transactional
    public void deactivateExpiredSubscriptions() {
        subscriptionRepository.deactivateExpiredSubscriptions();
    }
}