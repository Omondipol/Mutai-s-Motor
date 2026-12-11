CREATE TABLE `admin_users` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`name` text NOT NULL,
	`email` text NOT NULL,
	`password_hash` text NOT NULL,
	`role` text DEFAULT 'staff' NOT NULL,
	`created_at` text DEFAULT (CURRENT_TIMESTAMP) NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `admin_users_email_unique` ON `admin_users` (`email`);--> statement-breakpoint
CREATE TABLE `car_images` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`car_id` integer NOT NULL,
	`r2_key` text NOT NULL,
	`position` integer DEFAULT 0 NOT NULL,
	`alt_text` text NOT NULL,
	FOREIGN KEY (`car_id`) REFERENCES `cars`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `idx_car_images_car_pos` ON `car_images` (`car_id`,`position`);--> statement-breakpoint
CREATE TABLE `cars` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`slug` text NOT NULL,
	`make` text NOT NULL,
	`model` text NOT NULL,
	`year` integer NOT NULL,
	`price` integer NOT NULL,
	`previous_price` integer,
	`mileage_km` integer NOT NULL,
	`fuel` text NOT NULL,
	`transmission` text NOT NULL,
	`body_type` text NOT NULL,
	`engine_cc` integer NOT NULL,
	`drive` text NOT NULL,
	`colour` text NOT NULL,
	`condition` text NOT NULL,
	`registration_status` text NOT NULL,
	`description` text NOT NULL,
	`features` text NOT NULL,
	`inspection` text NOT NULL,
	`status` text DEFAULT 'available' NOT NULL,
	`featured` integer DEFAULT false NOT NULL,
	`arrival_date` text,
	`views` integer DEFAULT 0 NOT NULL,
	`created_at` text DEFAULT (CURRENT_TIMESTAMP) NOT NULL,
	`updated_at` text DEFAULT (CURRENT_TIMESTAMP) NOT NULL,
	`sold_at` text
);
--> statement-breakpoint
CREATE UNIQUE INDEX `cars_slug_unique` ON `cars` (`slug`);--> statement-breakpoint
CREATE INDEX `idx_cars_status` ON `cars` (`status`);--> statement-breakpoint
CREATE INDEX `idx_cars_featured_status` ON `cars` (`featured`,`status`);--> statement-breakpoint
CREATE INDEX `idx_cars_make_body` ON `cars` (`make`,`body_type`);--> statement-breakpoint
CREATE INDEX `idx_cars_price` ON `cars` (`price`);--> statement-breakpoint
CREATE INDEX `idx_cars_year` ON `cars` (`year`);--> statement-breakpoint
CREATE INDEX `idx_cars_created_at` ON `cars` (`created_at`);--> statement-breakpoint
CREATE TABLE `enquiries` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`car_id` integer,
	`name` text NOT NULL,
	`phone` text NOT NULL,
	`email` text,
	`message` text NOT NULL,
	`source` text DEFAULT 'enquiry' NOT NULL,
	`status` text DEFAULT 'new' NOT NULL,
	`created_at` text DEFAULT (CURRENT_TIMESTAMP) NOT NULL,
	FOREIGN KEY (`car_id`) REFERENCES `cars`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `idx_enquiries_status` ON `enquiries` (`status`);--> statement-breakpoint
CREATE INDEX `idx_enquiries_car_id` ON `enquiries` (`car_id`);--> statement-breakpoint
CREATE TABLE `sessions` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` integer NOT NULL,
	`expires_at` text NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `admin_users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `idx_sessions_user_id` ON `sessions` (`user_id`);--> statement-breakpoint
CREATE INDEX `idx_sessions_expires_at` ON `sessions` (`expires_at`);--> statement-breakpoint
CREATE TABLE `test_drives` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`car_id` integer NOT NULL,
	`name` text NOT NULL,
	`phone` text NOT NULL,
	`preferred_date` text NOT NULL,
	`preferred_time` text NOT NULL,
	`status` text DEFAULT 'pending' NOT NULL,
	`created_at` text DEFAULT (CURRENT_TIMESTAMP) NOT NULL,
	FOREIGN KEY (`car_id`) REFERENCES `cars`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `idx_test_drives_car_id` ON `test_drives` (`car_id`);--> statement-breakpoint
CREATE INDEX `idx_test_drives_status` ON `test_drives` (`status`);--> statement-breakpoint
CREATE TABLE `trade_ins` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`name` text NOT NULL,
	`phone` text NOT NULL,
	`email` text,
	`make` text NOT NULL,
	`model` text NOT NULL,
	`year` integer NOT NULL,
	`mileage_km` integer NOT NULL,
	`asking_price` integer,
	`notes` text,
	`photo_keys` text DEFAULT '[]' NOT NULL,
	`status` text DEFAULT 'new' NOT NULL,
	`created_at` text DEFAULT (CURRENT_TIMESTAMP) NOT NULL
);
--> statement-breakpoint
CREATE INDEX `idx_trade_ins_status` ON `trade_ins` (`status`);--> statement-breakpoint
CREATE TABLE `admin_login_codes` (
	`id` text PRIMARY KEY NOT NULL,
	`email` text NOT NULL,
	`code_hash` text NOT NULL,
	`purpose` text DEFAULT 'login' NOT NULL,
	`attempts` integer DEFAULT 0 NOT NULL,
	`expires_at` text NOT NULL,
	`used_at` text,
	`created_at` text DEFAULT (CURRENT_TIMESTAMP) NOT NULL
);
--> statement-breakpoint
CREATE INDEX `idx_admin_login_codes_email` ON `admin_login_codes` (`email`);--> statement-breakpoint
CREATE INDEX `idx_admin_login_codes_expires_at` ON `admin_login_codes` (`expires_at`);