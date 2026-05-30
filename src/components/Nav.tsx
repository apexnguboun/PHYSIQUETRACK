"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";

export default function Nav({ userName }: { userName: string }) {
  const pathname = usePathname();
  const router = useRouter();

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  const tabs = [
    { href: "/capture", label: "ถ่ายรูป", icon: "📸" },
    { href: "/progression", label: "ความก้าวหน้า", icon: "📈" },
  ];

  return (
    <header className="sticky top-0 z-20 border-b border-neutral-800 bg-neutral-950/80 backdrop-blur">
      <div className="mx-auto flex max-w-3xl items-center justify-between px-4 py-3">
        <Link href="/capture" className="flex items-center gap-2 font-bold">
          <span className="text-xl">🏋️</span>
          <span>PhysiqueTrack</span>
        </Link>
        <nav className="flex items-center gap-1">
          {tabs.map((t) => {
            const active = pathname.startsWith(t.href);
            return (
              <Link
                key={t.href}
                href={t.href}
                className={`rounded-lg px-3 py-2 text-sm font-medium transition ${
                  active
                    ? "bg-brand text-white"
                    : "text-neutral-300 hover:bg-neutral-800"
                }`}
              >
                <span className="mr-1">{t.icon}</span>
                <span className="hidden sm:inline">{t.label}</span>
              </Link>
            );
          })}
          <button
            onClick={logout}
            title={`ออกจากระบบ (${userName})`}
            className="ml-1 rounded-lg px-3 py-2 text-sm font-medium text-neutral-400 hover:bg-neutral-800 hover:text-white"
          >
            ⎋<span className="ml-1 hidden sm:inline">ออก</span>
          </button>
        </nav>
      </div>
    </header>
  );
}
