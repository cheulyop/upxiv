alter table papers add column if not exists categories text[];
-- Optional: Backfill 'categories' with the single 'category' value for existing rows
update papers set categories = array[category] where categories is null and category is not null;
