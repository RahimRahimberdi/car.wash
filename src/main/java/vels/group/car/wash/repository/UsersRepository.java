package vels.group.car.wash.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.stereotype.Repository;
import vels.group.car.wash.model.entity.Users;

import java.util.Optional;

@Repository
public interface UsersRepository extends JpaRepository<Users, Long> {
    @Query("""
            select u from Users u where u.username = :username
            """)
    Optional<Users> findByUsername(String username);

    boolean existsByUsername(String username);

}