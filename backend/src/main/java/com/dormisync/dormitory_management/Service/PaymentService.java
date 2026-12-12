package com.dormisync.dormitory_management.Service;

import com.dormisync.dormitory_management.Entity.Bill;
import com.dormisync.dormitory_management.Entity.Payment;
import com.dormisync.dormitory_management.Enums.BillStatus;
import com.dormisync.dormitory_management.Enums.PaymentStatus;
import com.dormisync.dormitory_management.PaymentMethod.PaymentMethodFactory;
import com.dormisync.dormitory_management.PaymentMethod.PaymentMethodStrategy;
import com.dormisync.dormitory_management.Repository.BillRepository;
import com.dormisync.dormitory_management.Repository.PaymentRepository;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

import java.io.IOException;
import java.io.InputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

@Service
public class PaymentService {
    private final PaymentRepository paymentRepository;
    private final BillRepository billRepository;
    private final BillService billService;
    /** Receipts are private: this folder is NOT served under /uploads (see UploadsConfig). */
    private final Path proofsDir;

    public PaymentService(
            PaymentRepository paymentRepository,
            BillRepository billRepository,
            BillService billService,
            @Value("${app.uploads.dir:uploads}") String uploadsDir) {

        this.paymentRepository = paymentRepository;
        this.billRepository = billRepository;
        this.billService = billService;
        this.proofsDir = Paths.get(uploadsDir).toAbsolutePath().normalize().resolve("payment-proofs");
    }

    public List<Payment> getAllPayments() {
        return paymentRepository.findAll();
    }

    public Payment getPaymentById(Long id) {
        return paymentRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Payment not found"));
    }

    /** The tenant pays one monthly bill. The bill waits as PENDING until staff confirm. */
    @Transactional
    public Payment createPayment(
            Long billId,
            String paymentMethod,
            String referenceNumber,
            MultipartFile proof) {

        if (billId == null) {
            throw badRequest("Choose which month you are paying for");
        }
        // Factory + Strategy: get the rules for the chosen payment method (see PaymentMethod package).
        PaymentMethodStrategy method = PaymentMethodFactory.create(paymentMethod);

        Bill bill = billService.getBillById(billId);

        switch (bill.getStatus()) {
            case PENDING -> throw badRequest("This month already has a payment waiting for confirmation");
            case PAID -> throw badRequest("This month is already paid");
            case CANCELLED -> throw badRequest("This bill was cancelled and no longer needs payment");
            case UNPAID -> { }
        }

        // Each payment method decides whether a receipt is required.
        boolean hasProof = proof != null && !proof.isEmpty();
        if (method.requiresProof() && !hasProof) {
            throw badRequest(method.missingProofMessage());
        }
        String proofType = hasProof
                ? FileTypes.check(proof, FileTypes.IMAGES_AND_PDF, "JPG, PNG or WebP images and PDF files")
                : null;

        Payment payment = new Payment();
        payment.setBill(bill);
        payment.setLease(bill.getLease());
        payment.setTenant(bill.getLease().getTenant());
        payment.setAmount(bill.getAmount());
        payment.setPaymentMethod(method.getName());
        payment.setReferenceNumber(
                referenceNumber == null || referenceNumber.isBlank() ? null : referenceNumber.trim());
        payment.setStatus(PaymentStatus.PENDING);

        if (hasProof) {
            payment.setProofFileName(storeProof(proof, proofType));
            payment.setProofContentType(FileTypes.contentType(proofType));
        }

        bill.setStatus(BillStatus.PENDING);
        billRepository.save(bill);

        return paymentRepository.save(payment);
    }

    /** Staff saw the money arrive: the payment and its bill become PAID. */
    @Transactional
    public Payment confirmPayment(Long id) {
        Payment payment = getPendingPayment(id);

        payment.setStatus(PaymentStatus.PAID);
        payment.setPaymentDate(LocalDateTime.now());

        Bill bill = payment.getBill();
        if (bill != null) {
            bill.setStatus(BillStatus.PAID);
            billRepository.save(bill);
        }

        return paymentRepository.save(payment);
    }

    /** The money never arrived: the payment fails and the month is UNPAID again. */
    @Transactional
    public Payment markPaymentFailed(Long id) {
        Payment payment = getPendingPayment(id);

        payment.setStatus(PaymentStatus.FAILED);

        Bill bill = payment.getBill();
        if (bill != null && bill.getStatus() == BillStatus.PENDING) {
            bill.setStatus(BillStatus.UNPAID);
            billRepository.save(bill);
        }

        return paymentRepository.save(payment);
    }

    /** The stored receipt of a payment. */
    public ProofFile getProof(Long paymentId) {
        Payment payment = getPaymentById(paymentId);
        if (payment.getProofFileName() == null) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "No proof of payment was attached");
        }
        Path file = proofsDir.resolve(payment.getProofFileName()).normalize();
        if (!file.startsWith(proofsDir) || !Files.isReadable(file)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "The proof file is missing on the server");
        }
        return new ProofFile(file, payment.getProofContentType());
    }

    public record ProofFile(Path path, String contentType) {
    }

    /** Saves the file under a random name; removes it again if the payment isn't saved. */
    private String storeProof(MultipartFile proof, String extension) {
        String fileName = UUID.randomUUID() + "." + extension;
        Path target = proofsDir.resolve(fileName);
        try {
            Files.createDirectories(proofsDir);
            try (InputStream in = proof.getInputStream()) {
                Files.copy(in, target);
            }
        } catch (IOException e) {
            throw new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR, "Could not save the proof of payment");
        }

        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override
                public void afterCompletion(int status) {
                    if (status != STATUS_COMMITTED) {
                        try {
                            Files.deleteIfExists(target);
                        } catch (IOException ignored) {
                            // best effort
                        }
                    }
                }
            });
        }
        return fileName;
    }

    public List<Payment> getPaymentsByTenant(Long tenantId) {
        return paymentRepository.findByTenantId(tenantId);
    }

    public List<Payment> getPaymentsByLease(Long leaseId) {
        return paymentRepository.findByLeaseId(leaseId);
    }

    private Payment getPendingPayment(Long id) {
        Payment payment = getPaymentById(id);
        if (payment.getStatus() != PaymentStatus.PENDING) {
            throw badRequest("Only pending payments can be confirmed or marked as failed");
        }
        return payment;
    }

    private static ResponseStatusException badRequest(String message) {
        return new ResponseStatusException(HttpStatus.BAD_REQUEST, message);
    }
}
