// Reglas del texto, compartidas por el formulario y el servidor.

export const DEFAULT_MAX_CHARS = 15;
export const RULES_HINT = "Solo letras (con tildes y ñ) y espacios. Sin números ni símbolos.";

const ALLOWED_CHAR = /[A-Za-zÁÉÍÓÚáéíóúÑñÜü ]/;

/** Quita espacios de más: "  Ana   María " → "Ana María". */
export function normalize(text: string): string {
  return text.trim().replace(/\s+/g, " ");
}

/** Primer carácter no permitido, o null si todo está bien. */
export function firstInvalidChar(text: string): string | null {
  for (const ch of text) if (!ALLOWED_CHAR.test(ch)) return ch;
  return null;
}

/** Mensaje de error en español, o null si el texto es válido. */
export function validateText(raw: string, maxChars: number): string | null {
  const text = normalize(raw);
  if (!text) return "Escribe tu nombre o elige una palabra.";
  const bad = firstInvalidChar(text);
  if (bad) return `No se permite el carácter «${bad}». ${RULES_HINT}`;
  if ([...text].length > maxChars) return `Máximo ${maxChars} caracteres.`;
  return null;
}
