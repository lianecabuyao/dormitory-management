package com.dormisync.dormitory_management.Controller;

import com.dormisync.dormitory_management.DTO.MaintenanceRequestDTO;
import com.dormisync.dormitory_management.Entity.MaintenanceRequest;
import com.dormisync.dormitory_management.Enums.MaintenanceStatus;
import com.dormisync.dormitory_management.Security.CurrentUser;
import com.dormisync.dormitory_management.Service.MaintenanceRequestService;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/** Role rules are in SecurityConfig; here we check that tenants only touch their own requests. */
@RestController
@RequestMapping("/api/maintenance")
public class MaintenanceRequestController {
    private final MaintenanceRequestService maintenanceService;
    private final CurrentUser currentUser;

    public MaintenanceRequestController(MaintenanceRequestService maintenanceService, CurrentUser currentUser) {
        this.maintenanceService = maintenanceService;
        this.currentUser = currentUser;
    }

    @GetMapping
    public List<MaintenanceRequest> getAllRequests() {
        return maintenanceService.getAllRequests();
    }

    @GetMapping("/{id}")
    public MaintenanceRequest getRequestById(@PathVariable Long id) {
        MaintenanceRequest request = maintenanceService.getRequestById(id);
        currentUser.requireSelfOrStaff(request.getTenant().getId());
        return request;
    }

    /** Tenants report issues in their own name only. */
    @PostMapping
    public MaintenanceRequest createRequest(@RequestBody MaintenanceRequestDTO request) {
        currentUser.requireSelf(request.getTenantId());
        return maintenanceService.createRequest(
                request.getTenantId(),
                request.getRoomId(),
                request.getTitle(),
                request.getDescription());
    }

    @PutMapping("/{id}/start")
    public MaintenanceRequest startRequest(@PathVariable Long id) {
        return maintenanceService.startRequest(id);
    }

    @PutMapping("/{id}/resolve")
    public MaintenanceRequest resolveRequest(@PathVariable Long id) {
        return maintenanceService.resolveRequest(id);
    }

    /** The tenant who reported it, or staff. */
    @PutMapping("/{id}/cancel")
    public MaintenanceRequest cancelRequest(@PathVariable Long id) {
        currentUser.requireSelfOrStaff(maintenanceService.getRequestById(id).getTenant().getId());
        return maintenanceService.cancelRequest(id);
    }

    @GetMapping("/tenant/{tenantId}")
    public List<MaintenanceRequest> getByTenant(@PathVariable Long tenantId) {
        currentUser.requireSelfOrStaff(tenantId);
        return maintenanceService.getRequestsByTenant(tenantId);
    }

    @GetMapping("/status/{status}")
    public List<MaintenanceRequest> getByStatus(@PathVariable MaintenanceStatus status) {
        return maintenanceService.getRequestsByStatus(status);
    }
}
