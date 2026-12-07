"use client";

import { useEffect, useRef, useState } from "react";
import Cropper, { type Area } from "react-easy-crop";
import styles from "../admin.module.css";

const OUTPUT_SIZE = 600; // px del cuadrado final: nítido en el cartel y liviano.

type Props = {
  file: File;
  onDone: (cropped: File) => void;
  onCancel: () => void;
};

/** Ventana para recortar, mover y acercar una imagen antes de subirla (siempre sale cuadrada). */
export default function ImageCropper({ file, onDone, onCancel }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [src, setSrc] = useState<string | null>(null);
  const [crop, setCrop] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [area, setArea] = useState<Area | null>(null);

  useEffect(() => {
    if (!dialog.current?.open) dialog.current?.showModal();
    const reader = new FileReader();
    reader.onload = () => setSrc(reader.result as string);
    reader.readAsDataURL(file);
  }, [file]);

  async function confirm() {
    if (!area || !src) return;
    const img = new Image();
    img.src = src;
    await img.decode();
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = OUTPUT_SIZE;
    // El fondo queda transparente: los PNG sin fondo se conservan así.
    canvas
      .getContext("2d")!
      .drawImage(
        img,
        area.x,
        area.y,
        area.width,
        area.height,
        0,
        0,
        OUTPUT_SIZE,
        OUTPUT_SIZE,
      );
    canvas.toBlob(
      (blob) =>
        blob &&
        onDone(new File([blob], "qr-centro.png", { type: "image/png" })),
      "image/png",
    );
  }

  return (
    <dialog
      ref={dialog}
      className={styles.cropDialog}
      onCancel={onCancel}
      aria-label="Ajustar la imagen"
    >
      <h3 style={{ margin: 0 }}>Ajusta la imagen</h3>
      <p className={styles.muted} style={{ margin: 0 }}>
        Arrástrala para moverla y usa la barra para acercarla.
      </p>
      <div className={styles.cropArea}>
        {src && (
          <Cropper
            image={src}
            crop={crop}
            zoom={zoom}
            minZoom={0.5}
            maxZoom={4}
            aspect={1}
            restrictPosition={false}
            onCropChange={setCrop}
            onZoomChange={setZoom}
            onCropComplete={(_, pixels) => setArea(pixels)}
          />
        )}
      </div>
      <label>
        Zoom: {Math.round(zoom * 100)} %
        <input
          type="range"
          min={50}
          max={400}
          value={Math.round(zoom * 100)}
          onChange={(e) => setZoom(Number(e.target.value) / 100)}
        />
      </label>
      <div style={{ display: "flex", gap: 10, justifyContent: "flex-end" }}>
        <button type="button" className={styles.ghost} onClick={onCancel}>
          Cancelar
        </button>
        <button
          type="button"
          className={styles.primary}
          onClick={confirm}
          disabled={!area}
        >
          Usar esta imagen
        </button>
      </div>
    </dialog>
  );
}
