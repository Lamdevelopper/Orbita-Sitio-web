-- Print-edition attribution shown in the article credits box (was hardcoded in data/articles.ts).
ALTER TABLE `articles` ADD COLUMN `source_label` text;
