import { ReactNode } from "react";
import { Sidebar } from "./Sidebar";
import { BottomNav } from "./BottomNav";
import { Header } from "./Header";
import { EmergencyButton } from "../escalation/EmergencyButton";

export function AppShell({ children, title }: { children: ReactNode; title?: string }) {
  return (
    <div className="min-h-screen flex">
      <Sidebar />
      <div className="flex-1 min-w-0 flex flex-col">
        <Header title={title} />
        <main className="flex-1 pb-24 md:pb-8">
          <div className="max-w-5xl mx-auto px-4 md:px-8 py-4 md:py-6">{children}</div>
        </main>
        <BottomNav />
        <EmergencyButton />
      </div>
    </div>
  );
}
