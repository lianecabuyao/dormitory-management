package com.dormisync.dormitory_management.Service;

import com.dormisync.dormitory_management.Entity.MaintenanceRequest;
import com.dormisync.dormitory_management.Entity.Room;
import com.dormisync.dormitory_management.Entity.User;
import com.dormisync.dormitory_management.Enums.LeaseStatus;
import com.dormisync.dormitory_management.Enums.MaintenanceStatus;
import com.dormisync.dormitory_management.Enums.UserRole;
import com.dormisync.dormitory_management.Repository.LeaseRepository;
import com.dormisync.dormitory_management.Repository.MaintenanceRequestRepository;
import com.dormisync.dormitory_management.Repository.RoomRepository;
import com.dormisync.dormitory_management.Repository.UserRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.List;

/**
 * Maintenance requests move PENDING -> IN_PROGRESS -> RESOLVED.
 * A request can be CANCELLED while it is PENDING or IN_PROGRESS.
 * RESOLVED and CANCELLED are final.
 */
@Service
public class MaintenanceRequestService {
    private final MaintenanceRequestRepository maintenanceRepository;
    private final UserRepository userRepository;
    private final RoomRepository roomRepository;
    private final LeaseRepository leaseRepository;

    public MaintenanceRequestService(
            MaintenanceRequestRepository maintenanceRepository,
            UserRepository userRepository,
            RoomRepository roomRepository,
            LeaseRepository leaseRepository) {

        this.maintenanceRepository = maintenanceRepository;
        this.userRepository = userRepository;
        this.roomRepository = roomRepository;
        this.leaseRepository = leaseRepository;
    }

    public List<MaintenanceRequest> getAllRequests() {
        return maintenanceRepository.findAll();
    }

    public MaintenanceRequest getRequestById(Long id) {
        return maintenanceRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND, "Maintenance request not found"));
    }

    public MaintenanceRequest createRequest(
            Long tenantId,
            Long roomId,
            String title,
            String description) {

        if (title == null || title.isBlank()) {
            throw badRequest("Please describe the problem in a few words");
        }
        if (description == null || description.isBlank()) {
            throw badRequest("Please add some details about the problem");
        }
        if (title.trim().length() > 255) {
            throw badRequest("The problem summary must be 255 characters or fewer");
        }
        if (description.trim().length() > 2000) {
            throw badRequest("Details must be 2000 characters or fewer");
        }

        User tenant = userRepository.findById(tenantId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Tenant not found"));

        Room room = roomRepository.findById(roomId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Room not found"));

        if (tenant.getRole() != UserRole.TENANT) {
            throw badRequest("Only tenants can submit maintenance requests");
        }

        // Tenants can only report problems in a room they currently lease.
        boolean leasesRoom = leaseRepository.findByTenantId(tenantId).stream()
                .anyMatch(l -> l.getRoom().getId().equals(roomId)
                        && (l.getStatus() == LeaseStatus.ACTIVE || l.getStatus() == LeaseStatus.PENDING));
        if (!leasesRoom) {
            throw badRequest("You can only report issues for a room you currently lease");
        }

        MaintenanceRequest request = new MaintenanceRequest();

        request.setTenant(tenant);
        request.setRoom(room);
        request.setTitle(title.trim());
        request.setDescription(description.trim());
        request.setCreatedAt(LocalDateTime.now());
        request.setStatus(MaintenanceStatus.PENDING);

        return maintenanceRepository.save(request);
    }

    /** Staff start working on it. */
    public MaintenanceRequest startRequest(Long id) {
        MaintenanceRequest request = getRequestById(id);

        if (request.getStatus() != MaintenanceStatus.PENDING) {
            throw badRequest("Only pending requests can be started");
        }

        request.setStatus(MaintenanceStatus.IN_PROGRESS);
        return maintenanceRepository.save(request);
    }

    /** The problem is fixed. */
    public MaintenanceRequest resolveRequest(Long id) {
        MaintenanceRequest request = getRequestById(id);

        if (request.getStatus() != MaintenanceStatus.PENDING
                && request.getStatus() != MaintenanceStatus.IN_PROGRESS) {
            throw badRequest("This request is already " + request.getStatus().name().toLowerCase());
        }

        request.setStatus(MaintenanceStatus.RESOLVED);
        request.setResolvedAt(LocalDateTime.now());
        return maintenanceRepository.save(request);
    }

    /** No longer needed (tenant withdrew it or staff closed it without fixing). */
    public MaintenanceRequest cancelRequest(Long id) {
        MaintenanceRequest request = getRequestById(id);

        if (request.getStatus() != MaintenanceStatus.PENDING
                && request.getStatus() != MaintenanceStatus.IN_PROGRESS) {
            throw badRequest("This request is already " + request.getStatus().name().toLowerCase());
        }

        request.setStatus(MaintenanceStatus.CANCELLED);
        return maintenanceRepository.save(request);
    }

    public List<MaintenanceRequest> getRequestsByTenant(Long tenantId) {
        return maintenanceRepository.findByTenantId(tenantId);
    }

    public List<MaintenanceRequest> getRequestsByStatus(MaintenanceStatus status) {
        return maintenanceRepository.findByStatus(status);
    }

    private static ResponseStatusException badRequest(String message) {
        return new ResponseStatusException(HttpStatus.BAD_REQUEST, message);
    }
}
