-- Run in the SQL Editor of a NEW Supabase project.
-- This creates a fresh database for NOTESY. Review before running.
create table public."NOTESY" (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 200),
  content text not null check (char_length(content) between 1 and 5000),
  subject text not null check (char_length(subject) between 1 and 100),
  uploader_name text not null check (char_length(uploader_name) <= 200),
  file_path text not null unique,
  created_at timestamptz not null default now()
);

alter table public."NOTESY" enable row level security;
revoke all on table public."NOTESY" from anon, authenticated;
grant select, insert, delete on table public."NOTESY" to authenticated;
grant usage, select on sequence public."NOTESY_id_seq" to authenticated;

create policy "Students read shared notes" on public."NOTESY"
  for select to authenticated using (true);
create policy "Students create their own notes" on public."NOTESY"
  for insert to authenticated with check (
    (select auth.uid()) = user_id
    and split_part(file_path, '/', 1) = (select auth.uid())::text
  );
create policy "Students delete their own notes" on public."NOTESY"
  for delete to authenticated using ((select auth.uid()) = user_id);

insert into storage.buckets (id, name, public, file_size_limit)
values ('NOTESY_Bucket', 'NOTESY_Bucket', false, 52428800);

create policy "Students read shared files" on storage.objects
  for select to authenticated using (bucket_id = 'NOTESY_Bucket');
create policy "Students upload to their folder" on storage.objects
  for insert to authenticated with check (
    bucket_id = 'NOTESY_Bucket'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );
create policy "Students delete their own files" on storage.objects
  for delete to authenticated using (
    bucket_id = 'NOTESY_Bucket'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );
