ALTER TABLE `athar_alerts` ADD `dedupeKey` varchar(120);--> statement-breakpoint
ALTER TABLE `athar_alerts` ADD CONSTRAINT `athar_alerts_dedupeKey_unique` UNIQUE(`dedupeKey`);