create table if not exists system_status (
  key text primary key,
  value text,
  updated_at timestamp with time zone default timezone('utc'::text, now())
);

alter table system_status enable row level security;

create policy "Allow public read access"
  on system_status
  for select
  to public
  using (true);

create policy "Allow service role update"
  on system_status
  for all
  to service_role
  using (true)
  with check (true);

-- Insert initial record
insert into system_status (key, value) values ('last_arxiv_check', now())
on conflict (key) do nothing;
