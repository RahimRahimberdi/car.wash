package vels.group.car.wash.model.dto.service;

import lombok.*;
import lombok.experimental.FieldDefaults;

import java.util.List;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
@FieldDefaults(level = AccessLevel.PRIVATE)
public class ServiceResponse {
    Long id;
    String title;
    Long serviceTypeId;
    String serviceTypeTitle;
    List<ServicePriceResponse> servicePrices;
}