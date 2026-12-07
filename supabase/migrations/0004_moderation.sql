-- Fase 3: moderación en vivo.

-- El equipo puede aprobar, ocultar, borrar y agregar nombres a mano.
create policy "equipo modera mensajes" on messages for update to authenticated
  using (is_board_member(board_id)) with check (is_board_member(board_id));
create policy "equipo borra mensajes" on messages for delete to authenticated
  using (is_board_member(board_id));
create policy "equipo agrega mensajes" on messages for insert to authenticated
  with check (is_board_member(board_id));

-- Nivel de animación fijo elegido en el panel (null = automático según la cola).
alter table boards add column fixed_level smallint check (fixed_level between 0 and 3);

-- Celulares bloqueados en una pizarra (por su device_id).
create table blocked_devices (
  board_id uuid not null references boards on delete cascade,
  device_id text not null,
  created_at timestamptz not null default now(),
  primary key (board_id, device_id)
);
alter table blocked_devices enable row level security;
create policy "equipo bloquea celulares" on blocked_devices for all to authenticated
  using (is_board_member(board_id)) with check (is_board_member(board_id));

-- Órdenes del panel para la pantalla: ocultar un nombre, volver a resaltarlo o cambiar el nivel.
-- La pantalla no puede ver mensajes ocultos, por eso el aviso llega por esta tabla.
create table screen_events (
  id bigint generated always as identity primary key,
  board_id uuid not null references boards on delete cascade,
  kind text not null check (kind in ('hide', 'highlight', 'level')),
  message_id uuid,
  level smallint,
  created_at timestamptz not null default now()
);
alter table screen_events enable row level security;
create policy "pantalla lee ordenes" on screen_events for select
  using (exists (select 1 from boards b where b.id = board_id and b.status in ('live', 'closed')));
create policy "equipo da ordenes" on screen_events for insert to authenticated
  with check (is_board_member(board_id));
alter publication supabase_realtime add table screen_events;
