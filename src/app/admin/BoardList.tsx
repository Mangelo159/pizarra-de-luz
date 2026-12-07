"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { publicClient, type Board } from "@/lib/supabase";
import { Icon } from "@/components/icons";
import styles from "./admin.module.css";

export const STATUS_LABEL: Record<Board["status"], string> = {
  draft: "Borrador",
  live: "Publicada",
  closed: "Cerrada",
};

const randomSuffix = () => Math.random().toString(36).slice(2, 6);

export default function BoardList({ userId }: { userId: string }) {
  const router = useRouter();
  const [boards, setBoards] = useState<Board[] | null>(null);
  const [showArchived, setShowArchived] = useState(false);
  const [error, setError] = useState("");
  const [version, setVersion] = useState(0); // cambiarlo recarga la lista
  const db = publicClient();
  const load = () => setVersion((v) => v + 1);

  useEffect(() => {
    let cancelled = false;
    // Solo las pizarras donde este usuario es parte del equipo.
    db.from("boards")
      .select("*, board_admins!inner(user_id)")
      .eq("board_admins.user_id", userId)
      .order("created_at", { ascending: false })
      .then(({ data, error }) => {
        if (cancelled) return;
        if (error) setError(error.message);
        setBoards((data ?? []) as Board[]);
      });
    return () => {
      cancelled = true;
    };
  }, [db, userId, version]);

  async function create(copyOf?: Board) {
    const id = crypto.randomUUID();
    // Una pizarra nueva parte del estilo de MakerWomenSTEM; luego se ajusta en el editor.
    let row: Partial<Board> = {
      name: "Nueva pizarra",
      slug: `pizarra-${randomSuffix()}`,
      bg_color: "#1E0B38",
      guide_question: "¿Cómo te llamas?",
    };
    if (copyOf) {
      const rest: Record<string, unknown> = { ...copyOf };
      for (const key of ["id", "created_at", "board_admins"]) delete rest[key];
      row = { ...rest, name: `${copyOf.name} (copia)`, slug: `${copyOf.slug}-${randomSuffix()}`, status: "draft", archived: false };
    }
    const { error } = await db.from("boards").insert({ ...row, id, created_by: userId });
    if (error) return setError(`No se pudo crear: ${error.message}`);
    if (copyOf) {
      const { data: words } = await db.from("blocked_words").select("word").eq("board_id", copyOf.id);
      if (words?.length) await db.from("blocked_words").insert(words.map(({ word }) => ({ board_id: id, word })));
    }
    router.push(`/admin/${id}`);
  }

  async function setArchived(board: Board, archived: boolean) {
    const { error } = await db.from("boards").update({ archived }).eq("id", board.id);
    if (error) setError(error.message);
    load();
  }

  const visible = boards?.filter((b) => b.archived === showArchived) ?? [];
  const archivedCount = boards?.filter((b) => b.archived).length ?? 0;

  return (
    <>
      <div className={styles.header}>
        <div>
          <p className={styles.eyebrow}>Panel</p>
          <h1>Mis pizarras</h1>
          <p className={styles.muted}>Crea una pizarra por evento, personalízala y publícala para el proyector.</p>
        </div>
        <button className={styles.primary} onClick={() => create()}>
          <Icon name="plus" /> Nueva pizarra
        </button>
      </div>

      <div className={styles.toolbar}>
        <div className={styles.tabs} role="group" aria-label="Filtrar pizarras">
          <button aria-pressed={!showArchived} onClick={() => setShowArchived(false)}>
            Activas
          </button>
          <button aria-pressed={showArchived} onClick={() => setShowArchived(true)}>
            Archivadas{archivedCount > 0 && ` (${archivedCount})`}
          </button>
        </div>
      </div>
      {error && <p className={styles.error}>{error}</p>}

      {boards === null ? (
        <p className={styles.muted}>Cargando pizarras…</p>
      ) : showArchived && visible.length === 0 ? (
        <p className={styles.empty}>No hay pizarras archivadas.</p>
      ) : (
        <ul className={styles.list}>
          {visible.map((b) => (
            <li key={b.id} className={styles.card}>
              <Link
                href={`/admin/${b.id}`}
                className={styles.thumb}
                style={{ background: b.bg_color, ["--light" as string]: b.trail_color }}
                aria-label={`Editar ${b.name}`}
              >
                <span className={`${styles.badge} ${styles[b.status]}`}>{STATUS_LABEL[b.status]}</span>
              </Link>
              <div className={styles.cardBody}>
                <Link href={`/admin/${b.id}`} className={styles.cardTitle}>
                  {b.name}
                </Link>
                <div className={styles.meta}>
                  <span>/{b.slug}</span>
                  {b.event_date && (
                    <span>
                      <Icon name="calendar" size={14} /> {formatDate(b.event_date)}
                    </span>
                  )}
                </div>
              </div>
              <div className={styles.actions}>
                <Link href={`/admin/${b.id}`} className={styles.ghost}>
                  <Icon name="edit" size={16} /> Editar
                </Link>
                {b.status === "live" && (
                  <Link href={`/admin/${b.id}/moderar`} className={styles.ghost}>
                    <Icon name="shield" size={16} /> Moderar
                  </Link>
                )}
                {b.status === "live" && (
                  <a href={`/pantalla/${b.slug}`} target="_blank" rel="noreferrer" className={styles.ghost}>
                    <Icon name="external" size={16} /> Pantalla
                  </a>
                )}
                <button className={styles.ghost} onClick={() => create(b)}>
                  <Icon name="copy" size={16} /> Duplicar
                </button>
                <button className={styles.ghost} onClick={() => setArchived(b, !b.archived)}>
                  <Icon name={b.archived ? "restore" : "archive"} size={16} /> {b.archived ? "Restaurar" : "Archivar"}
                </button>
              </div>
            </li>
          ))}
          {!showArchived && (
            <li>
              <button className={styles.newCard} onClick={() => create()} style={{ width: "100%" }}>
                <span className={styles.newIcon}>
                  <Icon name="plus" size={24} />
                </span>
                Crear una pizarra nueva
              </button>
            </li>
          )}
        </ul>
      )}
    </>
  );
}

/** "2027-03-08" → "8 mar 2027" */
function formatDate(date: string) {
  return new Date(`${date}T12:00:00`).toLocaleDateString("es", { day: "numeric", month: "short", year: "numeric" });
}
