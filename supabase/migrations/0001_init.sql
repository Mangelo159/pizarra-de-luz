-- Fase 1: tablas, reglas de seguridad (RLS) y tiempo real.

create table boards (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null check (slug ~ '^[a-z0-9-]+$'),
  name text not null,
  event_date date,
  status text not null default 'draft' check (status in ('draft', 'live', 'closed')),
  logo_url text,
  footer_logos jsonb not null default '[]',
  bg_color text not null default '#07070A',
  trail_color text not null default '#FDC80A',
  core_color text not null default '#FFD75A',
  fonts text[] not null default array['Dancing Script','Pacifico','Orbitron','Great Vibes','Caveat','Satisfy','Audiowide','Sacramento'],
  preset_words text[] not null default '{}',
  max_chars int not null default 15 check (max_chars between 1 and 40),
  guide_question text,
  moderation_mode text not null default 'direct' check (moderation_mode in ('direct', 'approval')),
  entries_paused boolean not null default false,
  created_by uuid references auth.users,
  created_at timestamptz not null default now()
);

create table messages (
  id uuid primary key default gen_random_uuid(),
  board_id uuid not null references boards on delete cascade,
  -- Respaldo de la validación del servidor: solo letras, tildes, ñ y espacios.
  text text not null check (char_length(text) between 1 and 40 and text ~ '^[A-Za-zÁÉÍÓÚáéíóúÑñÜü ]+$'),
  font text,
  kind text not null default 'name' check (kind in ('name', 'word')),
  status text not null default 'visible' check (status in ('visible', 'hidden', 'pending')),
  device_id text,
  created_at timestamptz not null default now()
);
create index messages_board_created on messages (board_id, created_at);
create index messages_device_created on messages (device_id, created_at);

create table board_admins (
  user_id uuid not null references auth.users on delete cascade,
  board_id uuid not null references boards on delete cascade,
  role text not null check (role in ('admin', 'moderator')),
  primary key (user_id, board_id)
);

create table blocked_words (
  board_id uuid not null references boards on delete cascade,
  word text not null,
  primary key (board_id, word)
);

alter table boards enable row level security;
alter table messages enable row level security;
alter table board_admins enable row level security;
alter table blocked_words enable row level security;

-- Cualquiera puede ver pizarras publicadas o cerradas.
create policy "boards publicas" on boards for select
  using (status in ('live', 'closed'));

-- Cualquiera puede leer los mensajes visibles.
create policy "mensajes visibles" on messages for select
  using (status = 'visible');

-- Los mensajes NO se insertan desde el navegador: pasan por /api/messages,
-- que valida (longitud, caracteres, palabras bloqueadas, 2 por minuto) y usa la
-- clave de servicio. Por eso no hay política de insert para anónimos.

-- El equipo ve sus propias asignaciones (el resto llega en la Fase 2).
create policy "mis pizarras" on board_admins for select
  using (user_id = auth.uid());

-- La pantalla recibe los mensajes nuevos al instante.
alter publication supabase_realtime add table messages;

-- Pizarra del primer evento, ya publicada para probar la Fase 1.
insert into boards (slug, name, status, guide_question, preset_words, footer_logos)
values (
  'makerwomenstem',
  'MakerWomenSTEM',
  'live',
  '¿Cómo te llamas?',
  array['Inspiración','Futuro','Ciencia','Valentía','Curiosidad','Innovación','Liderazgo','Creatividad'],
  '["/marca/barra-logos.png"]'
);
