"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Bell, CheckCheck, Crown, HandCoins, MessageSquare, Phone, Store } from "lucide-react";
import type { SessionUser } from "@/lib/auth";
import { timeAgo } from "@/lib/constants";

interface NotificationItem {
  id: string;
  type: string;
  title: string;
  message: string;
  link: string | null;
  isRead: boolean;
  createdAt: string;
}

const TYPE_STYLES: Record<string, { bg: string; text: string }> = {
  inquiry: { bg: "bg-[#e8f6ef]", text: "text-[#0a6b49]" },
  offer: { bg: "bg-[#fff4e0]", text: "text-[#b54708]" },
  lead: { bg: "bg-[#e8f6ef]", text: "text-[#0a6b49]" },
  listing: { bg: "bg-[#e0e7ff]", text: "text-[#4338ca]" },
  package: { bg: "bg-[#fef3c7]", text: "text-[#b45309]" },
  system: { bg: "bg-[#f4f6fa]", text: "text-[#3b4863]" },
};

function NotificationIcon({ type }: { type: string }) {
  const cls = "w-4 h-4";
  if (type === "offer") return <HandCoins className={cls} />;
  if (type === "inquiry") return <MessageSquare className={cls} />;
  if (type === "lead") return <Phone className={cls} />;
  if (type === "listing") return <Store className={cls} />;
  if (type === "package") return <Crown className={cls} />;
  return <Bell className={cls} />;
}

export function NotificationBell({
  user,
  variant = "dark",
}: {
  user: SessionUser | null;
  variant?: "dark" | "light";
}) {
  const router = useRouter();
  const userId = user?.id ?? "";
  const [open, setOpen] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [toasts, setToasts] = useState<NotificationItem[]>([]);
  const knownIds = useRef<Set<string>>(new Set());
  const initialized = useRef(false);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const fetchNotifications = useCallback(async () => {
    if (!userId) return;
    try {
      const res = await fetch("/api/notifications", { cache: "no-store" });
      if (!res.ok) return;
      const data = (await res.json()) as {
        notifications: NotificationItem[];
        unreadCount: number;
      };
      setNotifications(data.notifications);
      setUnreadCount(data.unreadCount);

      if (initialized.current) {
        const fresh = data.notifications.filter(
          (n) => !n.isRead && !knownIds.current.has(n.id)
        );
        if (fresh.length > 0) {
          const incoming = fresh.slice(0, 2);
          setToasts((prev) => [...incoming, ...prev].slice(0, 3));
          for (const item of incoming) {
            setTimeout(() => dismissToast(item.id), 6500);
          }
        }
      }
      for (const n of data.notifications) knownIds.current.add(n.id);
      initialized.current = true;
    } catch {
      // polling can silently retry on the next tick
    }
  }, [dismissToast, userId]);

  useEffect(() => {
    if (!userId) return;
    const initialTimer = setTimeout(() => {
      void fetchNotifications();
    }, 0);
    const timer = setInterval(() => {
      void fetchNotifications();
    }, 12000);
    const onFocus = () => {
      void fetchNotifications();
    };
    const onUpdated = () => {
      void fetchNotifications();
    };
    window.addEventListener("focus", onFocus);
    window.addEventListener("fk-notifications-updated", onUpdated);
    return () => {
      clearTimeout(initialTimer);
      clearInterval(timer);
      window.removeEventListener("focus", onFocus);
      window.removeEventListener("fk-notifications-updated", onUpdated);
    };
  }, [fetchNotifications, userId]);

  async function markAllRead() {
    try {
      const res = await fetch("/api/notifications/read", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ all: true }),
      });
      if (!res.ok) return;
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setUnreadCount(0);
      window.dispatchEvent(new Event("fk-notifications-updated"));
    } catch {
      // ignore
    }
  }

  function handleNotificationClick(n: NotificationItem) {
    setOpen(false);
    setToasts((prev) => prev.filter((t) => t.id !== n.id));
    if (!n.isRead) {
      setNotifications((prev) =>
        prev.map((item) => (item.id === n.id ? { ...item, isRead: true } : item))
      );
      setUnreadCount((prev) => Math.max(0, prev - 1));
      fetch("/api/notifications/read", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: n.id }),
      })
        .then(() => window.dispatchEvent(new Event("fk-notifications-updated")))
        .catch(() => undefined);
    }
    if (n.link) {
      router.push(n.link);
    }
  }

  if (!user) return null;

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label={`Notifications${unreadCount > 0 ? ` (${unreadCount} unread)` : ""}`}
        className={`relative inline-flex items-center justify-center w-9 h-9 rounded-xl border transition cursor-pointer ${
          variant === "light"
            ? "bg-white border-[#e6e8ee] text-[#3b4863] hover:text-[#0f1d36] hover:bg-[#f7f8fb]"
            : "bg-white/10 border-white/10 text-white/85 hover:text-white hover:bg-white/15"
        }`}
      >
        <Bell className="w-4 h-4" />
        {unreadCount > 0 && (
          <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#ffb627] text-[#0b1a33] text-[10px] font-extrabold grid place-items-center shadow">
            {unreadCount > 99 ? "99+" : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-20" onClick={() => setOpen(false)} />
          <div className="fixed top-[78px] right-3 sm:right-4 w-[340px] max-w-[calc(100vw-1.5rem)] z-30 bg-white border border-[#e6e8ee] rounded-3xl shadow-2xl overflow-hidden text-left">
            <div className="px-4 py-3 border-b border-[#e6e8ee] flex items-center justify-between gap-2 bg-[#fafbfc]">
              <div className="flex items-center gap-2">
                <span className="font-display text-base font-extrabold text-[#0f1d36]">
                  Notifications
                </span>
                {unreadCount > 0 && (
                  <span className="px-2 py-0.5 rounded-full bg-[#ffb627] text-[#0b1a33] text-[10px] font-extrabold">
                    {unreadCount} new
                  </span>
                )}
              </div>
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={markAllRead}
                  className="inline-flex items-center gap-1 text-[11px] font-bold text-[#0f8a5f] hover:underline cursor-pointer"
                >
                  <CheckCheck className="w-3.5 h-3.5" />
                  Mark all read
                </button>
              )}
            </div>

            <div className="max-h-[360px] overflow-y-auto p-2 space-y-1.5">
              {notifications.length === 0 ? (
                <div className="py-10 text-center px-4">
                  <span className="w-11 h-11 rounded-2xl bg-[#f7f8fb] border border-[#e6e8ee] grid place-items-center mx-auto mb-3">
                    <Bell className="w-5 h-5 text-[#6c7791]" />
                  </span>
                  <p className="text-sm font-bold text-[#0f1d36]">You&apos;re all caught up</p>
                  <p className="text-xs text-[#6c7791] mt-1 leading-relaxed">
                    New inquiries, offers and listing updates will appear here in real time.
                  </p>
                </div>
              ) : (
                notifications.map((n) => {
                  const style = TYPE_STYLES[n.type] ?? TYPE_STYLES.system;
                  return (
                    <button
                      key={n.id}
                      type="button"
                      onClick={() => handleNotificationClick(n)}
                      className={`w-full text-left flex items-start gap-3 p-3 rounded-2xl transition cursor-pointer ${
                        n.isRead
                          ? "hover:bg-[#f7f8fb]"
                          : "bg-[#f0fdf7] hover:bg-[#e8f6ef]"
                      }`}
                    >
                      <span
                        className={`w-9 h-9 rounded-xl grid place-items-center shrink-0 ${style.bg} ${style.text}`}
                      >
                        <NotificationIcon type={n.type} />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex items-start justify-between gap-2">
                          <b className="text-[13px] font-bold text-[#0f1d36] leading-snug">
                            {n.title}
                          </b>
                          {!n.isRead && (
                            <span className="mt-1 w-2 h-2 rounded-full bg-[#0f8a5f] shrink-0 animate-pulse" />
                          )}
                        </span>
                        <span className="block text-xs text-[#6c7791] leading-relaxed mt-0.5 line-clamp-2">
                          {n.message}
                        </span>
                        <span className="block text-[10px] font-semibold text-[#9aa3b5] mt-1">
                          {timeAgo(n.createdAt)}
                        </span>
                      </span>
                    </button>
                  );
                })
              )}
            </div>

            <div className="px-4 py-2 border-t border-[#e6e8ee] bg-[#fafbfc] text-[10px] font-semibold text-[#9aa3b5] text-center">
              Live updates every few seconds
            </div>
          </div>
        </>
      )}

      <div className="fixed top-20 right-4 z-[70] flex flex-col gap-2 w-[320px] max-w-[calc(100vw-2rem)] pointer-events-none">
        {toasts.map((t) => {
          const style = TYPE_STYLES[t.type] ?? TYPE_STYLES.system;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => handleNotificationClick(t)}
              className="pointer-events-auto text-left animate-notif-in bg-[#0b1a33] text-white rounded-2xl p-3.5 shadow-2xl border border-white/10 flex items-start gap-3 cursor-pointer hover:bg-[#13264a] transition"
            >
              <span
                className={`w-9 h-9 rounded-xl grid place-items-center shrink-0 ${style.bg} ${style.text}`}
              >
                <NotificationIcon type={t.type} />
              </span>
              <span className="min-w-0">
                <span className="block text-[10px] font-extrabold text-[#ffb627] uppercase tracking-wider">
                  New notification
                </span>
                <span className="block text-sm font-bold leading-snug mt-0.5 line-clamp-1">
                  {t.title}
                </span>
                <span className="block text-xs text-white/75 leading-relaxed line-clamp-2 mt-0.5">
                  {t.message}
                </span>
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
