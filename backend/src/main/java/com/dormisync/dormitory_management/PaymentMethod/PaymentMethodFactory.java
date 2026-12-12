package com.dormisync.dormitory_management.PaymentMethod;

import com.dormisync.dormitory_management.Exception.ApiErrors;

/**
 * DESIGN PATTERN: Factory
 *
 * Turns the payment method text sent by the frontend ("GCash", "Cash", ...)
 * into the matching Strategy object. PaymentService asks the factory for a
 * strategy and never needs to know which concrete class it gets back.
 */
public final class PaymentMethodFactory {

    private PaymentMethodFactory() {
    }

    public static PaymentMethodStrategy create(String method) {
        if (method == null || method.isBlank()) {
            throw ApiErrors.badRequest("Payment method is required");
        }

        return switch (method.trim().toLowerCase()) {
            case "cash" -> new CashPayment();
            case "gcash" -> new EWalletPayment("GCash");
            case "maya" -> new EWalletPayment("Maya");
            case "bank transfer" -> new BankPayment("Bank transfer");
            case "card" -> new BankPayment("Card");
            default -> throw ApiErrors.badRequest("Unsupported payment method: " + method.trim());
        };
    }
}
