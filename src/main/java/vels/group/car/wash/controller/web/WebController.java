package vels.group.car.wash.controller.web;

import org.springframework.security.core.Authentication;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.stereotype.Controller;
import org.springframework.web.bind.annotation.GetMapping;

@Controller
public class WebController {

    private static final String SUPER_ADMIN = "ROLE_SUPER_ADMIN";

    /**
     * SUPER_ADMIN bitta kompaniyaga tegishli emas — u kompaniyalarni boshqaradi.
     * Kompaniya paneli esa hamma joyda SecurityUtil.getCurrentCompany() ga
     * tayanadi, ya'ni kompaniyasi yo'q foydalanuvchi uchun u ishlamaydi.
     * Shuning uchun kirgandan keyin uni darrov admin paneliga o'tkazamiz.
     *
     * Yo'naltirish shu yerda, SecurityConfig da emas: bu autentifikatsiya
     * mexanizmi emas, oddiy marshrut qarori.
     */
    @GetMapping("/")
    public String dashboard(Authentication authentication) {
        if (isSuperAdmin(authentication)) { 
            return "redirect:/admin";
        }
        return "main/dashboard";
    }

    @GetMapping("/employees")
    public String employees() {
        return "main/employees";
    }

    /** Sozlamalar yon menyudagi guruh — o'zi sahifa emas, birinchi bo'limga o'tkazadi. */
    @GetMapping("/settings")
    public String settings() {
        return "redirect:/settings/vehicles";
    }

    @GetMapping("/settings/vehicles")
    public String vehicles() {
        return "main/settings/vehicles";
    }

    @GetMapping("/settings/users")
    public String users() {
        return "main/settings/users";
    }

    @GetMapping("/settings/service-types")
    public String serviceTypes() {
        return "main/settings/service-types";
    }

    @GetMapping("/settings/services")
    public String services() {
        return "main/settings/services";
    }


    /* ── Admin panel ────────────────────────────────────────────────────────
       Kirish huquqi SecurityConfig da: /admin/** -> hasRole("SUPER_ADMIN"). */

    /** Admin panelining o'zi sahifa emas — birinchi bo'limga o'tkazadi. */
    @GetMapping("/admin")
    public String admin() {
        return "redirect:/admin/companies";
    }

    @GetMapping("/admin/companies")
    public String companies() {
        return "admin/companies";
    }

    private boolean isSuperAdmin(Authentication authentication) {
        if (authentication == null) {
            return false;
        }
        for (GrantedAuthority authority : authentication.getAuthorities()) {
            if (SUPER_ADMIN.equals(authority.getAuthority())) {
                return true;
            }
        }
        return false;
    }
}
