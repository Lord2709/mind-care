import { NavLink } from "react-router-dom";
import { useTranslation } from "react-i18next";

const ITEMS = [
  { to: "/", key: "home", icon: "🏠" },
  { to: "/voice", key: "voice", icon: "🎙️" },
  { to: "/chat", key: "chat", icon: "💬" },
  { to: "/monitor", key: "monitor", icon: "📊" },
  { to: "/mirror", key: "mirror", icon: "🪞" },
];

export function BottomNav() {
  const { t } = useTranslation();
  return (
    <nav className="md:hidden fixed bottom-0 left-0 right-0 bg-white dark:bg-ink-900 border-t border-ink-200 dark:border-ink-800 z-30 pb-[env(safe-area-inset-bottom,0px)]">
      <div className="grid grid-cols-5">
        {ITEMS.map((it) => (
          <NavLink
            key={it.key}
            to={it.to}
            end={it.to === "/"}
            className={({ isActive }) =>
              `flex flex-col items-center gap-0.5 py-2.5 text-[11px] font-medium ${
                isActive ? "text-brand-600" : "text-ink-400"
              }`
            }
          >
            <span className="text-lg leading-none">{it.icon}</span>
            <span>{t(`nav.${it.key}`)}</span>
          </NavLink>
        ))}
      </div>
    </nav>
  );
}
