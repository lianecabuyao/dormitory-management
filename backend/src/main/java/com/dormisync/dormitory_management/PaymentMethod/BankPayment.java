package com.dormisync.dormitory_management.PaymentMethod;

/** Strategy for bank transfers and card payments: a receipt photo or PDF is required. */
public class BankPayment implements PaymentMethodStrategy {
    private final String name;

    public BankPayment(String name) {
        this.name = name;
    }

    @Override
    public String getName() {
        return name;
    }

    @Override
    public boolean requiresProof() {
        return true;
    }

    @Override
    public String missingProofMessage() {
        return "Please attach a photo or PDF of your " + name.toLowerCase() + " receipt as proof of payment";
    }
}
