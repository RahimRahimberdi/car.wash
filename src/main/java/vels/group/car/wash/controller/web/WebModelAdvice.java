package vels.group.car.wash.controller.web;

import jakarta.servlet.http.HttpServletRequest;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.ControllerAdvice;
import org.springframework.web.bind.annotation.ModelAttribute;
import vels.group.car.wash.model.entity.Users;
import vels.group.car.wash.service.implement.CustomUserDetails;

/**
 * layout.html va fragments/sidebar.html har bir sahifada shu atributlarga tayanadi,
 * shuning uchun ular har bir kontrollerda emas, shu yerda bir marta to'ldiriladi.
 */
@ControllerAdvice(basePackages = "vels.group.car.wash.controller.web")
public class WebModelAdvice {

    /** Menyudagi faol bo'limni aniqlash uchun. */
    @ModelAttribute("currentUri")
    public String currentUri(HttpServletRequest request) {
        return request.getRequestURI();
    }

    /** Yuqori paneldagi foydalanuvchi kartasi uchun. */
    @ModelAttribute("currentUser")
    public Users currentUser(Authentication authentication) {
        if (authentication == null || !(authentication.getPrincipal() instanceof CustomUserDetails details)) {
            return null;
        }
        return details.getUser();
    }
}
