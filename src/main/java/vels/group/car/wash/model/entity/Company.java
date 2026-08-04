package vels.group.car.wash.model.entity;

import jakarta.persistence.*;
import lombok.*;
import lombok.experimental.FieldDefaults;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;
import vels.group.car.wash.model.dto.coordinate.Coordinates;
import vels.group.car.wash.model.enums.PricingMode;

import java.time.LocalDateTime;

@Entity
@Data
@AllArgsConstructor
@NoArgsConstructor
@Builder
@FieldDefaults(level = AccessLevel.PRIVATE)
public class Company {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    Long id;

    String title;

    String phoneNumber;

    String address;

    @Builder.Default
    boolean isActive = true;

    @Builder.Default
    LocalDateTime createdAt = LocalDateTime.now();

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(columnDefinition = "jsonb")
    Coordinates coordinate;

    @Builder.Default
    @Enumerated(EnumType.STRING)
    PricingMode pricingMode = PricingMode.PRICE_BY_MODEL;
}