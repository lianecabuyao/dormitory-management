package com.dormisync.dormitory_management.Exception;

import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

/** Shortcuts for errors that reach the frontend with the right HTTP status and a readable message. */
public final class ApiErrors {
    private ApiErrors() {
    }

    /** 400: the request breaks a rule, e.g. "Room is already full". */
    public static ResponseStatusException badRequest(String message) {
        return new ResponseStatusException(HttpStatus.BAD_REQUEST, message);
    }

    /** 403: signed in, but not allowed to do this. */
    public static ResponseStatusException forbidden(String message) {
        return new ResponseStatusException(HttpStatus.FORBIDDEN, message);
    }

    /** 404: the record doesn't exist. */
    public static ResponseStatusException notFound(String message) {
        return new ResponseStatusException(HttpStatus.NOT_FOUND, message);
    }

    /** 409: clashes with existing data, e.g. "Email already exists". */
    public static ResponseStatusException conflict(String message) {
        return new ResponseStatusException(HttpStatus.CONFLICT, message);
    }
}
