package com.dormisync.dormitory_management.Controller;

import com.dormisync.dormitory_management.DTO.LeaseRequest;
import com.dormisync.dormitory_management.DTO.RenewLeaseRequest;
import com.dormisync.dormitory_management.Entity.Lease;
import com.dormisync.dormitory_management.Security.CurrentUser;
import com.dormisync.dormitory_management.Service.LeaseService;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/** Role rules are in SecurityConfig; here we check that tenants only read their own leases. */
@RestController
@RequestMapping("/api/lease")
public class LeaseController {
    private final LeaseService leaseService;
    private final CurrentUser currentUser;

    public LeaseController(LeaseService leaseService, CurrentUser currentUser) {
        this.leaseService = leaseService;
        this.currentUser = currentUser;
    }

    @GetMapping
    public List<Lease> getAllLeases() {
        return leaseService.getAllLeases();
    }

    @GetMapping("/{id}")
    public Lease getLeaseById(@PathVariable Long id) {
        Lease lease = leaseService.getLeaseById(id);
        currentUser.requireSelfOrStaff(lease.getTenant().getId());
        return lease;
    }

    @PostMapping
    public Lease createLease(@RequestBody LeaseRequest request) {
        return leaseService.createLease(
                request.getReservationId(),
                request.getStartDate(),
                request.getEndDate());
    }

    @PutMapping("/{id}/activate")
    public Lease activateLease(@PathVariable Long id) {
        return leaseService.activateLease(id);
    }

    @PutMapping("/{id}/terminate")
    public Lease terminateLease(@PathVariable Long id) {
        return leaseService.terminateLease(id);
    }

    /** Extends an active lease; body: {"endDate": "2027-11-12"}. Adds the extra monthly bills. */
    @PutMapping("/{id}/renew")
    public Lease renewLease(@PathVariable Long id, @RequestBody RenewLeaseRequest request) {
        return leaseService.renewLease(id, request.endDate());
    }

    @GetMapping("/tenant/{tenantId}")
    public List<Lease> getLeasesByTenant(@PathVariable Long tenantId) {
        currentUser.requireSelfOrStaff(tenantId);
        return leaseService.getLeasesByTenant(tenantId);
    }
}
