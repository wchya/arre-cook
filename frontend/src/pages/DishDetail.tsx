import RequestState from "@/components/RequestState"
import { useState, useMemo, useEffect } from "react"
import { createPortal } from "react-dom"
import { useParams, useNavigate } from "react-router-dom"
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { dishesApi, favoritesApi, recordsApi, behaviorApi } from "@/api"
import { useAuthStore } from "@/store/useAuthStore"
import { asArray } from "@/lib/utils"
import { getDishImageUrl, getDishEmoji } from "@/lib/dish-image"
import { videoLink } from "@/lib/video-link"
import PhotoViewer from "@/components/PhotoViewer"
import PageHeader, { HeaderIconButton } from "@/components/PageHeader"
import DishCard from "@/components/DishCard"
import Button from "@/components/ui/Button"
import { buttonVariants } from "@/components/ui/button-variants"
import EmptyState from "@/components/ui/EmptyState"
import Segmented from "@/components/ui/Segmented"
import { Section, Tag } from "@/components/ui/misc"
import type { Dish, DishRecordsStats } from "@/types"
import toast from "react-hot-toast"
import { Camera, Carrot, ChefHat, Clock3, ExternalLink, Gauge, Heart, Lightbulb, ListOrdered, Minus, MoonStar, Pencil, Plus, Star, Sun, Timer, UtensilsCrossed, Volume2 } from "lucide-react"

function diffLabel(d: string) { return d === "easy" ? "简单" : d === "medium" ? "中等" : "困难" }
function mealLabel(m: string) {
  if (m === "lunch") return "午餐"
  if (m === "dinner") return "晚餐"
  return "午餐+晚餐"
}

const moodEmojiMap: Record<string, string> = { yum: "😋", ok: "😐", no: "😵", great: "😋", meh: "😕" }
const homeMoodEmojiMap: Record<string, string> = { happy: "😊", tired: "😫", lazy: "😌", spicy: "🤤", healthy: "🌿" }
const homeMoodLabelMap: Record<string, string> = { happy: "开心", tired: "疲惫", lazy: "想偷懒", spicy: "想吃辣", healthy: "想养生" }

interface Ingredient { name: string; amount: string }
interface Step { text: string; time?: number; image?: string }

function normalizeIngredients(raw: unknown[]): Ingredient[] {
  return raw.map((item) => {
    if (typeof item === "string") return { name: item, amount: "" }
    if (typeof item === "object" && item !== null) return { name: String((item as Record<string, unknown>).name || ""), amount: String((item as Record<string, unknown>).amount || "") }
    return { name: String(item), amount: "" }
  })
}

function normalizeSteps(raw: unknown[]): Step[] {
  return raw.map((item) => {
    if (typeof item === "string") return { text: item }
    if (typeof item === "object" && item !== null) return { text: (item as Record<string, unknown>).text as string || "", time: (item as Record<string, unknown>).time as number | undefined, image: (item as Record<string, unknown>).image as string | undefined }
    return { text: String(item) }
  })
}

function splitAmount(amount: string): { num: number; unit: string } | null {
  const m = amount.trim().match(/^(\d+(?:\.\d+)?)(.*)$/)
  if (!m) return null
  return { num: Number(m[1]), unit: m[2] }
}

function IngredientCard({ ing, scale }: { ing: Ingredient; scale: number }) {
  const parsed = splitAmount(ing.amount)
  const [num, setNum] = useState(parsed ? parsed.num : 0)
  const displayNum = parsed ? Math.round(num * scale * 100) / 100 : 0

  return (
    <div className="rounded-2xl bg-inset px-2 py-2.5 text-center text-[13px]">
      <div className="mb-0.5 truncate font-semibold text-text">{ing.name}</div>
      {parsed ? (
        <div className="flex items-center justify-center gap-1.5 mt-0.5">
          <button type="button" onClick={() => setNum((n) => Math.max(0, Math.round((n - 1) * 100) / 100))} aria-label={`减少${ing.name}用量`}
            className="pressable flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-card text-text2 shadow-card hover:text-primary"><Minus size={14} strokeWidth={2.4} /></button>
          <span className="tabular min-w-0 break-words text-[13px] text-text2">{scale === 1 ? num : displayNum}{parsed.unit}</span>
          <button type="button" onClick={() => setNum((n) => Math.round((n + 1) * 100) / 100)} aria-label={`增加${ing.name}用量`}
            className="pressable flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-card text-text2 shadow-card hover:text-primary"><Plus size={14} strokeWidth={2.4} /></button>
        </div>
      ) : (
        ing.amount && <div className="text-[12px] text-text2">{scale === 1 ? ing.amount : ing.amount}</div>
      )}
    </div>
  )
}

function formatRelativeDate(dateStr: string): string {
  const d = new Date(dateStr)
  const now = new Date()
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const target = new Date(d.getFullYear(), d.getMonth(), d.getDate())
  const diff = Math.floor((today.getTime() - target.getTime()) / 86400000)
  if (diff === 0) return "今天"
  if (diff === 1) return "昨天"
  if (diff === 2) return "前天"
  if (diff < 7) return `${diff}天前`
  if (diff < 30) return `${Math.floor(diff / 7)}周前`
  const m = d.getMonth() + 1
  const day = d.getDate()
  if (d.getFullYear() === now.getFullYear()) return `${m}月${day}日`
  return `${d.getFullYear()}年${m}月${day}日`
}

function formatWeekday(dateStr: string): string {
  const weekdays = ["周日", "周一", "周二", "周三", "周四", "周五", "周六"]
  return weekdays[new Date(dateStr).getDay()]
}

function getMasteryLevel(count: number): { label: string; icon: string } {
  if (count >= 10) return { label: "大师", icon: "👨‍🍳" }
  if (count >= 6) return { label: "熟练", icon: "🔥" }
  if (count >= 3) return { label: "入门", icon: "✨" }
  return { label: "初学", icon: "🌱" }
}

export default function DishDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const qc = useQueryClient()
  const dishId = Number(id)
  const user = useAuthStore((s) => s.user)

  const [portionScale, setPortionScale] = useState(1)
  const [viewerPhotos, setViewerPhotos] = useState<string[]>([])
  const [viewerIdx, setViewerIdx] = useState(0)
  const [showViewer, setShowViewer] = useState(false)

  const { data: dish, isLoading , error: loadError, refetch: retryLoad } = useQuery({
    queryKey: ["dish", dishId],
    queryFn: () => dishesApi.get(dishId),
    enabled: !!dishId,
    staleTime: 0,
    gcTime: 0,
  })

  const { data: favDishes } = useQuery({ queryKey: ["favorites"], queryFn: () => favoritesApi.list(), staleTime: 0 })
  const isFav = favDishes?.some((d: Dish) => d.id === dishId) || false

  // 浏览埋点：进入详情页记一条 view 事件，供推荐分析使用
  const viewedDishName = dish?.name
  useEffect(() => {
    if (!dishId || !viewedDishName) return
    void behaviorApi.log({ event_type: "view", dish_id: dishId, dish_name: viewedDishName, meta: { from: "detail" } })
  }, [dishId, viewedDishName])

  const { data: dishRecordsData } = useQuery({
    queryKey: ["dish-records", dishId],
    queryFn: () => dishesApi.records(dishId),
    enabled: !!dishId,
    staleTime: 0,
  })
  const dishRecords = useMemo(() => dishRecordsData?.records || [], [dishRecordsData])
  const dishStats: DishRecordsStats = dishRecordsData?.stats || { total_count: 0, lunch_count: 0, dinner_count: 0, yum_percent: 0, ok_percent: 0, no_percent: 0, avg_rating: 0, last_date: "", avg_interval: 0 }

  const { data: dishesData } = useQuery({
    queryKey: ["dishes", "all"],
    queryFn: () => dishesApi.list({ pageSize: "100" }),
  })
  const allDishes = useMemo(() => dishesData?.items || [], [dishesData])
  const sameCategoryDishes = useMemo(() => allDishes.filter((d: Dish) => d.category === dish?.category && d.id !== dishId).slice(0, 6), [allDishes, dish?.category, dishId])

  const favMut = useMutation({
    mutationFn: () => isFav ? favoritesApi.remove(dishId) : favoritesApi.add(dishId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["favorites"] })
      qc.invalidateQueries({ queryKey: ["achievements"] })
      toast.success(isFav ? "已取消收藏" : "已收藏")
    },
  })

  const recordMut = useMutation({
    mutationFn: (mealType: string) => recordsApi.create({
      dish_id: dishId,
      dish_name: dish?.name || "",
      meal_type: mealType,
      meal_date: `${new Date().getFullYear()}-${String(new Date().getMonth()+1).padStart(2,"0")}-${String(new Date().getDate()).padStart(2,"0")}`,
    }),
    onSuccess: (_res, mealType) => {
      toast.success("已记录！")
      qc.invalidateQueries({ queryKey: ["records"] })
      qc.invalidateQueries({ queryKey: ["health-report"] })
      qc.invalidateQueries({ queryKey: ["achievements"] })
      qc.invalidateQueries({ queryKey: ["dish-records", dishId] })
      void behaviorApi.log({ event_type: "accept", dish_id: dishId, dish_name: dish?.name || "", meta: { from: "detail", meal_type: mealType } })
    },
    onError: (err: unknown) => {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message
      if (msg) toast.error(msg)
      else toast.error("记录失败")
    },
  })

  const allPhotos = useMemo(() => {
    const photos: { url: string; date: string }[] = []
    for (const r of dishRecords) {
      if (r.photo) {
        photos.push({ url: r.photo, date: r.meal_date })
      }
      for (const p of r.photos) {
        photos.push({ url: p, date: r.meal_date })
      }
    }
    return photos
  }, [dishRecords])

  if (loadError) return <div><PageHeader title="菜品详情" onBack={() => navigate(-1)} /><RequestState error={loadError} onRetry={() => { void retryLoad() }} /></div>

  if (isLoading) return <div><PageHeader title="菜品详情" onBack={() => navigate(-1)} /><div className="mx-auto max-w-[640px] space-y-4 px-4"><div className="skeleton h-[248px] rounded-3xl" /><div className="skeleton h-7 w-1/2 rounded-lg" /><div className="skeleton h-40 rounded-3xl" /></div></div>
  if (!dish) return <div><PageHeader title="菜品详情" onBack={() => navigate(-1)} /><EmptyState icon={UtensilsCrossed} title="菜品不存在" /></div>

  const ingredients: Ingredient[] = normalizeIngredients(asArray(dish.ingredients))
  const seasonings: Ingredient[] = normalizeIngredients(asArray(dish.seasonings))
  const steps: Step[] = normalizeSteps(asArray(dish.steps))
  const tasteTags = (dish.taste || "").split(",").map((t) => t.trim()).filter(Boolean)
  const dishTags = asArray<string>(dish.tags).filter(Boolean)
  const mastery = getMasteryLevel(dishStats.total_count)
  const hasMoodData = dishStats.yum_percent + dishStats.ok_percent + dishStats.no_percent > 0
  const video = videoLink(dish.video_meta?.url) || videoLink(dish.video_url)

  return (
    <div className="min-h-screen">
      <PageHeader
        title="菜品详情"
        subtitle={dish.name}
        onBack={() => navigate(-1)}
        actions={
          dish.access?.can_edit && (
            <HeaderIconButton onClick={() => navigate(user?.role === "admin" && dish.owner_id === 0 && dish.family_id === 0 ? `/admin/dishes/${dishId}` : `/dishes/${dishId}/edit`)} aria-label="编辑菜品">
              <Pencil size={17} strokeWidth={2.3} />
            </HeaderIconButton>
          )
        }
      />

      <div className="mx-auto max-w-[640px] px-4" style={{ paddingBottom: "calc(96px + env(safe-area-inset-bottom))" }}>
        <div className="relative mb-5 h-[248px] overflow-hidden rounded-3xl bg-primary-light shadow-card">
          {getDishImageUrl(dish) ? (
            <img src={getDishImageUrl(dish)!} alt={dish.name} className="h-full w-full object-cover" />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-[80px]">{getDishEmoji(dish)}</div>
          )}
          <button type="button" onClick={() => favMut.mutate()} aria-label={isFav ? "取消收藏" : "收藏"} aria-pressed={isFav}
            className={`pressable glass-strong absolute bottom-3 right-3 z-[1] flex h-11 w-11 items-center justify-center rounded-full shadow-float ${isFav ? "text-primary" : "text-text2"}`}>
            <Heart size={20} strokeWidth={2.2} fill={isFav ? "currentColor" : "none"} />
          </button>
        </div>

        <h2 className="mb-3 px-1 text-[26px] font-bold leading-tight tracking-tight text-text">{dish.name}</h2>
        <div className="mb-3 flex flex-wrap gap-1.5 px-1">
          <Tag tone="primary">{dish.category}</Tag>
          <Tag icon={<Clock3 size={12} />}>{dish.cook_time}分钟</Tag>
          <Tag icon={<Gauge size={12} />}>{diffLabel(dish.difficulty)}</Tag>
          {tasteTags.map((t) => <Tag key={t}>{t}</Tag>)}
          <Tag>{mealLabel(dish.meal_type)}</Tag>
        </div>

        {dishTags.length > 0 && (
          <div className="mb-4 flex flex-wrap gap-1.5 px-1">
            {dishTags.map((t) => <Tag key={t} tone="outline">#{t}</Tag>)}
          </div>
        )}

        {dish.remark && (
          <div className="mb-5 mt-4 flex gap-3 rounded-3xl bg-primary-light p-4">
            <Lightbulb size={18} className="mt-0.5 flex-shrink-0 text-primary" aria-hidden="true" />
            <div className="min-w-0">
              <div className="mb-1 text-[13px] font-semibold text-primary">小贴士</div>
              <div className="text-[14px] leading-relaxed text-text">{dish.remark}</div>
            </div>
          </div>
        )}

        {dishStats.total_count > 0 && (
          <div className="mb-6 mt-4 rounded-3xl bg-card p-5 shadow-card">
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="text-[16px] font-semibold text-text">做菜记录</span>
                <Tag tone="primary">{mastery.icon} {mastery.label}</Tag>
              </div>
              <span className="tabular text-[12px] text-text3">做了 {dishStats.total_count} 次</span>
            </div>

            <div className="mb-3 grid grid-cols-3 gap-2">
              {[
                { value: dishStats.lunch_count, label: "午餐" },
                { value: dishStats.dinner_count, label: "晚餐" },
                { value: dishStats.avg_interval > 0 ? `${dishStats.avg_interval}天` : "-", label: "平均间隔" },
              ].map((item) => (
                <div key={item.label} className="rounded-2xl bg-inset py-2.5 text-center">
                  <div className="tabular text-[17px] font-bold text-text">{item.value}</div>
                  <div className="text-[11px] text-text3">{item.label}</div>
                </div>
              ))}
            </div>

            {dishStats.last_date && (
              <div className="mb-3 text-[12px] text-text3">上次做：{formatRelativeDate(dishStats.last_date)}</div>
            )}

            {hasMoodData && (
              <div className="mb-2">
                <div className="mb-1.5 text-[12px] text-text3">满意度</div>
                <div className="flex h-2.5 overflow-hidden rounded-full bg-inset">
                  {dishStats.yum_percent > 0 && <div className="bg-primary-action transition-all" style={{ width: `${dishStats.yum_percent}%` }} />}
                  {dishStats.ok_percent > 0 && <div className="bg-primary/45 transition-all" style={{ width: `${dishStats.ok_percent}%` }} />}
                  {dishStats.no_percent > 0 && <div className="bg-text4 transition-all" style={{ width: `${dishStats.no_percent}%` }} />}
                </div>
                <div className="mt-2 flex flex-wrap gap-3">
                  {dishStats.yum_percent > 0 && <span className="tabular flex items-center gap-1 text-[11px] text-text3"><span className="h-2 w-2 rounded-full bg-primary-action" />😋 好吃 {dishStats.yum_percent}%</span>}
                  {dishStats.ok_percent > 0 && <span className="tabular flex items-center gap-1 text-[11px] text-text3"><span className="h-2 w-2 rounded-full bg-primary/45" />😐 一般 {dishStats.ok_percent}%</span>}
                  {dishStats.no_percent > 0 && <span className="tabular flex items-center gap-1 text-[11px] text-text3"><span className="h-2 w-2 rounded-full bg-text4" />😵 不行 {dishStats.no_percent}%</span>}
                </div>
              </div>
            )}

            {dishStats.avg_rating > 0 && (
              <div className="mt-3 flex items-center gap-1.5">
                <span className="text-[12px] text-text3">平均评分</span>
                <div className="flex items-center gap-0.5">
                  {[1, 2, 3, 4, 5].map((s) => (
                    <Star key={s} size={13} className={s <= Math.round(dishStats.avg_rating) ? "fill-primary text-primary" : "text-text4"} />
                  ))}
                </div>
                <span className="tabular text-[12px] font-semibold text-text">{dishStats.avg_rating.toFixed(1)}</span>
              </div>
            )}
          </div>
        )}

        {dish.video_url && (
          <div className="mb-6 mt-4">
            {video ? (
              <a href={video.url} target="_blank" rel="noopener noreferrer" className={buttonVariants({ variant: "secondary", block: true })}>
                <ExternalLink size={16} />
                {`在${video.name}打开`}
              </a>
            ) : (
              <div className="rounded-2xl bg-inset px-4 py-3 text-center text-[12px] text-text3">目前仅支持抖音和哔哩哔哩播放</div>
            )}
          </div>
        )}

        {(ingredients.length > 0 || seasonings.length > 0) && (
          <section className="mb-6 mt-4 rounded-3xl bg-card p-5 shadow-card">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <h3 className="flex items-center gap-2 text-[17px] font-bold text-text"><Carrot size={18} className="text-primary" aria-hidden="true" />食材</h3>
              <Segmented label="份量" size="sm" className="w-[220px]" value={String(portionScale)} onChange={(v) => setPortionScale(Number(v))}
                options={[1, 2, 3, 4].map((s) => ({ value: String(s), label: `${s}人份` }))} />
            </div>
            {ingredients.length > 0 && (
              <div className="mb-4">
                <div className="mb-2 text-[12px] font-medium text-text3">配料</div>
                <div className="grid grid-cols-2 gap-2 min-[480px]:grid-cols-3">
                  {ingredients.map((ing, i) => (
                    <IngredientCard key={`ing-${i}`} ing={ing} scale={portionScale} />
                  ))}
                </div>
              </div>
            )}
            {seasonings.length > 0 && (
              <div>
                <div className="mb-2 text-[12px] font-medium text-text3">调料</div>
                <div className="grid grid-cols-2 gap-2 min-[480px]:grid-cols-3">
                  {seasonings.map((s, i) => (
                    <IngredientCard key={`sea-${i}`} ing={s} scale={portionScale} />
                  ))}
                </div>
              </div>
            )}
          </section>
        )}

        {steps.length > 0 && (
          <section className="mb-6 rounded-3xl bg-card p-5 shadow-card">
            <h3 className="mb-2 flex items-center gap-2 text-[17px] font-bold text-text"><ListOrdered size={18} className="text-primary" aria-hidden="true" />制作步骤</h3>
            <ol>
              {steps.map((s, i) => (
                <li key={i} className="flex gap-3.5 border-b border-border/70 py-4 last:border-0 last:pb-1">
                  <div className="tabular flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full bg-primary-light text-[13px] font-bold text-primary">{i + 1}</div>
                  <div className="min-w-0 flex-1">
                    <div className="pt-1 text-[15px] leading-relaxed text-text">{s.text}</div>
                    {s.time && <div className="mt-1.5 flex items-center gap-1 text-[12px] text-text3"><Timer size={13} aria-hidden="true" />{s.time}分钟</div>}
                    {s.image && (
                      <div className="mt-2.5 overflow-hidden rounded-2xl">
                        <img src={s.image!} alt="" className="max-h-40 w-full object-cover" loading="lazy" />
                      </div>
                    )}
                  </div>
                  <Button
                    variant="soft"
                    size="icon"
                    onClick={() => {
                      if ("speechSynthesis" in window) {
                        speechSynthesis.cancel()
                        const u = new SpeechSynthesisUtterance(s.text)
                        u.lang = "zh-CN"; u.rate = 0.9
                        speechSynthesis.speak(u)
                        toast("正在播报...")
                      }
                    }}
                    aria-label={`朗读第${i + 1}步`}
                    className="mt-0.5 text-text2"
                  ><Volume2 size={16} /></Button>
                </li>
              ))}
            </ol>
          </section>
        )}

        <Button size="lg" block onClick={() => navigate(`/dishes/${dishId}/cook`)} className="mb-7"><ChefHat size={18} />开始做菜</Button>

        {dishRecords.length > 0 && (
          <Section title="做菜回忆">
            {allPhotos.length > 0 && (
              <div className="mb-4">
                <div className="mb-2 flex items-center gap-1 px-1 text-[12px] text-text3"><Camera size={13} aria-hidden="true" />回忆照片 <span className="tabular">({allPhotos.length})</span></div>
                <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 scrollbar-none">
                  {allPhotos.map((p, i) => (
                    <button
                      type="button"
                      key={i}
                      aria-label={`查看回忆照片${i + 1}`}
                      onClick={() => { setViewerPhotos(allPhotos.map(x => x.url)); setViewerIdx(i); setShowViewer(true) }}
                      className="pressable h-[72px] w-[72px] flex-shrink-0 overflow-hidden rounded-2xl bg-inset"
                    >
                      <img src={p.url} alt="" className="h-full w-full object-cover" loading="lazy" />
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="relative">
              <div className="absolute bottom-3 left-[11px] top-3 w-[2px] rounded-full bg-border" />
              <div className="flex flex-col gap-2.5">
                {dishRecords.slice(0, 10).map((r) => (
                  <div key={r.id} className="relative pl-8">
                    <div className="absolute left-[5px] top-5 z-10 h-[14px] w-[14px] rounded-full border-2 border-primary bg-card">
                      <div className={`m-[2px] h-[6px] w-[6px] rounded-full ${r.meal_type === "lunch" ? "bg-primary" : "bg-primary/40"}`} />
                    </div>
                    <div className="rounded-2xl bg-card p-3.5 shadow-card">
                      <div className="mb-1.5 flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span className="text-[14px] font-semibold text-text">{formatRelativeDate(r.meal_date)}</span>
                          <span className="text-[11px] text-text3">{formatWeekday(r.meal_date)}</span>
                          <Tag tone={r.meal_type === "lunch" ? "primary" : "neutral"}>
                            {r.meal_type === "breakfast" ? "早餐" : r.meal_type === "lunch" ? "午餐" : "晚餐"}
                          </Tag>
                        </div>
                        {r.mood && (
                          <span className="text-lg">{moodEmojiMap[r.mood]}</span>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        {r.rating > 0 && (
                          <div className="flex items-center gap-0.5">
                            {[1, 2, 3, 4, 5].map((s) => (
                              <Star key={s} size={11} className={s <= r.rating ? "fill-primary text-primary" : "text-text4"} />
                            ))}
                          </div>
                        )}
                        {r.home_mood && (
                          <Tag>{homeMoodEmojiMap[r.home_mood]} {homeMoodLabelMap[r.home_mood]}</Tag>
                        )}
                        {r.remark && (
                          <span className="text-[12px] text-text2">"{r.remark}"</span>
                        )}
                      </div>
                      {(r.photo || r.photos.length > 0) && (
                        <div className="mt-2.5 flex gap-1.5 overflow-x-auto scrollbar-none">
                          {r.photo && (
                            <button
                              type="button"
                              aria-label="查看照片"
                              onClick={() => { const all = [r.photo, ...r.photos]; setViewerPhotos(all); setViewerIdx(0); setShowViewer(true) }}
                              className="pressable h-14 w-14 flex-shrink-0 overflow-hidden rounded-xl ring-2 ring-primary/20"
                            >
                              <img src={r.photo} alt="" className="h-full w-full object-cover" loading="lazy" />
                            </button>
                          )}
                          {r.photos.slice(0, r.photo ? 3 : 4).map((p, pi) => (
                            <button
                              type="button"
                              key={pi}
                              aria-label="查看照片"
                              onClick={() => { const all = r.photo ? [r.photo, ...r.photos] : r.photos; setViewerPhotos(all); setViewerIdx(r.photo ? pi + 1 : pi); setShowViewer(true) }}
                              className="pressable h-11 w-11 flex-shrink-0 overflow-hidden rounded-xl bg-inset"
                            >
                              <img src={p} alt="" className="h-full w-full object-cover" loading="lazy" />
                            </button>
                          ))}
                          {(r.photo ? r.photos.length - 3 : r.photos.length - 4) > 0 && (
                            <div className="tabular flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-xl bg-inset text-[11px] font-medium text-text3">+{r.photo ? r.photos.length - 3 : r.photos.length - 4}</div>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </Section>
        )}

        {sameCategoryDishes.length > 0 && (
          <Section title="同类菜品">
            <div className="-mx-4 flex gap-3 overflow-x-auto px-4 pb-2 scrollbar-none">
              {sameCategoryDishes.map((d: Dish) => (
                <div key={d.id} className="w-[140px] flex-shrink-0">
                  <DishCard dish={d} onClick={() => navigate(`/dishes/${d.id}`)} />
                </div>
              ))}
            </div>
          </Section>
        )}
      </div>

      <div className="fixed inset-x-0 bottom-0 z-[210] px-4 pt-2" style={{ paddingBottom: "calc(12px + env(safe-area-inset-bottom))" }}>
        <div className="glass-strong mx-auto flex max-w-[640px] gap-2 rounded-full p-1.5 shadow-float">
          <Button className="flex-1" onClick={() => recordMut.mutate("lunch")} loading={recordMut.isPending && recordMut.variables === "lunch"}><Sun size={16} />中午吃这个</Button>
          <Button variant="secondary" className="flex-1" onClick={() => recordMut.mutate("dinner")} loading={recordMut.isPending && recordMut.variables === "dinner"}><MoonStar size={16} />晚上吃这个</Button>
        </div>
      </div>

      {showViewer && viewerPhotos.length > 0 && createPortal(
        <PhotoViewer photos={viewerPhotos} idx={viewerIdx} setIdx={setViewerIdx} onClose={() => setShowViewer(false)} />,
        document.body
      )}
    </div>
  )
}
