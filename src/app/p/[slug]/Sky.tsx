import styles from "./form.module.css";

// Constelación de fondo: puntos fijos (misma semilla siempre) unidos a sus 2 vecinos más cercanos,
// como una versión pequeña de la esfera de la pantalla.
const POINTS = (() => {
  let seed = 11;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  // Lienzo vertical (56×100), pensado para el celular.
  return Array.from({ length: 34 }, () => ({ x: rand() * 56, y: rand() * 100, r: 0.14 + rand() * 0.26, delay: rand() * 4 }));
})();

const EDGES = (() => {
  const seen = new Set<string>();
  const edges: [number, number][] = [];
  POINTS.forEach((p, i) => {
    POINTS.map((q, j) => [j, (p.x - q.x) ** 2 + (p.y - q.y) ** 2] as const)
      .filter(([j]) => j !== i)
      .sort((a, b) => a[1] - b[1])
      .slice(0, 2)
      .forEach(([j]) => {
        const key = i < j ? `${i}-${j}` : `${j}-${i}`;
        if (!seen.has(key)) {
          seen.add(key);
          edges.push([i, j]);
        }
      });
  });
  return edges;
})();

export default function Sky() {
  return (
    <div className={styles.sky} aria-hidden="true">
      <div className={styles.aurora} />
      <svg className={styles.constellation} viewBox="0 0 56 100" preserveAspectRatio="xMidYMid slice">
        {EDGES.map(([a, b]) => (
          <line key={`${a}-${b}`} x1={POINTS[a].x} y1={POINTS[a].y} x2={POINTS[b].x} y2={POINTS[b].y} />
        ))}
        {POINTS.map((p, i) => (
          <circle key={i} cx={p.x} cy={p.y} r={p.r} style={{ animationDelay: `${p.delay}s` }} />
        ))}
      </svg>
    </div>
  );
}
