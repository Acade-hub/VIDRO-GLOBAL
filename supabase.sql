-- VIDEO GLOBAL: esquema inicial para Supabase
-- Ejecuta todo este archivo en Supabase > SQL Editor.
-- Luego crea el bucket público "videos" en Storage (o usa las políticas indicadas abajo).

create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text unique not null check (username ~ '^[a-z0-9_]{3,24}$'),
  bio text not null default '' check (char_length(bio) <= 160),
  avatar_url text,
  created_at timestamptz not null default now()
);

create table if not exists public.videos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  caption text not null default '' check (char_length(caption) <= 500),
  video_url text not null,
  storage_path text not null,
  comments_allowed boolean not null default true,
  visibility text not null default 'public' check (visibility in ('public','private')),
  created_at timestamptz not null default now()
);

create table if not exists public.likes (
  user_id uuid not null references public.profiles(id) on delete cascade,
  video_id uuid not null references public.videos(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key(user_id,video_id)
);

create table if not exists public.comments (
  id uuid primary key default gen_random_uuid(),
  video_id uuid not null references public.videos(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 500),
  created_at timestamptz not null default now()
);

create table if not exists public.follows (
  follower_id uuid not null references public.profiles(id) on delete cascade,
  following_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key(follower_id,following_id),
  check (follower_id <> following_id)
);

create table if not exists public.conversations (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now()
);

create table if not exists public.conversation_members (
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  primary key(conversation_id,user_id)
);

create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  sender_id uuid not null references public.profiles(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 1000),
  created_at timestamptz not null default now()
);

create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.profiles(id) on delete cascade,
  video_id uuid references public.videos(id) on delete cascade,
  reason text not null check (char_length(reason) between 1 and 80),
  details text not null default '' check (char_length(details) <= 500),
  status text not null default 'pending' check (status in ('pending','reviewed','dismissed')),
  created_at timestamptz not null default now()
);

-- Crear perfil automáticamente al registrarse
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path=public
as $$
declare wanted text;
begin
  wanted := lower(coalesce(new.raw_user_meta_data->>'username','usuario_'||substr(new.id::text,1,8)));
  if wanted !~ '^[a-z0-9_]{3,24}$' then wanted := 'usuario_'||substr(new.id::text,1,8); end if;
  insert into public.profiles(id,username) values(new.id,wanted)
  on conflict(id) do nothing;
  return new;
end; $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
for each row execute procedure public.handle_new_user();

alter table public.profiles enable row level security;
alter table public.videos enable row level security;
alter table public.likes enable row level security;
alter table public.comments enable row level security;
alter table public.follows enable row level security;
alter table public.conversations enable row level security;
alter table public.conversation_members enable row level security;
alter table public.messages enable row level security;
alter table public.reports enable row level security;

-- Perfiles visibles; cada usuario modifica solo el suyo
create policy "profiles readable" on public.profiles for select using (true);
create policy "profile owner update" on public.profiles for update using (auth.uid()=id) with check (auth.uid()=id);

-- Videos públicos visibles; propietario crea, modifica y elimina los propios
create policy "public videos readable" on public.videos for select using (visibility='public' or auth.uid()=user_id);
create policy "owner insert videos" on public.videos for insert with check (auth.uid()=user_id);
create policy "owner update videos" on public.videos for update using (auth.uid()=user_id) with check (auth.uid()=user_id);
create policy "owner delete videos" on public.videos for delete using (auth.uid()=user_id);

-- Likes
create policy "likes readable" on public.likes for select using (true);
create policy "users add own likes" on public.likes for insert with check (auth.uid()=user_id);
create policy "users remove own likes" on public.likes for delete using (auth.uid()=user_id);

-- Comentarios
create policy "comments readable" on public.comments for select using (exists(select 1 from public.videos v where v.id=video_id and v.visibility='public'));
create policy "authenticated comment" on public.comments for insert with check (auth.uid()=user_id and exists(select 1 from public.videos v where v.id=video_id and v.comments_allowed and v.visibility='public'));
create policy "owner delete comment" on public.comments for delete using (auth.uid()=user_id);

-- Seguidores
create policy "follows readable" on public.follows for select using (true);
create policy "follow as self" on public.follows for insert with check (auth.uid()=follower_id);
create policy "unfollow as self" on public.follows for delete using (auth.uid()=follower_id);

-- Mensajes y conversaciones: solo miembros pueden leer
create policy "members read conversations" on public.conversations for select using (exists(select 1 from public.conversation_members m where m.conversation_id=id and m.user_id=auth.uid()));
create policy "members create conversations" on public.conversations for insert with check (auth.uid() is not null);
create policy "members read membership" on public.conversation_members for select using (exists(select 1 from public.conversation_members m where m.conversation_id=conversation_id and m.user_id=auth.uid()));
create policy "users add self membership" on public.conversation_members for insert with check (auth.uid()=user_id);
create policy "members read messages" on public.messages for select using (exists(select 1 from public.conversation_members m where m.conversation_id=messages.conversation_id and m.user_id=auth.uid()));
create policy "members send messages" on public.messages for insert with check (auth.uid()=sender_id and exists(select 1 from public.conversation_members m where m.conversation_id=messages.conversation_id and m.user_id=auth.uid()));

-- Reportes: el usuario crea y solo puede consultar los suyos
create policy "submit own report" on public.reports for insert with check (auth.uid()=reporter_id);
create policy "read own reports" on public.reports for select using (auth.uid()=reporter_id);

-- Storage: crea el bucket videos como PUBLIC desde Storage > New bucket.
-- Los archivos se guardan bajo carpeta = auth.uid().
create policy "public read videos storage" on storage.objects for select using (bucket_id='videos');
create policy "user upload own videos" on storage.objects for insert to authenticated
with check (bucket_id='videos' and (storage.foldername(name))[1]=auth.uid()::text);
create policy "user update own videos storage" on storage.objects for update to authenticated
using (bucket_id='videos' and (storage.foldername(name))[1]=auth.uid()::text)
with check (bucket_id='videos' and (storage.foldername(name))[1]=auth.uid()::text);
create policy "user delete own videos storage" on storage.objects for delete to authenticated
using (bucket_id='videos' and (storage.foldername(name))[1]=auth.uid()::text);
