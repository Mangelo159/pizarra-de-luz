"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { RULES_HINT, firstInvalidChar, normalize, validateText } from "@/lib/text";
import { Icon } from "@/components/icons";
import styles from "./form.module.css";

type Pending = { text: string; kind: "name" | "word" };
type Status = { text: string; error?: boolean; ok?: boolean };

const RETRY_MS = 5000;

function deviceId(): string {
  let id = localStorage.getItem("deviceId");
  if (!id) localStorage.setItem("deviceId", (id = crypto.randomUUID()));
  return id;
}

export default function LightForm(props: {
  slug: string;
  question: string;
  maxChars: number;
  words: string[];
}) {
  const { slug, question, maxChars, words } = props;
  const outboxKey = `outbox:${slug}`;
  const [value, setValue] = useState("");
  const [status, setStatus] = useState<Status>({ text: RULES_HINT });
  const [flight, setFlight] = useState(0); // cambia en cada envío exitoso: lanza la luz hacia arriba
  const sending = useRef(false);
  const retryTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

  // Bandeja local: si no hay señal, el nombre se guarda y se reintenta solo.
  const readOutbox = useCallback(
    (): Pending[] => JSON.parse(localStorage.getItem(outboxKey) ?? "[]"),
    [outboxKey],
  );
  const writeOutbox = useCallback(
    (items: Pending[]) => localStorage.setItem(outboxKey, JSON.stringify(items)),
    [outboxKey],
  );

  const flush = useCallback(async () => {
    if (sending.current) return;
    sending.current = true;
    clearTimeout(retryTimer.current);
    try {
      let items = readOutbox();
      while (items.length) {
        setStatus({ text: "Enviando…" });
        let res: Response;
        try {
          res = await fetch("/api/messages", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ slug, deviceId: deviceId(), ...items[0] }),
          });
        } catch {
          setStatus({ text: "Sin conexión. Tu luz se enviará sola en cuanto haya señal." });
          retryTimer.current = setTimeout(flush, RETRY_MS);
          return;
        }
        if (res.status >= 500) {
          setStatus({ text: "Reintentando en unos segundos…" });
          retryTimer.current = setTimeout(flush, RETRY_MS);
          return;
        }
        const sent = items[0];
        items = items.slice(1);
        writeOutbox(items);
        if (res.ok) {
          setStatus({ text: `¡Listo! «${sent.text}» va en camino a la pantalla`, ok: true });
          setFlight(Date.now());
        }
        else {
          const { error } = await res.json().catch(() => ({ error: "No se pudo enviar." }));
          setStatus({ text: error, error: true });
        }
      }
    } finally {
      sending.current = false;
    }
  }, [slug, readOutbox, writeOutbox]);

  useEffect(() => {
    // Si quedó algo pendiente de una visita anterior, enviarlo.
    if (readOutbox().length) flush();
    addEventListener("online", flush);
    return () => {
      removeEventListener("online", flush);
      clearTimeout(retryTimer.current);
    };
  }, [flush, readOutbox]);

  function send(raw: string, kind: Pending["kind"]) {
    const error = validateText(raw, maxChars);
    if (error) return setStatus({ text: error, error: true });
    writeOutbox([...readOutbox(), { text: normalize(raw), kind }]);
    setValue("");
    flush();
  }

  function onChange(next: string) {
    setValue(next);
    const bad = firstInvalidChar(next);
    if (bad) setStatus({ text: `No se permite el carácter «${bad}». ${RULES_HINT}`, error: true });
    else if ([...next].length >= maxChars)
      setStatus({ text: `Llegaste al máximo de ${maxChars} caracteres.` });
    else setStatus({ text: RULES_HINT });
  }

  const length = [...value].length;

  return (
    <form
      className={styles.form}
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        send(value, "name");
      }}
    >
      <label htmlFor="light" className={styles.question}>
        {question}
      </label>
      <div className={styles.field}>
        <input
          id="light"
          className={styles.input}
          value={value}
          maxLength={maxChars}
          autoComplete="off"
          autoCapitalize="words"
          placeholder="Escribe tu nombre o una palabra"
          aria-describedby="status"
          onChange={(e) => onChange(e.target.value)}
        />
        <span className={`${styles.counter} ${length >= maxChars ? styles.counterMax : ""}`}>
          {length}/{maxChars}
        </span>
      </div>
      <p id="status" role="status" className={`${styles.status} ${status.error ? styles.error : ""} ${status.ok ? styles.ok : ""}`}>
        {status.ok && <Icon name="sparkle" size={18} />}
        {status.text}
      </p>
      <button type="submit" className={styles.go}>
        <Icon name="sparkle" size={20} /> Encender mi luz
      </button>
      {flight > 0 && <span key={flight} className={styles.flight} aria-hidden="true" />}
      {words.length > 0 && (
        <>
          <p className={styles.divider}>
            <span>
              <Icon name="sparkle" size={14} /> o elige una palabra
            </span>
          </p>
          <div className={styles.chips}>
            {words.map((word) => (
              <button key={word} type="button" className={styles.chip} onClick={() => send(word, "word")}>
                {word}
              </button>
            ))}
          </div>
        </>
      )}
    </form>
  );
}
