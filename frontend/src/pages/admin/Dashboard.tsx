import RequestState from "@/components/RequestState"
import StatCard from "@/components/StatCard"
import { Section, Tag } from "@/components/ui/misc"
import IconTile from "@/components/ui/IconTile"
import { useNavigate } from "react-router-dom"
import { useQuery } from "@tanstack/react-query"
import { ChevronRight, ClipboardList, LayoutList, MessageSquareQuote, Plus, type LucideIcon } from "lucide-react"
import { dashboardApi } from "@/api"

function moodLabel(m: string) {
  if (m === "yum" || m === "great") return "😋"
  if (m === "ok") return "😐"
  if (m === "no" || m === "meh") return "😒"
  return ""
}

function mealLabel(t: string) {
  return t === "lunch" ? "午餐" : "晚餐"
}

function diffLabel(d: string) { return d === "easy" ? "简单" : d === "medium" ? "中等" : "困难" }

const cardClass = "overflow-hidden rounded-3xl bg-card shadow-card"

export default function AdminDashboard() {
  const navigate = useNavigate()
  const { data: d, isLoading , error: loadError, refetch: retryLoad } = useQuery({
    queryKey: ["admin", "dashboard"],
    queryFn: () => dashboardApi.get(),
  })

  if (loadError) return <div><RequestState error={loadError} onRetry={() => { void retryLoad() }} /></div>

  if (isLoading) return <div className="p-8 text-center text-[14px] text-text3">加载中...</div>

  const trend = d?.week_trend || []
  const maxTrend = Math.max(...trend.map((w) => w.count), 1)

  const actions: { icon: LucideIcon; title: string; desc: string; to: string }[] = [
    { icon: Plus, title: "添加菜品", desc: "新增一道菜谱", to: "/admin/dishes/new" },
    { icon: LayoutList, title: "管理菜品", desc: "搜索筛选批量操作", to: "/admin/dishes" },
    { icon: ClipboardList, title: "用餐记录", desc: "查看和管理记录", to: "/admin/records" },
    { icon: MessageSquareQuote, title: "语录管理", desc: "推荐语录增删改", to: "/admin/quotes" },
  ]

  return (
    <div className="mx-auto max-w-[1080px] px-4 py-5 pb-20">
      <div className="mb-7 grid grid-cols-2 gap-3 md:grid-cols-5">
        <StatCard value={d?.total_dishes || 0} label="菜品总数" />
        <StatCard value={d?.enabled_dishes || 0} label="启用中" />
        <StatCard value={d?.disabled_dishes || 0} label="已禁用" />
        <StatCard value={d?.today_records || 0} label="今日点菜" />
        <div className="col-span-2 md:col-span-1"><StatCard value={d?.total_records || 0} label="总记录" /></div>
      </div>

      <div className="grid gap-x-5 md:grid-cols-2">
        <Section title="近7天点菜趋势" className="flex flex-col">
          <div className="flex-1 rounded-3xl bg-card p-5 shadow-card">
            <div className="flex h-36 items-end gap-2">
              {trend.map((w, i) => (
                <div key={i} className="flex h-full flex-1 flex-col items-center justify-end gap-1.5">
                  <span className="tabular text-[11px] font-semibold text-text2">{w.count}</span>
                  <div
                    className="w-full max-w-9 rounded-t-lg rounded-b-sm bg-primary-action transition-all duration-500"
                    style={{ height: `${Math.max((w.count / maxTrend) * 88, 4)}px`, opacity: w.count === 0 ? 0.25 : 1 }}
                  />
                  <span className="tabular text-[10px] text-text3">{w.date.slice(5)}</span>
                </div>
              ))}
            </div>
          </div>
        </Section>

        <Section title="分类分布" className="flex flex-col">
          <div className="flex-1 rounded-3xl bg-card p-5 shadow-card">
            <div className="flex flex-wrap gap-2">
              {(d?.category_counts || []).map((c) => (
                <Tag key={c.category} tone="primary" className="px-3 py-1 text-[12px]">
                  {c.category}<span className="tabular opacity-70">{c.count}</span>
                </Tag>
              ))}
            </div>
            {(d?.difficulty_counts || []).length > 0 && (
              <div className="mt-4 flex flex-wrap gap-2 border-t border-border/70 pt-4">
                {(d?.difficulty_counts || []).map((c) => (
                  <Tag key={c.difficulty} className="px-3 py-1 text-[12px]">
                    {diffLabel(c.difficulty)}<span className="tabular text-text3">{c.count}</span>
                  </Tag>
                ))}
              </div>
            )}
          </div>
        </Section>

        <Section title="热门菜品 TOP8">
          <div className={cardClass}>
            {(d?.top_dishes || []).length === 0 && (
              <div className="py-10 text-center text-[13px] text-text3">暂无记录数据</div>
            )}
            {(d?.top_dishes || []).map((t, i) => (
              <button type="button" key={t.dish_id} onClick={() => navigate(`/admin/dishes/${t.dish_id}`)} className="flex min-h-[56px] w-full items-center gap-3 border-b border-border/70 px-4 py-2.5 text-left transition-colors last:border-0 hover:bg-inset/60 active:bg-inset">
                <span className={`tabular flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[12px] font-bold ${i < 3 ? "bg-primary-action text-on-primary" : "bg-inset text-text3"}`}>
                  {i + 1}
                </span>
                <span className="min-w-0 flex-1 truncate text-[14px] font-medium text-text">{t.dish_name}</span>
                <span className="tabular text-[12px] font-semibold text-primary">{t.count}次</span>
                <ChevronRight size={16} className="shrink-0 text-text4" aria-hidden="true" />
              </button>
            ))}
          </div>
        </Section>

        <Section title="最近记录">
          <div className={cardClass}>
            {(d?.recent_records || []).length === 0 && (
              <div className="py-10 text-center text-[13px] text-text3">暂无记录</div>
            )}
            {(d?.recent_records || []).map((r) => (
              <div key={r.id} className="flex min-h-[56px] items-center gap-3 border-b border-border/70 px-4 py-2.5 last:border-0">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-inset text-base">{moodLabel(r.mood)}</span>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[14px] font-medium text-text">{r.dish_name}</div>
                  <div className="tabular text-[12px] text-text3">{r.meal_date} · {mealLabel(r.meal_type)}</div>
                </div>
              </div>
            ))}
          </div>
        </Section>
      </div>

      <Section title="快捷操作" className="mb-0">
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {actions.map((a) => (
            <button key={a.title} type="button" onClick={() => navigate(a.to)} className="pressable rounded-3xl bg-card p-4 text-left shadow-card">
              <IconTile icon={a.icon} className="mb-3" />
              <div className="text-[15px] font-semibold text-text">{a.title}</div>
              <div className="mt-0.5 text-[12px] text-text3">{a.desc}</div>
            </button>
          ))}
        </div>
      </Section>
    </div>
  )
}
