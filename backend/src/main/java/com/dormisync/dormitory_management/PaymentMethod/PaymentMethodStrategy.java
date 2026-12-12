package com.dormisync.dormitory_management.PaymentMethod;

/**
 * DESIGN PATTERN: Strategy
 *
 * Each way of paying rent (cash, e-wallet, bank/card) has its own rules.
 * Instead of writing "if (method.equals("Cash")) ... else ..." inside PaymentService,
 * every method is its own class that implements this interface.
 * PaymentService only talks to this interface, so adding a new method
 * means adding one new class, without changing PaymentService.
 */
public interface PaymentMethodStrategy {

    /** The name saved on the payment, e.g. "GCash". */
    String getName();

    /** Whether the tenant must upload a receipt/screenshot for this method. */
    boolean requiresProof();

    /** Message shown when proof is required but missing. */
    String missingProofMessage();
}
