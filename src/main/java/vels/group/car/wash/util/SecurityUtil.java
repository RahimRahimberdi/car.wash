package vels.group.car.wash.util;

import lombok.RequiredArgsConstructor;
import org.springframework.security.authentication.AnonymousAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import vels.group.car.wash.exception.NotFoundException;
import vels.group.car.wash.exception.UnauthorizedException;
import vels.group.car.wash.model.entity.Company;
import vels.group.car.wash.model.entity.Users;
import vels.group.car.wash.repository.UsersRepository;

@Component
@RequiredArgsConstructor
public class SecurityUtil {

    private final UsersRepository usersRepository;

    public Users getCurrentUser() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth == null || !auth.isAuthenticated() || auth instanceof AnonymousAuthenticationToken) {
            return null;
        }
        return usersRepository.findByUsernameAndIsActiveIsTrue(auth.getName()).orElseThrow(() -> new UnauthorizedException("User unauthorized"));
    }

    public Company getCurrentCompany() {
        Users user = getCurrentUser();
        if (user == null) {
            throw new NotFoundException("User not found");
        }
        return user.getCompany();
    }

    public boolean isWindows() {
        return System.getProperty("os.name").toLowerCase().contains("win");
    }
}