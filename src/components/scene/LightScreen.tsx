"use client";

import { useEffect, useRef, useState } from "react";
import { publicClient, type Board, type Message, type ScreenEvent } from "@/lib/supabase";
import { CAPACITY, createScene } from "./createScene";
import QrCode from "@/components/QrCode";
import { Icon } from "@/components/icons";
import { FONT_CLASSES, loadNameFonts } from "./fonts";
import styles from "./screen.module.css";

const TOAST_MS = 4500;

export default function LightScreen({ board }: { board: Board }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [count, setCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<string | null>(null);
  const [online, setOnline] = useState(true);

  useEffect(() => {
    let cancelled = false;
    let toastTimer: ReturnType<typeof setTimeout>;
    const db = publicClient();
    const seen = new Set<string>();
    let scene: ReturnType<typeof createScene> | null = null;
    const early: Message[] = []; // llegados antes de que la escena estuviera lista

    // Llega un mensaje nuevo, aprobado o vuelto a mostrar desde el panel.
    const onMessage = (m: Message) => {
      if (m.status !== "visible" || seen.has(m.id)) return;
      seen.add(m.id);
      if (scene) scene.enqueue(m);
      else early.push(m);
    };

    // Órdenes del panel de moderación.
    const onEvent = (e: ScreenEvent) => {
      if (e.kind === "level") return scene?.setLevel(e.level);
      if (!e.message_id) return;
      if (e.kind === "highlight") return scene?.highlight(e.message_id);
      seen.delete(e.message_id); // si se vuelve a mostrar, entra otra vez
      const i = early.findIndex((m) => m.id === e.message_id);
      if (i >= 0) early.splice(i, 1);
      scene?.remove(e.message_id);
    };

    // Escuchar primero y luego cargar, para no perder mensajes entre ambos pasos.
    const channel = db
      .channel(`board:${board.id}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "messages", filter: `board_id=eq.${board.id}` },
        (payload) => payload.new && "id" in payload.new && onMessage(payload.new as Message),
      )
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "screen_events", filter: `board_id=eq.${board.id}` },
        (payload) => onEvent(payload.new as ScreenEvent),
      )
      .subscribe((status) => setOnline(status === "SUBSCRIBED"));

    (async () => {
      const fonts = await loadNameFonts(board.fonts);
      const { data } = await db
        .from("messages")
        .select("*")
        .eq("board_id", board.id)
        .eq("status", "visible")
        .order("created_at")
        .limit(CAPACITY);
      if (cancelled || !canvasRef.current) return;

      scene = createScene(canvasRef.current, {
        fonts,
        bgColor: board.bg_color,
        trailColor: board.trail_color,
        coreColor: board.core_color,
        onCount: setCount,
        onAnnounce: (text) => {
          setToast(text);
          clearTimeout(toastTimer);
          toastTimer = setTimeout(() => setToast(null), TOAST_MS);
        },
      });
      const initial = (data ?? []) as Message[];
      initial.forEach((m) => seen.add(m.id));
      scene.setLevel(board.fixed_level ?? null);
      scene.placeInitial(initial);
      early.filter((m) => !initial.some((i) => i.id === m.id)).forEach((m) => scene!.enqueue(m));
      setLoading(false);
    })();

    return () => {
      cancelled = true;
      clearTimeout(toastTimer);
      db.removeChannel(channel);
      scene?.dispose();
    };
  }, [board]);

  return (
    <div className={styles.screen} style={{ background: board.bg_color }}>
      {/* Solo para que el navegador descargue las tipografías de los nombres. */}
      <span className={FONT_CLASSES} hidden />
      <canvas ref={canvasRef} className={styles.canvas} aria-label="Esfera 3D de nombres conectados a un núcleo de luz" />
      {loading && <div className={styles.loading}>Encendiendo las luces…</div>}

      <header className={styles.top}>
        {board.logo_url ? (
          // eslint-disable-next-line @next/next/no-img-element -- logo subido por el equipo
          <img src={board.logo_url} alt={board.name} className={styles.logo} />
        ) : (
          <h1 className={styles.name}>{board.name}</h1>
        )}
        <div className={styles.count}>
          <strong>{count}</strong>
          <span>luces encendidas</span>
        </div>
      </header>

      <div className={`${styles.toast} ${toast ? styles.toastOn : ""}`} role="status" aria-live="polite">
        <span className={styles.dot} />
        {toast}
      </div>

      <div className={styles.qr}>
        <QrCode path={`/p/${board.slug}`} size={120} logo={board.logo_url} qrStyle={board.qr_style} />
        <span>Enciende tu luz</span>
      </div>

      {!online && <div className={styles.offline} title="Sin conexión en tiempo real">
          <Icon name="wifiOff" size={14} /> sin conexión
        </div>}

      {board.footer_logos.length > 0 && (
        <footer className={styles.logos}>
          {board.footer_logos.map((src) => (
            // eslint-disable-next-line @next/next/no-img-element -- logos subidos por el equipo, cualquier tamaño
            <img key={src} src={src} alt="Universidad Bolivariana del Ecuador, MakerWomenSTEM, Cofinanciado por la Unión Europea" />
          ))}
        </footer>
      )}
    </div>
  );
}
