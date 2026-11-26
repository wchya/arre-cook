import RequestState from "@/components/RequestState"
import { useQuery } from "@tanstack/react-query"
import { ArrowUpRight, Bot, Clock3, Flame, Leaf, Sparkles } from "lucide-react"
import { useNavigate } from "react-router-dom"
import { profileApi } from "@/api"
import PageHeader from "@/components/PageHeader"
import Button from "@/components/ui/Button"
import { Tag } from "@/components/ui/misc"
import type { WeightItem } from "@/types"

function WeightList({ title, items, color }: { title: string; items: WeightItem[]; color: "orange" | "green" }) {
  const max = Math.max(1, ...items.map((item) => item.weight))
  return (
    <section className="py-4">
      <h2 className="mb-3 text-[15px] font-semibold text-text">{title}</h2>
      {items.length === 0 ? <p className="text-[13px] text-text3">累积一些用餐记录后会显示趋势</p> : (
        <div className="space-y-2.5">
          {items.slice(0, 6).map((item) => (
            <div key={item.name} className="grid grid-cols-[76px_1fr_40px] items-center gap-2 text-[13px]">
              <span className="truncate font-medium text-text2">{item.name}</span>
              <span className="h-2 overflow-hidden rounded-full bg-inset">
                <span className={`block h-full rounded-full ${color === "orange" ? "bg-primary-action" : "bg-primary-action/45"}`} style={{ width: `${Math.max(4, item.weight / max * 100)}%` }} />
              </span>
              <span className="tabular text-right text-text3">{item.count} 次</span>
            </div>
          ))}
        </div>
      )}
    </section>
  )
}

export default function TasteProfile() {
  const navigate = useNavigate()
  const { data: profile, isLoading, isError , error: loadError, refetch: retryLoad } = useQuery({ queryKey: ["profile", 90], queryFn: () => profileApi.get(90) })
  if (loadError) return <div><PageHeader title="口味画像" onBack={() => navigate(-1)} /><RequestState error={loadError} onRetry={() => { void retryLoad() }} /></div>

  return (
    <div className="min-h-dvh pb-10">
      <PageHeader title="口味画像" subtitle="根据你自己的用餐记录整理" icon={Bot} onBack={() => navigate(-1)} />
      <main className="mx-auto max-w-[640px] space-y-4 px-4 pb-6 pt-2">
        {isLoading ? <div className="skeleton h-40 rounded-3xl" /> : isError || !profile ? (
          <div role="alert" className="rounded-3xl bg-card p-5 text-[14px] text-text2 shadow-card">画像暂时无法加载，请稍后重试。</div>
        ) : (
          <>
            <section className="rounded-3xl bg-card p-5 shadow-card">
              <Tag tone="primary" icon={<Sparkles size={12} aria-hidden="true" />}>近 {profile.window_days} 天</Tag>
              <p className="mt-3 text-[15px] leading-7 text-text">{profile.summary || "继续记录每一餐，画像会逐渐贴近你的口味。"}</p>
              <div className="mt-5 grid grid-cols-3 gap-1 rounded-2xl bg-inset p-1 text-center">
                <div className="py-2.5"><div className="tabular text-[20px] font-bold text-text">{profile.window_records}</div><div className="mt-0.5 text-[11px] text-text3">餐次</div></div>
                <div className="py-2.5"><div className="tabular text-[20px] font-bold text-text">{profile.distinct_dishes}</div><div className="mt-0.5 text-[11px] text-text3">不同菜品</div></div>
                <div className="py-2.5"><div className="tabular text-[20px] font-bold text-text">{profile.avg_cook_time > 0 ? `${Math.round(profile.avg_cook_time)} 分` : "-"}</div><div className="mt-0.5 text-[11px] text-text3">平均用时</div></div>
              </div>
              <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-[12px] text-text2">
                <span className="inline-flex items-center gap-1.5"><Flame size={14} className="text-primary" />辣味占比 {Math.round(profile.spicy_ratio * 100)}%</span>
                <span className="inline-flex items-center gap-1.5"><Leaf size={14} className="text-primary" />避开过敏与忌口食材</span>
                <span className="inline-flex items-center gap-1.5"><Clock3 size={14} />推荐去重 {profile.repeat_days} 天</span>
              </div>
            </section>

            <section className="divide-y divide-border/70 rounded-3xl bg-card px-5 shadow-card">
              <WeightList title="常选口味" items={profile.taste_weights} color="orange" />
              <WeightList title="常吃菜系" items={profile.category_weights} color="green" />
              <div className="py-4">
                <h2 className="mb-1 text-[15px] font-semibold text-text">最近常吃</h2>
                {profile.top_dishes.length === 0 ? <p className="text-[13px] text-text3">还没有足够的用餐记录</p> : profile.top_dishes.slice(0, 5).map((dish) => (
                  <button key={dish.dish_id} onClick={() => navigate(`/dishes/${dish.dish_id}`)} className="flex min-h-11 w-full items-center justify-between border-t border-border/70 py-3 text-left text-[14px] text-text first:border-0">
                    <span className="truncate font-medium">{dish.dish_name}</span><span className="tabular ml-3 flex shrink-0 items-center gap-1 text-[12px] text-text3">{dish.count} 次<ArrowUpRight size={13} /></span>
                  </button>
                ))}
              </div>
              <div className="py-4">
                <h2 className="mb-3 text-[15px] font-semibold text-text">需要避开</h2>
                {profile.disliked_dishes.length === 0 ? <p className="text-[13px] text-text3">暂无明确不喜欢的菜品</p> : <div className="flex flex-wrap gap-2">{profile.disliked_dishes.map((dish) => <Tag key={dish.id} className="px-2.5 py-1 text-[12px]">{dish.name}</Tag>)}</div>}
              </div>
            </section>
            <Button size="lg" block onClick={() => navigate("/me/preferences")}>调整饮食偏好<ArrowUpRight size={16} /></Button>
          </>
        )}
      </main>
    </div>
  )
}
