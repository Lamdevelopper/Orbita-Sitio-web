-- Site copy and contact data editable from the CMS. A missing key uses the default in lib/site-settings-model.ts.
CREATE TABLE `site_settings` (
	`setting_key` text PRIMARY KEY NOT NULL,
	`value` text NOT NULL,
	`updated_at` integer NOT NULL
);
