package vels.group.car.wash.controller.web;

import org.springframework.stereotype.Controller;
import org.springframework.web.bind.annotation.GetMapping;

@Controller
public class WebController {

    @GetMapping("/")
    public String dashboard() {
        return "main/dashboard";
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

    @GetMapping("/settings/service-types")
    public String serviceTypes() {
        return "main/settings/service-types";
    }

    @GetMapping("/settings/services")
    public String services() {
        return "main/settings/services";
    }
}
