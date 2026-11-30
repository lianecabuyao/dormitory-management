package com.dormisync.dormitory_management.Entity;

import com.dormisync.dormitory_management.Enums.PaymentStatus;
import com.fasterxml.jackson.annotation.JsonIgnore;
import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import jakarta.persistence.*;

import java.math.BigDecimal;
import java.time.LocalDateTime;

@Entity
@Table(name = "payments")
public class Payment {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne
    @JoinColumn(name = "lease_id", nullable = false)
    private Lease lease;

    /**
     * Receipt screenshot/photo/PDF the tenant attached, stored privately in
     * uploads/payment-proofs and downloaded through GET /api/payments/{id}/proof.
     */
    @JsonIgnore
    private String proofFileName;

    @JsonIgnore
    private String proofContentType;

    /** Sent to the frontend as "hasProof". */
    public boolean isHasProof() {
        return proofFileName != null;
    }

    public String getProofFileName() {
        return proofFileName;
    }

    public void setProofFileName(String proofFileName) {
        this.proofFileName = proofFileName;
    }

    public String getProofContentType() {
        return proofContentType;
    }

    public void setProofContentType(String proofContentType) {
        this.proofContentType = proofContentType;
    }

    /** The month this payment is for. Null only for payments made before billing existed. */
    @ManyToOne
    @JoinColumn(name = "bill_id")
    @JsonIgnoreProperties("lease")
    private Bill bill;

    @ManyToOne
    @JoinColumn(name = "tenant_id", nullable = false)
    private User tenant;

    @Column(nullable = false, precision = 10, scale = 2)
    private BigDecimal amount;

    /** When staff confirmed the payment (null until then). */
    private LocalDateTime paymentDate;

    /** When the tenant submitted the payment. Null for payments made before this was recorded. */
    private LocalDateTime submittedAt;

    public LocalDateTime getSubmittedAt() {
        return submittedAt;
    }

    private String paymentMethod;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private PaymentStatus status = PaymentStatus.PENDING;

    private String referenceNumber;

    public Payment() {
    }

    @PrePersist
    public void prePersist() {

        if (status == null) {
            status = PaymentStatus.PENDING;
        }
        if (submittedAt == null) {
            submittedAt = LocalDateTime.now();
        }
    }

    public Long getId() {
        return id;
    }

    public Lease getLease() {
        return lease;
    }

    public void setLease(Lease lease) {
        this.lease = lease;
    }

    public Bill getBill() {
        return bill;
    }

    public void setBill(Bill bill) {
        this.bill = bill;
    }

    public User getTenant() {
        return tenant;
    }

    public void setTenant(User tenant) {
        this.tenant = tenant;
    }

    public BigDecimal getAmount() {
        return amount;
    }

    public void setAmount(BigDecimal amount) {
        this.amount = amount;
    }

    public LocalDateTime getPaymentDate() {
        return paymentDate;
    }

    public void setPaymentDate(LocalDateTime paymentDate) {
        this.paymentDate = paymentDate;
    }

    public String getPaymentMethod() {
        return paymentMethod;
    }

    public void setPaymentMethod(String paymentMethod) {
        this.paymentMethod = paymentMethod;
    }

    public PaymentStatus getStatus() {
        return status;
    }

    public void setStatus(PaymentStatus status) {
        this.status = status;
    }

    public String getReferenceNumber() {
        return referenceNumber;
    }

    public void setReferenceNumber(String referenceNumber) {
        this.referenceNumber = referenceNumber;
    }
}
