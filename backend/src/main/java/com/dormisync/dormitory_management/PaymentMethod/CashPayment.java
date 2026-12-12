package com.dormisync.dormitory_management.PaymentMethod;

/** Strategy for cash: paid in person, so no receipt upload is needed. */
public class CashPayment implements PaymentMethodStrategy {

    @Override
    public String getName() {
        return "Cash";
    }

    @Override
    public boolean requiresProof() {
        return false;
    }

    @Override
    public String missingProofMessage() {
        return null;
    }
}
