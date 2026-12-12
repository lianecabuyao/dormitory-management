package com.dormisync.dormitory_management.Enums;

/**
 * DESIGN PATTERN: State
 *
 * Each status knows which statuses it is allowed to move to:
 *   PENDING  -> APPROVED, REJECTED or CANCELLED
 *   APPROVED -> CANCELLED
 *   REJECTED and CANCELLED are final.
 * ReservationService asks the current status (canChangeTo) instead of
 * repeating "if status != PENDING && status != ..." checks.
 */
public enum ReservationStatus {
    PENDING {
        @Override
        public boolean canChangeTo(ReservationStatus next) {
            return next == APPROVED || next == REJECTED || next == CANCELLED;
        }
    },
    APPROVED {
        @Override
        public boolean canChangeTo(ReservationStatus next) {
            return next == CANCELLED;
        }
    },
    REJECTED,
    CANCELLED;

    /** Final statuses (REJECTED, CANCELLED) can't change to anything. */
    public boolean canChangeTo(ReservationStatus next) {
        return false;
    }
}
