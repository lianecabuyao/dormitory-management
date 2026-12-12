package com.dormisync.dormitory_management.Enums;

/**
 * DESIGN PATTERN: State
 *
 * Each status knows which statuses it is allowed to move to:
 *   PENDING     -> IN_PROGRESS, RESOLVED or CANCELLED
 *   IN_PROGRESS -> RESOLVED or CANCELLED
 *   RESOLVED and CANCELLED are final.
 * MaintenanceRequestService asks the current status (canChangeTo) instead of
 * repeating "if status != PENDING && status != ..." checks.
 */
public enum MaintenanceStatus {
    PENDING {
        @Override
        public boolean canChangeTo(MaintenanceStatus next) {
            return next == IN_PROGRESS || next == RESOLVED || next == CANCELLED;
        }
    },
    IN_PROGRESS {
        @Override
        public boolean canChangeTo(MaintenanceStatus next) {
            return next == RESOLVED || next == CANCELLED;
        }
    },
    RESOLVED,
    CANCELLED;

    /** Final statuses (RESOLVED, CANCELLED) can't change to anything. */
    public boolean canChangeTo(MaintenanceStatus next) {
        return false;
    }
}
