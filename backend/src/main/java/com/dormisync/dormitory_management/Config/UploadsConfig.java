package com.dormisync.dormitory_management.Config;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.servlet.config.annotation.ResourceHandlerRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

import java.nio.file.Paths;

/**
 * Serves room photos publicly: GET /uploads/rooms/abc.jpg -> {app.uploads.dir}/rooms/abc.jpg.
 * Only the rooms folder is exposed. Payment proofs (uploads/payment-proofs) are private and
 * are downloaded through GET /api/payments/{id}/proof, which checks who is asking.
 */
@Configuration
public class UploadsConfig implements WebMvcConfigurer {
    private final String roomPhotosLocation;

    public UploadsConfig(@Value("${app.uploads.dir:uploads}") String uploadsDir) {
        String location = Paths.get(uploadsDir, "rooms").toAbsolutePath().normalize().toUri().toString();
        this.roomPhotosLocation = location.endsWith("/") ? location : location + "/";
    }

    @Override
    public void addResourceHandlers(ResourceHandlerRegistry registry) {
        registry.addResourceHandler("/uploads/rooms/**").addResourceLocations(roomPhotosLocation);
    }
}
