package vels.group.car.wash.service.interfaces;

import vels.group.car.wash.model.dto.discount.DiscountRequest;
import vels.group.car.wash.model.dto.discount.DiscountResponse;

import java.util.List;

public interface DiscountService {

    DiscountResponse save(DiscountRequest request);

    DiscountResponse update(Long id, DiscountRequest request);

    void delete(Long id);

    DiscountResponse getById(Long id);

    List<DiscountResponse> getAll();

    List<DiscountResponse> getAllActive();

    List<DiscountResponse> getAllActiveToday();

    DiscountResponse activate(Long id);

    DiscountResponse deactivate(Long id);
}