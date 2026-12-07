-- Fase 2: permisos del panel de administrador y subida de logos.
-- Antes de ejecutarlo, crea tu usuario en Supabase → Authentication → Users → Add user.

alter table boards add column archived boolean not null default false;

-- ¿El usuario actual es parte del equipo de esta pizarra? (admin o moderator)
create function is_board_member(b uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from board_admins where board_id = b and user_id = auth.uid());
$$;

-- ¿El usuario actual es admin de esta pizarra?
create function is_board_admin(b uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from board_admins where board_id = b and user_id = auth.uid() and role = 'admin');
$$;

-- El equipo ve también sus borradores y todos los mensajes (ocultos y pendientes).
create policy "equipo ve sus pizarras" on boards for select to authenticated
  using (is_board_member(id));
create policy "equipo ve sus mensajes" on messages for select to authenticated
  using (is_board_member(board_id));

-- Crear pizarras: quien la crea queda como admin (ver trigger abajo).
create policy "crear pizarras" on boards for insert to authenticated
  with check (created_by = auth.uid());
create policy "admin edita pizarra" on boards for update to authenticated
  using (is_board_admin(id)) with check (is_board_admin(id));

create function add_creator_as_admin() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into board_admins (user_id, board_id, role) values (new.created_by, new.id, 'admin');
  return new;
end;
$$;
create trigger board_creator_admin after insert on boards
  for each row when (new.created_by is not null) execute function add_creator_as_admin();

-- Palabras bloqueadas: solo el admin de la pizarra.
create policy "admin gestiona palabras bloqueadas" on blocked_words for all to authenticated
  using (is_board_admin(board_id)) with check (is_board_admin(board_id));

-- Logos: cualquiera puede verlos; solo el equipo con sesión puede subirlos.
insert into storage.buckets (id, name, public) values ('logos', 'logos', true);
create policy "equipo sube logos" on storage.objects for insert to authenticated
  with check (bucket_id = 'logos');

-- Los usuarios que ya existen quedan como admin de las pizarras sin dueño
-- (por ejemplo, la de MakerWomenSTEM creada en la Fase 1).
insert into board_admins (user_id, board_id, role)
select u.id, b.id, 'admin' from auth.users u cross join boards b where b.created_by is null
on conflict do nothing;
