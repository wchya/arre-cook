import RequestState from "@/components/RequestState"
import { useRef, useState, type ReactNode } from "react"
import { useNavigate } from "react-router-dom"
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { weekPlanApi, shoppingListApi, mealPlansApi } from "@/api"
import { Flip, gsap, motionDuration, useGSAP } from "@/lib/gsap"
import AnimatedBottomSheet from "@/components/AnimatedBottomSheet"
import PageHeader from "@/components/PageHeader"
import Button from "@/components/ui/Button"
import Chip from "@/components/ui/Chip"
import EmptyState from "@/components/ui/EmptyState"
import { Section, SheetHeader, Tag } from "@/components/ui/misc"
import type { WeekDayPlan, ShoppingCategory, MealRecord } from "@/types"
import toast from "react-hot-toast"
import { CalendarDays, Check, ChevronDown, ChevronRight, Coffee, Home, Moon, RefreshCw, ShoppingBasket, ShoppingCart, Sun } from "lucide-react"
import { healthDate } from "@/lib/health-date"

function getTodayStr() { return healthDate() }
function getTomorrowStr() { return healthDate(1) }

const dayOrder: Record<string, number> = { "周一": 1, "周二": 2, "周三": 3, "周四": 4, "周五": 5, "周六": 6, "周日": 7 }

function MealDishes({ label, icon, dishes, onOpen }: {
  label: string
  icon: ReactNode
  dishes: { id: number; name: string }[]
  onOpen?: (id: number) => void
}) {
  if (dishes.length === 0) return null
  return (
    <div className="flex items-start gap-3">
      <span className="mt-1.5 inline-flex w-12 shrink-0 items-center gap-1 text-[12px] font-semibold text-text3">{icon}{label}</span>
      <div className="flex min-w-0 flex-1 flex-wrap gap-1.5">
        {dishes.map((dish) => onOpen ? (
          <button
            key={dish.id}
            type="button"
            onClick={(e) => { e.stopPropagation(); onOpen(dish.id) }}
            className="pressable inline-flex min-h-9 items-center rounded-full bg-inset px-3 text-[13px] font-medium text-text hover:bg-primary-light hover:text-primary"
          >
            {dish.name}
          </button>
        ) : (
          <span key={dish.id} className="inline-flex min-h-8 items-center rounded-full bg-inset px-3 text-[13px] font-medium text-text">{dish.name}</span>
        ))}
      </div>
    </div>
  )
}

function QuickRecordModal({ day, todayStr, tomorrowStr, onConfirm, onClose }: {
  day: WeekDayPlan
  todayStr: string
  tomorrowStr: string
  onConfirm: () => void
  onClose: () => void
}) {
  const dateLabel = day.date === todayStr ? "今天" : day.date === tomorrowStr ? "明天" : day.day_name
  return (
    <AnimatedBottomSheet onClose={onClose} label={`快速点菜 · ${dateLabel}`} className="rounded-t-3xl bg-card px-5 pb-[calc(1.5rem+env(safe-area-inset-bottom))] shadow-pop">
      {({ close }) => (
      <>
        <SheetHeader title={`快速点菜 · ${dateLabel}`} description={`${day.date.slice(5)} ${day.day_name}`} onClose={close} />
        <div className="mb-6 space-y-3 rounded-2xl bg-inset/60 p-4">
          <MealDishes label="早餐" icon={<Coffee size={13} aria-hidden="true" />} dishes={day.breakfast || []} />
          <MealDishes label="午餐" icon={<Sun size={13} aria-hidden="true" />} dishes={day.lunch} />
          <MealDishes label="晚餐" icon={<Moon size={13} aria-hidden="true" />} dishes={day.dinner} />
        </div>
        <div className="flex gap-3">
          <Button variant="soft" size="lg" className="flex-1" onClick={close}>取消</Button>
          <Button size="lg" className="flex-1" onClick={onConfirm}>确认点菜</Button>
        </div>
      </>
      )}
    </AnimatedBottomSheet>
  )
}

function WeekDayCard({ day, todayStr, tomorrowStr, navigate, onCardClick }: {
  day: WeekDayPlan
  todayStr: string
  tomorrowStr: string
  navigate: (path: string) => void
  onCardClick: () => void
}) {
  const isTodayOrTomorrow = day.date === todayStr || day.date === tomorrowStr
  const empty = !day.breakfast?.length && day.lunch.length === 0 && day.dinner.length === 0
  const open = (id: number) => navigate(`/dishes/${id}`)
  return (
    <div
      onClick={() => { if (isTodayOrTomorrow) onCardClick() }}
      className={`rounded-3xl bg-card p-4 shadow-card ${isTodayOrTomorrow ? "pressable cursor-pointer" : ""}`}
    >
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="text-[16px] font-semibold text-text">{day.day_name}</span>
          {day.date === todayStr ? <Tag tone="solid">今天</Tag> : day.date === tomorrowStr ? <Tag tone="primary">明天</Tag> : null}
        </div>
        <div className="flex items-center gap-1 text-[12px] text-text3">
          <span className="tabular">{day.date.slice(5)}</span>
          {isTodayOrTomorrow && !empty && <ChevronRight size={15} className="text-text4" aria-hidden="true" />}
        </div>
      </div>
      <div className="flex flex-col gap-2.5">
        <MealDishes label="早餐" icon={<Coffee size={13} aria-hidden="true" />} dishes={day.breakfast || []} onOpen={open} />
        <MealDishes label="午餐" icon={<Sun size={13} aria-hidden="true" />} dishes={day.lunch} onOpen={open} />
        <MealDishes label="晚餐" icon={<Moon size={13} aria-hidden="true" />} dishes={day.dinner} onOpen={open} />
        {empty && <div className="py-1 text-[13px] text-text3">暂无菜品</div>}
      </div>
    </div>
  )
}

export default function More() {
  const navigate = useNavigate()
  const qc = useQueryClient()

  const { data: weekPlan, error: weekError, isLoading: weekLoading, refetch: reloadWeek } = useQuery({ queryKey: ["week-plan"], queryFn: () => weekPlanApi.get() })
  const { data: rawShoppingList, error: shoppingError, isLoading: shoppingLoading, refetch: reloadShopping } = useQuery({ queryKey: ["shopping-list"], queryFn: () => shoppingListApi.get(), staleTime: 0 })
  const shoppingList = rawShoppingList ?? []

  const [showAllWeekDays, setShowAllWeekDays] = useState(false)
  const [modalDay, setModalDay] = useState<WeekDayPlan | null>(null)
  const weekListRef = useRef<HTMLDivElement>(null)
  const flipStateRef = useRef<ReturnType<typeof Flip.getState> | null>(null)

  const { contextSafe } = useGSAP(() => undefined, { scope: weekListRef })

  const regenerateMut = useMutation({
    mutationFn: () => weekPlanApi.regenerate(),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["week-plan"] })
      qc.invalidateQueries({ queryKey: ["achievements"] })
      toast.success("已重新生成")
    },
    onError: () => toast.error("重新生成失败"),
  })

  const recordMut = useMutation({
    mutationFn: async (data: Partial<MealRecord>[]) => {
      for (const record of data) await mealPlansApi.add({ dish_id: record.dish_id!, meal_date: record.meal_date!, meal_type: record.meal_type! })
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["meal-plans"] })
      qc.invalidateQueries({ queryKey: ["week-plan"] })
      qc.invalidateQueries({ queryKey: ["health-report"] })
      qc.invalidateQueries({ queryKey: ["achievements"] })
      qc.refetchQueries({ queryKey: ["shopping-list"] })
      toast.success("❤ 已加入菜单，吃过后再记餐")
      setModalDay(null)
    },
    onError: () => toast.error("加入菜单失败，请重试"),
  })

  const checkMut = useMutation({
    mutationFn: (data: { item_name: string; meal_date: string; checked: boolean }) =>
      shoppingListApi.toggle(data),
    onMutate: async (data) => {
      await qc.cancelQueries({ queryKey: ["shopping-list"] })
      const prev = qc.getQueryData<ShoppingCategory[]>(["shopping-list"])
      if (prev) {
        qc.setQueryData<ShoppingCategory[]>(["shopping-list"], prev.map((cat) => ({
          ...cat,
          items: cat.items.map((item) =>
            item.name === data.item_name ? { ...item, checked: data.checked } : item
          ),
        })))
      }
      return { prev }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["shopping-list"] })
      qc.invalidateQueries({ queryKey: ["achievements"] })
    },
    onError: (_err, _data, ctx) => {
      if (ctx?.prev) qc.setQueryData(["shopping-list"], ctx.prev)
    },
  })

  const inventoryMut = useMutation({
    mutationFn: (data: { item_name: string; in_stock: boolean }) =>
      shoppingListApi.setInventory(data),
    onMutate: async (data) => {
      await qc.cancelQueries({ queryKey: ["shopping-list"] })
      const prev = qc.getQueryData<ShoppingCategory[]>(["shopping-list"])
      if (prev) {
        qc.setQueryData<ShoppingCategory[]>(["shopping-list"], prev.map((cat) => ({
          ...cat,
          items: cat.items.map((item) =>
            item.name === data.item_name ? { ...item, in_stock: data.in_stock } : item
          ),
        })))
      }
      return { prev }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["shopping-list"] })
      qc.invalidateQueries({ queryKey: ["achievements"] })
    },
    onError: (_err, _data, ctx) => {
      if (ctx?.prev) qc.setQueryData(["shopping-list"], ctx.prev)
      toast.error("库存状态更新失败")
    },
  })

  function handleConfirmRecord(day: WeekDayPlan) {
    const data: Partial<MealRecord>[] = []
    ;(day.breakfast || []).forEach((d) => data.push({ dish_id: d.id, dish_name: d.name, meal_type: "breakfast", meal_date: day.date }))
    day.lunch.forEach((d) => data.push({ dish_id: d.id, dish_name: d.name, meal_type: "lunch", meal_date: day.date }))
    day.dinner.forEach((d) => data.push({ dish_id: d.id, dish_name: d.name, meal_type: "dinner", meal_date: day.date }))
    if (data.length > 0) recordMut.mutate(data)
  }

  const totalChecked = shoppingList.reduce((acc: number, cat: ShoppingCategory) => acc + cat.items.filter((item) => item.checked).length, 0)
  const totalInStock = shoppingList.reduce((acc: number, cat: ShoppingCategory) => acc + cat.items.filter((item) => item.in_stock).length, 0)
  const totalItems = shoppingList.reduce((acc: number, cat: ShoppingCategory) => acc + cat.items.length, 0)
  const needBuyItems = shoppingList.reduce((acc: number, cat: ShoppingCategory) => acc + cat.items.filter((item) => !item.checked && !item.in_stock).length, 0)

  const days = (weekPlan?.days || []).slice().sort((a: WeekDayPlan, b: WeekDayPlan) => (dayOrder[a.day_name] || 0) - (dayOrder[b.day_name] || 0))
  const todayStr = getTodayStr()
  const tomorrowStr = getTomorrowStr()
  const defaultDays = days.filter((d: WeekDayPlan) => d.date === todayStr || d.date === tomorrowStr)
  const collapsedDays = defaultDays.length > 0 ? defaultDays : days.slice(0, 2)
  const displayDays = showAllWeekDays ? days : collapsedDays

  useGSAP(() => {
    const state = flipStateRef.current
    flipStateRef.current = null
    if (!state) return
    Flip.from(state, {
      duration: motionDuration(0.3),
      ease: "power2.out",
      absolute: false,
      nested: true,
      onEnter: (elements) => gsap.fromTo(elements, { autoAlpha: 0, y: 12 }, { autoAlpha: 1, y: 0, duration: motionDuration(0.24), stagger: 0.03 }),
      onLeave: (elements) => gsap.to(elements, { autoAlpha: 0, y: -8, duration: motionDuration(0.18) }),
    })
  }, { dependencies: [displayDays], scope: weekListRef })

  // GSAP contextSafe invokes this from a click handler after the list mounts.
  // eslint-disable-next-line react-hooks/refs
  const toggleWeekDays = contextSafe(() => {
    if (weekListRef.current) {
      flipStateRef.current = Flip.getState(".week-day-card", { props: "opacity,transform" })
    }
    setShowAllWeekDays((value) => !value)
  })

  return (
    <div className="animate-fadeUp">
      <PageHeader title="一周菜单与买菜清单" subtitle="7 天午晚餐 · 食材自动合并" icon={ShoppingBasket} onBack={() => navigate(-1)} />

      <div className="mx-auto max-w-[640px] px-4 pb-10 pt-2">
        <Section
          title={<span className="inline-flex items-center gap-2"><CalendarDays size={18} className="text-primary" aria-hidden="true" />一周菜单</span>}
          action={
            <Button variant="ghost" size="sm" onClick={() => regenerateMut.mutate()} disabled={regenerateMut.isPending}>
              <RefreshCw size={15} className={regenerateMut.isPending ? "animate-spin" : ""} aria-hidden="true" />
              {regenerateMut.isPending ? "生成中..." : "重新生成"}
            </Button>
          }
        >
          {(weekError || weekLoading) && <RequestState error={weekError} onRetry={() => { void reloadWeek() }} compact />}
          <div ref={weekListRef} className="flex flex-col gap-3">
            {displayDays.map((day: WeekDayPlan) => (
              <div
                key={day.date}
                className="week-day-card"
              >
                <WeekDayCard day={day} todayStr={todayStr} tomorrowStr={tomorrowStr} navigate={navigate} onCardClick={() => setModalDay(day)} />
              </div>
            ))}
          </div>

          {days.length > 2 && (
            <Button variant="soft" block className="mt-3" onClick={toggleWeekDays} aria-expanded={showAllWeekDays}>
              {showAllWeekDays ? "收起菜单" : "查看完整一周菜单"}
              <ChevronDown size={16} className={`transition-transform duration-300 ${showAllWeekDays ? "rotate-180" : ""}`} aria-hidden="true" />
            </Button>
          )}
        </Section>

        <Section
          title={<span className="inline-flex items-center gap-2"><ShoppingCart size={18} className="text-primary" aria-hidden="true" />买菜清单</span>}
          action={totalItems > 0 ? (
            <span className="tabular text-[12px] font-medium text-text3">
              待买 <span className="text-primary">{needBuyItems}</span> · 已买 {totalChecked} · 家中 {totalInStock}
            </span>
          ) : undefined}
        >
          {shoppingError || shoppingLoading ? <div className="rounded-3xl bg-card shadow-card"><RequestState error={shoppingError} onRetry={() => { void reloadShopping() }} compact /></div> : shoppingList.length === 0 ? (
            <div className="rounded-3xl bg-card shadow-card">
              <EmptyState icon={ShoppingBasket} compact title="暂无买菜清单" description="点菜后自动生成今日+明日食材" />
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              {shoppingList.map((cat: ShoppingCategory, ci: number) => (
                <div key={ci} className="rounded-3xl bg-card px-4 pb-2 pt-4 shadow-card">
                  <div className="mb-1 flex items-center justify-between px-1">
                    <span className="text-[13px] font-semibold text-text2">{cat.category}</span>
                    <span className="tabular text-[12px] text-text4">{cat.items.filter((item) => item.checked || item.in_stock).length}/{cat.items.length}</span>
                  </div>
                  <ul className="divide-y divide-border/70">
                    {cat.items.map((item, ii) => (
                      <li key={ii} className={`flex min-h-[60px] items-center gap-3 py-1.5 ${item.in_stock ? "opacity-70" : ""}`}>
                        <button
                          onClick={() => checkMut.mutate({ item_name: item.name, meal_date: todayStr, checked: !item.checked })}
                          aria-label={`${item.checked ? "取消已买" : "标记已买"}：${item.name}`} aria-pressed={item.checked}
                          disabled={item.in_stock || checkMut.isPending}
                          className="pressable -ml-1.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-full"
                        >
                          <span className={`flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-semibold transition-colors ${item.checked ? "bg-primary-action text-on-primary" : item.in_stock ? "bg-primary-light text-primary" : "shadow-[inset_0_0_0_1.5px_var(--color-border2)] text-transparent"}`}>
                            {item.in_stock ? <Home size={13} aria-hidden="true" /> : <Check size={14} strokeWidth={3} aria-hidden="true" />}
                          </span>
                        </button>
                        <span className={`min-w-0 flex-1 truncate text-[15px] transition-colors ${item.checked || item.in_stock ? "text-text3 line-through" : "text-text"}`}>{item.name}</span>
                        <span className="shrink-0 text-[13px] text-text3">{item.amount}</span>
                        <Chip
                          size="sm"
                          selected={item.in_stock}
                          onClick={() => inventoryMut.mutate({ item_name: item.name, in_stock: !item.in_stock })}
                          disabled={inventoryMut.isPending}
                          className="disabled:opacity-60"
                        >
                          {item.in_stock ? "家中有" : "库存"}
                        </Chip>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          )}
        </Section>
      </div>

      {modalDay && (
        <QuickRecordModal
          day={modalDay}
          todayStr={todayStr}
          tomorrowStr={tomorrowStr}
          onConfirm={() => handleConfirmRecord(modalDay)}
          onClose={() => setModalDay(null)}
        />
      )}
    </div>
  )
}
