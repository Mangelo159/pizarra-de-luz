"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Icon, type IconName } from "@/components/icons";
import { publicClient, type Board, type Message, type ScreenEvent } from "@/lib/supabase";
import { normalize, validateText } from "@/lib/text";
import AdminGate from "../../AdminGate";
import { STATUS_LABEL } from "../../BoardList";
import styles from "../../admin.module.css";

const MANUAL_DEVICE = "panel";
const LIST_LIMIT = 500;
// Supabase no da error si las reglas impiden el cambio: simplemente no cambia nada.
const NO_PERMISSION = "no tienes permiso (¿ya ejecutaste la migración 0004?)";

const LEVELS: [number | null, string][] = [
  [null, "Automática"],
  [0, "Uno por uno"],
  [1, "En grupo"],
  [2, "Lluvia"],
  [3, "Explosión"],
];

type Filter = "visible" | "hidden" | "all";

export function ModerationWithLogin({ id }: { id: string }) {
  return <AdminGate>{() => <Moderation id={id} />}</AdminGate>;
}

function Moderation({ id }: { id: string }) {
  const db = publicClient();
  const [board, setBoard] = useState<Board | null | undefined>(undefined);
  const [messages, setMessages] = useState<Message[]>([]);
  const [blocked, setBlocked] = useState<Set<string>>(new Set());
  const [filter, setFilter] = useState<Filter>("visible");
  const [manual, setManual] = useState("");
  const [note, setNote] = useState<{ text: string; error?: boolean } | null>(null);

  const upsert = (m: Message) =>
    setMessages((list) => (list.some((x) => x.id === m.id) ? list.map((x) => (x.id === m.id ? m : x)) : [m, ...list]));
  const drop = (messageId: string) => setMessages((list) => list.filter((x) => x.id !== messageId));

  useEffect(() => {
    // Escuchar primero y luego cargar, para no perder nada entre ambos pasos.
    const channel = db
      .channel(`moderar:${id}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "messages", filter: `board_id=eq.${id}` }, (p) => {
        if (p.eventType === "DELETE") drop((p.old as { id: string }).id);
        else upsert(p.new as Message);
      })
      .subscribe();
    (async () => {
      const [{ data: b }, { data: msgs }, { data: devices }] = await Promise.all([
        db.from("boards").select("*").eq("id", id).maybeSingle(),
        db.from("messages").select("*").eq("board_id", id).order("created_at", { ascending: false }).limit(LIST_LIMIT),
        db.from("blocked_devices").select("device_id").eq("board_id", id),
      ]);
      setBoard(b as Board | null);
      setMessages((msgs ?? []) as Message[]);
      setBlocked(new Set((devices ?? []).map((d: { device_id: string }) => d.device_id)));
    })();
    return () => {
      db.removeChannel(channel);
    };
  }, [db, id]);

  useEffect(() => {
    if (!note || note.error) return;
    const timer = setTimeout(() => setNote(null), 3000);
    return () => clearTimeout(timer);
  }, [note]);

  if (board === undefined) return <p className={styles.muted}>Cargando…</p>;
  if (board === null) return <p className={styles.muted}>No encontramos esta pizarra o no tienes acceso.</p>;

  const fail = (text: string) => setNote({ text, error: true });

  /** Avisa a la pantalla (ocultar, volver a resaltar, cambiar nivel). */
  async function tellScreen(event: Omit<ScreenEvent, "board_id">) {
    const { error } = await db.from("screen_events").insert({ board_id: id, ...event });
    if (error) fail(`La pantalla no recibió la orden: ${error.message}`);
  }

  async function setStatus(m: Message, status: Message["status"], text: string) {
    const { data, error } = await db.from("messages").update({ status }).eq("id", m.id).select("id");
    if (error || !data?.length) return fail(`No se pudo cambiar: ${error?.message ?? NO_PERMISSION}`);
    upsert({ ...m, status });
    if (m.status === "visible" && status !== "visible") await tellScreen({ kind: "hide", message_id: m.id, level: null });
    setNote({ text });
  }

  async function remove(m: Message) {
    if (!confirm(`¿Eliminar «${m.text}» para siempre? No se puede deshacer.`)) return;
    if (m.status === "visible") await tellScreen({ kind: "hide", message_id: m.id, level: null });
    const { data, error } = await db.from("messages").delete().eq("id", m.id).select("id");
    if (error || !data?.length) return fail(`No se pudo eliminar: ${error?.message ?? NO_PERMISSION}`);
    drop(m.id);
    setNote({ text: `«${m.text}» eliminado` });
  }

  async function highlight(m: Message) {
    await tellScreen({ kind: "highlight", message_id: m.id, level: null });
    setNote({ text: `«${m.text}» vuelve a pasar al frente` });
  }

  async function toggleBlock(m: Message) {
    const device = m.device_id!;
    if (blocked.has(device)) {
      const { error } = await db.from("blocked_devices").delete().eq("board_id", id).eq("device_id", device);
      if (error) return fail(`No se pudo desbloquear: ${error.message}`);
      setBlocked((s) => new Set([...s].filter((d) => d !== device)));
      return setNote({ text: "Celular desbloqueado" });
    }
    if (!confirm(`¿Bloquear el celular que envió «${m.text}»? Ya no podrá enviar luces a esta pizarra.`)) return;
    const { error } = await db.from("blocked_devices").insert({ board_id: id, device_id: device });
    if (error) return fail(`No se pudo bloquear: ${error.message}`);
    setBlocked((s) => new Set(s).add(device));
    if (m.status !== "hidden") await setStatus(m, "hidden", "Celular bloqueado y luz ocultada");
    else setNote({ text: "Celular bloqueado" });
  }

  async function updateBoard(changes: Partial<Board>) {
    const { data, error } = await db.from("boards").update(changes).eq("id", id).select("id");
    if (error || !data?.length) {
      fail(`No se pudo guardar: ${error?.message ?? NO_PERMISSION}`);
      return false;
    }
    setBoard((b) => b && { ...b, ...changes });
    return true;
  }

  async function togglePause() {
    const paused = !board!.entries_paused;
    if (await updateBoard({ entries_paused: paused })) setNote({ text: paused ? "Entradas en pausa" : "Entradas abiertas otra vez" });
  }

  async function setLevel(level: number | null) {
    if (!(await updateBoard({ fixed_level: level }))) return;
    await tellScreen({ kind: "level", message_id: null, level });
    setNote({ text: `Animación: ${LEVELS.find(([l]) => l === level)![1].toLowerCase()}` });
  }

  async function addManual(e: React.FormEvent) {
    e.preventDefault();
    const error = validateText(manual, board!.max_chars);
    if (error) return fail(error);
    const text = normalize(manual);
    const { data, error: insertError } = await db
      .from("messages")
      .insert({ board_id: id, text, kind: "name", status: "visible", device_id: MANUAL_DEVICE })
      .select()
      .single();
    if (insertError) return fail(`No se pudo agregar: ${insertError.message}`);
    upsert(data as Message);
    setManual("");
    setNote({ text: `«${text}» va en camino a la pantalla` });
  }

  const pending = messages.filter((m) => m.status === "pending");
  const counts = {
    visible: messages.filter((m) => m.status === "visible").length,
    hidden: messages.filter((m) => m.status === "hidden").length,
    all: messages.length,
  };
  const shown = messages.filter((m) => filter === "all" || m.status === filter);
  const live = board.status === "live";

  return (
    <>
      <div className={styles.header}>
        <div>
          <Link href={`/admin/${id}`} className={styles.linkButton}>
            <Icon name="arrowLeft" size={16} /> Editar pizarra
          </Link>
          <h1>Moderación · {board.name}</h1>
          <span className={`${styles.badge} ${styles[board.status]}`}>{STATUS_LABEL[board.status]}</span>
        </div>
        {live && (
          <div className={styles.headerActions}>
            <a className={styles.primary} href={`/pantalla/${board.slug}`} target="_blank" rel="noreferrer">
              <Icon name="external" /> Abrir pantalla
            </a>
          </div>
        )}
      </div>

      {!live && <p className={styles.warning}>Esta pizarra no está publicada: los celulares todavía no pueden enviar luces.</p>}

      <div className={styles.modControls}>
        <section className={styles.section}>
          <p className={styles.fieldLabel}>Entradas</p>
          <p className={styles.modState} data-paused={board.entries_paused}>
            <span /> {board.entries_paused ? "En pausa: nadie puede enviar" : "Abiertas: recibiendo luces"}
          </p>
          <button className={board.entries_paused ? styles.primary : styles.secondary} onClick={togglePause}>
            <Icon name={board.entries_paused ? "play" : "pause"} /> {board.entries_paused ? "Reanudar entradas" : "Pausar entradas"}
          </button>
        </section>

        <section className={styles.section}>
          <p className={styles.fieldLabel}>Animación de entrada</p>
          <div className={styles.tabs} role="group" aria-label="Nivel de animación" style={{ flexWrap: "wrap" }}>
            {LEVELS.map(([level, name]) => (
              <button key={name} aria-pressed={(board.fixed_level ?? null) === level} onClick={() => setLevel(level)}>
                {name}
              </button>
            ))}
          </div>
          <p className={styles.muted}>Automática elige según cuántos nombres llegan juntos.</p>
        </section>

        <section className={styles.section}>
          <p className={styles.fieldLabel}>Agregar un nombre a mano</p>
          <form className={styles.modAdd} onSubmit={addManual}>
            <input
              value={manual}
              onChange={(e) => setManual(e.target.value)}
              maxLength={board.max_chars}
              placeholder="Por ejemplo: Ana"
              aria-label="Nombre para agregar"
            />
            <button className={styles.primary} disabled={!manual.trim()}>
              <Icon name="plus" /> Agregar
            </button>
          </form>
        </section>
      </div>

      {pending.length > 0 && (
        <section className={styles.section}>
          <p className={styles.fieldLabel}>Por aprobar ({pending.length})</p>
          <ul className={styles.modList}>
            {pending.map((m) => (
              <Row key={m.id} m={m} blocked={false}>
                <Action icon="check" label="Aprobar" primary onClick={() => setStatus(m, "visible", `«${m.text}» aprobado`)} />
                <Action icon="x" label="Rechazar" onClick={() => setStatus(m, "hidden", `«${m.text}» rechazado`)} />
              </Row>
            ))}
          </ul>
        </section>
      )}

      <section className={styles.section}>
        <div className={styles.modListHead}>
          <p className={styles.fieldLabel}>Luces</p>
          <div className={styles.tabs} role="group" aria-label="Filtrar luces">
            {(
              [
                ["visible", "En pantalla"],
                ["hidden", "Ocultas"],
                ["all", "Todas"],
              ] as const
            ).map(([key, name]) => (
              <button key={key} aria-pressed={filter === key} onClick={() => setFilter(key)}>
                {name} ({counts[key]})
              </button>
            ))}
          </div>
        </div>
        {shown.length === 0 ? (
          <p className={styles.muted}>Todavía no hay luces aquí. Aparecerán solas en cuanto lleguen.</p>
        ) : (
          <ul className={styles.modList}>
            {shown.map((m) => {
              const device = m.device_id && m.device_id !== MANUAL_DEVICE ? m.device_id : null;
              return (
                <Row key={m.id} m={m} blocked={!!device && blocked.has(device)}>
                  {m.status === "visible" && <Action icon="sparkle" label="Resaltar" onClick={() => highlight(m)} />}
                  {m.status === "visible" ? (
                    <Action icon="eyeOff" label="Ocultar" onClick={() => setStatus(m, "hidden", `«${m.text}» ocultado`)} />
                  ) : (
                    <Action icon="eye" label="Mostrar" onClick={() => setStatus(m, "visible", `«${m.text}» vuelve a la pantalla`)} />
                  )}
                  {device && (
                    <Action
                      icon={blocked.has(device) ? "shield" : "ban"}
                      label={blocked.has(device) ? "Desbloquear" : "Bloquear"}
                      onClick={() => toggleBlock(m)}
                    />
                  )}
                  <Action icon="trash" label="Eliminar" danger onClick={() => remove(m)} />
                </Row>
              );
            })}
          </ul>
        )}
        {messages.length >= LIST_LIMIT && <p className={styles.muted}>Se muestran las {LIST_LIMIT} más recientes.</p>}
      </section>

      {note && (
        <div role="status" className={`${styles.toast} ${note.error ? styles.toastError : ""}`}>
          {!note.error && <Icon name="check" />}
          {note.text}
        </div>
      )}
    </>
  );
}

function Row({ m, blocked, children }: { m: Message; blocked: boolean; children: React.ReactNode }) {
  const time = new Date(m.created_at).toLocaleTimeString("es-EC", { hour: "2-digit", minute: "2-digit", second: "2-digit" });
  return (
    <li className={styles.modRow} data-status={m.status}>
      <div>
        <strong>{m.text}</strong>
        <span className={styles.meta}>
          {time}
          {m.kind === "word" && " · palabra"}
          {m.device_id === MANUAL_DEVICE && " · agregado a mano"}
          {m.status === "hidden" && " · oculto"}
          {blocked && " · celular bloqueado"}
        </span>
      </div>
      <div className={styles.modActions}>{children}</div>
    </li>
  );
}

function Action(props: { icon: IconName; label: string; onClick: () => void; primary?: boolean; danger?: boolean }) {
  return (
    <button
      type="button"
      className={`${props.primary ? styles.primary : styles.ghost} ${props.danger ? styles.modDanger : ""}`}
      onClick={props.onClick}
    >
      <Icon name={props.icon} size={16} /> {props.label}
    </button>
  );
}
