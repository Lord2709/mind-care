import { NavLink } from "react-router-dom";
import { useTranslation } from "react-i18next";

const ITEMS = [
  { to: "/", key: "home", icon: "🏠" },
  { to: "/voice", key: "voice", icon: "🎙️" },
  { to: "/chat", key: "chat", icon: "💬" },
  { to: "/monitor", key: "monitor", icon: "📊" },
  { to: "/insights", key: "insights", icon: "🔍" },
  { to: "/mirror", key: "mirror", icon: "🪞" },
  { to: "/profile", key: "profile", icon: "⚙️" },
];

export function Sidebar() {
  const { t } = useTranslation();
  return (
    <aside className="hidden md:flex md:flex-col w-60 shrink-0 border-r border-ink-200 dark:border-ink-800 bg-white dark:bg-ink-900 sticky top-0 h-screen">
      <div className="px-5 py-4 border-b border-ink-200 dark:border-ink-800">
        <div className="flex items-center gap-2">
          <span className="w-8 h-8 rounded-xl bg-brand-600 grid place-items-center text-white text-sm font-bold">M</span>
          <div>
            <div className="text-sm font-semibold">{t("app.name")}</div>
            <div className="text-[11px] text-ink-400">AI mental health</div>
          </div>
        </div>
      </div>
      <nav className="flex-1 p-3 space-y-1">
        {ITEMS.map((it) => (
          <NavLink
            key={it.key}
            to={it.to}
            end={it.to === "/"}
            className={({ isActive }) =>
              `flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                isActive
                  ? "bg-brand-50 dark:bg-brand-900/30 text-brand-700 dark:text-brand-300"
                  : "text-ink-600 dark:text-ink-400 hover:bg-ink-100 dark:hover:bg-ink-800"
              }`
            }
          >
            <span>{it.icon}</span>
            <span>{t(`nav.${it.key}`)}</span>
          </NavLink>
        ))}
      </nav>
    </aside>
  );
}
