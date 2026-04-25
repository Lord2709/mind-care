import { ReactElement, useEffect } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { useTranslation } from "react-i18next";
import Onboarding from "./pages/Onboarding";
import Home from "./pages/Home";
import VoiceChat from "./pages/VoiceChat";
import TextChat from "./pages/TextChat";
import Monitor from "./pages/Monitor";
import Insights from "./pages/Insights";
import Mirror from "./pages/Mirror";
import Profile from "./pages/Profile";
import { useAppStore } from "./store/useAppStore";

function Gate({ children }: { children: ReactElement }) {
  const { hasOnboarded } = useAppStore();
  if (!hasOnboarded) return <Navigate to="/onboarding" replace />;
  return children;
}

export default function App() {
  const { settings, recompute } = useAppStore();
  const { i18n } = useTranslation();

  useEffect(() => {
    if (settings.darkMode) document.documentElement.classList.add("dark");
    else document.documentElement.classList.remove("dark");
    document.documentElement.lang = settings.language;
    document.documentElement.dir = settings.language === "ar" ? "rtl" : "ltr";
    if (i18n.language !== settings.language) void i18n.changeLanguage(settings.language);
  }, [settings.darkMode, settings.language, i18n]);

  useEffect(() => { recompute(); }, [recompute]);

  return (
    <BrowserRouter>
      <Routes>
        <Route path="/onboarding" element={<Onboarding />} />
        <Route path="/" element={<Gate><Home /></Gate>} />
        <Route path="/voice" element={<Gate><VoiceChat /></Gate>} />
        <Route path="/chat" element={<Gate><TextChat /></Gate>} />
        <Route path="/monitor" element={<Gate><Monitor /></Gate>} />
        <Route path="/insights" element={<Gate><Insights /></Gate>} />
        <Route path="/mirror" element={<Gate><Mirror /></Gate>} />
        <Route path="/profile" element={<Gate><Profile /></Gate>} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
