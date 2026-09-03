package vels.group.car.wash.model.entity;

import jakarta.persistence.*;
import lombok.*;
import lombok.experimental.FieldDefaults;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;

@Data
@Entity
@Builder
@NoArgsConstructor
@AllArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE)
public class EmployeePayment {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id", nullable = false)
    Users user;

    BigDecimal totalRevue;

    BigDecimal employeeShare;

    BigDecimal debt;

    @Builder.Default
    boolean paid = false;

    @OneToMany(mappedBy = "employeePayment", cascade = CascadeType.ALL, orphanRemoval = true)
    @Builder.Default
    List<PaymentHistory> history = new ArrayList<>();
}