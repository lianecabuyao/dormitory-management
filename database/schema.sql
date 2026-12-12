-- DormiSync - Dormitory / Boarding House Management System
-- Database schema (MySQL 8.x)
--
-- The backend creates and updates these tables automatically on startup
-- (spring.jpa.hibernate.ddl-auto=update), so running this script is optional.
-- It documents the structure and can be used to set up the database by hand.
--
-- Usage (MySQL Workbench or the mysql client):
--   1. Run this whole file.
--   2. Start the backend. It creates the first admin account
--      (admin@dormisync.local / admin123) on its first start.

CREATE DATABASE IF NOT EXISTS dormitory_management;
USE dormitory_management;

SET FOREIGN_KEY_CHECKS = 0;

CREATE TABLE IF NOT EXISTS `bills` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `amount` decimal(10,2) NOT NULL,
  `due_date` date NOT NULL,
  `month_number` int NOT NULL,
  `period_end` date NOT NULL,
  `period_start` date NOT NULL,
  `status` enum('CANCELLED','PAID','PENDING','UNPAID') NOT NULL,
  `lease_id` bigint NOT NULL,
  PRIMARY KEY (`id`),
  KEY `FK8eia8l6coc3fm4kxf89ecsxey` (`lease_id`),
  CONSTRAINT `FK8eia8l6coc3fm4kxf89ecsxey` FOREIGN KEY (`lease_id`) REFERENCES `leases` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS `leases` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `end_date` date DEFAULT NULL,
  `monthly_rent` decimal(10,2) NOT NULL,
  `start_date` date NOT NULL,
  `status` enum('ACTIVE','EXPIRED','PENDING','TERMINATED') NOT NULL,
  `reservation_id` bigint DEFAULT NULL,
  `room_id` bigint NOT NULL,
  `tenant_id` bigint NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `UKrd6ne4v4n2bukva2tq1nat372` (`reservation_id`),
  KEY `FKb2iq509hrscwxa4rs49v6ur2e` (`room_id`),
  KEY `FKav05it7yfl61ftnwgga1xjdv3` (`tenant_id`),
  CONSTRAINT `FK9e2tngxavnwmig9di0wfncn8` FOREIGN KEY (`reservation_id`) REFERENCES `reservations` (`id`),
  CONSTRAINT `FKav05it7yfl61ftnwgga1xjdv3` FOREIGN KEY (`tenant_id`) REFERENCES `users` (`id`),
  CONSTRAINT `FKb2iq509hrscwxa4rs49v6ur2e` FOREIGN KEY (`room_id`) REFERENCES `rooms` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS `maintenance_requests` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `created_at` datetime(6) NOT NULL,
  `description` varchar(2000) NOT NULL,
  `resolved_at` datetime(6) DEFAULT NULL,
  `status` enum('CANCELLED','IN_PROGRESS','PENDING','RESOLVED') NOT NULL,
  `title` varchar(255) NOT NULL,
  `room_id` bigint NOT NULL,
  `tenant_id` bigint NOT NULL,
  PRIMARY KEY (`id`),
  KEY `FKcndie7sbh4o14jhu4yvro53jy` (`room_id`),
  KEY `FKm1h380tkvba23mb1lfpb404t0` (`tenant_id`),
  CONSTRAINT `FKcndie7sbh4o14jhu4yvro53jy` FOREIGN KEY (`room_id`) REFERENCES `rooms` (`id`),
  CONSTRAINT `FKm1h380tkvba23mb1lfpb404t0` FOREIGN KEY (`tenant_id`) REFERENCES `users` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS `payments` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `amount` decimal(10,2) NOT NULL,
  `payment_date` datetime(6) DEFAULT NULL,
  `payment_method` varchar(255) DEFAULT NULL,
  `proof_content_type` varchar(255) DEFAULT NULL,
  `proof_file_name` varchar(255) DEFAULT NULL,
  `reference_number` varchar(255) DEFAULT NULL,
  `status` enum('FAILED','PAID','PENDING','REFUNDED') NOT NULL,
  `bill_id` bigint DEFAULT NULL,
  `lease_id` bigint NOT NULL,
  `tenant_id` bigint NOT NULL,
  `submitted_at` datetime(6) DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `FK9565r6579khpdjxnyla0l2ycd` (`bill_id`),
  KEY `FKl5j0lkn1y3yu1s31bq3g081a3` (`lease_id`),
  KEY `FK79d7r5jr8vll02xg5c6eih89s` (`tenant_id`),
  CONSTRAINT `FK79d7r5jr8vll02xg5c6eih89s` FOREIGN KEY (`tenant_id`) REFERENCES `users` (`id`),
  CONSTRAINT `FK9565r6579khpdjxnyla0l2ycd` FOREIGN KEY (`bill_id`) REFERENCES `bills` (`id`),
  CONSTRAINT `FKl5j0lkn1y3yu1s31bq3g081a3` FOREIGN KEY (`lease_id`) REFERENCES `leases` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS `reservations` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `remarks` varchar(255) DEFAULT NULL,
  `reservation_date` datetime(6) NOT NULL,
  `status` enum('APPROVED','CANCELLED','PENDING','REJECTED') NOT NULL,
  `room_id` bigint NOT NULL,
  `tenant_id` bigint NOT NULL,
  PRIMARY KEY (`id`),
  KEY `FKljt6q1tp205b0h26eiegc5mx6` (`room_id`),
  KEY `FK3lpo69mmiunkiq5k5bp84r0so` (`tenant_id`),
  CONSTRAINT `FK3lpo69mmiunkiq5k5bp84r0so` FOREIGN KEY (`tenant_id`) REFERENCES `users` (`id`),
  CONSTRAINT `FKljt6q1tp205b0h26eiegc5mx6` FOREIGN KEY (`room_id`) REFERENCES `rooms` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS `room_photos` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `cover` bit(1) NOT NULL,
  `file_name` varchar(255) NOT NULL,
  `uploaded_at` datetime(6) NOT NULL,
  `room_id` bigint NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `UK5q5fj8jadixbyyrdbm8krectt` (`file_name`),
  KEY `FKisb559l4g3jn4j39jwha0fu1f` (`room_id`),
  CONSTRAINT `FKisb559l4g3jn4j39jwha0fu1f` FOREIGN KEY (`room_id`) REFERENCES `rooms` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS `rooms` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `capacity` int NOT NULL,
  `cover_photo_url` varchar(255) DEFAULT NULL,
  `current_occupants` int NOT NULL,
  `held_beds` int DEFAULT NULL,
  `monthly_rate` decimal(10,2) NOT NULL,
  `room_number` varchar(255) NOT NULL,
  `status` enum('AVAILABLE','MAINTENANCE','OCCUPIED','RESERVED') NOT NULL,
  `type` varchar(255) NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `UK7ljglxlj90ln3lbas4kl983m2` (`room_number`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS `users` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `contact_number` varchar(255) DEFAULT NULL,
  `email` varchar(255) NOT NULL,
  `first_name` varchar(255) NOT NULL,
  `last_name` varchar(255) NOT NULL,
  `password` varchar(255) NOT NULL,
  `role` enum('ADMIN','LANDLORD','TENANT') NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `UK6dotkott2kjsp8vw4d0m25fb7` (`email`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

SET FOREIGN_KEY_CHECKS = 1;
