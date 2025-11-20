-- Enable pgvector extension
create extension if not exists vector;

-- Papers Table
create table papers (
  id text primary key, -- ArXiv ID (e.g., "2310.12345")
  title text not null,
  abstract text,
  authors text[],
  published_at timestamp with time zone,
  updated_at timestamp with time zone,
  pdf_url text,
  category text,
  embedding vector(1536) -- OpenAI/Gemini embedding dimension
);

-- User Profiles (extends Supabase Auth)
create table profiles (
  id uuid references auth.users on delete cascade primary key,
  full_name text,
  interests text[], -- List of categories (e.g., ["cs.AI", "cs.LG"])
  keywords text[], -- List of keywords
  created_at timestamp with time zone default timezone('utc'::text, now())
);

-- User Interactions (Likes/Dislikes)
create table interactions (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references profiles(id) on delete cascade not null,
  paper_id text references papers(id) on delete cascade not null,
  liked boolean, -- true = like, false = dislike
  created_at timestamp with time zone default timezone('utc'::text, now()),
  unique(user_id, paper_id)
);

-- Research Questions
create table research_questions (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references profiles(id) on delete cascade not null,
  question text not null,
  embedding vector(1536),
  created_at timestamp with time zone default timezone('utc'::text, now())
);
