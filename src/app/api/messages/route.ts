import { adminClient } from "@/lib/supabase";
import { normalize, validateText } from "@/lib/text";

const PER_MINUTE = 2;

function fail(error: string, status = 400) {
  return Response.json({ error }, { status });
}

// El celular envía aquí cada nombre. Todas las reglas se revisan en el servidor.
export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const slug = typeof body?.slug === "string" ? body.slug : "";
  const deviceId = typeof body?.deviceId === "string" ? body.deviceId.slice(0, 64) : "";
  const kind = body?.kind === "word" ? "word" : "name";
  if (!slug || !deviceId || typeof body?.text !== "string") return fail("Solicitud incompleta.");

  const db = adminClient();
  const { data: board } = await db
    .from("boards")
    .select("id, status, entries_paused, max_chars, moderation_mode")
    .eq("slug", slug)
    .maybeSingle();
  if (!board || board.status !== "live") return fail("Esta pizarra no está recibiendo luces.", 404);
  if (board.entries_paused) return fail("Las entradas están en pausa. Intenta en un momento.", 423);

  const { count: blockedDevice } = await db
    .from("blocked_devices")
    .select("device_id", { count: "exact", head: true })
    .eq("board_id", board.id)
    .eq("device_id", deviceId);
  if (blockedDevice) return fail("Este celular ya no puede enviar luces a esta pizarra.", 403);

  const error = validateText(body.text, board.max_chars);
  if (error) return fail(error);
  const text = normalize(body.text);

  const { data: blocked } = await db.from("blocked_words").select("word").eq("board_id", board.id);
  const lower = text.toLowerCase();
  if (blocked?.some(({ word }) => lower.includes(word.toLowerCase()))) {
    return fail("Ese texto no está permitido.");
  }

  // shortcut: el límite confía en el device_id del celular; basta para un evento.
  const since = new Date(Date.now() - 60_000).toISOString();
  const { count } = await db
    .from("messages")
    .select("id", { count: "exact", head: true })
    .eq("device_id", deviceId)
    .gte("created_at", since);
  if ((count ?? 0) >= PER_MINUTE) return fail("Espera un minuto antes de enviar otra luz.", 429);

  const { error: insertError } = await db.from("messages").insert({
    board_id: board.id,
    text,
    kind,
    device_id: deviceId,
    status: board.moderation_mode === "approval" ? "pending" : "visible",
  });
  if (insertError) return fail("No pudimos guardar tu luz. Intenta de nuevo.", 500);

  return Response.json({ ok: true });
}
