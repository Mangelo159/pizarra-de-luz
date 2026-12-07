import { notFound } from "next/navigation";
import QrCode from "@/components/QrCode";
import { getBoard } from "@/lib/supabase";
import styles from "./cartel.module.css";

// Se abre directo para proyectar y la pizarra debe leerse fresca.
export const instant = false;

export default async function Page({ params }: PageProps<"/cartel/[slug]">) {
  const { slug } = await params;
  const board = await getBoard(slug);
  if (!board) notFound();

  return (
    <main className={styles.poster} style={{ background: board.bg_color }}>
      <h1>{board.guide_question ?? board.name}</h1>
      <p>Escanea el código y enciende tu luz</p>
      <div className={styles.qr}>
        <QrCode path={`/p/${board.slug}`} size={420} logo={board.logo_url} qrStyle={board.qr_style} />
      </div>
      {board.footer_logos.length > 0 && (
        <footer className={styles.logos}>
          {board.footer_logos.map((src) => (
            // eslint-disable-next-line @next/next/no-img-element -- logos subidos por el equipo
            <img key={src} src={src} alt="" />
          ))}
        </footer>
      )}
    </main>
  );
}
