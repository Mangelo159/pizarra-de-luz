"use client";

import { useEffect, useRef } from "react";
import type QRCodeStyling from "qr-code-styling";
import { qrCenterImage, qrStyleOf, type QrStyle } from "@/lib/qr";

type Props = {
  /** Ruta dentro del sitio, por ejemplo /p/makerwomenstem. */
  path: string;
  size: number;
  logo?: string | null;
  /** Estilo guardado de la pizarra (vacío = por defecto). */
  qrStyle?: Partial<QrStyle> | null;
  /** Muestra botones para descargar PNG y SVG. */
  downloadName?: string;
};

// QR con el estilo elegido para la pizarra.
export default function QrCode({ path, size, logo, qrStyle, downloadName }: Props) {
  const styleKey = JSON.stringify(qrStyle ?? {});
  const box = useRef<HTMLDivElement>(null);
  const qr = useRef<QRCodeStyling | null>(null);

  useEffect(() => {
    let cancelled = false;
    const data = `${location.origin}${path}`;
    const st = qrStyleOf(JSON.parse(styleKey));
    import("qr-code-styling").then(({ default: QR }) => {
      if (cancelled || !box.current) return;
      qr.current = new QR({
        width: size,
        height: size,
        type: "svg",
        data,
        image: qrCenterImage(st, logo),
        margin: 4,
        qrOptions: { errorCorrectionLevel: "H" }, // tolera el logo al centro
        dotsOptions: {
          type: st.dots,
          color: st.color,
          gradient: st.color2
            ? { type: "linear", rotation: Math.PI / 4, colorStops: [{ offset: 0, color: st.color }, { offset: 1, color: st.color2 }] }
            : undefined,
        },
        cornersSquareOptions: { type: st.corners, color: st.cornerColor },
        cornersDotOptions: { type: st.cornerDots, color: st.cornerColor },
        backgroundOptions: { color: st.background },
        // En las miniaturas un margen fijo de 6 px no cabe y la imagen queda con alto negativo.
        imageOptions: { crossOrigin: "anonymous", margin: Math.min(6, Math.round(size / 35)), imageSize: st.logoSize },
      });
      box.current.replaceChildren();
      qr.current.append(box.current);
    });
    return () => {
      cancelled = true;
    };
  }, [path, size, logo, styleKey]);

  return (
    <div>
      <div ref={box} style={{ width: size, height: size, lineHeight: 0 }} role="img" aria-label={`Código QR que lleva a ${path}`} />
      {downloadName && (
        <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
          {(["png", "svg"] as const).map((extension) => (
            <button
              key={extension}
              type="button"
              style={{ minHeight: 44, padding: "0 14px", borderRadius: 10, border: "1px solid #ccc", background: "#fff", color: "#333", font: "inherit", cursor: "pointer" }}
              onClick={() => qr.current?.download({ name: downloadName, extension })}
            >
              Descargar {extension.toUpperCase()}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
