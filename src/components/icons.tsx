// Íconos simples de trazo (24x24), en lugar de emojis.
const PATHS = {
  plus: "M12 5v14M5 12h14",
  edit: "M4 20h4L19 9l-4-4L4 16v4zM14 6l4 4",
  copy: "M9 9h10v10H9zM5 15V5h10",
  archive: "M4 7h16v3H4zM6 10v9h12v-9M10 14h4",
  restore: "M4 12a8 8 0 1 0 3-6.2M4 4v4h4",
  external: "M14 4h6v6M20 4l-9 9M18 14v5H5V6h5",
  calendar: "M5 6h14v14H5zM5 10h14M9 4v4M15 4v4",
  palette: "M12 4a8 8 0 1 0 0 16c1 0 1.5-.8 1.2-1.6-.4-1 .3-2.4 1.6-2.4H17a3 3 0 0 0 3-3c0-5-3.6-9-8-9zM8 11h.01M12 8h.01M16 11h.01",
  chat: "M5 5h14v10H9l-4 4z",
  sliders: "M5 7h8M17 7h2M5 17h2M11 17h8M15 5v4M9 15v4",
  qr: "M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2h-2zM18 18h2v2h-2zM14 18h2M18 14h2",
  eye: "M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z",
  logout: "M10 5H5v14h5M14 8l4 4-4 4M18 12H9",
  check: "M5 12l5 5 9-10",
  rocket: "M12 15l-3-3c1-4 4-8 9-8 0 5-4 8-8 9zM9 12H5l2-3h4M12 15v4l3-2v-4M6 18l-2 2",
  arrowLeft: "M19 12H5M11 6l-6 6 6 6",
  image: "M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4M15 9h.01",
  x: "M6 6l12 12M18 6L6 18",
  sparkle: "M12 3l1.8 5.4L19 10l-5.2 1.6L12 17l-1.8-5.4L5 10l5.2-1.6zM19 16l.7 1.8L21.5 18.5l-1.8.7L19 21l-.7-1.8-1.8-.7 1.8-.7z",
  trash: "M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13M10 11v5M14 11v5",
  ban: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM5.6 5.6l12.8 12.8",
  pause: "M8 5v14M16 5v14",
  play: "M7 5l12 7-12 7z",
  shield: "M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z",
  eyeOff: "M3 3l18 18M10.6 6.1A9 9 0 0 1 12 6c6 0 10 6 10 6a17 17 0 0 1-3.1 3.6M6.5 7.6C3.8 9.4 2 12 2 12s4 7 10 7c1.6 0 3-.4 4.3-1M9.9 9.9a3 3 0 0 0 4.2 4.2",
  wifiOff: "M3 3l18 18M8.5 16.5a5 5 0 0 1 7 0M5 13a10 10 0 0 1 5-2.8M19 13a10 10 0 0 0-2.4-1.7M12 20h.01",
} as const;

export type IconName = keyof typeof PATHS;

export function Icon({ name, size = 18 }: { name: IconName; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      style={{ flex: "none" }}
    >
      <path d={PATHS[name]} />
    </svg>
  );
}

/** Logo del panel: una pequeña luz con halo. */
export function BrandMark({ size = 34 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden="true">
      <defs>
        <radialGradient id="brand-glow" cx="50%" cy="50%" r="50%">
          <stop offset="0" stopColor="#fff" />
          <stop offset=".35" stopColor="#ffe28a" />
          <stop offset=".7" stopColor="#ff9f6b" stopOpacity=".45" />
          <stop offset="1" stopColor="#ff9f6b" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="brand-bg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#4f6bed" />
          <stop offset="1" stopColor="#38bdf8" />
        </linearGradient>
      </defs>
      <rect width="40" height="40" rx="11" fill="url(#brand-bg)" />
      <circle cx="20" cy="20" r="14" fill="url(#brand-glow)" />
      <circle cx="20" cy="20" r="4.5" fill="#fff" />
    </svg>
  );
}
