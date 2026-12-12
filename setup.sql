-- Run once in Supabase SQL Editor after creating the owner in Auth > Users.
begin;
create schema if not exists studio_private;
create table studio_private.owner (id uuid primary key references auth.users on delete cascade);
insert into studio_private.owner values ((select id from auth.users where email='ahnafabrarmusnad@gmail.com' and email_confirmed_at is not null));
create function public.studio_owner() returns boolean language sql stable security definer set search_path='' as $$
  select exists(select 1 from studio_private.owner where id=auth.uid());
$$;
revoke all on function public.studio_owner() from public;
grant execute on function public.studio_owner() to authenticated;

create table public.drafts (
 id uuid primary key, kind text not null check(kind in ('home','post','page')),
 slug text not null, title text not null, summary text not null default '', cover text not null default '',
 content jsonb not null, updated_at timestamptz not null default now()
);
create table public.published (
 like public.drafts including all,
 published_at timestamptz not null default now(),
 unique(kind,slug), check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and (kind <> 'home' or slug='home'))
);
create table public.revisions (
 revision uuid primary key default gen_random_uuid(), saved_at timestamptz default now(),
 document_id uuid not null, snapshot jsonb not null
);
create function studio_private.remember() returns trigger language plpgsql set search_path='' as $$
begin
 insert into public.revisions(document_id,snapshot) values(new.id,to_jsonb(new));
 return new;
end $$;
create trigger remember_publication after insert or update on public.published for each row execute function studio_private.remember();
alter table public.drafts enable row level security;
alter table public.published enable row level security;
alter table public.revisions enable row level security;
revoke all on public.drafts,public.published,public.revisions from public,anon,authenticated;
grant select,insert,update,delete on public.drafts,public.published,public.revisions to authenticated;
grant select on public.published to anon;
create policy read_live on public.published for select to anon,authenticated using(true);
create policy manage_live on public.published to authenticated using((select public.studio_owner())) with check((select public.studio_owner()));
create policy manage_drafts on public.drafts to authenticated using((select public.studio_owner())) with check((select public.studio_owner()));
create policy manage_history on public.revisions to authenticated using((select public.studio_owner())) with check((select public.studio_owner()));
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values
 ('studio','studio',true,8388608,array['image/jpeg','image/png','image/gif','image/webp','image/avif','application/pdf']);
create policy studio_files on storage.objects to authenticated using(bucket_id='studio' and (select public.studio_owner())) with check(bucket_id='studio' and (select public.studio_owner()));
commit;
