"use client";

import { useEffect, useRef, useState } from "react";
import { createScene } from "./createScene";
import { FONT_CLASSES, loadNameFonts } from "./fonts";
import styles from "./screen.module.css";

const SAMPLE_NAMES =
  "Valentina,Camila,Sofía,Isabella,María José,Daniela,Gabriela,Andrea,Paula,Mariana,Fernanda,Ana,Lucía,Emilia,Martina,Victoria,Natalia,Carolina,Alejandra,Valeria,Doménica,Ariana,Nicole,Melanie,Juliana,Antonella,Renata,Karen,Dayana,Tatiana,Allison,Génesis,Adriana,Patricia,Rosa,Gloria,Elena,Raquel,Silvia,Mónica,Diana,Paola,Viviana,Lorena,Ximena,Pamela,Cristina,Belén,Sara,Noemí,Teresa,Inés,Abigail,Jazmín,Romina,Emily,Samantha,Tamara,Johanna,Milena".split(",");

const START_NAMES = 24;

type Props = { fonts: string[]; bgColor: string; trailColor: string; coreColor: string; words: string[] };

/** Vista previa de la escena real, con botones para simular llegadas. */
// Cambiar un color rehace toda la escena 3D; mientras se arrastra el selector se espera a que pare.
const COLOR_DELAY_MS = 300;

export default function PreviewScene(props: Props) {
  const [run, setRun] = useState(0); // cambiarlo reinicia la escena
  const { bgColor, trailColor, coreColor } = props;
  const [colors, setColors] = useState({ bgColor, trailColor, coreColor });
  useEffect(() => {
    const timer = setTimeout(() => setColors({ bgColor, trailColor, coreColor }), COLOR_DELAY_MS);
    return () => clearTimeout(timer);
  }, [bgColor, trailColor, coreColor]);
  return <PreviewRun key={run} {...props} {...colors} onReset={() => setRun((r) => r + 1)} />;
}

function PreviewRun({ fonts, bgColor, trailColor, coreColor, words, onReset }: Props & { onReset: () => void }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const sceneRef = useRef<ReturnType<typeof createScene> | null>(null);
  const [count, setCount] = useState(0);
  const [toast, setToast] = useState("");
  const sent = useRef(0);

  useEffect(() => {
    let cancelled = false;
    loadNameFonts(fonts).then((loaded) => {
      if (cancelled || !canvasRef.current) return;
      sceneRef.current = createScene(canvasRef.current, {
        fonts: loaded,
        bgColor,
        trailColor,
        coreColor,
        onCount: setCount,
        onAnnounce: setToast,
      });
      // Empieza con algunos nombres para ver cómo luce con gente.
      sceneRef.current.placeInitial(SAMPLE_NAMES.slice(0, START_NAMES).map((text, i) => ({ id: `s${i}`, text })));
      sent.current = START_NAMES;
    });
    return () => {
      cancelled = true;
      sceneRef.current?.dispose();
      sceneRef.current = null;
    };
  }, [fonts, bgColor, trailColor, coreColor]);

  function simulate(n: number) {
    const pool = [...SAMPLE_NAMES, ...words];
    for (let i = 0; i < n; i++) {
      const k = sent.current++;
      sceneRef.current?.enqueue({ id: `s${k}`, text: pool[k % pool.length] });
    }
  }

  return (
    <div>
      <div className={styles.previewBox} style={{ background: bgColor }}>
        <span className={FONT_CLASSES} hidden />
        <canvas ref={canvasRef} className={styles.canvas} aria-label="Vista previa de la pantalla" />
        <div className={styles.previewInfo}>
          <strong>{count}</strong> luces · {toast}
        </div>
      </div>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 12 }}>
        {[1, 3, 10, 20, 120].map((n) => (
          <button key={n} type="button" className={styles.simButton} onClick={() => simulate(n)}>
            Simular {n}
          </button>
        ))}
        <button type="button" className={styles.simButton} onClick={onReset}>
          Reiniciar
        </button>
      </div>
    </div>
  );
}
