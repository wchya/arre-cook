import RequestState from "@/components/RequestState"
import { useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { Check, Clock3, Inbox, X } from "lucide-react"
import { useNavigate } from "react-router-dom"
import toast from "react-hot-toast"
import { errorMessage, suggestionsApi } from "@/api"
import DishImage from "@/components/DishImage"
import PageHeader from "@/components/PageHeader"
import Button from "@/components/ui/Button"
import EmptyState from "@/components/ui/EmptyState"
import { Tag } from "@/components/ui/misc"

const dateLabel = (raw: string) => raw ? new Date(`${raw.slice(0, 10)}T12:00:00`).toLocaleDateString("zh-CN", { month: "short", day: "numeric" }) : "未指定日期"

export default function Suggestions() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [showHistory, setShowHistory] = useState(false)
  const status = showHistory ? "all" : "pending"
  const { data: suggestions = [], isLoading, isError , error: loadError, refetch: retryLoad } = useQuery({ queryKey: ["suggestions", status], queryFn: () => suggestionsApi.list(status) })
  const resolveMutation = useMutation({
    mutationFn: ({ id, accept, meal_type }: { id: number; accept: boolean; meal_type?: "lunch" | "dinner" }) => {
      const suggestion = suggestions.find((item) => item.id === id)
      return suggestionsApi.resolve(id, { accept, meal_type, dish_ids: accept ? suggestion?.dishes.map((dish) => dish.id) : undefined })
    },
    onSuccess: (_result, variables) => {
      void queryClient.invalidateQueries({ queryKey: ["suggestions"] })
      void queryClient.invalidateQueries({ queryKey: ["meal-plans"] })
      void queryClient.invalidateQueries({ queryKey: ["stats"] })
      void queryClient.invalidateQueries({ queryKey: ["week-plan"] })
      toast.success(variables.accept ? "已加入菜单，吃过后再记餐" : "已忽略这条建议")
    },
    onError: (error) => toast.error(errorMessage(error, "操作失败")),
  })

  if (loadError) return <div><PageHeader title="AI 建议" onBack={() => navigate(-1)} /><RequestState error={loadError} onRetry={() => { void retryLoad() }} /></div>

  return (
    <div className="min-h-dvh pb-10">
      <PageHeader title="AI 建议" subtitle="由你决定是否采纳" icon={Inbox} onBack={() => navigate(-1)} actions={<Button variant="soft" size="sm" onClick={() => setShowHistory((value) => !value)}>{showHistory ? "待处理" : "历史"}</Button>} />
      <main className="mx-auto max-w-[640px] space-y-4 px-4 pb-6 pt-2">
        {isLoading ? <div className="skeleton h-36 rounded-3xl" /> : isError ? (
          <div role="alert" className="rounded-3xl bg-card p-5 text-[14px] text-text2 shadow-card">建议暂时无法加载，请稍后重试。</div>
        ) : suggestions.length === 0 ? (
          <div className="rounded-3xl bg-card shadow-card">
            <EmptyState icon={Inbox} title={showHistory ? "还没有建议记录" : "暂时没有待处理建议"} description="第三方智能体推送的菜单会出现在这里" />
          </div>
        ) : suggestions.map((suggestion) => (
          <article key={suggestion.id} className="overflow-hidden rounded-3xl bg-card shadow-card">
            <div className="flex items-start justify-between gap-3 px-5 pb-3 pt-4">
              <div className="min-w-0">
                <h2 className="truncate text-[16px] font-semibold text-text">{suggestion.title}</h2>
                <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[12px] text-text3">
                  <span>{suggestion.source || "AI 助手"}</span>
                  <span className="inline-flex items-center gap-1"><Clock3 size={11} />{dateLabel(suggestion.meal_date)}</span>
                  <Tag tone={suggestion.status === "pending" ? "primary" : "neutral"}>{suggestion.status === "pending" ? "待处理" : suggestion.status === "accepted" ? "已采纳" : suggestion.status === "dismissed" ? "已忽略" : "已过期"}</Tag>
                </div>
              </div>
              {suggestion.status === "pending" && <button onClick={() => resolveMutation.mutate({ id: suggestion.id, accept: false })} aria-label="忽略建议" title="忽略建议" disabled={resolveMutation.isPending} className="pressable -mr-1.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-inset text-text3 hover:bg-red-light hover:text-red"><X size={16} /></button>}
            </div>
            {suggestion.reason && <p className="px-5 pb-3 text-[14px] leading-6 text-text2">{suggestion.reason}</p>}
            {suggestion.dishes.length > 0 && <div className="mx-3 space-y-1 rounded-2xl bg-inset p-1.5">
              {suggestion.dishes.map((dish) => <button key={dish.id} onClick={() => navigate(`/dishes/${dish.id}`)} className="pressable flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left hover:bg-card"><span className="h-12 w-12 shrink-0 overflow-hidden rounded-xl bg-card"><DishImage dish={dish} className="h-full w-full" /></span><span className="min-w-0 flex-1"><span className="block truncate text-[14px] font-medium text-text">{dish.name}</span><span className="text-[12px] text-text3">{dish.category} · {dish.cook_time || "-"} 分钟</span></span></button>)}
            </div>}
            {suggestion.status === "pending" && <div className="grid grid-cols-2 gap-2 p-4 pt-3">
              <Button onClick={() => resolveMutation.mutate({ id: suggestion.id, accept: true, meal_type: "lunch" })} disabled={resolveMutation.isPending || suggestion.dishes.length === 0} className="px-3"><Check size={15} />加入午餐菜单</Button>
              <Button variant="secondary" onClick={() => resolveMutation.mutate({ id: suggestion.id, accept: true, meal_type: "dinner" })} disabled={resolveMutation.isPending || suggestion.dishes.length === 0} className="px-3"><Check size={15} />加入晚餐菜单</Button>
            </div>}
          </article>
        ))}
      </main>
    </div>
  )
}
