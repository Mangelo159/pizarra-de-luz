"use client";

import { Icon } from "@/components/icons";
import styles from "../admin.module.css";

/** Círculos de colores sugeridos con nombre, más uno arcoíris para elegir cualquier color. */
export default function ColorPicker(props: {
  label: string;
  options: readonly (readonly [string, string])[];
  value: string;
  onChange: (color: string) => void;
}) {
  const { label, options, value, onChange } = props;
  const custom = !options.some(([c]) => c.toLowerCase() === value.toLowerCase());
  return (
    <div>
      <p className={styles.fieldLabel}>{label}</p>
      <div className={styles.swatches} role="group" aria-label={label}>
        {options.map(([color, name]) => (
          <button
            key={color}
            type="button"
            className={styles.swatch}
            aria-pressed={color.toLowerCase() === value.toLowerCase()}
            onClick={() => onChange(color)}
          >
            <span className={styles.swatchDot} style={{ background: color }}>
              {color.toLowerCase() === value.toLowerCase() && <Icon name="check" size={20} />}
            </span>
            {name}
          </button>
        ))}
        <label className={`${styles.swatch} ${styles.customColor}`} aria-pressed={custom}>
          <span className={`${styles.swatchDot} ${custom ? "" : styles.rainbow}`} style={custom ? { background: value } : undefined} />
          {custom ? "Personalizado" : "Otro color"}
          <input type="color" value={value} onChange={(e) => onChange(e.target.value)} aria-label={`${label}: otro color`} />
        </label>
      </div>
    </div>
  );
}
