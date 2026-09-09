package vels.group.car.wash.service.implement;

import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;
import vels.group.car.wash.exception.BadRequestException;
import vels.group.car.wash.exception.ConflictException;
import vels.group.car.wash.exception.NotFoundException;
import vels.group.car.wash.model.dto.payment.PaymentHistoryData;
import vels.group.car.wash.model.dto.user.EmployeePaymentData;
import vels.group.car.wash.model.dto.user.EmployeePaymentStats;
import vels.group.car.wash.model.dto.user.UserRequest;
import vels.group.car.wash.model.dto.user.UserResponse;
import vels.group.car.wash.model.entity.Company;
import vels.group.car.wash.model.entity.EmployeePayment;
import vels.group.car.wash.model.entity.PaymentHistory;
import vels.group.car.wash.model.entity.Users;
import vels.group.car.wash.model.enums.Roles;
import vels.group.car.wash.repository.EmployeePaymentRepository;
import vels.group.car.wash.repository.PaymentHistoryRepository;
import vels.group.car.wash.repository.UsersRepository;
import vels.group.car.wash.service.interfaces.UserService;
import vels.group.car.wash.util.SecurityUtil;

import java.io.IOException;
import java.math.BigDecimal;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.nio.file.StandardCopyOption;
import java.time.LocalDateTime;
import java.util.*;

@Service
@Transactional
@RequiredArgsConstructor
public class UserServiceImpl implements UserService {

    private final UsersRepository usersRepository;
    private final PasswordEncoder passwordEncoder;
    private final SecurityUtil securityUtil;
    private final EmployeePaymentRepository employeePaymentRepository;
    private final PaymentHistoryRepository paymentHistoryRepository;

    @Value("${users.avatar.path}")
    private String avatarPath;

    @Value("${users.avatar.local.path}")
    private String avatarLocalPath;

    @Transactional(readOnly = true)
    @Override
    public EmployeePaymentStats getPaymentStats() {
        Company company = securityUtil.getCurrentCompany();
        List<Users> users = usersRepository.findAllByCompanyIdAndIsActiveIsTrue(company.getId());
        List<EmployeePayment> payments = employeePaymentRepository.findAllByUserCompanyId(company.getId());
        Map<Long, EmployeePaymentData> employeeMap = new LinkedHashMap<>();
        for (Users user : users) {
            if (user.getRole() != Roles.EMPLOYEE) {
                continue;
            }

            employeeMap.put(user.getId(), EmployeePaymentData.builder().id(user.getId()).fullName(user.getFullName()).totalRevenue(BigDecimal.ZERO).share(BigDecimal.ZERO).totalDebt(BigDecimal.ZERO).build());
        }

        for (EmployeePayment payment : payments) {
            Users user = payment.getUser();
            if (user == null) {
                continue;
            }

            EmployeePaymentData data = employeeMap.get(user.getId());
            if (data == null) {
                continue;
            }

            data.setEmployeePaymentId(payment.getId());
            data.setTotalRevenue(data.getTotalRevenue().add(defaultValue(payment.getTotalRevue())));
            data.setShare(data.getShare().add(defaultValue(payment.getEmployeeShare())));
            data.setTotalDebt(data.getTotalDebt().add(defaultValue(payment.getDebt())));
        }

        List<EmployeePaymentData> employees = new ArrayList<>(employeeMap.values());
        int employeesCount = employees.size();
        int employeesNoDebt = (int) employees.stream().filter(employee -> employee.getTotalDebt().compareTo(BigDecimal.ZERO) == 0).count();
        int employeesDebt = (int) employees.stream().filter(employee -> employee.getTotalDebt().compareTo(BigDecimal.ZERO) > 0).count();
        BigDecimal totalDebt = employees.stream().map(EmployeePaymentData::getTotalDebt).reduce(BigDecimal.ZERO, BigDecimal::add);

        return EmployeePaymentStats.builder().employeesCount(employeesCount).employeesNoDebt(employeesNoDebt).employeesDebt(employeesDebt).totalDebt(totalDebt).employees(employees).build();
    }

    @Transactional(readOnly = true)
    @Override
    public List<PaymentHistoryData> getPaymentHistory(Long employeePaymentId) {
        employeePaymentRepository.findById(employeePaymentId).orElseThrow(() -> new NotFoundException("Employee payment not found"));
        return paymentHistoryRepository.findAllByEmployeePaymentIdOrderByPaymentAtDesc(employeePaymentId).stream().map(history -> PaymentHistoryData.builder().id(history.getId()).paymentAt(history.getPaymentAt()).amount(history.getAmount()).build()).toList();
    }

    private BigDecimal defaultValue(BigDecimal value) {
        return value == null ? BigDecimal.ZERO : value;
    }

    @Override
    public PaymentHistoryData pay(Long employeePaymentId, BigDecimal amount) {
        EmployeePayment employeePayment = employeePaymentRepository.findById(employeePaymentId).orElseThrow(() -> new NotFoundException("Employee payment not found"));
        if (amount == null || amount.compareTo(BigDecimal.ZERO) <= 0) {
            throw new BadRequestException("Payment amount must be greater than zero");
        }

        if (employeePayment.getDebt().compareTo(amount) < 0) {
            throw new BadRequestException("Payment amount cannot be greater than debt");
        }

        PaymentHistory paymentHistory = PaymentHistory.builder().amount(amount).paymentAt(LocalDateTime.now()).employeePayment(employeePayment).build();
        paymentHistoryRepository.save(paymentHistory);

        employeePayment.setDebt(employeePayment.getDebt().subtract(amount));
        if (employeePayment.getDebt().compareTo(BigDecimal.ZERO) == 0) {
            employeePayment.setPaid(true);
        }

        employeePayment.getHistory().add(paymentHistory);
        employeePaymentRepository.save(employeePayment);

        return PaymentHistoryData.builder().id(paymentHistory.getId()).paymentAt(paymentHistory.getPaymentAt()).amount(paymentHistory.getAmount()).build();
    }

    @Override
    public UserResponse save(UserRequest request) {
        validate(request);
        if (usersRepository.existsByUsername(request.getUsername())) {
            throw new ConflictException("Username already exists");
        }

        Users user = Users.builder().fullName(request.getFullName()).phoneNumber(request.getPhoneNumber()).avatar(saveAvatar(request.getAvatar())).username(request.getUsername()).password(passwordEncoder.encode(request.getPassword())).role(Roles.EMPLOYEE).company(securityUtil.getCurrentCompany()).build();
        return map(usersRepository.save(user));
    }

    @Override
    public UserResponse update(Long id, UserRequest request) {
        validate(request);
        Users user = usersRepository.findByIdAndIsActiveIsTrue(id).orElseThrow(() -> new NotFoundException("User not found"));
        if (usersRepository.existsByUsernameAndIdNot(request.getUsername(), id)) {
            throw new ConflictException("Username already exists");
        }

        user.setFullName(request.getFullName());
        user.setPhoneNumber(request.getPhoneNumber());
        user.setUsername(request.getUsername());
        if (request.getAvatar() != null && !request.getAvatar().isEmpty()) {
            user.setAvatar(saveAvatar(request.getAvatar()));
        }

        if (request.getPassword() != null && !request.getPassword().isBlank()) {
            user.setPassword(passwordEncoder.encode(request.getPassword()));
        }

        return map(usersRepository.save(user));
    }

    @Override
    @Transactional(readOnly = true)
    public UserResponse findById(Long id) {
        Users user = usersRepository.findByIdAndIsActiveIsTrue(id).orElseThrow(() -> new NotFoundException("User not found"));
        return map(user);
    }

    @Transactional(readOnly = true)
    @Override
    public List<PaymentHistoryData> getMinePaymentHistory(LocalDateTime start, LocalDateTime end) {
        Users user = securityUtil.getCurrentUser();
        return paymentHistoryRepository.findMineHistory(user.getId(), start, end).stream().map(paymentHistory -> PaymentHistoryData.builder().id(paymentHistory.getId()).amount(paymentHistory.getAmount()).paymentAt(paymentHistory.getPaymentAt()).build()).toList();
    }

    @Transactional(readOnly = true)
    @Override
    public BigDecimal getMineDebt() {
        Users user = securityUtil.getCurrentUser();
        return employeePaymentRepository.getCurrentDebt(user.getId());
    }

    @Override
    @Transactional(readOnly = true)
    public List<UserResponse> findAll() {
        Company company = securityUtil.getCurrentCompany();
        return usersRepository.findAllByCompanyIdAndIsActiveIsTrue(company.getId()).stream().map(this::map).toList();
    }

    @Override
    public void delete(Long id) {
        Users user = usersRepository.findByIdAndIsActiveIsTrue(id).orElseThrow(() -> new NotFoundException("User not found"));
        user.setActive(false);
        usersRepository.save(user);
    }

    @Override
    public void deactivateAllByCompanyId(Long companyId) {
        usersRepository.deactivateAllByCompanyId(companyId);
    }

    @Override
    public void generateManagerUser(Company company) {
        Users user = Users.builder().fullName(company.getTitle() + " Rahbar").role(Roles.COMPANY_MANAGER).username(generateUsername(company.getTitle())).password(passwordEncoder.encode("1234")).company(company).build();
        usersRepository.save(user);
    }

    private String saveAvatar(MultipartFile file) {

        if (file == null || file.isEmpty()) {
            return null;
        }

        try {
            String fileName = UUID.randomUUID() + "_" + file.getOriginalFilename();
            String uploadPath = securityUtil.isWindows() ? avatarLocalPath : avatarPath;
            Path path = Paths.get(uploadPath);
            if (!Files.exists(path)) {
                Files.createDirectories(path);
            }

            Files.copy(file.getInputStream(), path.resolve(fileName), StandardCopyOption.REPLACE_EXISTING);
            return fileName;

        } catch (IOException e) {
            throw new RuntimeException("Avatar upload failed", e);
        }
    }

    private void validate(UserRequest request) {
        if (request.getFullName() == null || request.getFullName().isBlank()) {
            throw new BadRequestException("Full name is required");
        }

        if (request.getPhoneNumber() == null || request.getPhoneNumber().isBlank()) {
            throw new BadRequestException("Phone number is required");
        }

        if (request.getUsername() == null || request.getUsername().isBlank()) {
            throw new BadRequestException("Username is required");
        }

        if (request.getPassword() == null || request.getPassword().isBlank()) {
            throw new BadRequestException("Password is required");
        }
    }

    private String generateUsername(String companyName) {
        String baseUsername = companyName.toLowerCase().replaceAll("[^a-z0-9]", "");
        String username = baseUsername;
        int counter = 1;

        while (usersRepository.existsByUsername(username)) {
            username = baseUsername + counter++;
        }

        return username;
    }

    private UserResponse map(Users user) {
        return UserResponse.builder().id(user.getId()).fullName(user.getFullName()).phoneNumber(user.getPhoneNumber()).role(user.getRole()).username(user.getUsername()).companyId(user.getCompany().getId()).companyTitle(user.getCompany().getTitle()).createdAt(user.getCreatedAt()).active(user.isActive()).build();
    }
}