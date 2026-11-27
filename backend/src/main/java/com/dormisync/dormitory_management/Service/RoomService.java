package com.dormisync.dormitory_management.Service;

import com.dormisync.dormitory_management.Exception.ApiErrors;
import com.dormisync.dormitory_management.Entity.Room;
import com.dormisync.dormitory_management.Enums.RoomStatus;
import com.dormisync.dormitory_management.Repository.RoomRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.nio.file.Path;
import java.util.List;

@Service
public class RoomService {
    private final RoomRepository roomRepository;
    private final RoomPhotoService photoService;
    private final RoomOccupancyService occupancyService;

    public RoomService(
            RoomRepository roomRepository,
            RoomPhotoService photoService,
            RoomOccupancyService occupancyService) {

        this.roomRepository = roomRepository;
        this.photoService = photoService;
        this.occupancyService = occupancyService;
    }

    public List<Room> getAllRooms() {
        return roomRepository.findAll();
    }

    public Room getRoomById(Long id) {
        return roomRepository.findById(id)
                .orElseThrow(() ->
                        ApiErrors.notFound("Room not found"));
    }

    public Room createRoom(Room room) {

        validate(room);

        if (roomRepository.existsByRoomNumber(room.getRoomNumber().trim())) {
            throw ApiErrors.conflict("Room number already exists");
        }

        room.setRoomNumber(room.getRoomNumber().trim());
        room.setType(room.getType().trim());
        // A new room has nobody in it; these are counted from leases and reservations from now on.
        room.setCurrentOccupants(0);
        room.setHeldBeds(0);
        // Staff may create a room straight into MAINTENANCE; otherwise it starts AVAILABLE.
        room.setStatus(room.getStatus() == RoomStatus.MAINTENANCE ? RoomStatus.MAINTENANCE : RoomStatus.AVAILABLE);

        // Photos are added through /api/rooms/{id}/photos, never set directly.
        room.setCoverPhotoUrl(null);

        return roomRepository.save(room);
    }

    /**
     * Edits the room's details. Occupants and held beds are never taken from the
     * request: they are counted from leases and reservations. Staff can only switch
     * the status into or out of MAINTENANCE; the other statuses follow the beds.
     */
    @Transactional
    public Room updateRoom(Long id, Room updatedRoom) {

        validate(updatedRoom);
        Room room = occupancyService.refresh(getRoomById(id));

        String number = updatedRoom.getRoomNumber().trim();
        if (!number.equalsIgnoreCase(room.getRoomNumber()) && roomRepository.existsByRoomNumber(number)) {
            throw ApiErrors.conflict("Room number already exists");
        }

        int taken = room.getCurrentOccupants() + room.getHeldBeds();
        if (updatedRoom.getCapacity() < taken) {
            throw ApiErrors.badRequest("Capacity can't be lower than the " + taken
                    + " bed(s) already occupied or held by approved reservations");
        }

        room.setRoomNumber(number);
        room.setType(updatedRoom.getType().trim());
        room.setCapacity(updatedRoom.getCapacity());
        room.setMonthlyRate(updatedRoom.getMonthlyRate());
        room.setStatus(updatedRoom.getStatus() == RoomStatus.MAINTENANCE ? RoomStatus.MAINTENANCE : RoomStatus.AVAILABLE);

        return occupancyService.refresh(roomRepository.save(room));
    }

    private static void validate(Room room) {
        if (room.getRoomNumber() == null || room.getRoomNumber().isBlank()) {
            throw ApiErrors.badRequest("Room number is required");
        }
        if (room.getType() == null || room.getType().isBlank()) {
            throw ApiErrors.badRequest("Room type is required");
        }
        if (room.getCapacity() == null || room.getCapacity() < 1) {
            throw ApiErrors.badRequest("Capacity must be at least 1 bed");
        }
        if (room.getMonthlyRate() == null || room.getMonthlyRate().signum() < 0) {
            throw ApiErrors.badRequest("Monthly rate can't be negative");
        }
    }

    /** Deletes the room and its photos. Photo files are removed only if the room delete succeeds. */
    @Transactional
    public void deleteRoom(Long id) {

        Room room = getRoomById(id);

        List<Path> photoFiles = photoService.removeRecordsForRoom(id);
        roomRepository.delete(room);
        roomRepository.flush();

        photoService.deleteFiles(photoFiles);
    }

    public List<Room> getAvailableRooms() {
        return roomRepository.findByStatus(RoomStatus.AVAILABLE);
    }
}
