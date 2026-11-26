import RequestState from "@/components/RequestState"
import { useMemo, useState } from "react"
import { useNavigate } from "react-router-dom"
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { ArrowRight, ChefHat, ChevronRight, Clock3, Heart, Search, SearchX, Sparkles, Tag as TagIcon, Trophy, X, type LucideIcon } from "lucide-react"
import toast from "react-hot-toast"
import { favoritesApi } from "@/api"
import DishImage from "@/components/DishImage"
import PageHeader from "@/components/PageHeader"
import Button from "@/components/ui/Button"
import Chip from "@/components/ui/Chip"
import Segmented from "@/components/ui/Segmented"
import EmptyState from "@/components/ui/EmptyState"
import IconTile from "@/components/ui/IconTile"
import { Section, Tag, inputClass } from "@/components/ui/misc"
import type { Dish, FavoriteCategorySummary, FavoriteOverviewItem } from "@/types"

type SortKey = "favorite" | "time" | "repeat" | "name"

const sortOptions: Array<{ key: SortKey; label: string }> = [
  { key: "favorite", label: "收藏时间" },
  { key: "time", label: "最快上桌" },
  { key: "repeat", label: "常吃优先" },
  { key: "name", label: "名称" },
]

function diffLabel(d: string) {
  return d === "easy" ? "简单" : d === "medium" ? "中等" : "困难"
}

function formatCountLabel(count: number) {
  if (count === 0) return "暂无收藏"
  if (count < 6) return "轻量收藏"
  if (count < 16) return "稳定菜单"
  return "私人菜库"
}

function formatDate(value: string) {
  if (!value) return ""
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return value
  return `${d.getMonth() + 1}月${d.getDate()}日`
}

function dateValue(value: string) {
  const d = new Date(value)
  return Number.isNaN(d.getTime()) ? 0 : d.getTime()
}

export default function Favorites() {
  const navigate = useNavigate()
  const qc = useQueryClient()
  const [activeCategory, setActiveCategory] = useState("全部")
  const [sortBy, setSortBy] = useState<SortKey>("favorite")
  const [search, setSearch] = useState("")

  const { data: overview, isLoading , error: loadError, refetch: retryLoad } = useQuery({
    queryKey: ["favorites", "overview"],
    queryFn: () => favoritesApi.overview(),
  })

  const items = useMemo(() => overview?.items ?? [], [overview])
  const stats = overview?.stats
  const categories = overview?.categories ?? []

  const favMut = useMutation({
    mutationFn: (dishId: number) => favoritesApi.remove(dishId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["favorites"] })
      qc.invalidateQueries({ queryKey: ["favorites", "overview"] })
      qc.invalidateQueries({ queryKey: ["achievements"] })
      toast("已取消收藏")
    },
    onError: () => toast.error("取消收藏失败"),
  })

  const filteredItems = useMemo(() => {
    const keyword = search.trim().toLowerCase()
    return items
      .filter((item) => activeCategory === "全部" || (item.dish.category || "其他") === activeCategory)
      .filter((item) => {
        if (!keyword) return true
        const dish = item.dish
        return [dish.name, dish.category, dish.taste, dish.remark, ...(dish.tags || [])]
          .filter(Boolean)
          .some((value) => String(value).toLowerCase().includes(keyword))
      })
      .sort((a, b) => {
        if (sortBy === "time") {
          return (a.dish.cook_time || 9999) - (b.dish.cook_time || 9999) || a.dish.name.localeCompare(b.dish.name, "zh-Hans-CN")
        }
        if (sortBy === "repeat") {
          return b.record_count - a.record_count || dateValue(b.last_eaten_at) - dateValue(a.last_eaten_at)
        }
        if (sortBy === "name") return a.dish.name.localeCompare(b.dish.name, "zh-Hans-CN")
        return dateValue(b.favorite_created_at) - dateValue(a.favorite_created_at)
      })
  }, [activeCategory, items, search, sortBy])

  if (loadError) return <div><PageHeader title="收藏" onBack={() => navigate(-1)} /><RequestState error={loadError} onRetry={() => { void retryLoad() }} /></div>

  return (
    <div className="animate-fadeUp min-h-full">
      <PageHeader title="收藏" subtitle="按自己的口味重新整理菜单" icon={Heart} onBack={() => navigate(-1)} />

      <div className="mx-auto max-w-[640px] px-4 pb-8 pt-2">
        {isLoading ? (
          <FavoritesSkeleton />
        ) : items.length === 0 || !stats ? (
          <EmptyFavorites onBrowse={() => navigate("/dishes")} />
        ) : (
          <>
            <section className="mb-7 rounded-3xl bg-card p-5 shadow-card">
              <div className="mb-5 flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <Tag tone="primary" icon={<Sparkles size={12} strokeWidth={2.4} />} className="mb-2">{formatCountLabel(stats.total)}</Tag>
                  <div className="tabular text-[28px] font-bold leading-tight tracking-tight text-text">
                    {stats.total} 道收藏菜
                  </div>
                  <div className="tabular mt-1 text-[13px] text-text3">
                    {stats.category_total} 个分类，{stats.cooked_count} 道已经吃过
                  </div>
                </div>
                <Button size="sm" onClick={() => navigate("/dishes")}>
                  加菜
                  <ArrowRight size={14} strokeWidth={2.6} />
                </Button>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <MetricCard label="平均" value={stats.avg_cook_time ? `${stats.avg_cook_time}m` : "-"} icon={<Clock3 size={14} strokeWidth={2.4} />} />
                <MetricCard label="待尝试" value={String(stats.never_cooked_count)} icon={<ChefHat size={14} strokeWidth={2.4} />} />
                <MetricCard label="分类" value={String(stats.category_total)} icon={<TagIcon size={14} strokeWidth={2.4} />} />
              </div>

              {(stats.quick_dish || stats.most_cooked_dish) && (
                <div className="mt-3 grid gap-2">
                  {stats.quick_dish && (
                    <HeroDishButton
                      label="最快可做"
                      detail={`${stats.quick_dish.category || "其他"} · ${stats.quick_dish.cook_time || "-"} 分钟`}
                      dish={stats.quick_dish}
                      icon={Clock3}
                      onClick={() => navigate(`/dishes/${stats.quick_dish!.id}`)}
                    />
                  )}
                  {stats.most_cooked_dish && (
                    <HeroDishButton
                      label="复做最多"
                      detail={stats.most_cooked_dish.category || "其他"}
                      dish={stats.most_cooked_dish}
                      icon={Trophy}
                      onClick={() => navigate(`/dishes/${stats.most_cooked_dish!.id}`)}
                    />
                  )}
                </div>
              )}
            </section>

            <SmartShelf
              quickPicks={overview.quick_picks}
              mostCooked={overview.most_cooked}
              needTry={overview.need_try}
              onDishClick={(dishId) => navigate(`/dishes/${dishId}`)}
            />

            <Section
              title="收藏清单"
              description={<span className="tabular">当前显示 {filteredItems.length} 道</span>}
              action={activeCategory !== "全部" && (
                <Button variant="ghost" size="sm" onClick={() => setActiveCategory("全部")}>查看全部</Button>
              )}
            >
              <div className="mb-4 space-y-3">
                <div className="-mx-4 flex gap-2 overflow-x-auto px-4 scrollbar-none" role="group" aria-label="收藏分类">
                  <Chip selected={activeCategory === "全部"} onClick={() => setActiveCategory("全部")}>
                    全部<span className="tabular text-[11px] opacity-70">{items.length}</span>
                  </Chip>
                  {categories.map((c: FavoriteCategorySummary) => (
                    <Chip
                      key={c.category}
                      selected={activeCategory === c.category}
                      onClick={() => setActiveCategory(c.category)}
                      title={`${c.quick_dish_name}最快，平均${c.avg_cook_time}分钟`}
                    >
                      <span className="max-w-[84px] truncate">{c.category}</span>
                      <span className="tabular text-[11px] opacity-70">{c.count}</span>
                    </Chip>
                  ))}
                </div>

                <div className="relative">
                  <Search className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-text3" size={17} strokeWidth={2.2} aria-hidden="true" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    aria-label="搜索收藏菜、口味、标签"
                    placeholder="搜索收藏菜、口味、标签"
                    className={`${inputClass} h-11 !pl-11 !pr-11`}
                  />
                  {search && (
                    <button
                      type="button"
                      onClick={() => setSearch("")}
                      aria-label="清空搜索"
                      className="pressable absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full text-text3 hover:bg-inset hover:text-text"
                    >
                      <X size={15} strokeWidth={2.4} />
                    </button>
                  )}
                </div>

                <Segmented label="排序方式" size="sm" value={sortBy} onChange={setSortBy}
                  options={sortOptions.map((option) => ({ value: option.key, label: option.label }))} />
              </div>

              {filteredItems.length === 0 ? (
                <div className="rounded-3xl bg-card shadow-card">
                  <EmptyState compact icon={SearchX} title="没有匹配的收藏" description="换个关键词或分类试试" />
                </div>
              ) : (
                <div className="space-y-2.5">
                  {filteredItems.map((item) => (
                    <FavoriteRow
                      key={item.dish.id}
                      item={item}
                      removing={favMut.isPending && favMut.variables === item.dish.id}
                      onClick={() => navigate(`/dishes/${item.dish.id}`)}
                      onRemove={() => favMut.mutate(item.dish.id)}
                    />
                  ))}
                </div>
              )}
            </Section>
          </>
        )}
      </div>
    </div>
  )
}

function MetricCard({ label, value, icon }: { label: string; value: string; icon: React.ReactNode }) {
  return (
    <div className="rounded-2xl bg-inset px-3 py-2.5">
      <div className="mb-1.5 flex items-center justify-between text-text3">
        <span className="text-[11px] font-medium">{label}</span>
        {icon}
      </div>
      <div className="tabular truncate text-[18px] font-bold leading-none text-text">{value}</div>
    </div>
  )
}

function HeroDishButton({
  label,
  detail,
  dish,
  icon,
  onClick,
}: {
  label: string
  detail: string
  dish: Dish
  icon: LucideIcon
  onClick: () => void
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="pressable flex w-full items-center gap-3 rounded-2xl bg-primary-light p-2.5 text-left"
    >
      <IconTile icon={icon} tone="solid" size="md" />
      <div className="min-w-0 flex-1">
        <div className="truncate text-[14px] font-semibold text-text">{label}：{dish.name}</div>
        <div className="truncate text-[12px] text-text3">{detail}</div>
      </div>
      <ChevronRight size={16} className="shrink-0 text-primary" strokeWidth={2.4} aria-hidden="true" />
    </button>
  )
}

function SmartShelf({
  quickPicks,
  mostCooked,
  needTry,
  onDishClick,
}: {
  quickPicks: FavoriteOverviewItem[]
  mostCooked: FavoriteOverviewItem[]
  needTry: FavoriteOverviewItem[]
  onDishClick: (dishId: number) => void
}) {
  const groups = [
    { key: "quick", title: "快手收藏", items: quickPicks, meta: "赶时间先看这里" },
    { key: "repeat", title: "复做清单", items: mostCooked, meta: "已经验证过的口味" },
    { key: "try", title: "还没吃过", items: needTry, meta: "收藏后还没记录" },
  ].filter((group) => group.items.length > 0)

  if (groups.length === 0) return null

  return (
    <Section title="智能分组">
      <div className="grid gap-2.5">
        {groups.map((group) => (
          <div key={group.key} className="rounded-3xl bg-card p-4 shadow-card">
            <div className="mb-3 flex items-baseline justify-between gap-2">
              <div className="text-[15px] font-semibold text-text">{group.title}</div>
              <div className="truncate text-[12px] text-text3">{group.meta}</div>
            </div>
            <div className="-mx-4 flex gap-2 overflow-x-auto px-4 scrollbar-none">
              {group.items.slice(0, 10).map((item) => (
                <button
                  type="button"
                  key={item.dish.id}
                  onClick={() => onDishClick(item.dish.id)}
                  className="pressable flex min-w-[148px] max-w-[148px] shrink-0 items-center gap-2.5 rounded-2xl bg-inset p-2 text-left"
                >
                  <div className="h-11 w-11 shrink-0 overflow-hidden rounded-xl bg-primary-light">
                    <DishImage dish={item.dish} className="h-full w-full" emojiSize="text-[18px]" />
                  </div>
                  <div className="min-w-0">
                    <div className="truncate text-[13px] font-semibold text-text">{item.dish.name}</div>
                    <div className="tabular truncate text-[11px] text-text3">
                      {group.key === "repeat" ? `${item.record_count} 次` : `${item.dish.cook_time || "-"} 分钟`}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
    </Section>
  )
}

function FavoriteRow({
  item,
  removing,
  onClick,
  onRemove,
}: {
  item: FavoriteOverviewItem
  removing: boolean
  onClick: () => void
  onRemove: () => void
}) {
  const dish = item.dish
  return (
    <div className="flex w-full items-center gap-2 rounded-3xl bg-card p-3 shadow-card">
      <button type="button" onClick={onClick} aria-label={`查看${dish.name}`} className="pressable flex min-w-0 flex-1 items-center gap-3 text-left">
        <div className="h-[80px] w-[80px] shrink-0 overflow-hidden rounded-2xl bg-primary-light">
          <DishImage dish={dish} className="h-full w-full" emojiSize="text-[30px]" />
        </div>

        <div className="min-w-0 flex-1">
          <div className="truncate text-[15px] font-semibold leading-tight text-text">{dish.name}</div>
          <div className="tabular mt-1 truncate text-[12px] text-text3">
            {[dish.category || "其他", `${dish.cook_time || "-"} 分钟`, item.record_count > 0 ? `吃过 ${item.record_count} 次` : "还没吃过"].join(" · ")}
          </div>
          <div className="mt-1.5 flex items-center gap-1.5 overflow-hidden">
            <Tag tone="primary" className="shrink-0">{diffLabel(dish.difficulty)}</Tag>
            {dish.taste && <Tag className="truncate">{dish.taste}</Tag>}
            {(dish.tags || []).slice(0, 1).map((tag) => <Tag key={tag} tone="outline" className="truncate">{tag}</Tag>)}
          </div>
          <div className="mt-1.5 truncate text-[11px] text-text4">
            {item.last_eaten_at ? `上次吃：${formatDate(item.last_eaten_at)}` : `收藏于：${formatDate(item.favorite_created_at)}`}
          </div>
        </div>
      </button>
      <button
        type="button"
        onClick={onRemove}
        disabled={removing}
        aria-label="取消收藏"
        className="pressable flex h-10 w-10 shrink-0 items-center justify-center self-start rounded-full text-primary hover:bg-primary-light disabled:opacity-50"
      >
        <Heart size={18} fill="currentColor" strokeWidth={2.2} />
      </button>
    </div>
  )
}

function EmptyFavorites({ onBrowse }: { onBrowse: () => void }) {
  return (
    <div className="mt-4 rounded-3xl bg-card shadow-card">
      <EmptyState
        icon={Heart}
        title="还没有收藏"
        description="先把常吃、想吃、适合复做的菜收进来，这里会自动整理成你的菜单。"
        action={<Button onClick={onBrowse}>浏览菜品<ArrowRight size={16} strokeWidth={2.5} /></Button>}
      />
    </div>
  )
}

function FavoritesSkeleton() {
  return (
    <div className="space-y-4">
      <div className="rounded-3xl bg-card p-5 shadow-card">
        <div className="skeleton mb-3 h-5 w-20 rounded-full" />
        <div className="skeleton mb-5 h-8 w-40 rounded-lg" />
        <div className="grid grid-cols-3 gap-2">
          {Array.from({ length: 3 }).map((_, i) => <div key={i} className="skeleton h-[58px] rounded-2xl" />)}
        </div>
      </div>
      {Array.from({ length: 5 }).map((_, i) => (
        <div key={i} className="flex gap-3 rounded-3xl bg-card p-3 shadow-card">
          <div className="skeleton h-[80px] w-[80px] shrink-0 rounded-2xl" />
          <div className="flex-1 py-1">
            <div className="skeleton mb-2 h-4 w-2/3 rounded" />
            <div className="skeleton mb-4 h-3 w-1/2 rounded" />
            <div className="skeleton h-5 w-28 rounded-full" />
          </div>
        </div>
      ))}
    </div>
  )
}
