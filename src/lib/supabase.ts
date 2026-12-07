import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { QrStyle } from "./qr";

export type Board = {
  id: string;
  slug: string;
  name: string;
  event_date: string | null;
  status: "draft" | "live" | "closed";
  archived: boolean;
  logo_url: string | null;
  qr_style: Partial<QrStyle>;
  footer_logos: string[];
  bg_color: string;
  trail_color: string;
  core_color: string;
  fonts: string[];
  preset_words: string[];
  max_chars: number;
  guide_question: string | null;
  moderation_mode: "direct" | "approval";
  entries_paused: boolean;
  /** Nivel de animación fijo (0–3) o null = automático. */
  fixed_level: number | null;
};

export type Message = {
  id: string;
  board_id: string;
  text: string;
  font: string | null;
  kind: "name" | "word";
  status: "visible" | "hidden" | "pending";
  /** Solo lo ve el equipo: identifica al celular que lo envió ("panel" si se agregó a mano). */
  device_id?: string | null;
  created_at: string;
};

/** Orden del panel de moderación para la pantalla. */
export type ScreenEvent = {
  board_id: string;
  kind: "hide" | "highlight" | "level";
  message_id: string | null;
  level: number | null;
};

const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

let client: SupabaseClient | null = null;

/** Cliente público: solo puede leer lo que permiten las reglas (RLS). */
export function publicClient() {
  return (client ??= createClient(url, anonKey));
}

/** Cliente con permisos totales. Solo en el servidor (rutas /api). */
export function adminClient() {
  return createClient(url, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false },
  });
}

export async function getBoard(slug: string): Promise<Board | null> {
  const { data } = await publicClient().from("boards").select("*").eq("slug", slug).maybeSingle();
  return data;
}
