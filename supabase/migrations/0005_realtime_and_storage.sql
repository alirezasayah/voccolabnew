-- Realtime: clients subscribe with postgres_changes; Row Level Security filters what each client receives.
do $$ begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.sessions, public.participants, public.submissions, public.score_events, public.board_items, public.groups, public.group_members;
  end if;
exception when duplicate_object then null; end $$;

-- Storage: private bucket for activity images. Teachers write only inside their own folder (<user id>/...).
-- Learners can read an object only while it is referenced by the snapshot of a session they joined.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('activity-assets', 'activity-assets', false, 307200, array['image/png','image/jpeg','image/webp','image/gif'])
on conflict (id) do update set public = false, file_size_limit = 307200, allowed_mime_types = excluded.allowed_mime_types;

create or replace function public.asset_visible_to_learner(obj text) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.sessions s where public.in_session(s.id) and position(obj in s.snapshot::text) > 0)
$$;
revoke all on function public.asset_visible_to_learner(text) from public, anon;
grant execute on function public.asset_visible_to_learner(text) to authenticated;

create policy assets_teacher_write on storage.objects for insert to authenticated
  with check (bucket_id = 'activity-assets' and public.is_teacher() and (storage.foldername(name))[1] = auth.uid()::text);
create policy assets_teacher_update on storage.objects for update to authenticated
  using (bucket_id = 'activity-assets' and public.is_teacher() and (storage.foldername(name))[1] = auth.uid()::text);
create policy assets_teacher_delete on storage.objects for delete to authenticated
  using (bucket_id = 'activity-assets' and public.is_teacher() and (storage.foldername(name))[1] = auth.uid()::text);
create policy assets_read on storage.objects for select to authenticated
  using (bucket_id = 'activity-assets' and ((storage.foldername(name))[1] = auth.uid()::text or public.asset_visible_to_learner(name)));
