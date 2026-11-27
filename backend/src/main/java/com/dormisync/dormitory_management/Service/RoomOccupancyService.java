package com.dormisync.dormitory_management.Service;

import com.dormisync.dormitory_management.Entity.Lease;
import com.dormisync.dormitory_management.Entity.Room;
import com.dormisync.dormitory_management.Enums.LeaseStatus;
import com.dormisync.dormitory_management.Enums.ReservationStatus;
import com.dormisync.dormitory_management.Enums.RoomStatus;
import com.dormisync.dormitory_management.Repository.LeaseRepository;
import com.dormisync.dormitory_management.Repository.ReservationRepository;
import com.dormisync.dormitory_management.Repository.RoomRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Optional;

/**
 * Works out how many beds in a room are taken, from the actual records:
 *  - occupied beds = ACTIVE leases (tenants who moved in)
 *  - held beds     = APPROVED reservations whose tenant hasn't moved in yet
 *                    (no lease yet, or the lease is still PENDING)
 * and sets the room's status from that. Call refresh() after anything that
 * changes a reservation or lease.
 */
@Service
public class RoomOccupancyService {
    private final RoomRepository roomRepository;
    private final LeaseRepository leaseRepository;
    private final ReservationRepository reservationRepository;

    public RoomOccupancyService(
            RoomRepository roomRepository,
            LeaseRepository leaseRepository,
            ReservationRepository reservationRepository) {

        this.roomRepository = roomRepository;
        this.leaseRepository = leaseRepository;
        this.reservationRepository = reservationRepository;
    }

    /** Recounts the room's beds and updates its status. */
    @Transactional
    public Room refresh(Room room) {
        int occupied = (int) leaseRepository.findByRoomId(room.getId()).stream()
                .filter(l -> l.getStatus() == LeaseStatus.ACTIVE)
                .count();

        int held = (int) reservationRepository.findByRoomId(room.getId()).stream()
                .filter(r -> r.getStatus() == ReservationStatus.APPROVED)
                .filter(r -> {
                    Optional<Lease> lease = leaseRepository.findByReservationId(r.getId());
                    return lease.isEmpty() || lease.get().getStatus() == LeaseStatus.PENDING;
                })
                .count();

        room.setCurrentOccupants(occupied);
        room.setHeldBeds(held);

        // MAINTENANCE is set by staff on purpose; don't override it.
        if (room.getStatus() != RoomStatus.MAINTENANCE) {
            if (occupied >= room.getCapacity()) {
                room.setStatus(RoomStatus.OCCUPIED);
            } else if (occupied + held >= room.getCapacity()) {
                room.setStatus(RoomStatus.RESERVED);
            } else {
                room.setStatus(RoomStatus.AVAILABLE);
            }
        }

        return roomRepository.save(room);
    }

    /** Beds nobody lives in or has been approved for. */
    public int freeBeds(Room room) {
        return Math.max(0, room.getCapacity() - room.getCurrentOccupants() - room.getHeldBeds());
    }

    @Transactional
    public int refreshAll() {
        int count = 0;
        for (Room room : roomRepository.findAll()) {
            refresh(room);
            count++;
        }
        return count;
    }
}
