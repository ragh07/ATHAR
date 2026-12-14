ALTER TABLE `athar_settings` ADD `key` varchar(50);--> statement-breakpoint
ALTER TABLE `athar_settings` ADD CONSTRAINT `athar_settings_key_unique` UNIQUE(`key`);