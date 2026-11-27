package com.dormisync.dormitory_management.Controller;

import com.dormisync.dormitory_management.Entity.Bill;
import com.dormisync.dormitory_management.Security.CurrentUser;
import com.dormisync.dormitory_management.Service.LeaseService;
import com.dormisync.dormitory_management.Service.BillService;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/** Monthly rent bills. They are created automatically with each lease. */
@RestController
@RequestMapping("/api/bills")
public class BillController {
    private final BillService billService;
    private final LeaseService leaseService;
    private final CurrentUser currentUser;

    public BillController(BillService billService, LeaseService leaseService, CurrentUser currentUser) {
        this.billService = billService;
        this.leaseService = leaseService;
        this.currentUser = currentUser;
    }

    @GetMapping
    public List<Bill> getAllBills() {
        return billService.getAllBills();
    }

    @GetMapping("/{id}")
    public Bill getBillById(@PathVariable Long id) {
        Bill bill = billService.getBillById(id);
        currentUser.requireSelfOrStaff(bill.getLease().getTenant().getId());
        return bill;
    }

    @GetMapping("/lease/{leaseId}")
    public List<Bill> getBillsByLease(@PathVariable Long leaseId) {
        currentUser.requireSelfOrStaff(leaseService.getLeaseById(leaseId).getTenant().getId());
        return billService.getBillsByLease(leaseId);
    }

    @GetMapping("/tenant/{tenantId}")
    public List<Bill> getBillsByTenant(@PathVariable Long tenantId) {
        currentUser.requireSelfOrStaff(tenantId);
        return billService.getBillsByTenant(tenantId);
    }
}
