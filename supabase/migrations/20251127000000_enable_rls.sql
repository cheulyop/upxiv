-- Enable RLS for all tables
alter table papers enable row level security;
alter table profiles enable row level security;
alter table interactions enable row level security;
alter table research_questions enable row level security;

-- PAPERS: Everyone can read
create policy "Papers are public" 
on papers for select 
using (true);

-- PROFILES: Users can read/update their own
create policy "Users can view own profile" 
on profiles for select 
using (auth.uid() = id);

create policy "Users can update own profile" 
on profiles for update 
using (auth.uid() = id);

create policy "Users can insert own profile" 
on profiles for insert 
with check (auth.uid() = id);

-- INTERACTIONS: Users manage their own likes
create policy "Users can view own interactions" 
on interactions for select 
using (auth.uid() = user_id);

create policy "Users can insert own interactions" 
on interactions for insert 
with check (auth.uid() = user_id);

create policy "Users can update own interactions" 
on interactions for update 
using (auth.uid() = user_id);

create policy "Users can delete own interactions" 
on interactions for delete 
using (auth.uid() = user_id);

-- RESEARCH QUESTIONS: Users manage their own questions
create policy "Users can view own questions" 
on research_questions for select 
using (auth.uid() = user_id);

create policy "Users can insert own questions" 
on research_questions for insert 
with check (auth.uid() = user_id);

create policy "Users can delete own questions" 
on research_questions for delete 
using (auth.uid() = user_id);
