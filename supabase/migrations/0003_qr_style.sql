-- Estilo personalizado del código QR de cada pizarra (forma de los puntos, esquinas, colores, logo).
-- Vacío = estilo por defecto.
alter table boards add column qr_style jsonb not null default '{}';
