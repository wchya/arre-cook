import { useState } from "react"
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { recordsApi } from "@/api"
import type { MealRecord } from "@/types"
import toast from "react-hot-toast"
import { Trash2, X } from "lucide-react"
import Chip from "@/components/ui/Chip"
import { inputClass } from "@/components/ui/misc"

function moodEmoji(m: string) {
  if (m === "yum" || m === "great") return "😋"
  if (m === "ok") return "😐"
  if (m === "no" || m === "meh") return "😒"
  return "🍽"
}

function mealLabel(t: string) {
  return t === "lunch" ? "午餐" : "晚餐"
}

export default function AdminRecords() {
  const qc = useQueryClient()
  const [page, setPage] = useState(1)
  const [filterMealType, setFilterMealType] = useState("")
  const [dateFrom, setDateFrom] = useState("")
  const [dateTo, setDateTo] = useState("")
  const pageSize = 30

  const params: Record<string, string> = { pageSize: String(pageSize), page: String(page) }
  if (filterMealType) params.meal_type = filterMealType
  if (dateFrom) params.date_from = dateFrom
  if (dateTo) params.date_to = dateTo

  const { data: recordsData, isLoading } = useQuery({
    queryKey: ["admin", "records", params],
    queryFn: () => recordsApi.list(params),
  })
  const records = recordsData?.items || []
  const total = recordsData?.total || 0
  const totalPages = Math.ceil(total / pageSize)

  const deleteMut = useMutation({
    mutationFn: (id: number) => recordsApi.delete(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin", "records"] })
      toast.success("已删除")
    },
  })

  const pageBtn = "pressable h-9 rounded-full bg-inset px-3.5 text-[12px] font-medium text-text2 disabled:opacity-35"

  return (
    <div className="mx-auto max-w-[1080px] px-4 py-5 pb-20">
      <div className="mb-4 flex items-end justify-between px-1">
        <h1 className="text-[26px] font-bold tracking-tight text-text">用餐记录</h1>
        <span className="tabular text-[12px] text-text3">共 {total} 条</span>
      </div>

      <div className="mb-3 flex flex-wrap gap-2">
        <Chip selected={filterMealType === ""} onClick={() => { setFilterMealType(""); setPage(1) }}>全部</Chip>
        <Chip selected={filterMealType === "lunch"} onClick={() => { setFilterMealType("lunch"); setPage(1) }}>午餐</Chip>
        <Chip selected={filterMealType === "dinner"} onClick={() => { setFilterMealType("dinner"); setPage(1) }}>晚餐</Chip>
      </div>

      <div className="mb-4 rounded-3xl bg-card p-3 shadow-card">
        <div className="flex items-center gap-2">
          <input type="date" value={dateFrom} onChange={(e) => { setDateFrom(e.target.value); setPage(1) }} aria-label="开始日期" className={`${inputClass} h-10 min-w-0 flex-1 px-3 text-[13px]`} />
          <span className="text-xs text-text3">—</span>
          <input type="date" value={dateTo} onChange={(e) => { setDateTo(e.target.value); setPage(1) }} aria-label="结束日期" className={`${inputClass} h-10 min-w-0 flex-1 px-3 text-[13px]`} />
          {(dateFrom || dateTo) && (
            <button onClick={() => { setDateFrom(""); setDateTo(""); setPage(1) }} className="pressable inline-flex h-9 shrink-0 items-center gap-1 rounded-full bg-primary-light px-3 text-[12px] font-semibold text-primary"><X size={13} aria-hidden="true" />清除</button>
          )}
        </div>
      </div>

      {isLoading ? (
        <div className="py-12 text-center text-[14px] text-text3">加载中...</div>
      ) : (
        <div className="overflow-hidden rounded-3xl bg-card shadow-card">
          {records.map((r: MealRecord) => (
            <div key={r.id} className="flex min-h-[60px] items-center gap-3 border-b border-border/70 px-4 py-2.5 last:border-0">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-inset text-base">{moodEmoji(r.mood)}</span>
              <div className="flex-1 min-w-0 overflow-hidden">
                <div className="truncate text-[14px] font-semibold text-text">{r.dish_name}</div>
                <div className="tabular truncate text-[12px] text-text3">
                  {r.meal_date} · {mealLabel(r.meal_type)}
                  {r.rating > 0 && <span className="ml-1">评分{r.rating}</span>}
                  {r.remark && <span className="ml-1">· {r.remark}</span>}
                </div>
              </div>
              {r.photo && (
                <img src={r.photo} alt="" className="h-10 w-10 shrink-0 rounded-xl object-cover" />
              )}
              <button
                onClick={() => { if (confirm("确定删除此记录？")) deleteMut.mutate(r.id) }}
                aria-label="删除记录"
                className="pressable flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-inset text-text3 transition-colors hover:bg-red-light hover:text-red"
              >
                <Trash2 size={15} aria-hidden="true" />
              </button>
            </div>
          ))}
          {records.length === 0 && (
            <div className="py-12 text-center text-[13px] text-text3">暂无记录</div>
          )}
        </div>
      )}

      {totalPages > 1 && (
        <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
          <button onClick={() => setPage(1)} disabled={page <= 1} className={pageBtn}>首页</button>
          <button onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page <= 1} className={pageBtn}>上一页</button>
          <span className="tabular px-1 text-[12px] text-text2">{page}/{totalPages}</span>
          <button onClick={() => setPage((p) => Math.min(totalPages, p + 1))} disabled={page >= totalPages} className={pageBtn}>下一页</button>
          <button onClick={() => setPage(totalPages)} disabled={page >= totalPages} className={pageBtn}>末页</button>
        </div>
      )}
    </div>
  )
}
