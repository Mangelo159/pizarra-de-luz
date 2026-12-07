import { notFound } from "next/navigation";
import { getBoard } from "@/lib/supabase";
import LightForm from "./LightForm";
import Sky from "./Sky";
import styles from "./form.module.css";

// Se abre directo (QR o proyector) y la pizarra debe leerse fresca en cada visita.
export const instant = false;

export default async function Page({ params }: PageProps<"/p/[slug]">) {
  const { slug } = await params;
  const board = await getBoard(slug);
  if (!board) notFound();

  return (
    <main
      className={styles.page}
      style={{ ["--bg" as string]: board.bg_color, ["--light" as string]: board.trail_color }}
    >
      <Sky />
      <div className={styles.orb} aria-hidden="true" />
      <header className={styles.head}>
        <p className={styles.event}>{board.name}</p>
        <h1 className={styles.title}>Enciende tu luz</h1>
        <p className={styles.lead}>Tu nombre aparecerá brillando en la pantalla del evento.</p>
      </header>
      {board.status === "live" ? (
        <LightForm
          slug={board.slug}
          question={board.guide_question ?? "¿Cómo te llamas?"}
          maxChars={board.max_chars}
          words={board.preset_words}
        />
      ) : (
        <p className={styles.card}>Esta pizarra ya cerró. ¡Gracias por participar!</p>
      )}
      {board.footer_logos.length > 0 && (
        <footer className={styles.logos}>
          {board.footer_logos.map((src) => (
            // eslint-disable-next-line @next/next/no-img-element -- logos subidos por el equipo
            <img key={src} src={src} alt="Logos de los organizadores" />
          ))}
        </footer>
      )}
    </main>
  );
}
