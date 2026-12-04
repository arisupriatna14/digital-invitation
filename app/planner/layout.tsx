import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Planner · Ari & Atikah",
  // Halaman pengelola: jangan diindeks mesin pencari
  robots: { index: false, follow: false },
};

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return <div className="min-h-[100svh] bg-paper text-olive">{children}</div>;
}
