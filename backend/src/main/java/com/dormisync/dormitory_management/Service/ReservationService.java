package com.dormisync.dormitory_management.Service;

import com.dormisync.dormitory_management.Exception.ApiErrors;
import com.dormisync.dormitory_management.Entity.Reservation;
import com.dormisync.dormitory_management.Entity.Room;
import com.dormisync.dormitory_management.Entity.User;
import com.dormisync.dormitory_management.Enums.LeaseStatus;
import com.dormisync.dormitory_management.Enums.ReservationStatus;
import com.dormisync.dormitory_management.Enums.RoomStatus;
import com.dormisync.dormitory_management.Enums.UserRole;
import com.dormisync.dormitory_management.Repository.LeaseRepository;
import com.dormisync.dormitory_management.Repository.ReservationRepository;
import com.dormisync.dormitory_management.Repository.RoomRepository;
import com.dormisync.dormitory_management.Repository.UserRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.List;

@Service
public class ReservationService {
    private final ReservationRepository reservationRepository;
    private final UserRepository userRepository;
    private final RoomRepository roomRepository;
    private final LeaseRepository leaseRepository;
    private final RoomOccupancyService occupancyService;

    public ReservationService(
            ReservationRepository reservationRepository,
            UserRepository userRepository,
            RoomRepository roomRepository,
            LeaseRepository leaseRepository,
            RoomOccupancyService occupancyService) {

        this.reservationRepository = reservationRepository;
        this.userRepository = userRepository;
        this.roomRepository = roomRepository;
        this.leaseRepository = leaseRepository;
        this.occupancyService = occupancyService;
    }

    public List<Reservation> getAllReservations() {
        return reservationRepository.findAll();
    }

    public Reservation getReservationById(Long id) {
        return reservationRepository.findById(id)
                .orElseThrow(() ->
                        ApiErrors.notFound("Reservation not found"));
    }

    public Reservation createReservation(
            Long tenantId,
            Long roomId) {

        User tenant = userRepository.findById(tenantId)
                .orElseThrow(() ->
                        ApiErrors.notFound("Tenant not found"));

        Room room = roomRepository.findById(roomId)
                .orElseThrow(() ->
                        ApiErrors.notFound("Room not found"));

        if (tenant.getRole() != UserRole.TENANT) {
            throw ApiErrors.badRequest("Only tenants can create reservations");
        }

        // One room per tenant: no new reservation while they have a lease or a reservation in progress.
        boolean hasOpenLease = leaseRepository.findByTenantId(tenantId).stream()
                .anyMatch(l -> l.getStatus() == LeaseStatus.PENDING || l.getStatus() == LeaseStatus.ACTIVE);
        if (hasOpenLease) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "You already have a room. Your current lease must end before you can reserve another.");
        }

        boolean hasOpenReservation = reservationRepository.findByTenantId(tenantId).stream()
                .anyMatch(r -> r.getStatus() == ReservationStatus.PENDING
                        || (r.getStatus() == ReservationStatus.APPROVED
                                && leaseRepository.findByReservationId(r.getId()).isEmpty()));
        if (hasOpenReservation) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "You already have a reservation in progress. Cancel it first to reserve a different room.");
        }

        room = occupancyService.refresh(room);

        if (room.getStatus() == RoomStatus.MAINTENANCE) {
            throw ApiErrors.badRequest("This room is under maintenance and can't be reserved right now");
        }

        if (occupancyService.freeBeds(room) <= 0) {
            throw ApiErrors.badRequest("Room is already full");
        }

        Reservation reservation = new Reservation();

        reservation.setTenant(tenant);
        reservation.setRoom(room);
        reservation.setReservationDate(LocalDateTime.now());
        reservation.setStatus(ReservationStatus.PENDING);

        return reservationRepository.save(reservation);
    }

    public Reservation approveReservation(Long id) {

        Reservation reservation = getReservationById(id);

        if (reservation.getStatus() != ReservationStatus.PENDING) {
            throw ApiErrors.badRequest("Only pending reservations can be approved");
        }

        // Approving holds a bed, so there must be one that nobody lives in or holds already.
        Room room = occupancyService.refresh(reservation.getRoom());

        if (occupancyService.freeBeds(room) <= 0) {
            throw ApiErrors.badRequest("No free beds left in room " + room.getRoomNumber()
                    + ". Other approved tenants are already holding them.");
        }

        reservation.setStatus(ReservationStatus.APPROVED);
        Reservation saved = reservationRepository.save(reservation);

        occupancyService.refresh(room);
        return saved;
    }

    public Reservation rejectReservation(Long id) {

        Reservation reservation = getReservationById(id);

        if (reservation.getStatus() != ReservationStatus.PENDING) {
            throw ApiErrors.badRequest("Only pending reservations can be rejected");
        }

        reservation.setStatus(ReservationStatus.REJECTED);

        return reservationRepository.save(reservation);
    }

    public Reservation cancelReservation(Long id) {

        Reservation reservation = getReservationById(id);

        if (reservation.getStatus() != ReservationStatus.PENDING
                && reservation.getStatus() != ReservationStatus.APPROVED) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Only pending or approved reservations can be cancelled");
        }

        // Once a lease exists, ending the stay is done by terminating the lease instead.
        if (leaseRepository.findByReservationId(id).isPresent()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "This reservation already has a lease. Ask the landlord to terminate the lease instead.");
        }

        reservation.setStatus(ReservationStatus.CANCELLED);
        Reservation saved = reservationRepository.save(reservation);

        // Frees the bed it was holding (if it was approved).
        occupancyService.refresh(reservation.getRoom());
        return saved;
    }

    public List<Reservation> getReservationsByTenant(Long tenantId) {
        return reservationRepository.findByTenantId(tenantId);
    }

    public List<Reservation> getReservationsByStatus(
            ReservationStatus status) {

        return reservationRepository.findByStatus(status);
    }
}
