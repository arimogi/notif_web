"use client";

import { FormEvent, useCallback, useEffect, useRef, useState } from "react";

type Notification = {
  id: string;
  message: string;
  ip_address: string | null;
  created_at: string;
};

function formatDate(value: string) {
  return new Intl.DateTimeFormat("id-ID", {
    dateStyle: "medium", timeStyle: "medium",
    timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
  }).format(new Date(value));
}

export default function Dashboard() {
  const [authenticated, setAuthenticated] = useState<boolean | null>(null);
  const [password, setPassword] = useState("");
  const [loginError, setLoginError] = useState("");
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const [actionError, setActionError] = useState("");
  const requestInFlight = useRef(false);

  const loadNotifications = useCallback(async (quiet = false) => {
    if (requestInFlight.current) return;
    requestInFlight.current = true;
    if (!quiet) setLoading(true);
    try {
      const response = await fetch("/api/notifications", { cache: "no-store" });
      if (response.status === 401) {
        setAuthenticated(false);
        return;
      }
      if (!response.ok) throw new Error("Gagal mengambil notifikasi.");
      const data = await response.json();
      setNotifications(data.notifications);
      setTotal(data.total);
      setLastUpdated(new Date());
      setAuthenticated(true);
      setActionError("");
    } catch (error) {
      setActionError(error instanceof Error ? error.message : "Terjadi kesalahan.");
    } finally {
      requestInFlight.current = false;
      if (!quiet) setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadNotifications();
  }, [loadNotifications]);

  useEffect(() => {
    if (!authenticated) return;
    const poll = () => {
      if (document.visibilityState === "visible") void loadNotifications(true);
    };
    const timer = window.setInterval(poll, 5000);
    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") void loadNotifications(true);
    };
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [authenticated, loadNotifications]);

  async function handleLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoginError("");
    try {
      const response = await fetch("/api/auth/login", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      const data = await response.json();
      if (!response.ok) {
        setLoginError(data.error || "Login gagal.");
        return;
      }
      setPassword("");
      setAuthenticated(true);
      await loadNotifications();
    } catch {
      setLoginError("Tidak dapat terhubung ke server.");
    }
  }

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    setAuthenticated(false);
    setNotifications([]);
    setTotal(0);
  }

  async function deleteNotification(id: string) {
    if (!window.confirm("Hapus notifikasi ini?")) return;
    const response = await fetch(`/api/notifications?id=${id}`, { method: "DELETE" });
    if (!response.ok) {
      setActionError("Gagal menghapus notifikasi.");
      return;
    }
    await loadNotifications(true);
  }

  async function clearAll() {
    if (!window.confirm("Hapus seluruh notifikasi? Tindakan ini tidak dapat dibatalkan.")) return;
    const response = await fetch("/api/notifications", { method: "DELETE" });
    if (!response.ok) {
      setActionError("Gagal menghapus semua notifikasi.");
      return;
    }
    await loadNotifications(true);
  }

  if (authenticated === null) {
    return <main className="center-screen"><div className="loading-card">Memuat MyNotif…</div></main>;
  }

  if (!authenticated) {
    return (
      <main className="center-screen">
        <form className="login-card" onSubmit={handleLogin}>
          <div className="brand-mark">N</div>
          <p className="eyebrow">PRIVATE NOTIFICATION INBOX</p>
          <h1>Welcome to MyNotif</h1>
          <p className="muted">Masukkan password dashboard untuk melanjutkan.</p>
          <label htmlFor="password">Dashboard password</label>
          <input id="password" type="password" autoComplete="current-password"
            value={password} onChange={(event) => setPassword(event.target.value)} required />
          {loginError && <p className="error">{loginError}</p>}
          <button className="primary-button full-button" type="submit">Sign in</button>
        </form>
      </main>
    );
  }

  return (
    <main className="app-shell">
      <header className="topbar">
        <div className="brand">
          <div className="brand-mark small">N</div>
          <div><strong>MyNotif</strong><span>Notification inbox</span></div>
        </div>
        <div className="top-actions">
          <span className="live-indicator"><i /> Live polling · 5s</span>
          <button className="text-button" onClick={logout}>Sign out</button>
        </div>
      </header>

      <section className="welcome">
        <div>
          <p className="eyebrow">NOTIFICATION CENTER</p>
          <h1>Your messages, in one place.</h1>
          <p className="muted">Notifikasi terbaru yang diterima oleh endpoint MyNotif.</p>
        </div>
        <button className="secondary-button" onClick={() => void loadNotifications()} disabled={loading}>
          <span className={loading ? "spin" : ""}>↻</span> Refresh
        </button>
      </section>

      <section className="stats-grid">
        <article className="stat-card">
          <span className="stat-icon blue">▤</span>
          <div><p>Total tersimpan</p><strong>{total.toLocaleString("id-ID")}</strong><small>Seluruh notifikasi</small></div>
        </article>
        <article className="stat-card">
          <span className="stat-icon green">◉</span>
          <div><p>Ditampilkan</p><strong>{notifications.length}</strong><small>Maksimal 50 terbaru</small></div>
        </article>
        <article className="stat-card">
          <span className="stat-icon violet">◷</span>
          <div><p>Pembaruan terakhir</p><strong className="updated-value">{lastUpdated ? lastUpdated.toLocaleTimeString("id-ID") : "—"}</strong><small>Otomatis setiap 5 detik</small></div>
        </article>
      </section>

      <section className="inbox-card">
        <div className="inbox-heading">
          <div><h2>Recent notifications</h2><p className="muted">50 pesan terbaru, diurutkan dari yang paling baru.</p></div>
          <button className="danger-outline" onClick={clearAll} disabled={!notifications.length}>Clear all</button>
        </div>
        {actionError && <p className="error banner-error">{actionError}</p>}
        {notifications.length === 0 ? (
          <div className="empty-state"><div className="empty-icon">♧</div><h3>Belum ada notifikasi</h3><p>Pesan yang dikirim ke endpoint API akan muncul di sini.</p></div>
        ) : (
          <div className="notification-list">
            {notifications.map((item) => (
              <article className="notification-row" key={item.id}>
                <div className="notification-icon">↙</div>
                <div className="notification-content">
                  <p className="message">{item.message}</p>
                  <div className="metadata">
                    <span>⌖ {item.ip_address || "IP tidak tersedia"}</span>
                    <span>◷ {formatDate(item.created_at)}</span>
                    <span className="notification-id">ID #{item.id}</span>
                  </div>
                </div>
                <button className="delete-button" title="Hapus notifikasi" aria-label="Hapus notifikasi"
                  onClick={() => void deleteNotification(item.id)}>×</button>
              </article>
            ))}
          </div>
        )}
        <footer className="inbox-footer">
          <span>Menampilkan {notifications.length} dari {total} notifikasi</span>
          <span><i className="footer-dot" /> Sinkronisasi otomatis aktif</span>
        </footer>
      </section>
      <p className="page-footnote">MyNotif · Built with Next.js and Neon PostgreSQL</p>
    </main>
  );
}
