package vels.group.car.wash.service.interfaces;

import vels.group.car.wash.model.dto.payment.PaymentHistoryData;
import vels.group.car.wash.model.dto.user.EmployeePaymentStats;
import vels.group.car.wash.model.dto.user.UserRequest;
import vels.group.car.wash.model.dto.user.UserResponse;
import vels.group.car.wash.model.entity.Company;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

public interface UserService {

    EmployeePaymentStats getPaymentStats();

    List<PaymentHistoryData> getPaymentHistory(Long employeePaymentId);

    PaymentHistoryData pay(Long employeePaymentId, BigDecimal amount);

    UserResponse save(UserRequest request);

    UserResponse update(Long id, UserRequest request);

    UserResponse findById(Long id);

    List<PaymentHistoryData> getMinePaymentHistory(LocalDateTime start, LocalDateTime end);

    BigDecimal getMineDebt();

    List<UserResponse> findAll();

    void delete(Long id);

    void deactivateAllByCompanyId(Long companyId);

    void generateManagerUser(Company company);
}