package vels.group.car.wash.controller.api;

import jakarta.transaction.Transactional;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import vels.group.car.wash.exception.NotFoundException;
import vels.group.car.wash.model.dto.login.LoginRequest;
import vels.group.car.wash.model.dto.login.LoginResponse;
import vels.group.car.wash.model.dto.login.RefreshTokenRequest;
import vels.group.car.wash.model.dto.login.RefreshTokenResponse;
import vels.group.car.wash.model.dto.response.SuccessResponse;
import vels.group.car.wash.model.entity.Users;
import vels.group.car.wash.repository.UsersRepository;
import vels.group.car.wash.service.implement.CustomUserDetails;
import vels.group.car.wash.service.implement.JwtService;

@RestController
@RequestMapping("/api/auth")
@RequiredArgsConstructor
public class AuthResource {

    private final AuthenticationManager authenticationManager;
    private final JwtService jwtService;
    private final UsersRepository usersRepository;

    @Transactional
    @PostMapping("/login")
    public ResponseEntity<SuccessResponse<LoginResponse>> login(@RequestBody LoginRequest request) {
        Authentication authentication = authenticationManager.authenticate(new UsernamePasswordAuthenticationToken(request.getUsername(), request.getPassword()));
        CustomUserDetails userDetails = (CustomUserDetails) authentication.getPrincipal();
        Users user = userDetails.getUser();
        if (user.getFcmToken() == null || user.getImei() == null) {
            user.setFcmToken(request.getFcmToken());
            user.setImei(request.getImei());
        }

        String companyTitle = user.getCompany() != null ? user.getCompany().getTitle() : null;
        LoginResponse response = LoginResponse.builder().accessToken(jwtService.generateAccessToken(user)).refreshToken(jwtService.generateRefreshToken(user)).fullName(user.getFullName()).company(companyTitle).username(user.getUsername()).phoneNumber(user.getPhoneNumber()).role(user.getRole()).build();
        return ResponseEntity.ok(SuccessResponse.<LoginResponse>builder().message("Login success").data(response).build());
    }

    @PostMapping("/refresh")
    public ResponseEntity<SuccessResponse<RefreshTokenResponse>> refresh(@RequestBody RefreshTokenRequest request) {
        if (!jwtService.isValid(request.getRefreshToken())) {
            throw new BadCredentialsException("Refresh token muddati tugagan");
        }

        String username = jwtService.extractUsername(request.getRefreshToken());
        Users user = usersRepository.findByUsernameAndIsActiveIsTrue(username).orElseThrow(() -> new NotFoundException("User not found"));
        RefreshTokenResponse response = RefreshTokenResponse.builder().accessToken(jwtService.generateAccessToken(user)).build();
        return ResponseEntity.ok(SuccessResponse.<RefreshTokenResponse>builder().message("Amal bajarildi").data(response).build());
    }

    @PostMapping("/logout")
    public ResponseEntity<SuccessResponse<Object>> logout() {
        return ResponseEntity.ok(SuccessResponse.builder().message("Sessiya yakunlandi").data(null).build());
    }
}