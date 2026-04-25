import { useTranslation } from "react-i18next";
import { useAppStore } from "../../store/useAppStore";
import { LANGUAGES } from "../../constants/languages";
import { Language } from "../../types/mental";

export function Header({ title }: { title?: string }) {
  const { t, i18n } = useTranslation();
  const { settings, setLanguage, toggleDarkMode } = useAppStore();

  const onChangeLang = (l: Language) => {
    setLanguage(l);
    void i18n.changeLanguage(l);
    document.documentElement.lang = l;
    document.documentElement.dir = l === "ar" ? "rtl" : "ltr";
  };

  return (
    <header className="md:hidden sticky top-0 z-20 bg-white/90 dark:bg-ink-900/90 backdrop-blur border-b border-ink-200 dark:border-ink-800">
      <div className="flex items-center justify-between px-4 py-3">
        <div className="flex items-center gap-2">
          <span className="w-7 h-7 rounded-lg bg-brand-600 grid place-items-center text-white text-xs font-bold">M</span>
          <span className="text-sm font-semibold">{title || t("app.name")}</span>
        </div>
        <div className="flex items-center gap-2">
          <select
            aria-label="Language"
            value={settings.language}
            onChange={(e) => onChangeLang(e.target.value as Language)}
            className="text-xs bg-transparent border border-ink-200 dark:border-ink-800 rounded-md px-1.5 py-1"
          >
            {LANGUAGES.map((l) => (
              <option key={l.code} value={l.code}>{l.flag} {l.code.toUpperCase()}</option>
            ))}
          </select>
          <button onClick={toggleDarkMode} className="p-1.5 rounded-md hover:bg-ink-100 dark:hover:bg-ink-800" aria-label="Toggle dark mode">
            {settings.darkMode ? "☀️" : "🌙"}
          </button>
        </div>
      </div>
    </header>
  );
}
