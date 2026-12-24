-- حديقة التكريم: الجداول وقواعد العزل. يُلصق كاملاً في Supabase › SQL Editor ويُشغّل مرة واحدة (وتكراره آمن).
-- القاعدة: كل سجل يحمل user_id، وقاعدة البيانات نفسها ترفض أي قراءة أو كتابة لا تخص المستخدمة المسجّل دخولها.

-- ---------- بيانات المعلمة ----------
create table if not exists public.profiles (
  user_id    uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  name       text not null default '' check (char_length(name) <= 120),
  school     text not null default '' check (char_length(school) <= 200),
  prefs      jsonb not null default '{}' check (jsonb_typeof(prefs) = 'object' and octet_length(prefs::text) <= 20000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------- مشاريع التكريم والقوالب (الأسماء والعبارات والتصميم داخل data) ----------
create table if not exists public.projects (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  kind       text not null check (kind in ('batch', 'template')),
  title      text not null default '' check (char_length(title) <= 200),
  data       jsonb not null check (jsonb_typeof(data) = 'object' and octet_length(data::text) <= 1000000),
  rev        integer not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists projects_user_idx on public.projects (user_id, created_at desc);

-- ---------- عدّاد عبارات الذكاء الاصطناعي اليومي ----------
create table if not exists public.ai_usage (
  user_id uuid not null references auth.users (id) on delete cascade,
  day     date not null,
  used    integer not null default 0,
  primary key (user_id, day)
);

-- ---------- رقم النسخة ووقت التعديل يضبطهما الخادم، وصاحبة السجل لا تتغير ----------
create or replace function public.stamp_project() returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op = 'INSERT' then new.rev := 1; new.created_at := now();
  else new.id := old.id; new.user_id := old.user_id; new.created_at := old.created_at; new.rev := old.rev + 1; end if;
  new.updated_at := now(); return new;
end $$;
drop trigger if exists stamp on public.projects;
create trigger stamp before insert or update on public.projects for each row execute function public.stamp_project();

create or replace function public.stamp_profile() returns trigger language plpgsql set search_path = '' as $$
begin new.user_id := old.user_id; new.created_at := old.created_at; new.updated_at := now(); return new; end $$;
drop trigger if exists stamp on public.profiles;
create trigger stamp before update on public.profiles for each row execute function public.stamp_profile();

-- مساحة فارغة لكل حساب جديد
create or replace function public.new_teacher() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (user_id, name) values (new.id, left(coalesce(new.raw_user_meta_data ->> 'name', ''), 120)) on conflict do nothing;
  return new;
end $$;
drop trigger if exists new_teacher on auth.users;
create trigger new_teacher after insert on auth.users for each row execute function public.new_teacher();

-- يحجز n من حصة المستخدمة اليومية، ويعيد false إن لم تكفِ
create or replace function public.take_ai(n integer) returns boolean language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); daily constant integer := 200; ok boolean;
begin
  if me is null then raise exception 'not signed in' using errcode = '42501'; end if;
  if n is null or n < 1 or n > 10 then raise exception 'bad count' using errcode = '22023'; end if;
  insert into public.ai_usage as u (user_id, day, used) values (me, current_date, n)
    on conflict (user_id, day) do update set used = u.used + n where u.used + n <= daily returning true into ok;
  return coalesce(ok, false);
end $$;

-- ---------- العزل ----------
alter table public.profiles enable row level security;
alter table public.projects enable row level security;
alter table public.ai_usage enable row level security;

revoke all on public.profiles, public.projects, public.ai_usage from anon, authenticated;
grant select, insert, update on public.profiles to authenticated;
grant select, insert, update, delete on public.projects to authenticated;
revoke all on function public.take_ai(integer), public.new_teacher(), public.stamp_project(), public.stamp_profile() from public, anon, authenticated;
grant execute on function public.take_ai(integer) to authenticated;

drop policy if exists "own select" on public.profiles;
drop policy if exists "own insert" on public.profiles;
drop policy if exists "own update" on public.profiles;
create policy "own select" on public.profiles for select to authenticated using ((select auth.uid()) = user_id);
create policy "own insert" on public.profiles for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "own update" on public.profiles for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

drop policy if exists "own select" on public.projects;
drop policy if exists "own insert" on public.projects;
drop policy if exists "own update" on public.projects;
drop policy if exists "own delete" on public.projects;
create policy "own select" on public.projects for select to authenticated using ((select auth.uid()) = user_id);
create policy "own insert" on public.projects for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "own update" on public.projects for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "own delete" on public.projects for delete to authenticated using ((select auth.uid()) = user_id);
-- ai_usage بلا أي سياسة: لا يصل إليه أحد إلا عبر take_ai

-- ---------- شعارات المدارس: حاوية خاصة، ومجلد لكل مستخدمة ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values ('logos', 'logos', false, 1048576, array['image/png'])
  on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;
drop policy if exists "logos own select" on storage.objects;
drop policy if exists "logos own insert" on storage.objects;
drop policy if exists "logos own delete" on storage.objects;
create policy "logos own select" on storage.objects for select to authenticated using (bucket_id = 'logos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "logos own insert" on storage.objects for insert to authenticated with check (bucket_id = 'logos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "logos own delete" on storage.objects for delete to authenticated using (bucket_id = 'logos' and (storage.foldername(name))[1] = (select auth.uid())::text);
