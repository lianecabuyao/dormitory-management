package com.dormisync.dormitory_management.Service;

import com.dormisync.dormitory_management.Entity.Bill;
import com.dormisync.dormitory_management.Entity.Lease;
import com.dormisync.dormitory_management.Entity.Reservation;
import com.dormisync.dormitory_management.Entity.Room;
import com.dormisync.dormitory_management.Enums.BillStatus;
import com.dormisync.dormitory_management.Enums.LeaseStatus;
import com.dormisync.dormitory_management.Enums.ReservationStatus;
import com.dormisync.dormitory_management.Exception.ApiErrors;
import com.dormisync.dormitory_management.Repository.LeaseRepository;
import com.dormisync.dormitory_management.Repository.ReservationRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.List;

/**
 * Lease life cycle:
 *   PENDING (created, waiting for first month's rent)
 *     -> ACTIVE (moved in)      -> EXPIRED (end date passed) or TERMINATED (ended early)
 *     -> EXPIRED / TERMINATED   (never moved in)
 * Room beds and status are recalculated by RoomOccupancyService after every change.
 */
@Service
public class LeaseService {
    private static final Logger log = LoggerFactory.getLogger(LeaseService.class);
    /** Longest lease (or renewed lease) the system accepts, as a sanity check on typos. */
    private static final int MAX_LEASE_YEARS = 5;

    private final LeaseRepository leaseRepository;
    private final ReservationRepository reservationRepository;
    private final BillService billService;
    private final RoomOccupancyService occupancyService;

    public LeaseService(
            LeaseRepository leaseRepository,
            ReservationRepository reservationRepository,
            BillService billService,
            RoomOccupancyService occupancyService) {

        this.leaseRepository = leaseRepository;
        this.reservationRepository = reservationRepository;
        this.billService = billService;
        this.occupancyService = occupancyService;
    }

    public List<Lease> getAllLeases() {
        return leaseRepository.findAll();
    }

    public Lease getLeaseById(Long id) {
        return leaseRepository.findById(id)
                .orElseThrow(() -> ApiErrors.notFound("Lease not found"));
    }

    public List<Lease> getLeasesByTenant(Long tenantId) {
        return leaseRepository.findByTenantId(tenantId);
    }

    /** Creates a PENDING lease and its monthly bills. */
    @Transactional
    public Lease createLease(Long reservationId, LocalDate startDate, LocalDate endDate) {

        if (startDate == null || endDate == null) {
            throw ApiErrors.badRequest("Start date and end date are required");
        }
        if (!endDate.isAfter(startDate)) {
            throw ApiErrors.badRequest("End date must be after the start date");
        }
        if (endDate.isAfter(startDate.plusYears(MAX_LEASE_YEARS))) {
            throw ApiErrors.badRequest("A lease can be at most " + MAX_LEASE_YEARS + " years long");
        }

        Reservation reservation = reservationRepository.findById(reservationId)
                .orElseThrow(() -> ApiErrors.notFound("Reservation not found"));

        if (reservation.getStatus() != ReservationStatus.APPROVED) {
            throw ApiErrors.badRequest("Reservation must be approved first");
        }

        if (leaseRepository.findByReservationId(reservationId).isPresent()) {
            throw ApiErrors.conflict("Lease already exists for this reservation");
        }

        Lease lease = new Lease();
        lease.setReservation(reservation);
        lease.setTenant(reservation.getTenant());
        lease.setRoom(reservation.getRoom());
        lease.setStartDate(startDate);
        lease.setEndDate(endDate);
        lease.setMonthlyRent(reservation.getRoom().getMonthlyRate());
        lease.setStatus(LeaseStatus.PENDING);

        Lease saved = leaseRepository.save(lease);
        billService.generateBills(saved);
        return saved;
    }

    /** Move-in. Only allowed once the first month's rent is paid and confirmed. */
    @Transactional
    public Lease activateLease(Long id) {

        Lease lease = getLeaseById(id);

        if (lease.getStatus() != LeaseStatus.PENDING) {
            throw ApiErrors.badRequest("Only pending leases can be activated");
        }
        if (lease.getEndDate() != null && lease.getEndDate().isBefore(LocalDate.now())) {
            throw ApiErrors.badRequest("This lease's end date has already passed");
        }

        List<Bill> bills = billService.billsFor(lease);
        if (bills.get(0).getStatus() != BillStatus.PAID) {
            throw ApiErrors.badRequest("The first month's rent must be paid and confirmed before the tenant can move in");
        }

        // This lease's own approved reservation is holding one of the beds, so only
        // people who already moved in count against the capacity here.
        Room room = occupancyService.refresh(lease.getRoom());
        if (room.getCurrentOccupants() >= room.getCapacity()) {
            throw ApiErrors.badRequest("Room has reached maximum capacity");
        }

        lease.setStatus(LeaseStatus.ACTIVE);
        Lease saved = leaseRepository.save(lease);

        occupancyService.refresh(room);
        return saved;
    }

    /** Move-out before the end date (or cancelling a lease before move-in). Months not yet started are cancelled. */
    @Transactional
    public Lease terminateLease(Long id) {

        Lease lease = getLeaseById(id);
        boolean movedIn = lease.getStatus() == LeaseStatus.ACTIVE;

        if (!movedIn && lease.getStatus() != LeaseStatus.PENDING) {
            throw ApiErrors.badRequest("This lease has already ended");
        }

        billService.cancelRemainingBills(lease, movedIn);

        lease.setStatus(LeaseStatus.TERMINATED);
        Lease saved = leaseRepository.save(lease);

        occupancyService.refresh(lease.getRoom());
        return saved;
    }

    /**
     * Renewal: extends an active lease to a later end date and adds the extra
     * monthly bills (at the lease's current monthly rent).
     */
    @Transactional
    public Lease renewLease(Long id, LocalDate newEndDate) {

        Lease lease = getLeaseById(id);

        if (lease.getStatus() != LeaseStatus.ACTIVE) {
            throw ApiErrors.badRequest("Only active leases can be renewed");
        }
        if (newEndDate == null) {
            throw ApiErrors.badRequest("Choose the new end date");
        }

        LocalDate currentEnd = lease.getEndDate();
        if (currentEnd != null && !newEndDate.isAfter(currentEnd)) {
            throw ApiErrors.badRequest("The new end date must be after the current end date");
        }
        if (newEndDate.isAfter(lease.getStartDate().plusYears(MAX_LEASE_YEARS))) {
            throw ApiErrors.badRequest("A lease can be at most " + MAX_LEASE_YEARS + " years long in total");
        }

        billService.extendBills(lease, newEndDate);

        lease.setEndDate(newEndDate);
        return leaseRepository.save(lease);
    }

    /**
     * Daily job (see LeaseExpiryJob): leases whose end date has passed become EXPIRED.
     * A tenant who moved in frees their bed; unpaid months stay owed. A lease that
     * never started (still PENDING) has its unpaid months cancelled.
     */
    @Transactional
    public int expireEndedLeases() {
        LocalDate today = LocalDate.now();
        int expired = 0;

        for (LeaseStatus status : List.of(LeaseStatus.ACTIVE, LeaseStatus.PENDING)) {
            for (Lease lease : leaseRepository.findByStatus(status)) {
                if (lease.getEndDate() == null || !lease.getEndDate().isBefore(today)) {
                    continue;
                }

                if (status == LeaseStatus.PENDING) {
                    billService.cancelRemainingBills(lease, false);
                }

                lease.setStatus(LeaseStatus.EXPIRED);
                leaseRepository.save(lease);
                occupancyService.refresh(lease.getRoom());
                expired++;
                log.info("Lease {} for room {} expired (ended {}).",
                        lease.getId(), lease.getRoom().getRoomNumber(), lease.getEndDate());
            }
        }

        return expired;
    }
}
