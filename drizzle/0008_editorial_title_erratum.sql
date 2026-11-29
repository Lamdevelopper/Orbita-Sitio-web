-- Correct the published headline without changing its permalink.
UPDATE articles
SET title = 'El enjambre mexicano que conquistó el espacio profundo',
    seo_title = CASE
      WHEN seo_title = title THEN 'El enjambre mexicano que conquistó el espacio profundo'
      ELSE seo_title
    END,
    updated_at = unixepoch()
WHERE slug = 'el-enjambre-mexicano-que-conquisto-el-espacio-profundo'
  AND title = 'El enjambre mexicano que conquisto el espacio profundo.';
