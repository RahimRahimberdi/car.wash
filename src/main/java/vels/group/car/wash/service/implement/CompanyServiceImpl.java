package vels.group.car.wash.service.implement;

import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vels.group.car.wash.exception.BadRequestException;
import vels.group.car.wash.exception.NotFoundException;
import vels.group.car.wash.model.dto.company.CompanyRequest;
import vels.group.car.wash.model.dto.company.CompanyResponse;
import vels.group.car.wash.model.entity.Company;
import vels.group.car.wash.repository.CompanyRepository;
import vels.group.car.wash.service.interfaces.CompanyService;
import vels.group.car.wash.service.interfaces.SubscriptionService;
import vels.group.car.wash.service.interfaces.UserService;

import java.util.List;

@Service
@RequiredArgsConstructor
@Transactional
public class CompanyServiceImpl implements CompanyService {

    private final CompanyRepository companyRepository;
    private final UserService userService;
    private final SubscriptionService subscriptionService;

    @Override
    public CompanyResponse save(CompanyRequest request) {
        validate(request);
        Company company = Company.builder().title(request.getTitle()).address(request.getAddress()).phoneNumber(request.getPhoneNumber()).coordinate(request.getCoordinates()).build();
        companyRepository.save(company);
        userService.generateManagerUser(company);
        subscriptionService.createWeeklySubscription(company);
        return map(company);
    }

    @Override
    public CompanyResponse update(Long id, CompanyRequest request) {
        validate(request);
        Company company = companyRepository.findById(id).orElseThrow(() -> new NotFoundException("Company not found"));
        company.setTitle(request.getTitle());
        company.setAddress(request.getAddress());
        company.setPhoneNumber(request.getPhoneNumber());
        company.setCoordinate(request.getCoordinates());
        return map(companyRepository.save(company));
    }

    @Override
    @Transactional(readOnly = true)
    public CompanyResponse findById(Long id) {
        return map(companyRepository.findByIdAndIsActiveIsTrue(id).orElseThrow(() -> new NotFoundException("Company not found")));
    }

    @Override
    @Transactional(readOnly = true)
    public List<CompanyResponse> findAll() {
        return companyRepository.findAllByIsActiveIsTrue().stream().map(this::map).toList();
    }

    @Override
    public void delete(Long id) {
        Company company = companyRepository.findByIdAndIsActiveIsTrue(id).orElseThrow(() -> new NotFoundException("Company not found"));
        company.setActive(false);
        userService.deactivateAllByCompanyId(company.getId());
        companyRepository.save(company);
    }

    private void validate(CompanyRequest request) {
        if (request.getTitle() == null || request.getTitle().isBlank()) {
            throw new BadRequestException("Title is required");
        }

        if (request.getAddress() == null || request.getAddress().isBlank()) {
            throw new BadRequestException("Address is required");
        }

        if (request.getPhoneNumber() == null || request.getPhoneNumber().isBlank()) {
            throw new BadRequestException("PhoneNumber is required");
        }

        if (request.getCoordinates() == null) {
            throw new BadRequestException("Coordinates is required");
        }
    }

    private CompanyResponse map(Company company) {
        return CompanyResponse.builder().id(company.getId()).title(company.getTitle()).phoneNumber(company.getPhoneNumber()).address(company.getAddress()).createdAt(company.getCreatedAt()).coordinates(company.getCoordinate()).active(company.isActive()).build();
    }
}