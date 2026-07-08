package vels.group.car.wash.service.implement;

import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import vels.group.car.wash.model.entity.Users;

import javax.crypto.SecretKey;
import java.nio.charset.StandardCharsets;
import java.security.Key;
import java.util.Date;

@Service
public class JwtService {

    @Value("${secret.key}")
    private String secret;

    private Key getSignKey() {
        return Keys.hmacShaKeyFor(secret.getBytes(StandardCharsets.UTF_8));
    }

    public String generateToken(Users user) {
        return Jwts.builder().subject(user.getUsername()).claim("role", user.getRole().name()).issuedAt(new Date()).expiration(new Date(System.currentTimeMillis() + 86400000)).signWith(getSignKey()).compact();
    }

    public String extractUsername(String token) {
        return Jwts.parser().verifyWith((SecretKey) getSignKey()).build().parseSignedClaims(token).getPayload().getSubject();
    }

    public String generateAccessToken(Users user) {
        return Jwts.builder().subject(user.getUsername()).claim("role", user.getRole().name()).issuedAt(new Date()).expiration(new Date(System.currentTimeMillis() + 86400000)).signWith(getSignKey()).compact();
    }

    public String generateRefreshToken(Users user) {
        return Jwts.builder().subject(user.getUsername()).claim("type", "refresh").issuedAt(new Date()).expiration(new Date(System.currentTimeMillis() + 604800000)).signWith(getSignKey()).compact();
    }

    public boolean isValid(String token) {
        try {
            extractUsername(token);
            return true;
        } catch (Exception e) {
            return false;
        }
    }
}