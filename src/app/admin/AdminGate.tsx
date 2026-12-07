"use client";

import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import type { Session } from "@supabase/supabase-js";
import { publicClient } from "@/lib/supabase";
import { BrandMark, Icon } from "@/components/icons";
import styles from "./admin.module.css";

/** Muestra el login si no hay sesión; si la hay, muestra el contenido del panel. */
export default function AdminGate({ children }: { children: (session: Session) => ReactNode }) {
  const [session, setSession] = useState<Session | null | undefined>(undefined);

  useEffect(() => {
    const auth = publicClient().auth;
    auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = auth.onAuthStateChange((_event, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);

  if (session === undefined) return <div className={styles.shell} />;
  if (!session) return <Login />;
  const email = session.user.email ?? "";

  return (
    <div className={styles.shell}>
      <header className={styles.topbar}>
        <div className={styles.topbarInner}>
          <Link href="/admin" className={styles.brand}>
            <BrandMark />
            Pizarra de luz
          </Link>
          <div className={styles.user}>
            <span className={styles.avatar} aria-hidden="true">
              {email[0]}
            </span>
            <span>{email}</span>
            <button className={styles.ghost} onClick={() => publicClient().auth.signOut()}>
              <Icon name="logout" /> Salir
            </button>
          </div>
        </div>
      </header>
      <main className={styles.page}>{children(session)}</main>
    </div>
  );
}

function Login() {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setBusy(true);
    const { error } = await publicClient().auth.signInWithPassword({
      email: String(form.get("email")),
      password: String(form.get("password")),
    });
    setBusy(false);
    if (error) setError("Correo o contraseña incorrectos.");
  }

  return (
    <div className={`${styles.shell} ${styles.loginWrap}`}>
      <div className={styles.loginArt}>
        <h2>Cada nombre, una luz en la pantalla del evento.</h2>
        <p>Crea la pizarra, comparte el QR y mira cómo se enciende la sala.</p>
      </div>
      <div className={styles.loginSide}>
        <form className={`${styles.page} ${styles.login}`} onSubmit={onSubmit}>
          <BrandMark size={48} />
          <div>
            <h1>Hola de nuevo</h1>
            <p className={styles.muted}>Entra con la cuenta del equipo organizador.</p>
          </div>
          <label>
            Correo
            <input name="email" type="email" required autoComplete="email" placeholder="tu@correo.com" />
          </label>
          <label>
            Contraseña
            <input name="password" type="password" required autoComplete="current-password" />
          </label>
          {error && <p className={styles.error}>{error}</p>}
          <button className={styles.primary} disabled={busy}>
            {busy ? "Entrando…" : "Entrar al panel"}
          </button>
        </form>
      </div>
    </div>
  );
}
