-- Optional Supabase Schema for ShehrFix (Demo / Pilot Setup)
-- Only run this if you want shared persistence instead of browser localStorage demo mode.
-- Never expose Supabase service_role keys in frontend code!

create table if not exists public.issues (
  id text primary key,
  status text not null check (status in ('reported', 'under_review', 'in_progress', 'resolved')),
  category text not null check (category in ('garbage', 'pothole', 'blocked_footpath', 'drainage_overflow')),
  updated_at timestamptz not null default now(),
  payload jsonb not null
);

-- Enable Row Level Security (RLS)
alter table public.issues enable row level security;

-- Public read access for viewing the civic map
create policy "Public read access"
  on public.issues
  for select
  using (true);

-- Note for production:
-- Restrict INSERT / UPDATE / DELETE policies to authenticated citizens/coordinators.
-- For a short controlled hackathon pilot, you can add explicit policies for authenticated roles:
--
-- create policy "Authenticated upsert"
--   on public.issues for insert
--   to authenticated with check (true);
--
-- create policy "Coordinator update"
--   on public.issues for update
--   to authenticated using (auth.jwt() ->> 'role' = 'coordinator');

-- Optional Storage bucket for citizen-uploaded evidence photos
-- Create a bucket named `issue-photos` in Supabase Storage with public read and authenticated uploads.
