package vels.group.car.wash.model.entity;

import jakarta.persistence.*;
import lombok.*;
import lombok.experimental.FieldDefaults;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

@Data
@Entity
@Builder
@NoArgsConstructor
@AllArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE)
public class Orders {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    Long id;

    @Column(nullable = false)
    String vehicleNumber;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "vehicle_id", nullable = false)
    Vehicle vehicle;

    @ManyToMany
    @JoinTable(name = "order_services", joinColumns = @JoinColumn(name = "order_id"), inverseJoinColumns = @JoinColumn(name = "service_id"))
    @Builder.Default
    List<Service> services = new ArrayList<>();

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id", nullable = false)
    Users user;

    @Column(nullable = false, precision = 19, scale = 2)
    BigDecimal realPrice;

    @Column(precision = 19, scale = 2)
    BigDecimal discountPrice;

    BigDecimal workerShare;

    @Builder.Default
    LocalDateTime createdAt = LocalDateTime.now();

    LocalDateTime finishedAt;

    @Builder.Default
    boolean finished = false;

    @Builder.Default
    boolean canceled = false;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "company_id", nullable = false)
    Company company;
}