"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Upload,
  Receipt,
  Users,
} from "lucide-react";

const nav = [
  { href: "/", label: "대시보드", icon: LayoutDashboard },
  { href: "/upload", label: "업로드 & 검증", icon: Upload },
  { href: "/receipts", label: "영수증 목록", icon: Receipt },
  { href: "/instructors", label: "강사 관리", icon: Users },
];

export default function Sidebar() {
  const pathname = usePathname();

  return (
    <aside className="fixed left-0 top-0 h-screen w-60 glass-sidebar flex flex-col z-40">
      <div className="p-6 pb-5">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-cyan-400 to-violet-500 flex items-center justify-center shadow-lg glow-cyan">
            <Receipt size={18} className="text-white" />
          </div>
          <div>
            <h1 className="text-[15px] font-bold text-slate-100 leading-tight">영수증 대시보드</h1>
            <p className="text-[11px] text-slate-500 leading-tight">코멘토 강사 경비 관리</p>
          </div>
        </div>
      </div>

      <nav className="flex-1 px-3 space-y-1">
        {nav.map(({ href, label, icon: Icon }) => {
          const active = pathname === href;
          return (
            <Link
              key={href}
              href={href}
              className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all duration-200 ${
                active
                  ? "nav-active"
                  : "text-slate-400 hover:text-slate-200 hover:bg-white/5"
              }`}
            >
              <Icon size={18} />
              {label}
            </Link>
          );
        })}
      </nav>

      <div className="p-4">
        <div className="glass-card p-3 text-center">
          <p className="text-[11px] text-slate-500">Powered by</p>
          <p className="text-xs font-semibold gradient-text">OpenAI Vision + 3D</p>
        </div>
      </div>
    </aside>
  );
}
