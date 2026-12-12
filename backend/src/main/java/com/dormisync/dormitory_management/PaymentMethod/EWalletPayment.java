package com.dormisync.dormitory_management.PaymentMethod;

/** Strategy for e-wallets (GCash, Maya): a screenshot of the transfer is required. */
public class EWalletPayment implements PaymentMethodStrategy {
    private final String name;

    public EWalletPayment(String name) {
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
        return "Please attach a screenshot of your " + name + " transfer as proof of payment";
    }
}
