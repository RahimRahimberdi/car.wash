package vels.group.car.wash.exception;

import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.validation.FieldError;
import org.springframework.web.HttpRequestMethodNotSupportedException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.MissingServletRequestParameterException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;
import vels.group.car.wash.model.dto.response.ErrorResponse;

import java.time.LocalDateTime;
import java.util.HashMap;
import java.util.Map;

@RestControllerAdvice
public class GlobalExceptionHandler {

    private ResponseEntity<ErrorResponse> build(HttpStatus status, String message, HttpServletRequest request) {
        return ResponseEntity.status(status).body(ErrorResponse.builder().timestamp(LocalDateTime.now()).status(status.value()).error(status.getReasonPhrase()).message(message).path(request.getRequestURI()).build());
    }

    /**
     * HTTP 400 Bad Request
     *
     * Используется, когда клиент отправил некорректные данные.
     *
     * Примеры:
     * - неверный формат запроса;
     * - бизнес-валидация не прошла;
     * - сумма <= 0;
     * - возраст меньше допустимого;
     * - дата окончания меньше даты начала.
     */
    @ExceptionHandler(BadRequestException.class)
    public ResponseEntity<ErrorResponse> badRequest(BadRequestException ex, HttpServletRequest request) {
        return build(HttpStatus.BAD_REQUEST, ex.getMessage(), request);
    }

    /**
     * HTTP 401 Unauthorized
     *
     * Используется, когда пользователь НЕ аутентифицирован.
     *
     * Примеры:
     * - неверный логин или пароль;
     * - JWT токен отсутствует;
     * - JWT токен просрочен;
     * - JWT токен недействителен.
     */
    @ExceptionHandler(UnauthorizedException.class)
    public ResponseEntity<ErrorResponse> unauthorized(UnauthorizedException ex, HttpServletRequest request) {
        return build(HttpStatus.UNAUTHORIZED, ex.getMessage(), request);
    }

    /**
     * HTTP 403 Forbidden
     *
     * Пользователь авторизован,
     * но у него недостаточно прав.
     *
     * Примеры:
     * - USER пытается удалить пользователя;
     * - доступ только ADMIN;
     * - нет доступа к чужим данным.
     */
    @ExceptionHandler({ForbiddenException.class, AccessDeniedException.class})
    public ResponseEntity<ErrorResponse> forbidden(Exception ex, HttpServletRequest request) {
        return build(HttpStatus.FORBIDDEN, ex.getMessage(), request);
    }

    /**
     * HTTP 404 Not Found
     *
     * Используется, когда объект не найден.
     *
     * Примеры:
     * - User не найден;
     * - Product не найден;
     * - Order не найден;
     * - File не найден.
     **/
    @ExceptionHandler(NotFoundException.class)
    public ResponseEntity<ErrorResponse> notFound(NotFoundException ex, HttpServletRequest request) {
        return build(HttpStatus.NOT_FOUND, ex.getMessage(), request);
    }

    /**
     * HTTP 409 Conflict
     *
     * Используется, когда данные уже существуют
     * или возникает конфликт состояния.
     *
     * Примеры:
     * - username уже существует;
     * - email уже зарегистрирован;
     * - объект уже создан;
     * - повторная регистрация.
     */
    @ExceptionHandler(ConflictException.class)
    public ResponseEntity<ErrorResponse> conflict(ConflictException ex, HttpServletRequest request) {
        return build(HttpStatus.CONFLICT, ex.getMessage(), request);
    }

    /**
     * HTTP 405 Method Not Allowed
     *
     * Используется автоматически Spring,
     * если HTTP метод не поддерживается.
     *
     * Пример:
     * GET /users
     * а существует только POST /users
     */
    @ExceptionHandler(HttpRequestMethodNotSupportedException.class)
    public ResponseEntity<ErrorResponse> methodNotAllowed(HttpRequestMethodNotSupportedException ex, HttpServletRequest request) {
        return build(HttpStatus.METHOD_NOT_ALLOWED, ex.getMessage(), request);
    }

    /**
     * HTTP 400 Bad Request
     *
     * Ошибки Bean Validation.
     *
     * Примеры:
     * - @NotBlank
     * - @NotNull
     * - @Size
     * - @Email
     * - @Min
     * - @Max
     */
    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<Map<String, String>> validation(MethodArgumentNotValidException ex) {

        Map<String, String> errors = new HashMap<>();

        for (FieldError error : ex.getBindingResult().getFieldErrors()) {
            errors.put(error.getField(), error.getDefaultMessage());
        }

        return ResponseEntity.badRequest().body(errors);
    }

    /**
     * HTTP 400 Bad Request
     *
     * Используется, если параметр имеет
     * неверный тип.
     *
     * Примеры:
     * /users/abc
     * где ожидается Long
     */
    @ExceptionHandler(MethodArgumentTypeMismatchException.class)
    public ResponseEntity<ErrorResponse> typeMismatch(MethodArgumentTypeMismatchException ex, HttpServletRequest request) {
        return build(HttpStatus.BAD_REQUEST, "Invalid parameter: " + ex.getName(), request);
    }

    /**
     * HTTP 400 Bad Request
     *
     * Используется,
     * если обязательный RequestParam отсутствует.
     *
     * Пример:
     * /users?page=1
     *
     * но отсутствует:
     * size
     */
    @ExceptionHandler(MissingServletRequestParameterException.class)
    public ResponseEntity<ErrorResponse> missingParam(MissingServletRequestParameterException ex, HttpServletRequest request) {
        return build(HttpStatus.BAD_REQUEST, ex.getParameterName() + " parameter is required", request);
    }

    /**
     * HTTP 500 Internal Server Error
     *
     * Любая необработанная ошибка сервера.
     *
     * Примеры:
     * - NullPointerException;
     * - SQLException;
     * - IOException;
     * - IllegalStateException;
     * - любые RuntimeException,
     *   которые не обработаны выше.
     *
     * Не рекомендуется возвращать
     * пользователю текст исключения.
     */
    @ExceptionHandler(Exception.class)
    public ResponseEntity<ErrorResponse> internal(Exception ex, HttpServletRequest request) {
        ex.printStackTrace();
        return build(HttpStatus.INTERNAL_SERVER_ERROR, "Internal server error", request);
    }
}