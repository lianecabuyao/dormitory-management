package com.dormisync.dormitory_management.Config;

import com.dormisync.dormitory_management.Service.LeaseService;
import com.dormisync.dormitory_management.Service.RoomOccupancyService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.annotation.EnableScheduling;
import org.springframework.scheduling.annotation.Scheduled;

/**
 * Expires leases whose end date has passed: every day at 00:05, and once when the
 * server starts (so nothing is missed while it was off). On startup it also
 * recounts every room's beds from the actual leases and reservations.
 */
@Configuration
@EnableScheduling
public class LeaseExpiryJob implements ApplicationRunner {
    private static final Logger log = LoggerFactory.getLogger(LeaseExpiryJob.class);

    private final LeaseService leaseService;
    private final RoomOccupancyService occupancyService;

    public LeaseExpiryJob(LeaseService leaseService, RoomOccupancyService occupancyService) {
        this.leaseService = leaseService;
        this.occupancyService = occupancyService;
    }

    @Override
    public void run(ApplicationArguments args) {
        expireLeases();
        int rooms = occupancyService.refreshAll();
        log.info("Recounted beds for {} room(s).", rooms);
    }

    @Scheduled(cron = "0 5 0 * * *")
    public void expireLeases() {
        int expired = leaseService.expireEndedLeases();
        if (expired > 0) {
            log.info("Expired {} lease(s) whose end date has passed.", expired);
        }
    }
}
