"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import PreviewScene from "@/components/scene/PreviewScene";
import { NAME_FONTS } from "@/components/scene/fonts";
import { publicClient, type Board } from "@/lib/supabase";
import { normalize, validateText } from "@/lib/text";
import AdminGate from "../AdminGate";
import { STATUS_LABEL } from "../BoardList";
import ColorPicker from "./ColorPicker";
import QrDesigner from "./QrDesigner";
import { Icon, type IconName } from "@/components/icons";
import styles from "../admin.module.css";

const MAX_LOGO_BYTES = 2 * 1024 * 1024;

// Colores sugeridos: un clic y listo; "Otro" abre el selector libre.
const BACKGROUNDS = [
  ["#1E0B38", "Violeta noche"],
  ["#0B1638", "Azul noche"],
  ["#062A22", "Verde noche"],
  ["#07070A", "Negro"],
] as const;
const LIGHTS = [
  ["#FDC80A", "Amarillo"],
  ["#B765ED", "Lila"],
  ["#04B686", "Verde"],
  ["#4CC9F0", "Celeste"],
] as const;

/** "Feria de Ciencia 2027" → "feria-de-ciencia-2027" */
const slugify = (text: string) =>
  text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);

/** Revisa la pizarra antes de guardar. Devuelve el error en español o null. */
function checkBoard(b: Board): string | null {
  if (!b.name.trim()) return "La pizarra necesita un nombre.";
  if (!/^[a-z0-9-]+$/.test(b.slug)) return "El enlace solo puede tener minúsculas sin tildes, números y guiones.";
  if (!(b.max_chars >= 1 && b.max_chars <= 40)) return "El máximo de caracteres debe estar entre 1 y 40.";
  if (b.fonts.length === 0) return "Elige al menos una tipografía.";
  for (const w of b.preset_words) {
    const error = validateText(w, b.max_chars);
    if (error) return `Palabra «${w}»: ${error}`;
  }
  return null;
}

export function EditorWithLogin({ id }: { id: string }) {
  return <AdminGate>{() => <BoardEditor id={id} />}</AdminGate>;
}

function BoardEditor({ id }: { id: string }) {
  const db = publicClient();
  const [board, setBoard] = useState<Board | null | undefined>(undefined);
  const [blocked, setBlocked] = useState<string[]>([]);
  const [slugTouched, setSlugTouched] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [message, setMessage] = useState<{ text: string; error?: boolean } | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    (async () => {
      const { data } = await db.from("boards").select("*").eq("id", id).maybeSingle();
      const { data: words } = await db.from("blocked_words").select("word").eq("board_id", id);
      setBoard(data as Board | null);
      setBlocked((words ?? []).map((b: { word: string }) => b.word));
    })();
  }, [db, id]);

  useEffect(() => {
    if (!message || message.error) return;
    const timer = setTimeout(() => setMessage(null), 3000);
    return () => clearTimeout(timer);
  }, [message]);

  if (board === undefined) return <p className={styles.muted}>Cargando pizarra…</p>;
  if (board === null)
    return (
      <p>
        No encontramos esta pizarra o no tienes permiso. <Link href="/admin">Volver</Link>
      </p>
    );

  const live = board.status === "live";
  const update = (changes: Partial<Board>) => {
    setBoard({ ...board, ...changes });
    setDirty(true);
    setMessage(null);
  };

  async function save(extra: Partial<Board> = {}) {
    const next = { ...board!, ...extra };
    const error = checkBoard(next);
    if (error) return setMessage({ text: error, error: true });
    setBusy(true);
    const { error: saveError } = await db
      .from("boards")
      .update({
        name: next.name.trim(),
        slug: next.slug,
        event_date: next.event_date || null,
        status: next.status,
        logo_url: next.logo_url,
        qr_style: next.qr_style,
        footer_logos: next.footer_logos,
        bg_color: next.bg_color,
        trail_color: next.trail_color,
        core_color: next.core_color,
        fonts: next.fonts,
        preset_words: next.preset_words,
        max_chars: next.max_chars,
        guide_question: next.guide_question?.trim() || null,
        moderation_mode: next.moderation_mode,
      })
      .eq("id", id);
    if (saveError) {
      setBusy(false);
      const taken = saveError.code === "23505"; // enlace repetido
      return setMessage({ text: taken ? "Ese enlace ya lo usa otra pizarra. Cambia el nombre o el enlace." : `No se pudo guardar: ${saveError.message}`, error: true });
    }
    // Palabras bloqueadas: se reemplaza la lista completa.
    const blockedError =
      (await db.from("blocked_words").delete().eq("board_id", id)).error ??
      (blocked.length ? (await db.from("blocked_words").insert(blocked.map((word) => ({ board_id: id, word })))).error : null);
    setBusy(false);
    if (blockedError) return setMessage({ text: `No se guardaron las palabras bloqueadas: ${blockedError.message}`, error: true });
    setBoard(next);
    setDirty(false);
    setMessage({ text: extra.status === "live" ? "¡Pantalla publicada!" : "Cambios guardados" });
  }

  async function upload(file: File): Promise<string | null> {
    if (!file.type.startsWith("image/")) return setMessage({ text: "El archivo debe ser una imagen.", error: true }), null;
    if (file.size > MAX_LOGO_BYTES) return setMessage({ text: "La imagen pesa más de 2 MB.", error: true }), null;
    const ext = file.name.split(".").pop()?.toLowerCase() || "png";
    const path = `${id}/${crypto.randomUUID()}.${ext}`;
    const { error } = await db.storage.from("logos").upload(path, file);
    if (error) return setMessage({ text: `No se pudo subir: ${error.message}`, error: true }), null;
    return db.storage.from("logos").getPublicUrl(path).data.publicUrl;
  }

  const pickFile = (onUrl: (url: string) => void) => async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    const url = file && (await upload(file));
    if (url) onUrl(url);
  };

  return (
    <>
      <div className={styles.header}>
        <div>
          <Link href="/admin" className={styles.linkButton}>
            <Icon name="arrowLeft" size={16} /> Mis pizarras
          </Link>
          <h1>{board.name || "Sin nombre"}</h1>
          <span className={`${styles.badge} ${styles[board.status]}`}>{STATUS_LABEL[board.status]}</span>
        </div>
        <div className={styles.headerActions}>
          <button className={styles.secondary} disabled={busy || !dirty} onClick={() => save()}>
            <Icon name="check" /> {busy ? "Guardando…" : dirty ? "Guardar cambios" : "Todo guardado"}
          </button>
          <Link className={styles.secondary} href={`/admin/${id}/moderar`}>
            <Icon name="shield" /> Moderar
          </Link>
          {live ? (
            <a className={styles.primary} href={`/pantalla/${board.slug}`} target="_blank" rel="noreferrer">
              <Icon name="external" /> Abrir pantalla
            </a>
          ) : (
            <button className={styles.primary} disabled={busy} onClick={() => save({ status: "live" })}>
              <Icon name="rocket" /> Publicar pantalla
            </button>
          )}
        </div>
      </div>

      <div className={styles.editor}>
        <div className={styles.form}>
          <section className={styles.section}>
            <SectionHead icon="calendar" title="El evento" text="Cómo se llama y qué verán en el celular." />
            <div className={styles.grid2}>
              <label>
                Nombre
                <input
                  value={board.name}
                  placeholder="Ej. Feria de Ciencia 2027"
                  onChange={(e) =>
                    update({
                      name: e.target.value,
                      ...(!live && !slugTouched && { slug: slugify(e.target.value) || board.slug }),
                    })
                  }
                />
              </label>
              <label>
                Fecha
                <input type="date" value={board.event_date ?? ""} onChange={(e) => update({ event_date: e.target.value })} />
              </label>
            </div>
            <label>
              Pregunta en el celular
              <input
                value={board.guide_question ?? ""}
                placeholder="¿Cómo te llamas?"
                onChange={(e) => update({ guide_question: e.target.value })}
              />
            </label>
          </section>

          <section className={styles.section}>
            <SectionHead icon="palette" title="Colores y logos" text="Mira el resultado al instante en la vista previa." />
            <ColorPicker label="Fondo" options={BACKGROUNDS} value={board.bg_color} onChange={(bg_color) => update({ bg_color })} />
            <ColorPicker
              label="Color de la luz"
              options={LIGHTS}
              value={board.trail_color}
              onChange={(trail_color) => update({ trail_color })}
            />
            <div>
              <p className={styles.fieldLabel}>Logos del pie de pantalla</p>
              <div className={styles.logos}>
                {board.footer_logos.map((src, i) => (
                  <figure key={src}>
                    {/* eslint-disable-next-line @next/next/no-img-element -- vista previa de un archivo subido */}
                    <img src={src} alt={`Logo ${i + 1}`} />
                    <button
                      type="button"
                      aria-label={`Quitar logo ${i + 1}`}
                      onClick={() => update({ footer_logos: board.footer_logos.filter((l) => l !== src) })}
                    >
                      <Icon name="x" size={16} />
                    </button>
                  </figure>
                ))}
                <UploadButton label="Agregar logo" onChange={pickFile((url) => update({ footer_logos: [...board.footer_logos, url] }))} />
              </div>
            </div>
          </section>

          <section className={styles.section}>
            <SectionHead icon="chat" title="Palabras para elegir" text="Botones en el celular para quien prefiera no escribir su nombre." />
            <ChipEditor items={board.preset_words} placeholder="Ej. Curiosidad" onChange={(preset_words) => update({ preset_words })} />
          </section>

          <details className={styles.section}>
            <summary>
              <SectionHead icon="sliders" title="Opciones avanzadas" text="Enlace, tipografías, moderación y más." chevron />
            </summary>
            <label>
              Enlace del formulario
              <input
                value={board.slug}
                onChange={(e) => {
                  setSlugTouched(true);
                  update({ slug: slugify(e.target.value) });
                }}
              />
              <span className={styles.muted}>
                Quedará en /p/{board.slug}
                {live && ". Cuidado: si lo cambias, el QR ya impreso dejará de funcionar."}
              </span>
            </label>
            <div className={styles.grid2}>
              <label>
                Máximo de caracteres
                <input type="number" min={1} max={40} value={board.max_chars} onChange={(e) => update({ max_chars: Number(e.target.value) })} />
              </label>
              <div>
                <p className={styles.fieldLabel}>Color del núcleo</p>
                <label className={`${styles.swatch} ${styles.customColor}`} style={{ alignItems: "flex-start" }}>
                  <span className={styles.swatchDot} style={{ background: board.core_color }} />
                  <input type="color" value={board.core_color} onChange={(e) => update({ core_color: e.target.value })} aria-label="Color del núcleo" />
                </label>
              </div>
            </div>
            <div>
              <p className={styles.fieldLabel}>Moderación</p>
              <div style={{ display: "grid", gap: 8 }}>
                {(
                  [
                    ["direct", "Los nombres aparecen al instante"],
                    ["approval", "El equipo aprueba cada nombre antes de que aparezca"],
                  ] as const
                ).map(([value, label]) => (
                  <label key={value} className={styles.radioCard}>
                    <input type="radio" name="moderation" checked={board.moderation_mode === value} onChange={() => update({ moderation_mode: value })} />
                    {label}
                  </label>
                ))}
              </div>
            </div>
            <div>
              <p className={styles.fieldLabel}>Logo principal (arriba en la pantalla y al centro del QR)</p>
              <div className={styles.logos}>
                {board.logo_url && (
                  <figure>
                    {/* eslint-disable-next-line @next/next/no-img-element -- vista previa de un archivo subido */}
                    <img src={board.logo_url} alt="Logo principal" />
                    <button type="button" aria-label="Quitar logo principal" onClick={() => update({ logo_url: null })}>
                      <Icon name="x" size={16} />
                    </button>
                  </figure>
                )}
                {!board.logo_url && <UploadButton label="Subir logo" onChange={pickFile((logo_url) => update({ logo_url }))} />}
              </div>
            </div>
            <div>
              <p className={styles.fieldLabel}>Tipografías de los nombres (se alternan)</p>
              <div className={styles.fonts}>
                {Object.entries(NAME_FONTS).map(([name, [family]]) => (
                  <label key={name} className={styles.fontOption} style={{ fontFamily: family }}>
                    <input
                      type="checkbox"
                      checked={board.fonts.includes(name)}
                      onChange={(e) => update({ fonts: e.target.checked ? [...board.fonts, name] : board.fonts.filter((f) => f !== name) })}
                    />
                    {name}
                  </label>
                ))}
              </div>
            </div>
            <div>
              <p className={styles.fieldLabel}>Palabras bloqueadas</p>
              <p className={styles.muted} style={{ marginBottom: 8 }}>
                Se rechaza cualquier nombre que las contenga.
              </p>
              <ChipEditor
                items={blocked}
                placeholder="Palabra a bloquear"
                allowAny
                danger
                onChange={(words) => {
                  setBlocked(words.map((w) => w.toLowerCase()));
                  setDirty(true);
                }}
              />
            </div>
          </details>
        </div>

        <aside className={styles.side}>
          <section className={`${styles.section} ${styles.previewCard}`}>
            <div className={styles.previewHead}>
              <SectionHead icon="eye" title="Vista previa" text="Así se verá en el proyector." />
            </div>
            <div className={styles.previewBody}>
              <PreviewScene
                fonts={board.fonts}
                bgColor={board.bg_color}
                trailColor={board.trail_color}
                coreColor={board.core_color}
                words={board.preset_words}
              />
            </div>
          </section>
          <section className={styles.section}>
            <SectionHead icon="qr" title="Código QR" text={live ? "Personalízalo y descárgalo." : "Personalízalo; funcionará cuando publiques la pantalla."} />
            <QrDesigner slug={board.slug} logo={board.logo_url} value={board.qr_style} onChange={(qr_style) => update({ qr_style })} onUpload={upload} />
            <nav className={styles.links} aria-label="Enlaces de la pizarra">
              <a href={`/cartel/${board.slug}`} target="_blank" rel="noreferrer">
                Cartel para proyectar <Icon name="external" size={16} />
              </a>
              <a href={`/p/${board.slug}`} target="_blank" rel="noreferrer">
                Formulario del celular <Icon name="external" size={16} />
              </a>
              {live && (
                <a href={`/pantalla/${board.slug}`} target="_blank" rel="noreferrer">
                  Pantalla del proyector <Icon name="external" size={16} />
                </a>
              )}
            </nav>
          </section>
        </aside>
      </div>

      {message && (
        <div role="status" className={`${styles.toast} ${message.error ? styles.toastError : ""}`}>
          {!message.error && <Icon name="check" />}
          {message.text}
        </div>
      )}
    </>
  );
}

function SectionHead(props: { icon: IconName; title: string; text: string; chevron?: boolean }) {
  return (
    <div className={styles.sectionHead} style={{ width: "100%" }}>
      <span className={styles.sectionIcon}>
        <Icon name={props.icon} />
      </span>
      <div>
        <h2>{props.title}</h2>
        <p>{props.text}</p>
      </div>
      {props.chevron && (
        <span className={styles.chevron}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <path d="M6 9l6 6 6-6" />
          </svg>
        </span>
      )}
    </div>
  );
}

function UploadButton({ label, onChange }: { label: string; onChange: (e: React.ChangeEvent<HTMLInputElement>) => void }) {
  return (
    <label className={styles.upload}>
      <Icon name="image" /> {label}
      <input type="file" accept="image/*" onChange={onChange} />
    </label>
  );
}

/** Lista de palabras: se agregan con Enter o con el botón, y se quitan con la X. */
function ChipEditor(props: { items: string[]; placeholder: string; allowAny?: boolean; danger?: boolean; onChange: (items: string[]) => void }) {
  const { items, placeholder, allowAny, danger, onChange } = props;
  const [draft, setDraft] = useState("");
  const add = () => {
    const word = allowAny ? draft.trim() : normalize(draft);
    if (word && !items.includes(word)) onChange([...items, word]);
    setDraft("");
  };
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
      {items.length > 0 && (
        <div className={styles.chips}>
          {items.map((item) => (
            <span key={item} className={`${styles.chip} ${danger ? styles.chipDanger : ""}`}>
              {item}
              <button type="button" aria-label={`Quitar ${item}`} onClick={() => onChange(items.filter((i) => i !== item))}>
                <Icon name="x" size={15} />
              </button>
            </span>
          ))}
        </div>
      )}
      <div className={styles.chipInput}>
        <input
          value={draft}
          placeholder={placeholder}
          aria-label={placeholder}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              add();
            }
          }}
        />
        <button type="button" className={styles.secondary} onClick={add} disabled={!draft.trim()}>
          <Icon name="plus" /> Agregar
        </button>
      </div>
    </div>
  );
}
