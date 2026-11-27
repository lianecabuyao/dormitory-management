package com.dormisync.dormitory_management.Controller;

import com.dormisync.dormitory_management.Entity.Bill;
import com.dormisync.dormitory_management.Enums.BillStatus;
import com.dormisync.dormitory_management.Enums.LeaseStatus;
import com.dormisync.dormitory_management.Enums.MaintenanceStatus;
import com.dormisync.dormitory_management.Enums.PaymentStatus;
import com.dormisync.dormitory_management.Enums.ReservationStatus;
import com.dormisync.dormitory_management.Repository.BillRepository;
import com.dormisync.dormitory_management.Repository.LeaseRepository;
import com.dormisync.dormitory_management.Repository.MaintenanceRequestRepository;
import com.dormisync.dormitory_management.Repository.PaymentRepository;
import com.dormisync.dormitory_management.Repository.ReservationRepository;
import com.dormisync.dormitory_management.Security.CurrentUser;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;

/** Small "needs attention" numbers shown as badges in the sidebar. */
@RestController
@RequestMapping("/api/counts")
public class CountsController {
    private final ReservationRepository reservationRepository;
    private final PaymentRepository paymentRepository;
    private final MaintenanceRequestRepository maintenanceRepository;
    private final BillRepository billRepository;
    private final LeaseRepository leaseRepository;
    private final CurrentUser currentUser;

    public CountsController(
            ReservationRepository reservationRepository,
            PaymentRepository paymentRepository,
            MaintenanceRequestRepository maintenanceRepository,
            BillRepository billRepository,
            LeaseRepository leaseRepository,
            CurrentUser currentUser) {

        this.reservationRepository = reservationRepository;
        this.paymentRepository = paymentRepository;
        this.maintenanceRepository = maintenanceRepository;
        this.billRepository = billRepository;
        this.leaseRepository = leaseRepository;
        this.currentUser = currentUser;
    }

    /** Things waiting for an admin or landlord. */
    @GetMapping("/staff")
    public Map<String, Long> staffCounts() {
        long leasesReadyForMoveIn = leaseRepository.findByStatus(LeaseStatus.PENDING).stream()
                .filter(lease -> {
                    List<Bill> bills = billRepository.findByLeaseIdOrderByMonthNumberAsc(lease.getId());
                    return !bills.isEmpty() && bills.get(0).getStatus() == BillStatus.PAID;
                })
                .count();

        return Map.of(
                "pendingReservations", (long) reservationRepository.findByStatus(ReservationStatus.PENDING).size(),
                "paymentsToConfirm", (long) paymentRepository.findByStatus(PaymentStatus.PENDING).size(),
                "newMaintenance", (long) maintenanceRepository.findByStatus(MaintenanceStatus.PENDING).size(),
                "overdueBills", billRepository.findAll().stream().filter(Bill::isOverdue).count(),
                "leasesReadyForMoveIn", leasesReadyForMoveIn
        );
    }

    /** Things waiting for a tenant. */
    @GetMapping("/tenant/{tenantId}")
    public Map<String, Long> tenantCounts(@PathVariable Long tenantId) {
        currentUser.requireSelfOrStaff(tenantId);
        LocalDate today = LocalDate.now();

        // Unpaid months that are due now or overdue, plus the first month of a lease that
        // hasn't started yet (paying it is what lets the tenant move in).
        long billsDue = billRepository.findByLeaseTenantIdOrderByDueDateAsc(tenantId).stream()
                .filter(b -> b.getStatus() == BillStatus.UNPAID)
                .filter(b -> !b.getDueDate().isAfter(today)
                        || (b.getMonthNumber() == 1 && b.getLease().getStatus() == LeaseStatus.PENDING))
                .count();

        return Map.of("billsDue", billsDue);
    }
}
