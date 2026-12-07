// Estilo del código QR de una pizarra (se guarda en boards.qr_style).

export type QrStyle = {
  dots: "square" | "dots" | "rounded" | "extra-rounded" | "classy" | "classy-rounded";
  corners: "square" | "extra-rounded" | "dot";
  cornerDots: "square" | "dot";
  color: string;
  /** Segundo color: si existe, los puntos llevan degradado. */
  color2: string | null;
  cornerColor: string;
  background: string;
  /** Qué va al centro: nada, el logo principal de la pizarra o una imagen propia del QR. */
  center: "none" | "logo" | "image";
  /** Imagen propia del QR (subida en el editor). */
  image: string | null;
  /** Tamaño de la imagen del centro, de 0,15 a 0,4 del QR. */
  logoSize: number;
};

export const DEFAULT_QR: QrStyle = {
  dots: "rounded",
  corners: "extra-rounded",
  cornerDots: "square",
  color: "#4F1D80",
  color2: null,
  cornerColor: "#037A5B", // verde del evento, oscurecido para que se escanee bien
  background: "#FFFFFF",
  center: "logo",
  image: null,
  logoSize: 0.3,
};

/** Imagen que va al centro del QR, o undefined si no lleva. */
export function qrCenterImage(style: QrStyle, logo: string | null | undefined) {
  if (style.center === "image") return style.image ?? undefined;
  if (style.center === "logo") return logo ?? undefined;
  return undefined;
}

/** Completa lo que falte con el estilo por defecto (pizarras viejas guardan {}). */
export function qrStyleOf(saved: Partial<QrStyle> | null | undefined): QrStyle {
  return { ...DEFAULT_QR, ...saved };
}

function luminance(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** Contraste entre dos colores (1 a 21). */
export function contrast(a: string, b: string) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/** Aviso si el QR podría no escanearse: los puntos deben ser oscuros y bien distintos del fondo. */
export function qrWarning(style: QrStyle): string | null {
  const colors = [style.color, style.color2, style.cornerColor].filter((c): c is string => !!c);
  if (colors.some((c) => contrast(c, style.background) < 3))
    return "Hay poco contraste entre los puntos y el fondo: puede que algunos celulares no lo lean.";
  if (colors.some((c) => luminance(c) > luminance(style.background)))
    return "Los puntos son más claros que el fondo: muchos celulares no leen QR invertidos.";
  return null;
}
