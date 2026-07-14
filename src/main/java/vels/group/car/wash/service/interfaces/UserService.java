package vels.group.car.wash.service.interfaces;

import vels.group.car.wash.model.dto.user.UserRequest;
import vels.group.car.wash.model.dto.user.UserResponse;
import vels.group.car.wash.model.entity.Company;

import java.util.List;

public interface UserService {

    UserResponse save(UserRequest request);

    UserResponse update(Long id, UserRequest request);

    UserResponse findById(Long id);

    List<UserResponse> findAll();

    void delete(Long id);

    void deactivateAllByCompanyId(Long companyId);

    void generateManagerUser(Company company);
}