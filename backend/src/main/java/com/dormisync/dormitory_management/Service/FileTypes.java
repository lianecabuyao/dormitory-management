package com.dormisync.dormitory_management.Service;

import com.dormisync.dormitory_management.Exception.ApiErrors;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.io.InputStream;
import java.util.Arrays;
import java.util.Set;

/**
 * Recognises uploaded files by their first bytes (their "magic number"), not by
 * their name or the type the browser claims, so a renamed file can't sneak through.
 */
public final class FileTypes {
    public static final long MAX_BYTES = 5L * 1024 * 1024;

    public static final Set<String> IMAGES = Set.of("jpg", "png", "webp");
    public static final Set<String> IMAGES_AND_PDF = Set.of("jpg", "png", "webp", "pdf");

    private FileTypes() {
    }

    /**
     * Checks size and type and returns the extension to store the file under.
     * @param allowed  e.g. IMAGES or IMAGES_AND_PDF
     * @param allowedText shown to the user, e.g. "JPG, PNG or WebP images"
     */
    public static String check(MultipartFile file, Set<String> allowed, String allowedText) {
        if (file == null || file.isEmpty()) {
            throw ApiErrors.badRequest("The file is empty");
        }
        if (file.getSize() > MAX_BYTES) {
            throw ApiErrors.badRequest("Each file must be 5 MB or smaller");
        }

        byte[] head = new byte[12];
        int read;
        try (InputStream in = file.getInputStream()) {
            read = in.readNBytes(head, 0, head.length);
        } catch (IOException e) {
            throw ApiErrors.badRequest("Could not read the uploaded file");
        }

        String type = detect(head, read);
        if (type == null || !allowed.contains(type)) {
            throw ApiErrors.badRequest("Only " + allowedText + " are allowed");
        }
        return type;
    }

    public static String contentType(String extension) {
        return switch (extension) {
            case "jpg" -> "image/jpeg";
            case "png" -> "image/png";
            case "webp" -> "image/webp";
            case "pdf" -> "application/pdf";
            default -> "application/octet-stream";
        };
    }

    static String detect(byte[] b, int len) {
        if (len >= 3 && (b[0] & 0xFF) == 0xFF && (b[1] & 0xFF) == 0xD8 && (b[2] & 0xFF) == 0xFF) {
            return "jpg";
        }
        if (len >= 8 && Arrays.equals(Arrays.copyOf(b, 8),
                new byte[]{(byte) 0x89, 'P', 'N', 'G', '\r', '\n', 0x1A, '\n'})) {
            return "png";
        }
        if (len >= 12 && b[0] == 'R' && b[1] == 'I' && b[2] == 'F' && b[3] == 'F'
                && b[8] == 'W' && b[9] == 'E' && b[10] == 'B' && b[11] == 'P') {
            return "webp";
        }
        if (len >= 5 && b[0] == '%' && b[1] == 'P' && b[2] == 'D' && b[3] == 'F' && b[4] == '-') {
            return "pdf";
        }
        return null;
    }
}
