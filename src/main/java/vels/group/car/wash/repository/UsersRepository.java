package vels.group.car.wash.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;
import vels.group.car.wash.model.entity.Users;

import java.util.List;
import java.util.Optional;

@Repository
public interface UsersRepository extends JpaRepository<Users, Long> {
    @Query("""
            select u from Users u where u.username = :username and u.isActive is true
            """)
    Optional<Users> findByUsernameAndIsActiveIsTrue(String username);

    boolean existsByUsername(String username);

    Optional<Users> findByIdAndIsActiveIsTrue(Long id);

    List<Users> findAllByCompanyIdAndIsActiveIsTrue(Long companyId);

    boolean existsByUsernameAndIdNot(String username, Long id);

    @Modifying
    @Query("""
                update Users u
                set u.isActive = false
                where u.company.id = :companyId
                  and u.isActive = true
            """)
    void deactivateAllByCompanyId(@Param("companyId") Long companyId);
}