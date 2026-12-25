"use client";

import { useEffect, useState } from "react";
import Sidebar from "@/components/Sidebar";
import {
  Users,
  Receipt,
  Banknote,
  CheckCircle2,
  XCircle,
  AlertCircle,
  TrendingUp,
  Search,
  Bell,
} from "lucide-react";
import {
  PieChart,
  Pie,
  Cell,
  ResponsiveContainer,
  Tooltip,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Legend,
} from "recharts";

interface DashboardData {
  instructors: { id: string; name: string }[];
  stats: {
    totalInstructors: number;
    totalReceipts: number;
    totalAmount: number;
    byInstructor: { name: string; amount: number }[];
    byCategory: { name: string; amount: number }[];
    byMonth: Record<string, unknown>[];
    instructorNames: string[];
    verification: {
      matched: number;
      mismatched: number;
      missing_receipt: number;
      extra_receipt: number;
    };
  };
}

const COLORS = ["#06B6D4", "#8B5CF6", "#10B981", "#F59E0B", "#EC4899", "#3B82F6"];

export default function DashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/dashboard")
      .then((r) => r.json())
      .then(setData)
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="flex">
        <Sidebar />
        <main className="ml-60 flex-1 p-6 grid-bg min-h-screen">
          <div className="animate-pulse space-y-6">
            <div className="h-12 bg-slate-50 dark:bg-white/5 rounded-2xl" />
            <div className="grid grid-cols-4 gap-4">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="h-28 bg-slate-50 dark:bg-white/5 rounded-2xl" />
              ))}
            </div>
            <div className="h-96 bg-slate-50 dark:bg-white/5 rounded-2xl" />
          </div>
        </main>
      </div>
    );
  }

  const stats = data?.stats;
  const veri = stats?.verification;
  const totalVerif = veri
    ? veri.matched + veri.mismatched + veri.missing_receipt + veri.extra_receipt
    : 0;
  const matchRate = totalVerif > 0 && veri ? Math.round((veri.matched / totalVerif) * 100) : 0;

  return (
    <div className="flex">
      <Sidebar />
      <main className="ml-60 flex-1 min-h-screen grid-bg">
        {/* Top header */}
        <header className="sticky top-0 z-30 px-6 py-4 flex items-center justify-between border-b border-slate-200 dark:border-white/5 bg-white/80 dark:bg-[#0F172A]/80 backdrop-blur-xl">
          <div>
            <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">대시보드</h2>
            <p className="text-xs text-slate-500">강사 경비 현황을 한눈에 확인하세요</p>
          </div>
          <div className="flex items-center gap-3">
            <div className="relative">
              <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
              <input
                type="text"
                placeholder="검색..."
                className="pl-9 pr-4 py-2 w-56 bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-xl text-sm text-slate-600 dark:text-slate-300 placeholder:text-slate-400 dark:placeholder:text-slate-600 focus:outline-none focus:border-cyan-500/40 focus:ring-1 focus:ring-cyan-500/20"
              />
            </div>
            <button className="relative p-2 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition-colors">
              <Bell size={18} />
              <span className="absolute -top-0.5 -right-0.5 w-2 h-2 bg-cyan-400 rounded-full" />
            </button>
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-cyan-400 to-violet-500 flex items-center justify-center text-white text-sm font-bold shadow-lg glow-cyan">
              C
            </div>
          </div>
        </header>

        <div className="p-6 flex gap-6">
          {/* Left: main content */}
          <div className="flex-1 space-y-6">
            {/* Stat cards */}
            <div className="grid grid-cols-4 gap-4">
              <StatCard
                icon={<Users size={20} />}
                label="강사 수"
                value={`${stats?.totalInstructors ?? 0}명`}
                color="cyan"
                trend="+2"
              />
              <StatCard
                icon={<Receipt size={20} />}
                label="영수증"
                value={`${stats?.totalReceipts ?? 0}건`}
                color="violet"
                trend="+8"
              />
              <StatCard
                icon={<Banknote size={20} />}
                label="총 지출"
                value={`${(stats?.totalAmount ?? 0).toLocaleString()}원`}
                color="emerald"
              />
              <StatCard
                icon={<CheckCircle2 size={20} />}
                label="검증율"
                value={`${matchRate}%`}
                color="amber"
                trend={matchRate === 100 ? "완료" : undefined}
              />
            </div>

            {/* 월별 지출 차트 */}
            <div className="glass-card p-5">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-sm font-semibold text-slate-600 dark:text-slate-300">월별 지출 현황</h3>
                <span className="text-xs text-slate-500">바 위에 마우스를 올려보세요</span>
              </div>
              <div className="h-[340px]">
                {(stats?.byMonth ?? []).length > 0 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={stats?.byMonth}
                      margin={{ top: 10, right: 20, left: 10, bottom: 5 }}
                      barCategoryGap="20%"
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="var(--tooltip-border)" vertical={false} />
                      <XAxis
                        dataKey="month"
                        tick={{ fill: "var(--tooltip-label)", fontSize: 12 }}
                        axisLine={{ stroke: "var(--tooltip-border)" }}
                        tickLine={false}
                      />
                      <YAxis
                        tickFormatter={(v) => `${(v / 10000).toFixed(0)}만`}
                        tick={{ fill: "var(--tooltip-label)", fontSize: 11 }}
                        axisLine={false}
                        tickLine={false}
                        width={45}
                      />
                      <Tooltip
                        formatter={(v: unknown, name: unknown) => [`${Number(v).toLocaleString()}원`, String(name)]}
                        labelFormatter={(label) => `${label}`}
                        contentStyle={{
                          background: "var(--tooltip-bg)",
                          backdropFilter: "blur(10px)",
                          border: "1px solid var(--tooltip-border)",
                          borderRadius: "12px",
                          boxShadow: "0 8px 32px rgba(0,0,0,0.15)",
                          color: "var(--tooltip-text)",
                        }}
                        itemStyle={{ color: "var(--tooltip-label)" }}
                        cursor={{ fill: "var(--tooltip-border)", opacity: 0.3 }}
                      />
                      <Legend
                        wrapperStyle={{ fontSize: "12px", color: "var(--tooltip-label)" }}
                      />
                      {(stats?.instructorNames ?? []).map((name, i) => (
                        <Bar
                          key={name}
                          dataKey={name}
                          stackId="month"
                          fill={COLORS[i % COLORS.length]}
                          radius={i === (stats?.instructorNames?.length ?? 1) - 1 ? [4, 4, 0, 0] : [0, 0, 0, 0]}
                          animationDuration={800}
                        />
                      ))}
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="flex items-center justify-center h-full text-slate-500 text-sm">
                    데이터가 없습니다
                  </div>
                )}
              </div>
            </div>

            {/* Verification status */}
            {veri && totalVerif > 0 && (
              <div className="grid grid-cols-4 gap-4">
                <VerifCard icon={<CheckCircle2 size={18} />} label="일치" count={veri.matched} color="cyan" />
                <VerifCard icon={<XCircle size={18} />} label="불일치" count={veri.mismatched} color="rose" />
                <VerifCard icon={<AlertCircle size={18} />} label="영수증 누락" count={veri.missing_receipt} color="amber" />
                <VerifCard icon={<TrendingUp size={18} />} label="추가 영수증" count={veri.extra_receipt} color="violet" />
              </div>
            )}
          </div>

          {/* Right: summary panel */}
          <div className="w-72 space-y-5">
            {/* Category donut */}
            <div className="glass-card p-5">
              <h3 className="text-sm font-semibold text-slate-600 dark:text-slate-300 mb-3">카테고리별 비중</h3>
              {stats?.byCategory.length ? (
                <>
                  <ResponsiveContainer width="100%" height={200}>
                    <PieChart>
                      <Pie
                        data={stats.byCategory}
                        dataKey="amount"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        outerRadius={80}
                        innerRadius={45}
                        strokeWidth={2}
                        stroke="var(--pie-stroke)"
                      >
                        {stats.byCategory.map((_, i) => (
                          <Cell key={i} fill={COLORS[i % COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip
                        formatter={(v) => `${Number(v).toLocaleString()}원`}
                        contentStyle={{
                          background: "var(--tooltip-bg)",
                          backdropFilter: "blur(10px)",
                          border: "1px solid var(--tooltip-border)",
                          borderRadius: "12px",
                          boxShadow: "0 8px 32px rgba(0,0,0,0.15)",
                          color: "var(--tooltip-text)",
                        }}
                        itemStyle={{ color: "var(--tooltip-label)" }}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="space-y-2 mt-2">
                    {stats.byCategory.map((cat, i) => {
                      const total = stats.byCategory.reduce((s, c) => s + c.amount, 0);
                      const pct = total > 0 ? Math.round((cat.amount / total) * 100) : 0;
                      return (
                        <div key={cat.name} className="flex items-center justify-between text-xs">
                          <div className="flex items-center gap-2">
                            <div
                              className="w-2.5 h-2.5 rounded-full"
                              style={{ backgroundColor: COLORS[i % COLORS.length] }}
                            />
                            <span className="text-slate-400">{cat.name}</span>
                          </div>
                          <span className="text-slate-600 dark:text-slate-300 font-medium">{pct}%</span>
                        </div>
                      );
                    })}
                  </div>
                </>
              ) : (
                <div className="h-48 flex items-center justify-center text-slate-600 text-sm">
                  데이터 없음
                </div>
              )}
            </div>

            {/* 강사별 지출 */}
            {(stats?.byInstructor ?? []).length > 0 && (
              <div className="glass-card p-5">
                <h3 className="text-sm font-semibold text-slate-600 dark:text-slate-300 mb-3">강사별 지출</h3>
                <div className="space-y-3">
                  {stats!.byInstructor.map((inst, i) => {
                    const maxA = Math.max(...stats!.byInstructor.map((x) => x.amount));
                    const pct = maxA > 0 ? (inst.amount / maxA) * 100 : 0;
                    return (
                      <div key={inst.name}>
                        <div className="flex items-center justify-between text-xs mb-1">
                          <span className="text-slate-400">{inst.name}</span>
                          <span className="text-slate-600 dark:text-slate-300 font-mono">{inst.amount.toLocaleString()}원</span>
                        </div>
                        <div className="h-2 bg-slate-100 dark:bg-white/5 rounded-full overflow-hidden">
                          <div
                            className="h-full rounded-full transition-all duration-700"
                            style={{
                              width: `${pct}%`,
                              background: `linear-gradient(90deg, ${COLORS[i % COLORS.length]}, ${COLORS[(i + 1) % COLORS.length]})`,
                              boxShadow: `0 0 8px ${COLORS[i % COLORS.length]}40`,
                            }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Quick stats */}
            <div className="glass-card p-5">
              <h3 className="text-sm font-semibold text-slate-600 dark:text-slate-300 mb-3">실시간 요약</h3>
              <div className="space-y-3">
                <QuickStat label="등록 강사" value={`${stats?.totalInstructors ?? 0}명`} />
                <QuickStat label="전체 영수증" value={`${stats?.totalReceipts ?? 0}건`} />
                <QuickStat
                  label="총 지출액"
                  value={`${((stats?.totalAmount ?? 0) / 10000).toFixed(1)}만원`}
                />
                <QuickStat label="검증 일치율" value={`${matchRate}%`} highlight />
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}

function StatCard({
  icon,
  label,
  value,
  color,
  trend,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  color: string;
  trend?: string;
}) {
  const gradients: Record<string, string> = {
    cyan: "from-cyan-400 to-cyan-600",
    violet: "from-violet-400 to-violet-600",
    emerald: "from-emerald-400 to-emerald-600",
    amber: "from-amber-400 to-orange-500",
  };
  const glows: Record<string, string> = {
    cyan: "shadow-cyan-500/20",
    violet: "shadow-violet-500/20",
    emerald: "shadow-emerald-500/20",
    amber: "shadow-amber-500/20",
  };

  return (
    <div className="glass-card glass-card-hover p-4">
      <div className="flex items-center justify-between mb-3">
        <div className={`icon-bubble bg-gradient-to-br ${gradients[color]} text-white shadow-lg ${glows[color]}`}>
          {icon}
        </div>
        {trend && (
          <span className="text-[11px] text-emerald-400 bg-emerald-500/10 px-1.5 py-0.5 rounded-md">
            {trend}
          </span>
        )}
      </div>
      <p className="text-xs text-slate-500 mb-0.5">{label}</p>
      <p className="text-lg font-bold text-slate-900 dark:text-slate-100">{value}</p>
    </div>
  );
}

function VerifCard({
  icon,
  label,
  count,
  color,
}: {
  icon: React.ReactNode;
  label: string;
  count: number;
  color: string;
}) {
  const styles: Record<string, { border: string; iconColor: string; text: string }> = {
    cyan: { border: "border-cyan-500/20", iconColor: "text-cyan-400", text: "text-cyan-300" },
    rose: { border: "border-rose-500/20", iconColor: "text-rose-400", text: "text-rose-300" },
    amber: { border: "border-amber-500/20", iconColor: "text-amber-400", text: "text-amber-300" },
    violet: { border: "border-violet-500/20", iconColor: "text-violet-400", text: "text-violet-300" },
  };
  const s = styles[color] ?? styles.cyan;

  return (
    <div className={`glass-card p-3.5 border ${s.border}`}>
      <div className="flex items-center gap-2.5">
        <div className={s.iconColor}>{icon}</div>
        <div>
          <p className="text-xs text-slate-500">{label}</p>
          <p className={`text-lg font-bold ${s.text}`}>{count}건</p>
        </div>
      </div>
    </div>
  );
}

function QuickStat({
  label,
  value,
  highlight,
}: {
  label: string;
  value: string;
  highlight?: boolean;
}) {
  return (
    <div className="flex items-center justify-between">
      <span className="text-xs text-slate-500">{label}</span>
      <span className={`text-sm font-semibold ${highlight ? "gradient-text" : "text-slate-600 dark:text-slate-300"}`}>
        {value}
      </span>
    </div>
  );
}
