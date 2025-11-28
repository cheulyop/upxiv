-- Chat Sessions
create table chat_sessions (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references auth.users on delete cascade not null,
  title text not null default 'New Chat',
  mode text not null check (mode in ('paper', 'global')),
  paper_id text references papers(id) on delete set null, -- Optional, only for paper mode
  created_at timestamp with time zone default timezone('utc'::text, now()),
  updated_at timestamp with time zone default timezone('utc'::text, now())
);

-- Chat Messages
create table chat_messages (
  id uuid default gen_random_uuid() primary key,
  session_id uuid references chat_sessions(id) on delete cascade not null,
  role text not null check (role in ('user', 'assistant', 'system')),
  content text not null,
  created_at timestamp with time zone default timezone('utc'::text, now())
);

-- Indexes
create index idx_chat_sessions_user_id on chat_sessions(user_id);
create index idx_chat_messages_session_id on chat_messages(session_id);

-- RLS Policies (If RLS is enabled, we need these. Assuming it is based on previous migrations)
alter table chat_sessions enable row level security;
alter table chat_messages enable row level security;

create policy "Users can view their own sessions"
  on chat_sessions for select
  using (auth.uid() = user_id);

create policy "Users can insert their own sessions"
  on chat_sessions for insert
  with check (auth.uid() = user_id);

create policy "Users can update their own sessions"
  on chat_sessions for update
  using (auth.uid() = user_id);

create policy "Users can delete their own sessions"
  on chat_sessions for delete
  using (auth.uid() = user_id);

create policy "Users can view messages of their sessions"
  on chat_messages for select
  using (
    exists (
      select 1 from chat_sessions
      where chat_sessions.id = chat_messages.session_id
      and chat_sessions.user_id = auth.uid()
    )
  );

create policy "Users can insert messages to their sessions"
  on chat_messages for insert
  with check (
    exists (
      select 1 from chat_sessions
      where chat_sessions.id = chat_messages.session_id
      and chat_sessions.user_id = auth.uid()
    )
  );
