package vels.group.car.wash.service.implement;

import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vels.group.car.wash.exception.BadRequestException;
import vels.group.car.wash.model.entity.Company;
import vels.group.car.wash.model.entity.Subscription;
import vels.group.car.wash.model.enums.SubscriptionType;
import vels.group.car.wash.repository.SubscriptionRepository;
import vels.group.car.wash.service.interfaces.SubscriptionService;
import vels.group.car.wash.util.SecurityUtil;

import java.time.LocalDateTime;

@Service
@Transactional
@RequiredArgsConstructor
public class SubscriptionServiceImpl implements SubscriptionService {

    private final SubscriptionRepository subscriptionRepository;
    private final SecurityUtil securityUtil;

    @Override
    public void createWeeklySubscription(Company company) {
        Subscription subscription = Subscription.builder().type(SubscriptionType.WEEKLY).finishedAt(LocalDateTime.now().plusDays(SubscriptionType.WEEKLY.getPeriod())).company(company).build();
        subscriptionRepository.save(subscription);
    }

    @Override
    public void buySubscription(SubscriptionType type, Double price) {
        if (price < type.getPrice()) {
            throw new BadRequestException("Incorrect price");
        }

        Company company = securityUtil.getCurrentCompany();
        subscriptionRepository.findByCompanyIdAndActiveTrue(company.getId())
                .ifPresent(subscription -> {
                    subscription.setActive(false);
                    subscription.setFinishedAt(LocalDateTime.now());
                    subscriptionRepository.save(subscription);
                });

        Subscription subscription = Subscription.builder().company(company).type(type).finishedAt(type == SubscriptionType.FOREVER ? null : LocalDateTime.now().plusDays(type.getPeriod())).build();
        subscriptionRepository.save(subscription);
    }
}