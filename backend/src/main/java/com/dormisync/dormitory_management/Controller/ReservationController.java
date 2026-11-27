package com.dormisync.dormitory_management.Controller;

import com.dormisync.dormitory_management.DTO.ReservationRequest;
import com.dormisync.dormitory_management.Entity.Reservation;
import com.dormisync.dormitory_management.Enums.ReservationStatus;
import com.dormisync.dormitory_management.Security.CurrentUser;
import com.dormisync.dormitory_management.Service.ReservationService;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/** Role rules are in SecurityConfig; here we check that tenants only touch their own reservations. */
@RestController
@RequestMapping("/api/reservations")
public class ReservationController {
    private final ReservationService reservationService;
    private final CurrentUser currentUser;

    public ReservationController(ReservationService reservationService, CurrentUser currentUser) {
        this.reservationService = reservationService;
        this.currentUser = currentUser;
    }

    @GetMapping
    public List<Reservation> getAllReservations() {
        return reservationService.getAllReservations();
    }

    @GetMapping("/{id}")
    public Reservation getReservationById(@PathVariable Long id) {
        Reservation reservation = reservationService.getReservationById(id);
        currentUser.requireSelfOrStaff(reservation.getTenant().getId());
        return reservation;
    }

    /** Tenants reserve for themselves only. */
    @PostMapping
    public Reservation createReservation(@RequestBody ReservationRequest request) {
        currentUser.requireSelf(request.getTenantId());
        return reservationService.createReservation(request.getTenantId(), request.getRoomId());
    }

    @PutMapping("/{id}/approve")
    public Reservation approveReservation(@PathVariable Long id) {
        return reservationService.approveReservation(id);
    }

    @PutMapping("/{id}/reject")
    public Reservation rejectReservation(@PathVariable Long id) {
        return reservationService.rejectReservation(id);
    }

    /** The tenant who made it, or staff. */
    @PutMapping("/{id}/cancel")
    public Reservation cancelReservation(@PathVariable Long id) {
        currentUser.requireSelfOrStaff(reservationService.getReservationById(id).getTenant().getId());
        return reservationService.cancelReservation(id);
    }

    @GetMapping("/tenant/{tenantId}")
    public List<Reservation> getByTenant(@PathVariable Long tenantId) {
        currentUser.requireSelfOrStaff(tenantId);
        return reservationService.getReservationsByTenant(tenantId);
    }

    @GetMapping("/status/{status}")
    public List<Reservation> getByStatus(@PathVariable ReservationStatus status) {
        return reservationService.getReservationsByStatus(status);
    }
}
