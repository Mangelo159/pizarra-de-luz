"use client";

import QrCode from "@/components/QrCode";
import { Icon } from "@/components/icons";
import { DEFAULT_QR, qrStyleOf, qrWarning, type QrStyle } from "@/lib/qr";
import styles from "../admin.module.css";
import { useState } from "react";
import ColorPicker from "./ColorPicker";
import ImageCropper from "./ImageCropper";

// Estilos rápidos: un clic cambia todo el QR. Todos tienen buen contraste para escanearse.
const PRESETS: [string, QrStyle][] = [
  ["Evento", DEFAULT_QR],
  ["Clásico", { ...DEFAULT_QR, dots: "square", corners: "square", cornerDots: "square", color: "#111111", cornerColor: "#111111" }],
  ["Elegante", { ...DEFAULT_QR, dots: "classy-rounded", corners: "extra-rounded", cornerDots: "dot", color: "#1E3A8A", color2: "#6D28D9", cornerColor: "#1E3A8A" }],
  ["Puntos", { ...DEFAULT_QR, dots: "dots", corners: "dot", cornerDots: "dot", color: "#4F1D80", color2: "#037A5B", cornerColor: "#4F1D80", background: "#FFF8E7" }],
];

// Mini dibujos de cada forma (2×2 módulos).
const DOT_SHAPES: [QrStyle["dots"], string, (x: number, y: number) => React.ReactNode][] = [
  ["square", "Cuadrados", (x, y) => <rect x={x} y={y} width="6" height="6" />],
  ["dots", "Puntos", (x, y) => <circle cx={x + 3} cy={y + 3} r="3" />],
  ["rounded", "Redondeados", (x, y) => <rect x={x} y={y} width="6" height="6" rx="1.6" />],
  ["extra-rounded", "Suaves", (x, y) => <rect x={x} y={y} width="6" height="6" rx="2.6" />],
  ["classy", "Hoja", (x, y) => <path d={`M${x} ${y}h6v6h-3a3 3 0 0 1-3-3z`} />],
  ["classy-rounded", "Hoja suave", (x, y) => <path d={`M${x + 3} ${y}h3v3a3 3 0 0 1-3 3h0a3 3 0 0 1-3-3v0a3 3 0 0 1 3-3z`} />],
];

const CORNER_SHAPES: [QrStyle["corners"], QrStyle["cornerDots"], string, React.ReactNode][] = [
  ["square", "square", "Cuadradas", <path key="s" d="M2 2h16v16H2zM5 5v10h10V5zM7.5 7.5h5v5h-5z" fillRule="evenodd" />],
  ["extra-rounded", "square", "Redondeadas", <path key="r" d="M7 2h6a5 5 0 0 1 5 5v6a5 5 0 0 1-5 5H7a5 5 0 0 1-5-5V7a5 5 0 0 1 5-5zM7.5 5A2.5 2.5 0 0 0 5 7.5v5A2.5 2.5 0 0 0 7.5 15h5a2.5 2.5 0 0 0 2.5-2.5v-5A2.5 2.5 0 0 0 12.5 5zM7.5 7.5h5v5h-5z" fillRule="evenodd" />],
  ["dot", "dot", "Círculos", <path key="c" d="M10 2a8 8 0 1 1 0 16 8 8 0 0 1 0-16zm0 3a5 5 0 1 0 0 10 5 5 0 0 0 0-10zm0 2.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5z" fillRule="evenodd" />],
];

const INKS = [
  ["#4F1D80", "Morado"],
  ["#111111", "Negro"],
  ["#1E3A8A", "Azul"],
  ["#037A5B", "Verde"],
] as const;
const BACKGROUNDS = [
  ["#FFFFFF", "Blanco"],
  ["#FFF8E7", "Crema"],
  ["#F4ECFF", "Lila"],
  ["#EAF6FF", "Celeste"],
] as const;

type Props = {
  slug: string;
  logo: string | null;
  value: Partial<QrStyle>;
  onChange: (style: Partial<QrStyle>) => void;
  /** Sube una imagen y devuelve su dirección pública (o null si falló). */
  onUpload: (file: File) => Promise<string | null>;
};

/** Diseñador del código QR: estilos rápidos, formas, colores y logo, con vista previa. */
export default function QrDesigner({ slug, logo, value, onChange, onUpload }: Props) {
  const st = qrStyleOf(value);
  const set = (changes: Partial<QrStyle>) => onChange({ ...st, ...changes });
  const warning = qrWarning(st);
  // Los estilos rápidos cambian formas y colores, pero respetan la imagen del centro elegida.
  const center = { center: st.center, image: st.image, logoSize: st.logoSize };
  const isPreset = (p: QrStyle) => JSON.stringify({ ...p, ...center }) === JSON.stringify(st);

  const [toCrop, setToCrop] = useState<File | null>(null);

  function pickImage(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (file?.type.startsWith("image/")) setToCrop(file);
  }

  async function uploadCropped(file: File) {
    setToCrop(null);
    const url = await onUpload(file);
    if (url) set({ center: "image", image: url });
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
      <div className={styles.qrStage}>
        <div className={styles.qrFrame}>
          <QrCode path={`/p/${slug}`} size={200} logo={logo} qrStyle={st} downloadName={`qr-${slug}`} />
        </div>
      </div>
      {warning && (
        <p className={styles.warning}>
          <Icon name="eye" size={16} /> {warning}
        </p>
      )}

      <div>
        <p className={styles.fieldLabel}>Estilos rápidos</p>
        <div className={styles.presets}>
          {PRESETS.map(([name, preset]) => (
            <button key={name} type="button" className={styles.preset} aria-pressed={isPreset(preset)} onClick={() => onChange({ ...preset, ...center })}>
              <QrCode path={`/p/${slug}`} size={76} logo={logo} qrStyle={{ ...preset, ...center }} />
              {name}
            </button>
          ))}
        </div>
      </div>

      <div>
        <p className={styles.fieldLabel}>Forma de los puntos</p>
        <div className={styles.shapes}>
          {DOT_SHAPES.map(([type, name, draw]) => (
            <button key={type} type="button" className={styles.shape} aria-pressed={st.dots === type} onClick={() => set({ dots: type })}>
              <svg width="30" height="30" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
                {draw(1, 1)}
                {draw(9, 1)}
                {draw(1, 9)}
              </svg>
              {name}
            </button>
          ))}
        </div>
      </div>

      <div>
        <p className={styles.fieldLabel}>Esquinas</p>
        <div className={styles.shapes}>
          {CORNER_SHAPES.map(([corners, cornerDots, name, drawing]) => (
            <button
              key={corners}
              type="button"
              className={styles.shape}
              aria-pressed={st.corners === corners && st.cornerDots === cornerDots}
              onClick={() => set({ corners, cornerDots })}
            >
              <svg width="30" height="30" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                {drawing}
              </svg>
              {name}
            </button>
          ))}
        </div>
      </div>

      <ColorPicker label="Color de los puntos" options={INKS} value={st.color} onChange={(color) => set({ color })} />
      <label className={styles.inline}>
        <input type="checkbox" checked={!!st.color2} onChange={(e) => set({ color2: e.target.checked ? "#037A5B" : null })} />
        Degradado en los puntos
      </label>
      {st.color2 && (
        <ColorPicker label="Segundo color del degradado" options={INKS} value={st.color2} onChange={(color2) => set({ color2 })} />
      )}
      <ColorPicker label="Color de las esquinas" options={INKS} value={st.cornerColor} onChange={(cornerColor) => set({ cornerColor })} />
      <ColorPicker label="Fondo" options={BACKGROUNDS} value={st.background} onChange={(background) => set({ background })} />

      <div style={{ display: "grid", gap: 10 }}>
        <p className={styles.fieldLabel}>Imagen al centro</p>
        <div className={styles.shapes}>
          <button type="button" className={styles.shape} aria-pressed={st.center === "none"} onClick={() => set({ center: "none" })}>
            <Icon name="x" size={22} />
            Sin imagen
          </button>
          <button
            type="button"
            className={styles.shape}
            aria-pressed={st.center === "logo"}
            disabled={!logo}
            title={logo ? undefined : "Primero sube un logo principal en «Opciones avanzadas»"}
            onClick={() => set({ center: "logo" })}
          >
            {logo ? <img src={logo} alt="" width={30} height={30} style={{ objectFit: "contain" }} /> : <Icon name="image" size={22} />}
            Logo principal
          </button>
          <label className={styles.shape} data-on={st.center === "image"} style={{ cursor: "pointer" }}>
            {st.image ? <img src={st.image} alt="" width={30} height={30} style={{ objectFit: "contain" }} /> : <Icon name="plus" size={22} />}
            {st.image ? "Cambiar imagen" : "Subir imagen"}
            <input type="file" accept="image/*" hidden onChange={pickImage} />
          </label>
          {st.image && st.center !== "image" && (
            <button type="button" className={styles.shape} onClick={() => set({ center: "image" })}>
              <img src={st.image} alt="" width={30} height={30} style={{ objectFit: "contain" }} />
              Usar mi imagen
            </button>
          )}
        </div>
        {toCrop && <ImageCropper file={toCrop} onDone={uploadCropped} onCancel={() => setToCrop(null)} />}
        {!logo && <p className={styles.muted}>Para usar el logo principal, súbelo en «Opciones avanzadas».</p>}
        <p className={styles.muted}>Al subirla podrás recortarla y acercarla. Un PNG con fondo transparente queda muy bien.</p>
        {st.center !== "none" && (
          <label>
            Tamaño de la imagen: {Math.round(st.logoSize * 100)} %
            <input
              type="range"
              min={15}
              max={40}
              value={Math.round(st.logoSize * 100)}
              onChange={(e) => set({ logoSize: Number(e.target.value) / 100 })}
            />
          </label>
        )}
      </div>

      <button type="button" className={styles.ghost} style={{ alignSelf: "flex-start" }} onClick={() => onChange({})}>
        <Icon name="restore" size={16} /> Volver al estilo original
      </button>
    </div>
  );
}
