import RequestState from "@/components/RequestState"
import { useMemo, useState, useCallback, useRef, useEffect } from "react"
import { useNavigate } from "react-router-dom"
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { dishesApi, settingsApi } from "@/api"
import { asArray } from "@/lib/utils"
import type { Dish } from "@/types"
import toast from "react-hot-toast"
import { Check, Copy, ListChecks, Pencil, Plus, Search, Trash2, X } from "lucide-react"
import Button from "@/components/ui/Button"
import Chip from "@/components/ui/Chip"
import { inputClass } from "@/components/ui/misc"

const categoryEmojis: Record<string, string> = {
  川菜: "🌶", 湘菜: "🔥", 贵州菜: "🍲", 云南菜: "🍄", 粤菜: "🐟",
}
function getEmoji(d: Dish) { return categoryEmojis[d.category] || "🍽" }
function diffLabel(d: string) { return d === "easy" ? "简单" : d === "medium" ? "中等" : "困难" }

export default function AdminDishes() {
  const navigate = useNavigate()
  const qc = useQueryClient()

  const [search, setSearch] = useState("")
  const [filterCategory, setFilterCategory] = useState("")
  const [filterMealType, setFilterMealType] = useState("")
  const [filterDifficulty, setFilterDifficulty] = useState("")
  const [filterEnabled, setFilterEnabled] = useState<string>("")
  const [page, setPage] = useState(1)
  const pageSize = 30

  const [selected, setSelected] = useState<Set<number>>(new Set())
  const [batchMode, setBatchMode] = useState(false)
  const [showBatchCat, setShowBatchCat] = useState(false)
  const [batchCategory, setBatchCategory] = useState("")
  const [showSearch, setShowSearch] = useState(false)
  const searchRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (showSearch && searchRef.current) searchRef.current.focus()
  }, [showSearch])

  const { data: settings } = useQuery({ queryKey: ["settings"], queryFn: () => settingsApi.get() })
  const categories = asArray<string>(settings?.categories).filter((x) => typeof x === "string")
  if (categories.length === 0) categories.push("川菜", "湘菜", "贵州菜", "云南菜", "粤菜")

  const params: Record<string, string> = { pageSize: String(pageSize), page: String(page) }
  if (search) params.search = search
  if (filterCategory) params.category = filterCategory
  if (filterMealType) params.meal_type = filterMealType
  if (filterDifficulty) params.difficulty = filterDifficulty
  if (filterEnabled) params.enabled = filterEnabled

  const { data: dishesData, isLoading , error: loadError, refetch: retryLoad } = useQuery({
    queryKey: ["admin", "dishes", params],
    queryFn: () => dishesApi.list(params),
  })
  const dishes = useMemo(() => dishesData?.items || [], [dishesData])
  const total = dishesData?.total || 0
  const totalPages = Math.ceil(total / pageSize)

  const deleteMut = useMutation({
    mutationFn: (id: number) => dishesApi.delete(id),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["admin", "dishes"] }); toast.success("已删除") },
  })

  const cloneMut = useMutation({
    mutationFn: (id: number) => dishesApi.clone(id),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["admin", "dishes"] }); toast.success("已克隆") },
  })

  const toggleMut = useMutation({
    mutationFn: (id: number) => dishesApi.toggle(id),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["admin", "dishes"] }) },
  })

  const batchToggleMut = useMutation({
    mutationFn: ({ ids, enabled }: { ids: number[]; enabled: boolean }) => dishesApi.batchToggle(ids, enabled),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["admin", "dishes"] }); setSelected(new Set()); toast.success("批量操作成功") },
  })

  const batchDeleteMut = useMutation({
    mutationFn: (ids: number[]) => dishesApi.batchDelete(ids),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["admin", "dishes"] }); setSelected(new Set()); toast.success("批量删除成功") },
  })

  const batchCatMut = useMutation({
    mutationFn: ({ ids, category }: { ids: number[]; category: string }) => dishesApi.batchCategory(ids, category),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["admin", "dishes"] }); setSelected(new Set()); setShowBatchCat(false); toast.success("分类已修改") },
  })

  const toggleSelect = useCallback((id: number) => {
    setSelected((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }, [])

  const selectAll = useCallback(() => {
    if (selected.size === dishes.length) setSelected(new Set())
    else setSelected(new Set(dishes.map((d: Dish) => d.id)))
  }, [dishes, selected.size])

  const hasFilters = search || filterCategory || filterMealType || filterDifficulty || filterEnabled

  const clearFilters = () => {
    setSearch("")
    setFilterCategory("")
    setFilterMealType("")
    setFilterDifficulty("")
    setFilterEnabled("")
    setPage(1)
  }

  const iconBtn = "pressable flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-inset text-text2 transition-colors hover:bg-primary-light hover:text-primary"
  const pageBtn = "pressable h-9 rounded-full bg-inset px-3.5 text-[12px] font-medium text-text2 disabled:opacity-35"

  const enabledOpts = [
    { key: "", label: "全部" },
    { key: "true", label: "启用" },
    { key: "false", label: "禁用" },
  ]

  if (loadError) return <div><RequestState error={loadError} onRetry={() => { void retryLoad() }} /></div>

  return (
    <div className="mx-auto max-w-[1080px] px-4 py-5 pb-20">
      <div className="mb-4 flex items-center justify-between gap-3 px-1">
        <h1 className="text-[26px] font-bold tracking-tight text-text">菜品管理</h1>
        <div className="flex items-center gap-2">
          <Button
            size="icon"
            variant={showSearch || search ? "primary" : "soft"}
            aria-label="搜索菜品"
            aria-pressed={showSearch}
            onClick={() => setShowSearch(!showSearch)}
          >
            <Search size={17} aria-hidden="true" />
          </Button>
          <Button size="sm" variant={batchMode ? "secondary" : "soft"} onClick={() => { setBatchMode(!batchMode); setSelected(new Set()) }}>
            {batchMode ? <X size={15} aria-hidden="true" /> : <ListChecks size={15} aria-hidden="true" />}
            {batchMode ? "取消" : "批量"}
          </Button>
          <Button size="sm" onClick={() => navigate("/admin/dishes/new")}>
            <Plus size={15} aria-hidden="true" />添加
          </Button>
        </div>
      </div>

      {showSearch && (
        <div className="relative mb-3">
          <Search size={16} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-text3" aria-hidden="true" />
          <input
            ref={searchRef}
            type="text"
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1) }}
            placeholder="搜索菜品名称..."
            aria-label="搜索菜品名称"
            className={`${inputClass} !pl-11 !pr-11`}
          />
          {search && (
            <button type="button" aria-label="清除搜索" onClick={() => { setSearch(""); setPage(1) }} className="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full text-text3 transition-colors hover:bg-card hover:text-primary"><X size={15} aria-hidden="true" /></button>
          )}
        </div>
      )}

      <div className="-mx-4 flex gap-2 overflow-x-auto overscroll-x-contain scrollbar-none px-4" style={{ WebkitOverflowScrolling: "touch" }}>
        <Chip selected={filterCategory === ""} onClick={() => { setFilterCategory(""); setPage(1) }}>全部</Chip>
        {categories.map((c) => (
          <Chip key={c} selected={filterCategory === c} onClick={() => { setFilterCategory(filterCategory === c ? "" : c); setPage(1) }}>
            {c}
          </Chip>
        ))}
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-1.5">
        <span className="mr-1 text-[12px] font-semibold text-text3">餐次</span>
        <Chip size="sm" selected={filterMealType === ""} onClick={() => { setFilterMealType(""); setPage(1) }}>全部</Chip>
        <Chip size="sm" selected={filterMealType === "lunch"} onClick={() => { setFilterMealType("lunch"); setPage(1) }}>午餐</Chip>
        <Chip size="sm" selected={filterMealType === "dinner"} onClick={() => { setFilterMealType("dinner"); setPage(1) }}>晚餐</Chip>
      </div>

      <div className="mt-2 flex flex-wrap items-center gap-1.5">
        <span className="mr-1 text-[12px] font-semibold text-text3">状态</span>
        {enabledOpts.map((opt) => (
          <Chip
            key={opt.key}
            size="sm"
            selected={filterEnabled === opt.key}
            onClick={() => { setFilterEnabled(opt.key); setPage(1) }}
            className={filterEnabled === opt.key && opt.key === "false" ? "!bg-red-light !text-red !shadow-none" : undefined}
          >
            {opt.label}
          </Chip>
        ))}
      </div>

      <div className="mt-2 flex flex-wrap items-center gap-1.5">
        <span className="mr-1 text-[12px] font-semibold text-text3">难度</span>
        <Chip size="sm" selected={filterDifficulty === ""} onClick={() => { setFilterDifficulty(""); setPage(1) }}>全部</Chip>
        <Chip size="sm" selected={filterDifficulty === "easy"} onClick={() => { setFilterDifficulty("easy"); setPage(1) }}>简单</Chip>
        <Chip size="sm" selected={filterDifficulty === "medium"} onClick={() => { setFilterDifficulty("medium"); setPage(1) }}>中等</Chip>
        <Chip size="sm" selected={filterDifficulty === "hard"} onClick={() => { setFilterDifficulty("hard"); setPage(1) }}>困难</Chip>
      </div>

      {hasFilters && (
        <div className="mt-3 flex items-center gap-2 px-1">
          <span className="tabular text-[12px] text-text3">共 {total} 条</span>
          <button type="button" onClick={clearFilters} className="text-[12px] font-semibold text-primary">清除筛选</button>
        </div>
      )}

      <div className="mt-4">
        {batchMode && selected.size > 0 && (
          <div className="mb-3 flex flex-wrap items-center gap-2 rounded-3xl bg-primary-light p-3">
            <span className="tabular px-1 text-[13px] font-semibold text-primary">已选 {selected.size} 项</span>
            <Button size="sm" variant="outline" onClick={selectAll}>
              {selected.size === dishes.length ? "取消全选" : "全选当前页"}
            </Button>
            <Button size="sm" onClick={() => batchToggleMut.mutate({ ids: [...selected], enabled: true })}>批量启用</Button>
            <Button size="sm" variant="soft" onClick={() => batchToggleMut.mutate({ ids: [...selected], enabled: false })}>批量禁用</Button>
            <Button size="sm" variant="outline" onClick={() => setShowBatchCat(true)}>改分类</Button>
            <Button size="sm" variant="danger" onClick={() => { if (confirm(`确定删除选中的 ${selected.size} 道菜品？`)) batchDeleteMut.mutate([...selected]) }}>批量删除</Button>
          </div>
        )}

        {isLoading ? (
          <div className="py-12 text-center text-[14px] text-text3">加载中...</div>
        ) : (
          <div className="overflow-hidden rounded-3xl bg-card shadow-card md:grid md:grid-cols-2 md:[&>*:nth-child(odd)]:border-r md:[&>*]:border-border/70">
            {dishes.map((d: Dish) => (
              <div
                key={d.id}
                onClick={() => { if (!batchMode) navigate(`/admin/dishes/${d.id}`) }}
                className={`flex min-h-[68px] items-center gap-3 border-b border-border/70 px-4 py-3 transition-colors ${batchMode ? "cursor-default" : "cursor-pointer hover:bg-inset/60 active:bg-inset"} ${selected.has(d.id) ? "bg-primary-light/50" : ""}`}
              >
                {batchMode && (
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={selected.has(d.id)}
                    aria-label={`选择「${d.name}」`}
                    onClick={() => toggleSelect(d.id)}
                    className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-lg transition-colors ${selected.has(d.id) ? "bg-primary-action text-on-primary" : "shadow-[inset_0_0_0_2px_var(--color-border2)]"}`}
                  >
                    {selected.has(d.id) && <Check size={14} strokeWidth={3} aria-hidden="true" />}
                  </button>
                )}
                <div className={`flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-primary-light text-xl ${!d.enabled ? "opacity-50 grayscale" : ""}`}>
                  {d.image_url ? <img src={d.image_url} alt="" className="h-full w-full object-cover" /> : getEmoji(d)}
                </div>
                <div className={`min-w-0 flex-1 overflow-hidden ${!d.enabled ? "opacity-55" : ""}`}>
                  <div className="truncate text-[15px] font-semibold text-text">{d.name}</div>
                  <div className="tabular truncate text-[12px] text-text3">{d.category} · {d.cook_time}分钟 · {diffLabel(d.difficulty)} · {d.meal_type === "lunch" ? "午餐" : d.meal_type === "dinner" ? "晚餐" : "通用"}</div>
                </div>
                {!batchMode && (
                  <div className="flex shrink-0 gap-1">
                    <button
                      type="button"
                      aria-label={d.enabled ? `禁用「${d.name}」` : `启用「${d.name}」`}
                      onClick={(e) => { e.stopPropagation(); toggleMut.mutate(d.id) }}
                      className={`pressable flex h-9 min-w-9 shrink-0 items-center justify-center rounded-full px-2 text-[11px] font-bold ${d.enabled ? "bg-primary-light text-primary" : "bg-inset text-text3"}`}
                    >
                      {d.enabled ? "开" : "关"}
                    </button>
                    <button type="button" aria-label={`克隆「${d.name}」`} onClick={(e) => { e.stopPropagation(); cloneMut.mutate(d.id) }} className={iconBtn}><Copy size={15} aria-hidden="true" /></button>
                    <button type="button" aria-label={`编辑「${d.name}」`} onClick={(e) => { e.stopPropagation(); navigate(`/admin/dishes/${d.id}`) }} className={iconBtn}><Pencil size={15} aria-hidden="true" /></button>
                    <button type="button" aria-label={`删除「${d.name}」`} onClick={(e) => { e.stopPropagation(); if (confirm(`确定删除「${d.name}」吗？`)) deleteMut.mutate(d.id) }} className={`${iconBtn} hover:!bg-red-light hover:!text-red`}><Trash2 size={15} aria-hidden="true" /></button>
                  </div>
                )}
              </div>
            ))}
            {dishes.length === 0 && (
              <div className="py-12 text-center text-[13px] text-text3 md:col-span-2">{hasFilters ? "没有匹配的菜品" : "还没有菜品，去添加第一道菜吧"}</div>
            )}
          </div>
        )}

        {totalPages > 1 && (
          <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
            <button type="button" onClick={() => setPage(1)} disabled={page <= 1} className={pageBtn}>首页</button>
            <button type="button" onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page <= 1} className={pageBtn}>上一页</button>
            <span className="tabular px-1 text-[12px] text-text2">{page}/{totalPages}</span>
            <button type="button" onClick={() => setPage((p) => Math.min(totalPages, p + 1))} disabled={page >= totalPages} className={pageBtn}>下一页</button>
            <button type="button" onClick={() => setPage(totalPages)} disabled={page >= totalPages} className={pageBtn}>末页</button>
          </div>
        )}
      </div>

      {showBatchCat && (
        <div className="fixed inset-0 z-[300] flex items-center justify-center bg-black/40 p-6 backdrop-blur-sm" onClick={() => setShowBatchCat(false)}>
          <div role="dialog" aria-modal="true" aria-label="批量修改分类" className="w-full max-w-[340px] rounded-3xl bg-card p-5 shadow-pop" onClick={(e) => e.stopPropagation()}>
            <div className="mb-4 text-[17px] font-bold text-text">批量修改分类</div>
            <div className="mb-5 flex flex-wrap gap-2">
              {categories.map((c) => (
                <Chip key={c} selected={batchCategory === c} onClick={() => setBatchCategory(c)}>
                  {c}
                </Chip>
              ))}
            </div>
            <div className="flex gap-2.5">
              <Button block variant="soft" onClick={() => setShowBatchCat(false)}>取消</Button>
              <Button block onClick={() => batchCategory && batchCatMut.mutate({ ids: [...selected], category: batchCategory })} disabled={!batchCategory}>确定</Button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
