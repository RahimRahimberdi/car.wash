package vels.group.car.wash.model.dto.response;

import lombok.*;
import lombok.experimental.FieldDefaults;

import java.time.LocalDateTime;


@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE)
public class SuccessResponse<T> {
    LocalDateTime timestamp = LocalDateTime.now();
    int status;
    String message;
    T data;

    public static <T> SuccessResponse<T> of(String message, T data) {
        return SuccessResponse.<T>builder().timestamp(LocalDateTime.now()).status(200).message(message).data(data).build();
    }

    public static SuccessResponse<Void> of(String message) {
        return SuccessResponse.<Void>builder().timestamp(LocalDateTime.now()).status(200).message(message).build();
    }
}