import {
  Audiowide,
  Caveat,
  Dancing_Script,
  Great_Vibes,
  Orbitron,
  Pacifico,
  Sacramento,
  Satisfy,
} from "next/font/google";

// Las tipografías se sirven desde el propio sitio (sin depender de Google en el evento).
const dancing = Dancing_Script({ subsets: ["latin"] });
const pacifico = Pacifico({ weight: "400", subsets: ["latin"] });
const orbitron = Orbitron({ weight: "500", subsets: ["latin"] });
const greatVibes = Great_Vibes({ weight: "400", subsets: ["latin"] });
const caveat = Caveat({ subsets: ["latin"] });
const satisfy = Satisfy({ weight: "400", subsets: ["latin"] });
const audiowide = Audiowide({ weight: "400", subsets: ["latin"] });
const sacramento = Sacramento({ weight: "400", subsets: ["latin"] });

/** Nombre de la tipografía → [familia CSS real, escala para que todas se vean del mismo tamaño]. */
export const NAME_FONTS: Record<string, [family: string, scale: number]> = {
  "Dancing Script": [dancing.style.fontFamily, 1],
  Pacifico: [pacifico.style.fontFamily, 0.72],
  Orbitron: [orbitron.style.fontFamily, 0.56],
  "Great Vibes": [greatVibes.style.fontFamily, 1.15],
  Caveat: [caveat.style.fontFamily, 1.05],
  Satisfy: [satisfy.style.fontFamily, 0.85],
  Audiowide: [audiowide.style.fontFamily, 0.6],
  Sacramento: [sacramento.style.fontFamily, 1.2],
};

/** Clases que obligan al navegador a descargar las tipografías. */
export const FONT_CLASSES = [dancing, pacifico, orbitron, greatVibes, caveat, satisfy, audiowide, sacramento]
  .map((f) => f.className)
  .join(" ");

/** Tipografías elegidas para la pizarra, ya descargadas (espera máximo 3,5 s). */
export async function loadNameFonts(names: string[]) {
  const picked = names.map((name) => NAME_FONTS[name]).filter(Boolean);
  const fonts = picked.length ? picked : Object.values(NAME_FONTS);
  const loaded = Promise.all(fonts.map(([family]) => document.fonts.load(`64px ${family}`)));
  await Promise.race([loaded, new Promise((r) => setTimeout(r, 3500))]);
  return fonts;
}
