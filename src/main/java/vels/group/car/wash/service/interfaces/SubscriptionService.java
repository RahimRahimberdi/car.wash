package vels.group.car.wash.service.interfaces;

import vels.group.car.wash.model.entity.Company;
import vels.group.car.wash.model.enums.SubscriptionType;

public interface SubscriptionService {
    void createWeeklySubscription(Company company);

    void buySubscription(SubscriptionType type, Double price);
}