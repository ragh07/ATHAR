CREATE TABLE `athar_activities` (
	`id` int AUTO_INCREMENT NOT NULL,
	`reportId` varchar(64),
	`action` varchar(100) NOT NULL,
	`note` text,
	`actor` varchar(160) NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `athar_activities_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `athar_alerts` (
	`id` int AUTO_INCREMENT NOT NULL,
	`type` varchar(50) NOT NULL,
	`title` varchar(300) NOT NULL,
	`parkId` varchar(32),
	`reportId` varchar(64),
	`read` boolean NOT NULL DEFAULT false,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `athar_alerts_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `athar_drafts` (
	`id` varchar(64) NOT NULL,
	`imageKey` varchar(255) NOT NULL,
	`imageHash` varchar(16) NOT NULL,
	`analysis` json NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`expiresAt` timestamp NOT NULL,
	`consumedAt` timestamp,
	CONSTRAINT `athar_drafts_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `athar_parks` (
	`id` varchar(32) NOT NULL,
	`nameAr` varchar(160) NOT NULL,
	`nameEn` varchar(160) NOT NULL,
	`lat` double,
	`lng` double,
	`source` varchar(500) NOT NULL,
	`image` varchar(500),
	CONSTRAINT `athar_parks_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `athar_rate_limits` (
	`id` varchar(100) NOT NULL,
	`count` int NOT NULL DEFAULT 0,
	`expiresAt` timestamp NOT NULL,
	CONSTRAINT `athar_rate_limits_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `athar_reports` (
	`id` varchar(64) NOT NULL,
	`reference` varchar(64) NOT NULL,
	`draftId` varchar(64) NOT NULL,
	`parkId` varchar(32) NOT NULL,
	`zone` varchar(100) NOT NULL,
	`note` text NOT NULL,
	`category` enum('waste','vegetation','erosion','fire','none') NOT NULL,
	`severity` enum('high','medium','low') NOT NULL,
	`status` enum('new','review','accepted','processing','resolved','rejected') NOT NULL DEFAULT 'new',
	`analysis` json NOT NULL,
	`imageKey` varchar(255) NOT NULL,
	`afterImageKey` varchar(255),
	`imageHash` varchar(16) NOT NULL,
	`priority` double NOT NULL DEFAULT 0,
	`duplicateCount` int NOT NULL DEFAULT 0,
	`parentId` varchar(64),
	`assignedTo` varchar(32),
	`firstResponseAt` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	`resolvedAt` timestamp,
	CONSTRAINT `athar_reports_id` PRIMARY KEY(`id`),
	CONSTRAINT `athar_reports_reference_unique` UNIQUE(`reference`),
	CONSTRAINT `athar_reports_draftId_unique` UNIQUE(`draftId`)
);
--> statement-breakpoint
CREATE TABLE `athar_settings` (
	`id` int NOT NULL,
	`value` json NOT NULL,
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `athar_settings_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `users` MODIFY COLUMN `role` enum('user','admin','staff') NOT NULL DEFAULT 'user';--> statement-breakpoint
CREATE INDEX `activity_report_idx` ON `athar_activities` (`reportId`);--> statement-breakpoint
CREATE INDEX `draft_expiry_idx` ON `athar_drafts` (`expiresAt`);--> statement-breakpoint
CREATE INDEX `rate_expiry_idx` ON `athar_rate_limits` (`expiresAt`);--> statement-breakpoint
CREATE INDEX `report_duplicate_idx` ON `athar_reports` (`parkId`,`category`,`createdAt`);--> statement-breakpoint
CREATE INDEX `report_parent_idx` ON `athar_reports` (`parentId`);

--> statement-breakpoint
INSERT IGNORE INTO `athar_parks` (`id`,`nameAr`,`nameEn`,`lat`,`lng`,`source`,`image`) VALUES
('raghdan','منتزه غابة رغدان','Raghadan Forest Park',20.0206063,41.4327877,'https://baha.gov.sa/en/Albums/ImageDetails/raghadan-forest-park','/images/raghadan-trail.jpg'),
('hussam','منتزه الأمير حسام','Prince Hussam Park',20.012892,41.450364,'https://baha.gov.sa/en/Albums/ImageDetails/prince-hussam-park',NULL),
('khairah','منتزه غابة خيرة','Khairah Forest Park',NULL,NULL,'https://www.spa.gov.sa/N2080956',NULL),
('shukran','منتزه السكران','Al Sakran Park',19.8396942,41.6996565,'https://baha.gov.sa/en/Albums/ImageDetails/AlSakran-Park',NULL),
('mishari','منتزه الأمير مشاري','Prince Mishari Park',NULL,NULL,'https://www.spa.gov.sa/N2080956',NULL);
--> statement-breakpoint
INSERT IGNORE INTO `athar_settings` (`id`,`value`) VALUES (1,'{"weights":{"severity":0.6,"duplicate":0.25,"waiting":0.15},"degradationThreshold":65}');
