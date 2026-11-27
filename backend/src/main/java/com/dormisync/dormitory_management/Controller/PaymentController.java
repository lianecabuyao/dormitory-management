package com.dormisync.dormitory_management.Controller;

import com.dormisync.dormitory_management.DTO.PaymentRequest;
import com.dormisync.dormitory_management.Entity.Payment;
import com.dormisync.dormitory_management.Security.CurrentUser;
import com.dormisync.dormitory_management.Service.BillService;
import com.dormisync.dormitory_management.Service.LeaseService;
import com.dormisync.dormitory_management.Service.PaymentService;
import org.springframework.core.io.FileSystemResource;
import org.springframework.core.io.Resource;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;

/** Role rules are in SecurityConfig; here we check that tenants only pay and view their own bills. */
@RestController
@RequestMapping("/api/payments")
public class PaymentController {
    private final PaymentService paymentService;
    private final BillService billService;
    private final LeaseService leaseService;
    private final CurrentUser currentUser;

    public PaymentController(
            PaymentService paymentService,
            BillService billService,
            LeaseService leaseService,
            CurrentUser currentUser) {

        this.paymentService = paymentService;
        this.billService = billService;
        this.leaseService = leaseService;
        this.currentUser = currentUser;
    }

    @GetMapping
    public List<Payment> getAllPayments() {
        return paymentService.getAllPayments();
    }

    @GetMapping("/{id}")
    public Payment getPaymentById(@PathVariable Long id) {
        Payment payment = paymentService.getPaymentById(id);
        currentUser.requireSelfOrStaff(payment.getTenant().getId());
        return payment;
    }

    /**
     * Tenants pay their own bills only. Sent as multipart form data so a receipt
     * ("proof") can be attached; it is required for every method except Cash.
     */
    @PostMapping(consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public Payment createPaymentWithProof(
            @RequestParam Long billId,
            @RequestParam String paymentMethod,
            @RequestParam(required = false) String referenceNumber,
            @RequestPart(name = "proof", required = false) MultipartFile proof) {

        currentUser.requireSelf(billService.getBillById(billId).getLease().getTenant().getId());
        return paymentService.createPayment(billId, paymentMethod, referenceNumber, proof);
    }

    /** JSON version without a file (cash payments). */
    @PostMapping(consumes = MediaType.APPLICATION_JSON_VALUE)
    public Payment createPayment(@RequestBody PaymentRequest request) {
        if (request.getBillId() != null) {
            currentUser.requireSelf(billService.getBillById(request.getBillId()).getLease().getTenant().getId());
        }
        return paymentService.createPayment(
                request.getBillId(),
                request.getPaymentMethod(),
                request.getReferenceNumber(),
                null);
    }

    /** The receipt the tenant attached. Only that tenant and staff can open it. */
    @GetMapping("/{id}/proof")
    public ResponseEntity<Resource> getProof(@PathVariable Long id) {
        currentUser.requireSelfOrStaff(paymentService.getPaymentById(id).getTenant().getId());
        PaymentService.ProofFile proof = paymentService.getProof(id);

        return ResponseEntity.ok()
                .contentType(MediaType.parseMediaType(proof.contentType()))
                .header(HttpHeaders.CONTENT_DISPOSITION, "inline; filename=\"payment-" + id + "-proof\"")
                .header(HttpHeaders.CACHE_CONTROL, "private, no-store")
                .body(new FileSystemResource(proof.path()));
    }

    @PutMapping("/{id}/confirm")
    public Payment confirmPayment(@PathVariable Long id) {
        return paymentService.confirmPayment(id);
    }

    @PutMapping("/{id}/fail")
    public Payment markPaymentFailed(@PathVariable Long id) {
        return paymentService.markPaymentFailed(id);
    }

    @GetMapping("/tenant/{tenantId}")
    public List<Payment> getPaymentsByTenant(@PathVariable Long tenantId) {
        currentUser.requireSelfOrStaff(tenantId);
        return paymentService.getPaymentsByTenant(tenantId);
    }

    @GetMapping("/lease/{leaseId}")
    public List<Payment> getPaymentsByLease(@PathVariable Long leaseId) {
        currentUser.requireSelfOrStaff(leaseService.getLeaseById(leaseId).getTenant().getId());
        return paymentService.getPaymentsByLease(leaseId);
    }
}
