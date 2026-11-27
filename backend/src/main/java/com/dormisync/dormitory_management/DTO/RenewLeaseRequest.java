package com.dormisync.dormitory_management.DTO;

import java.time.LocalDate;

/** The lease's new (later) end date. */
public record RenewLeaseRequest(LocalDate endDate) {
}
