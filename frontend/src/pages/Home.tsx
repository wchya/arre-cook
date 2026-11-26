import { useState, useEffect, useRef, useCallback, useMemo } from "react"
import { createPortal } from "react-dom"
import { useNavigate } from "react-router-dom"
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { pickApi, mealPlansApi, dayRatingApi, recommendationFeedbackApi } from "@/api"
import type { RecommendItem } from "@/types"
import DishImage from "@/components/DishImage"
import DishCard from "@/components/DishCard"
import PageHeader, { HeaderIconButton } from "@/components/PageHeader"
import RequestState from "@/components/RequestState"
import Button from "@/components/ui/Button"
import IconTile from "@/components/ui/IconTile"
import { Section, Tag } from "@/components/ui/misc"
import { useAuthStore } from "@/store/useAuthStore"
import { useAppInfoStore } from "@/store/useAppInfoStore"
import { launchConfetti } from "@/lib/confetti"
import { gsap, motionDuration, scrollToElement, useGSAP } from "@/lib/gsap"
import toast from "react-hot-toast"
import { ArrowRight, ChefHat, ChevronRight, Clock3, Gauge, Lightbulb, MoonStar, RefreshCw, Settings, Sparkles, Soup, Sun, SunMedium } from "lucide-react"
import HealthSummaryCard from "@/components/HealthSummaryCard"
import ThemePicker from "@/components/ThemePicker"
import { useAppearanceStore } from "@/store/useAppearanceStore"
import { getDishImageUrl } from "@/lib/dish-image"
import { recommendationDate } from "@/lib/recommendation"
import { useRecommendationImpression } from "@/lib/use-recommendation-impression"

const moods = [
  { key: "happy", emoji: "😊", label: "开心" },
  { key: "tired", emoji: "😫", label: "疲惫" },
  { key: "lazy", emoji: "😌", label: "想偷懒" },
  { key: "spicy", emoji: "🤤", label: "想吃辣" },
  { key: "healthy", emoji: "🌿", label: "想养生" },
]

function getGreeting(): string {
  const h = new Date().getHours()
  if (h < 6) return "夜深了"
  if (h < 11) return "早上好"
  if (h < 14) return "中午好"
  if (h < 18) return "下午好"
  return "晚上好"
}

function diffLabel(d: string) { return d === "easy" ? "简单" : d === "medium" ? "中等" : "困难" }
export default function Home() {
  const navigate = useNavigate()
  const qc = useQueryClient()
  const [todayKey, setTodayKey] = useState(recommendationDate)
  const isAdmin = useAuthStore((s) => s.user?.role === "admin")
  const appName = useAppInfoStore((s) => s.appName)
  const palette = useAppearanceStore((s) => s.palette)
  const displayMode = useAppearanceStore((s) => s.mode)
  const systemDark = useAppearanceStore((s) => s.systemDark)

  const [recItems, setRecItems] = useState<RecommendItem[]>([])
  const [recIdx, setRecIdx] = useState(0)
  const [recQuote, setRecQuote] = useState("")
  const [recMeal, setRecMeal] = useState<"lunch" | "dinner" | null>(null)
  const [recommendationId, setRecommendationId] = useState("")
  const [profileSummary, setProfileSummary] = useState("")
  const [selectedMood, setSelectedMood] = useState<string | null>(null)
  const [spinning, setSpinning] = useState(false)
  const [changing, setChanging] = useState(false)
  const seenRef = useRef(new Set<number>())
  const appliedPickRef = useRef("")
  const wheelDegRef = useRef(0)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const wheelRef = useRef<HTMLDivElement>(null)
  const confettiRef = useRef<HTMLDivElement>(null)
  const recCardRef = useRef<HTMLDivElement>(null)

  const { data: todayRating, isLoading: ratingLoading } = useQuery({
    queryKey: ["day-rating", todayKey], queryFn: () => dayRatingApi.get(todayKey),
  })
  const activeMood = selectedMood ?? todayRating?.home_mood ?? ""
  const { data: todayPlans = [] } = useQuery({
    queryKey: ["meal-plans", todayKey], queryFn: () => mealPlansApi.list(todayKey, todayKey),
  })
  const { data: initialPick, error: loadError, refetch: retryLoad, isFetching: initialLoading } = useQuery({
    queryKey: ["pick", "smart", "initial", todayKey, recMeal, activeMood],
    queryFn: () => pickApi.smart({ count: 3, mode: "home_auto", meal_date: todayKey, meal_type: recMeal || undefined, mood: activeMood || undefined }),
    enabled: !ratingLoading, staleTime: 0, retry: 0,
  })
  const { data: wheelData } = useQuery({
    queryKey: ["pick", "wheel", todayKey, recMeal, activeMood],
    queryFn: () => pickApi.smart({ count: 10, mode: "wheel", meal_date: todayKey, meal_type: recMeal || undefined, mood: activeMood || undefined }),
    enabled: !ratingLoading,
  })
  useEffect(() => {
    const updateDate = () => {
      const next = recommendationDate()
      if (next !== todayKey) { setTodayKey(next); setSelectedMood(null); seenRef.current.clear() }
    }
    const refresh = () => { updateDate(); void qc.invalidateQueries({ queryKey: ["pick"] }) }
    const interval = window.setInterval(updateDate, 30_000)
    window.addEventListener("focus", refresh)
    return () => { window.clearInterval(interval); window.removeEventListener("focus", refresh) }
  }, [qc, todayKey])
  useEffect(() => {
    if (!initialPick || appliedPickRef.current === initialPick.recommendation_id) return
    appliedPickRef.current = initialPick.recommendation_id
    seenRef.current.clear()
    // Replace stale results after date, mood or dietary preference changes.
    setRecItems(initialPick.items || [])
    setRecIdx(0)
    setRecommendationId(initialPick.recommendation_id)
    setRecQuote(initialPick.quote || "")
    setProfileSummary(initialPick.profile_summary || "")
  }, [initialPick])
  const wheelDishes = useMemo(() => wheelData?.items.map((item) => item.dish) || [], [wheelData])
  const currentItem = recItems[recIdx] ?? null
  const currentRec = currentItem?.dish || null
  useRecommendationImpression(recCardRef, recommendationId, currentItem?.dish.id)
  useEffect(() => { if (currentItem) seenRef.current.add(currentItem.dish.id) }, [currentItem])
  const { data: moodPick } = useQuery({
    queryKey: ["pick", "mood", todayKey, activeMood],
    queryFn: () => pickApi.mood(activeMood), enabled: !!activeMood,
  })
  function chooseMeal(meal: "lunch" | "dinner") {
    seenRef.current.clear()
    setRecMeal(meal)
    requestAnimationFrame(() => scrollToElement(recCardRef.current, { block: "center" }))
  }
  const recordMut = useMutation({
    mutationFn: (data: { dish_id: number; meal_type: string; meal_date: string; recommendation_id?: string }) => mealPlansApi.add(data),
    onSuccess: () => {
      toast.success("已加入菜单，吃过后再确认记录")
      launchConfetti(confettiRef.current)
      for (const key of ["meal-plans", "week-plan", "shopping-list", "shopping-overview", "health-report", "achievements"]) void qc.invalidateQueries({ queryKey: [key] })
    },
    onError: (err: unknown) => toast.error((err instanceof Error ? err.message : "") || "加入菜单失败"),
  })
  const homeMoodMut = useMutation({
    mutationFn: (mood: string) => dayRatingApi.updateHomeMood({ meal_date: todayKey, home_mood: mood }),
    onSuccess: () => {
      for (const key of ["day-rating", "day-ratings", "photo-wall", "achievements", "pick"]) void qc.invalidateQueries({ queryKey: [key] })
    },
    onError: () => toast.error("心情保存失败"),
  })

  const drawWheel = useCallback(() => {
    const canvas = canvasRef.current
    if (!canvas || wheelDishes.length === 0) return
    const ctx = canvas.getContext("2d")
    if (!ctx) return
    const dpr = Math.min(window.devicePixelRatio || 1, 3)
    if (canvas.width !== 212 * dpr) { canvas.width = 212 * dpr; canvas.height = 212 * dpr }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    const cx = 106, cy = 106, r = 105
    const style = getComputedStyle(document.documentElement)
    const colors = ["--color-primary-light", "--color-inset", "--color-card"].map((token) => style.getPropertyValue(token).trim())
    const n = wheelDishes.length
    const angle = (2 * Math.PI) / n
    ctx.clearRect(0, 0, 212, 212)
    for (let i = 0; i < n; i++) {
      ctx.beginPath()
      ctx.moveTo(cx, cy)
      ctx.arc(cx, cy, r, i * angle - Math.PI / 2, (i + 1) * angle - Math.PI / 2)
      ctx.closePath()
      ctx.fillStyle = colors[i % colors.length]
      ctx.fill()
      ctx.save()
      ctx.translate(cx, cy)
      ctx.rotate(i * angle + angle / 2 - Math.PI / 2)
      ctx.fillStyle = style.getPropertyValue("--color-text").trim()
      ctx.font = "600 11px -apple-system, BlinkMacSystemFont, 'PingFang SC', sans-serif"
      ctx.textAlign = "center"
      ctx.fillText(wheelDishes[i].name, r * 0.6, 4)
      ctx.restore()
    }
  }, [wheelDishes])

  useEffect(() => {
    drawWheel()
  }, [drawWheel, palette, displayMode, systemDark])

  useGSAP(() => {
    gsap.set(wheelRef.current, { rotation: wheelDegRef.current, transformOrigin: "50% 50%" })
  }, { scope: wheelRef })

  function spinWheel() {
    if (spinning || wheelDishes.length === 0) return
    setSpinning(true)
    const pickIdx = Math.floor(Math.random() * wheelDishes.length)
    const seg = 360 / wheelDishes.length
    const targetWithin = (360 - (pickIdx * seg + seg / 2)) % 360
    const base = wheelDegRef.current - (wheelDegRef.current % 360)
    const nextRotation = base + 360 * 5 + targetWithin
    wheelDegRef.current = nextRotation

    gsap.to(wheelRef.current, {
      rotation: nextRotation,
      duration: motionDuration(3),
      ease: "power4.out",
      overwrite: true,
      onComplete: () => {
        setSpinning(false)
        const pick = wheelDishes[pickIdx]
        const item = wheelData?.items[pickIdx]
        setRecItems(item ? [item] : [])
        setRecIdx(0)
        setRecommendationId(wheelData?.recommendation_id || "")
        setRecQuote("")
        toast.success(`转到了：${pick.name}！`)
        requestAnimationFrame(() => scrollToElement(recCardRef.current, { block: "center" }))
      },
    })
  }

  function handlePickMeal(mealType: "lunch" | "dinner") {
    if (!currentRec) return
    const today = todayKey
    const alreadyPicked = todayPlans.some(
      (r) => r.dish_id === currentRec.id && r.meal_type === mealType && r.meal_date === today
    )
    if (alreadyPicked) {
      toast.error(`${currentRec.name} 已在今日${mealType === "lunch" ? "午餐" : "晚餐"}菜单中啦~`)
      return
    }
    recordMut.mutate({
      dish_id: currentRec.id,
      meal_type: mealType,
      meal_date: today,
      recommendation_id: currentItem ? recommendationId : undefined,
    })
  }

  function handleMoodPick(mood: string) {
    setSelectedMood(mood)
    homeMoodMut.mutate(mood)
    const label = moods.find(m => m.key === mood)?.label || mood
    toast.success(`心情：${label}，已保存并调整推荐~`)
  }

  // A skip applies to this recommendation session, not long-term taste.
  async function changeRecommend() {
    if (changing) return
    setChanging(true)
    try {
      if (currentItem && recommendationId) await recommendationFeedbackApi.send(recommendationId, currentItem.dish.id, "skip")
      if (currentRec) seenRef.current.add(currentRec.id)
        if (currentItem && recIdx < recItems.length - 1) { setRecIdx(recIdx + 1); return }
      const data = await pickApi.smart({
        meal_type: recMeal || undefined, meal_date: todayKey, mood: activeMood || undefined,
        count: 3, exclude_dish_ids: [...seenRef.current], session_id: recommendationId || undefined, mode: "home_change", refresh: true,
      })
      if (!data.items?.length) { toast.error("符合条件的菜已经看完，可以调整条件再试"); return }
      setRecItems(data.items)
      setRecIdx(0)
      setRecommendationId(data.recommendation_id)
      setProfileSummary(data.profile_summary || profileSummary)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "暂时无法换菜，请重试")
    } finally { setChanging(false) }
  }

  const moodDishes = moodPick?.dishes

  const hour = new Date().getHours()
  const GreetingIcon = hour >= 18 || hour < 6 ? MoonStar : SunMedium

  return (
    <div className="animate-fadeUp">
      {createPortal(<div ref={confettiRef} className="fixed inset-0 z-50 pointer-events-none overflow-hidden" />, document.body)}

      <PageHeader
        title={appName}
        subtitle="今天也好好吃饭"
        actions={
          <>
            <ThemePicker />
            <HeaderIconButton onClick={() => navigate(isAdmin ? "/admin/dashboard" : "/me/preferences")} aria-label={isAdmin ? "管理设置" : "饮食偏好"}>
              <Settings size={18} strokeWidth={2.1} />
            </HeaderIconButton>
          </>
        }
      />

      <div className="mx-auto max-w-[640px] px-4 pb-6 pt-3">
        {loadError && <RequestState error={loadError} onRetry={() => { void retryLoad() }} compact />}

        <div className="mb-6 px-1">
          <div className="mb-1.5 flex items-center gap-1.5 text-[13px] font-medium text-text2"><GreetingIcon size={15} aria-hidden="true" />{getGreeting()}</div>
          <h2 className="text-[30px] font-bold leading-[1.15] tracking-tight text-text">今天<span className="text-primary">想吃什么</span>？</h2>
        </div>

        {/* 午/晚餐入口：点击真正触发推荐并同步到下方推荐卡 */}
        <div className="mb-5 grid grid-cols-2 gap-3">
          {([
            { meal: "lunch" as const, icon: Sun, title: "中午吃点好的", hint: initialLoading && recMeal === null ? "推荐中…" : "午餐推荐" },
            { meal: "dinner" as const, icon: Soup, title: "晚上吃点温暖的", hint: "晚餐推荐" },
          ]).map(({ meal, icon, title, hint }) => (
            <button key={meal} type="button" onClick={() => chooseMeal(meal)} disabled={initialLoading} aria-pressed={recMeal === meal}
              className={`pressable flex min-h-[124px] flex-col justify-between rounded-3xl p-4 text-left shadow-card disabled:opacity-60 ${recMeal === meal ? "bg-primary-light ring-2 ring-primary" : "bg-card"}`}>
              <IconTile icon={icon} tone={recMeal === meal ? "solid" : "primary"} size="lg" />
              <span>
                <span className="block text-[15px] font-semibold text-text">{title}</span>
                <span className="mt-0.5 flex items-center gap-1 text-[12px] text-text3">{hint}<ArrowRight size={12} aria-hidden="true" /></span>
              </span>
            </button>
          ))}
        </div>

        {/* 今日推荐卡 */}
        {currentRec && (
          <section ref={recCardRef} className="mb-5 overflow-hidden rounded-[28px] bg-card shadow-card" aria-label="今日推荐">
            <div className="relative">
              {getDishImageUrl(currentRec) ? (
                <button type="button" onClick={() => navigate(`/dishes/${currentRec.id}`)} aria-label={`查看${currentRec.name}做法`} className="block h-[220px] w-full overflow-hidden bg-primary-light sm:h-[260px]">
                  <DishImage dish={currentRec} className="h-full w-full" emojiSize="text-[64px]" />
                </button>
              ) : <div className="h-16" aria-hidden="true" />}
              <div className="absolute inset-x-0 top-0 flex items-center justify-between gap-2 p-3">
                <Tag tone="solid" className="px-2.5 py-1 text-[12px] shadow-sm"><ChefHat size={13} aria-hidden="true" />今日推荐</Tag>
                <button type="button" onClick={() => void changeRecommend()} disabled={changing}
                  className="pressable inline-flex h-9 items-center gap-1.5 rounded-full bg-glass-strong px-3.5 text-[13px] font-semibold text-text shadow-sm backdrop-blur">
                  <RefreshCw size={14} className={changing ? "animate-spin" : ""} aria-hidden="true" />{changing ? "挑选中…" : "换一个"}
                </button>
              </div>
            </div>
            <div className="p-5 pt-4">
              <p className="text-[12px] font-medium text-text3">
                {recMeal === "lunch" ? "给午餐多一点期待" : recMeal === "dinner" ? "为晚餐留一点温暖" : currentItem ? "为你挑选 · 按你的口味推荐" : "把今天的好心情，放进这一餐"}
              </p>
              <button type="button" onClick={() => navigate(`/dishes/${currentRec.id}`)} className="mt-1 block max-w-full text-left text-[24px] font-bold leading-tight tracking-tight text-text [overflow-wrap:anywhere] hover:text-primary">
                {currentRec.name}
              </button>
              <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-text2">
                <span>{currentRec.category}</span>
                <span className="inline-flex items-center gap-1"><Clock3 size={12} aria-hidden="true" />{currentRec.cook_time} 分钟</span>
                <span className="inline-flex items-center gap-1"><Gauge size={12} aria-hidden="true" />{diffLabel(currentRec.difficulty)}</span>
                {currentRec.taste && <span>{currentRec.taste}</span>}
              </div>
              {currentItem && currentItem.reasons.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {currentItem.reasons.map((reason) => (
                    <Tag key={reason} tone="primary" icon={<Lightbulb size={11} aria-hidden="true" />}>{reason}</Tag>
                  ))}
                </div>
              )}
              <div className="mt-5 grid grid-cols-1 gap-2.5 min-[361px]:grid-cols-2">
                <Button size="lg" disabled={recordMut.isPending} onClick={() => handlePickMeal("lunch")}><Sun size={17} aria-hidden="true" />中午吃这个</Button>
                <Button size="lg" variant="secondary" disabled={recordMut.isPending} onClick={() => handlePickMeal("dinner")}><Soup size={17} aria-hidden="true" />晚上吃这个</Button>
              </div>
              {recItems.length > 1 && currentItem && (
                <div className="mt-4 flex items-center justify-center gap-2" aria-label={`第 ${recIdx + 1} / ${recItems.length} 道`}>
                  {recItems.map((item, i) => <span key={item.dish.id} aria-hidden="true" className={`h-1.5 rounded-full transition-all duration-300 ${i === recIdx ? "w-5 bg-primary-action" : "w-1.5 bg-border2"}`} />)}
                  <span className="sr-only">第 {recIdx + 1} / {recItems.length} 道 · 换一个会从下一道开始</span>
                </div>
              )}
              {recQuote && <p className="mt-3 text-center text-[13px] leading-relaxed text-text2">“{recQuote}”</p>}
            </div>
          </section>
        )}

        <HealthSummaryCard />

        <div className="mb-7 overflow-hidden rounded-3xl bg-card shadow-card [&>*+*]:border-t [&>*+*]:border-border/70">
          <button type="button" onClick={() => navigate("/assistant")} className="flex w-full items-center gap-3.5 p-4 text-left transition-colors hover:bg-inset/60 active:bg-inset">
            <IconTile icon={Sparkles} tone="solid" size="lg" />
            <span className="min-w-0 flex-1">
              <span className="block text-[15px] font-semibold text-text">AI 推荐官</span>
              <span className="mt-0.5 block truncate text-[12px] text-text3">{profileSummary || "根据你的口味画像推荐，还能聊着点菜"}</span>
            </span>
            <ChevronRight size={18} className="shrink-0 text-text4" aria-hidden="true" />
          </button>
          <button type="button" onClick={() => navigate("/tomorrow")} className="flex w-full items-center gap-3.5 p-4 text-left transition-colors hover:bg-inset/60 active:bg-inset">
            <IconTile icon={MoonStar} size="lg" />
            <span className="min-w-0 flex-1">
              <span className="block text-[15px] font-semibold text-text">明天吃什么？</span>
              <span className="mt-0.5 block truncate text-[12px] text-text3">提前规划明天的菜单，不用再临时纠结</span>
            </span>
            <ChevronRight size={18} className="shrink-0 text-text4" aria-hidden="true" />
          </button>
        </div>

        <Section title="今天的心情" description="选一个心情，推荐会跟着调整">
          <div className="scrollbar-none -mx-4 flex gap-2.5 overflow-x-auto px-4 pb-1">
            {moods.map((m) => (
              <button key={m.key} type="button" onClick={() => handleMoodPick(m.key)} aria-pressed={activeMood === m.key}
                className={`pressable flex min-w-[76px] shrink-0 flex-col items-center gap-1 rounded-3xl px-3 py-3 shadow-card ${activeMood === m.key ? "bg-primary-light ring-2 ring-primary" : "bg-card"}`}>
                <span className="text-[28px] leading-none" aria-hidden="true">{m.emoji}</span>
                <span className={`text-[12px] font-medium ${activeMood === m.key ? "text-primary" : "text-text2"}`}>{m.label}</span>
              </button>
            ))}
          </div>
          {moodDishes && moodDishes.length > 0 && (
            <div className="mt-5">
              <h3 className="mb-3 px-1 text-[15px] font-semibold text-text">心情推荐</h3>
              <div className="grid grid-cols-2 gap-3">
                {moodDishes.slice(0, 4).map((d) => (
                  <DishCard key={d.id} dish={d} onClick={() => navigate(`/dishes/${d.id}`)} />
                ))}
              </div>
            </div>
          )}
        </Section>

        <Section title="转一转" description="纠结的时候，交给转盘">
          <div className="rounded-3xl bg-card px-4 py-7 shadow-card">
            <div className="relative mx-auto h-[220px] w-[220px]">
              <div className="absolute -top-2.5 left-1/2 z-[2] h-0 w-0 -translate-x-1/2 border-l-[11px] border-r-[11px] border-t-[18px] border-l-transparent border-r-transparent border-t-primary drop-shadow-sm" />
              <div ref={wheelRef} className="relative h-[220px] w-[220px] overflow-hidden rounded-full bg-card shadow-[0_0_0_4px_var(--color-primary-action),0_12px_30px_-12px_var(--color-primary-action)]">
                <canvas ref={canvasRef} width={212} height={212} className="h-full w-full" />
              </div>
              <button type="button" onClick={spinWheel} disabled={spinning} aria-label="转动转盘"
                className="pressable absolute left-1/2 top-1/2 z-[2] flex h-14 w-14 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-primary-action text-[15px] font-bold text-on-primary shadow-float disabled:opacity-80">
                {spinning ? <RefreshCw size={18} className="animate-spin" aria-hidden="true" /> : "转"}
              </button>
            </div>
          </div>
        </Section>
      </div>
    </div>
  )
}
