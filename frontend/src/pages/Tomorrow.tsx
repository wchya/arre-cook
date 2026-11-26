import { useEffect, useMemo, useRef, useState } from "react"
import { createPortal } from "react-dom"
import { useNavigate } from "react-router-dom"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { dishesApi, pickApi, mealPlansApi } from "@/api"
import type { Dish, DishIngredient, MealPlan } from "@/types"
import { asArray } from "@/lib/utils"
import { useDebouncedValue } from "@/lib/use-debounced-value"
import { useRecommendationImpression } from "@/lib/use-recommendation-impression"
import { healthDate } from "@/lib/health-date"
import { launchConfetti } from "@/lib/confetti"
import DishImage from "@/components/DishImage"
import PageHeader from "@/components/PageHeader"
import Button from "@/components/ui/Button"
import Chip from "@/components/ui/Chip"
import EmptyState from "@/components/ui/EmptyState"
import IconTile from "@/components/ui/IconTile"
import { SheetHeader, Tag } from "@/components/ui/misc"
import toast from "react-hot-toast"
import {
  CalendarClock,
  Check,
  ChefHat,
  Clock,
  Dice5,
  Flame,
  Heart,
  Leaf,
  Minus,
  Moon,
  Plus,
  RefreshCw,
  Search,
  ShoppingBasket,
  Sparkles,
  Trash2,
  UtensilsCrossed,
  X,
  Zap,
  type LucideIcon,
} from "lucide-react"

type PlanDish = Dish & { recommendation_id?: string }
type MealType = "lunch" | "dinner"
type PlanProfile = "balanced" | "quick" | "light" | "spicy" | "favorite"

const weekdayNames = ["周日", "周一", "周二", "周三", "周四", "周五", "周六"]
const mealOrder: MealType[] = ["lunch", "dinner"]
const defaultTargets: Record<MealType, number> = { lunch: 2, dinner: 2 }
const maxPerMeal = 5

const profileOptions: Array<{
  key: PlanProfile
  label: string
  hint: string
  Icon: LucideIcon
}> = [
  { key: "balanced", label: "均衡", hint: "正常搭配", Icon: Sparkles },
  { key: "quick", label: "快手", hint: "省时间", Icon: Zap },
  { key: "light", label: "清淡", hint: "少负担", Icon: Leaf },
  { key: "spicy", label: "想吃辣", hint: "重口味", Icon: Flame },
  { key: "favorite", label: "收藏", hint: "优先常吃", Icon: Heart },
]

const mealMeta: Record<MealType, {
  label: string
  shortLabel: string
  helper: string
  accent: string
  soft: string
  text: string
  Icon: LucideIcon
}> = {
  lunch: {
    label: "明天午餐",
    shortLabel: "午餐",
    helper: "中午吃得稳一点",
    accent: "bg-primary-action",
    soft: "bg-primary-light",
    text: "text-primary",
    Icon: ChefHat,
  },
  dinner: {
    label: "明天晚餐",
    shortLabel: "晚餐",
    helper: "晚上吃得舒服一点",
    accent: "bg-primary-action",
    soft: "bg-primary-light",
    text: "text-primary",
    Icon: Moon,
  },
}

function getTomorrow() {
  const str = healthDate(1)
  return { str, label: `${str.slice(5)} ${weekdayNames[new Date(`${str}T00:00:00Z`).getUTCDay()]}` }
}

function diffLabel(difficulty: string) {
  if (difficulty === "easy") return "简单"
  if (difficulty === "medium") return "中等"
  return "费点劲"
}

function difficultyTone(difficulty: string): "primary" | "neutral" | "danger" {
  if (difficulty === "easy") return "neutral"
  if (difficulty === "medium") return "primary"
  return "danger"
}

function cookTimeText(dish: Dish) {
  return dish.cook_time > 0 ? `${dish.cook_time}分钟` : "时间未填"
}

function totalCookTime(dishes: Dish[]) {
  return dishes.reduce((sum, d) => sum + Math.max(0, d.cook_time || 0), 0)
}

function matchesMeal(dish: Dish, meal: MealType) {
  return !dish.meal_type || dish.meal_type === "all" || dish.meal_type === meal
}

function uniqueById(items: PlanDish[]) {
  const seen = new Set<number>()
  return items.filter((item) => {
    if (seen.has(item.id)) return false
    seen.add(item.id)
    return true
  })
}

function mealRecords(records: MealPlan[], meal: MealType) {
  return records
    .filter((r) => r.meal_type === meal)
    .slice()
    .sort((a, b) => a.id - b.id)
}

function keyFromRecords(records: MealPlan[]) {
  return mealOrder
    .map((meal) => `${meal}:${mealRecords(records, meal).map((r) => r.dish_id).join(",")}`)
    .join("|")
}

function keyFromDishes(lunch: Dish[], dinner: Dish[]) {
  return `lunch:${lunch.map((d) => d.id).join(",")}|dinner:${dinner.map((d) => d.id).join(",")}`
}

function recordToDish(record: MealPlan): PlanDish {
  return {
    id: record.dish_id,
    recommendation_id: record.recommendation_id,
    name: record.dish_name,
    image_url: record.dish_image_url || "",
    video_url: "",
    images: [],
    category: "",
    meal_type: record.meal_type,
    taste: "",
    ingredients: [],
    seasonings: [],
    steps: [],
    cook_time: 0,
    difficulty: "easy",
    remark: "",
    favorite: false,
    enabled: true,
    owner_id: 0,
    family_id: 0,
    tags: [],
    sort_order: 0,
    created_at: record.created_at,
    updated_at: record.created_at,
  }
}

function itemName(item: string | DishIngredient) {
  return typeof item === "string" ? item : item.name
}

function dishSearchText(dish: Dish) {
  const ingredients = asArray<string | DishIngredient>(dish.ingredients).map(itemName).join(" ")
  const seasonings = asArray<string | DishIngredient>(dish.seasonings).map(itemName).join(" ")
  const tags = asArray<string>(dish.tags).join(" ")
  return [dish.name, dish.category, dish.taste, diffLabel(dish.difficulty), ingredients, seasonings, tags]
    .join(" ")
    .toLowerCase()
}

function CountStepper({ value, onChange, label }: { value: number; onChange: (value: number) => void; label: string }) {
  return (
    <div className="grid h-9 grid-cols-[34px_28px_34px] items-center rounded-full bg-inset p-0.5" role="group" aria-label={`${label}数量`}>
      <button
        type="button"
        onClick={() => onChange(Math.max(0, value - 1))}
        disabled={value <= 0}
        className="pressable flex h-8 w-8 items-center justify-center rounded-full text-text2 hover:bg-card hover:text-text disabled:opacity-30"
        aria-label="减少数量"
        title="减少数量"
      >
        <Minus size={14} strokeWidth={2.4} />
      </button>
      <div className="tabular text-center text-[14px] font-semibold text-text" aria-live="polite">{value}</div>
      <button
        type="button"
        onClick={() => onChange(Math.min(maxPerMeal, value + 1))}
        disabled={value >= maxPerMeal}
        className="pressable flex h-8 w-8 items-center justify-center rounded-full text-text2 hover:bg-card hover:text-text disabled:opacity-30"
        aria-label="增加数量"
        title="增加数量"
      >
        <Plus size={14} strokeWidth={2.4} />
      </button>
    </div>
  )
}

function ProfileButton({
  option,
  active,
  onClick,
}: {
  option: (typeof profileOptions)[number]
  active: boolean
  onClick: () => void
}) {
  const Icon = option.Icon
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`pressable flex min-w-[96px] shrink-0 items-center gap-2.5 rounded-2xl py-2 pl-2 pr-3.5 text-left transition-colors ${
        active ? "bg-primary-action text-on-primary shadow-[0_6px_16px_-8px_var(--color-primary-action)]" : "bg-card text-text2 shadow-card hover:text-text"
      }`}
    >
      <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${active ? "bg-white/20" : "bg-inset text-text3"}`}>
        <Icon size={16} strokeWidth={2.2} />
      </span>
      <span className="min-w-0">
        <span className="block text-[13px] font-semibold leading-tight">{option.label}</span>
        <span className="mt-0.5 block truncate text-[11px] leading-tight opacity-75">{option.hint}</span>
      </span>
    </button>
  )
}

function PlanSummary({
  dateLabel,
  totalCount,
  hasSavedPlan,
  hasChanges,
  lunch,
  dinner,
  onGenerateAll,
  onOpenShopping,
  disabled,
}: {
  dateLabel: string
  totalCount: number
  hasSavedPlan: boolean
  hasChanges: boolean
  lunch: Dish[]
  dinner: Dish[]
  onGenerateAll: () => void
  onOpenShopping: () => void
  disabled: boolean
}) {
  const savedText = hasSavedPlan ? (hasChanges ? "有修改" : "已保存") : "待保存"
  const savedTone = hasSavedPlan && !hasChanges ? "primary" : "neutral"
  const lunchMinutes = totalCookTime(lunch)
  const dinnerMinutes = totalCookTime(dinner)

  return (
    <section className="rounded-3xl bg-card p-5 shadow-card">
      <div className="mb-5 flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <IconTile icon={CalendarClock} />
          <div className="min-w-0">
            <div className="truncate text-[22px] font-bold leading-tight tracking-tight">明天菜单</div>
            <div className="tabular mt-0.5 truncate text-[13px] text-text3">{dateLabel}</div>
          </div>
        </div>
        <Tag tone={savedTone} className="shrink-0" icon={hasSavedPlan && !hasChanges ? <Check size={11} strokeWidth={3} aria-hidden="true" /> : undefined}>{savedText}</Tag>
      </div>

      <div className="mb-5 grid grid-cols-3 gap-2">
        <div className="rounded-2xl bg-inset px-3 py-3">
          <div className="text-[12px] text-text3">菜品</div>
          <div className="tabular mt-0.5 text-[18px] font-bold leading-tight">{totalCount} <span className="text-[13px] font-medium text-text2">道</span></div>
        </div>
        <div className="rounded-2xl bg-inset px-3 py-3">
          <div className="tabular text-[15px] font-semibold leading-tight">午餐 {lunch.length} 道</div>
          <div className="tabular mt-1 truncate text-[12px] text-text3">
            约用时 {lunchMinutes > 0 ? `${lunchMinutes}m` : "-"}
          </div>
        </div>
        <div className="rounded-2xl bg-inset px-3 py-3">
          <div className="tabular text-[15px] font-semibold leading-tight">晚餐 {dinner.length} 道</div>
          <div className="tabular mt-1 truncate text-[12px] text-text3">
            约用时 {dinnerMinutes > 0 ? `${dinnerMinutes}m` : "-"}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2.5">
        <Button onClick={onGenerateAll} disabled={disabled}>
          <Dice5 size={17} strokeWidth={2.3} />
          重新生成
        </Button>
        <Button variant="soft" onClick={onOpenShopping}>
          <ShoppingBasket size={17} strokeWidth={2.2} />
          买菜清单
        </Button>
      </div>
    </section>
  )
}

function DishRow({
  dish,
  onOpen,
  onSwap,
  onRemove,
}: {
  dish: PlanDish
  onOpen: () => void
  onSwap: () => void
  onRemove: () => void
}) {
  const cardRef = useRef<HTMLDivElement>(null)
  useRecommendationImpression(cardRef, dish.recommendation_id || "", dish.id)
  return (
    <div ref={cardRef} className="flex min-h-[84px] items-center gap-3 py-3">
      <button onClick={onOpen} className="pressable h-16 w-16 shrink-0 overflow-hidden rounded-2xl bg-inset" aria-label={`查看${dish.name}`}>
        <DishImage dish={dish} className="h-full w-full" emojiSize="text-[30px]" />
      </button>
      <button onClick={onOpen} className="min-w-0 flex-1 text-left">
        <div className="mb-1.5 truncate text-[15px] font-semibold leading-tight text-text">{dish.name}</div>
        <div className="flex min-w-0 flex-wrap items-center gap-1.5">
          {dish.category && <Tag className="max-w-[92px] truncate">{dish.category}</Tag>}
          <Tag icon={<Clock size={10} strokeWidth={2.5} aria-hidden="true" />}>{cookTimeText(dish)}</Tag>
          <Tag tone={difficultyTone(dish.difficulty)}>{diffLabel(dish.difficulty)}</Tag>
        </div>
      </button>
      <div className="flex shrink-0 items-center gap-1">
        <Button
          variant="secondary"
          size="icon-sm"
          className="h-9 w-9"
          onClick={onSwap}
          aria-label={`替换${dish.name}`}
          title="替换"
        >
          <RefreshCw size={15} strokeWidth={2.3} />
        </Button>
        <Button
          variant="ghost"
          size="icon-sm"
          className="h-9 w-9 text-text3 hover:bg-red-light hover:text-red"
          onClick={onRemove}
          aria-label={`移除${dish.name}`}
          title="移除"
        >
          <Trash2 size={15} strokeWidth={2.2} />
        </Button>
      </div>
    </div>
  )
}

function MealPlanner({
  meal,
  dishes,
  target,
  disabled,
  onTargetChange,
  onOpenDish,
  onFill,
  onReplaceMeal,
  onSwapDish,
  onRemoveDish,
  onOpenPicker,
}: {
  meal: MealType
  dishes: PlanDish[]
  target: number
  disabled: boolean
  onTargetChange: (value: number) => void
  onOpenDish: (dish: Dish) => void
  onFill: () => void
  onReplaceMeal: () => void
  onSwapDish: (dishId: number) => void
  onRemoveDish: (dishId: number) => void
  onOpenPicker: () => void
}) {
  const meta = mealMeta[meal]
  const Icon = meta.Icon
  const missing = Math.max(0, target - dishes.length)
  const minutes = totalCookTime(dishes)

  return (
    <section className="overflow-hidden rounded-3xl bg-card shadow-card">
      <div className="px-4 pb-1 pt-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <IconTile icon={Icon} />
            <div className="min-w-0">
              <div className="truncate text-[17px] font-bold leading-tight">{meta.label}</div>
              <div className="mt-0.5 flex min-w-0 items-center gap-1.5 text-[12px] text-text3">
                <span className="min-w-0 truncate">{meta.helper}</span>
                {minutes > 0 && (
                  <>
                    <span className="h-[3px] w-[3px] shrink-0 rounded-full bg-text4" />
                    <span className="tabular shrink-0">约 {minutes} 分钟</span>
                  </>
                )}
              </div>
            </div>
          </div>
          <CountStepper value={target} onChange={onTargetChange} label={meta.shortLabel} />
        </div>
      </div>

      <div className="px-4">
        {dishes.length === 0 ? (
          <EmptyState icon={UtensilsCrossed} compact title={`还没选${meta.shortLabel}`} description="可以智能补齐，也可以自己挑" />
        ) : (
          <div className="divide-y divide-border/70">
            {dishes.map((dish) => (
              <DishRow
                key={dish.id}
                dish={dish}
                onOpen={() => onOpenDish(dish)}
                onSwap={() => onSwapDish(dish.id)}
                onRemove={() => onRemoveDish(dish.id)}
              />
            ))}
          </div>
        )}
      </div>

      <div className="grid grid-cols-3 gap-2 px-4 pb-4 pt-2">
        <Button variant="soft" size="sm" onClick={onFill} disabled={disabled || missing === 0}>
          <Plus size={15} strokeWidth={2.4} />
          {missing > 0 ? `补 ${missing} 道` : "已够数"}
        </Button>
        <Button variant="soft" size="sm" onClick={onReplaceMeal} disabled={disabled || target === 0}>
          <Dice5 size={15} strokeWidth={2.4} />
          换一批
        </Button>
        <Button variant="secondary" size="sm" onClick={onOpenPicker} disabled={disabled}>
          <Search size={15} strokeWidth={2.4} />
          手动选
        </Button>
      </div>
    </section>
  )
}

function DishPickerModal({
  meal,
  selectedMealById,
  onAdd,
  onRemove,
  onClose,
}: {
  meal: MealType
  selectedMealById: Map<number, MealType>
  onAdd: (dish: Dish) => void
  onRemove: (meal: MealType, dishId: number) => void
  onClose: () => void
}) {
  const [search, setSearch] = useState("")
  const [category, setCategory] = useState("全部")
  const meta = mealMeta[meal]
  // The first page supplies the category chips; filtering runs on the server so
  // recipes beyond the first 100 remain searchable.
  const { data: browse } = useQuery({
    queryKey: ["dishes", "tomorrow-picker", meal],
    queryFn: () => dishesApi.list({ enabled: "true", meal_type: meal, pageSize: "100", sort: "sort_order", order: "asc" }),
  })
  const keyword = useDebouncedValue(search.trim(), 300)
  const filtering = keyword !== "" || category !== "全部"
  const { data: searched, isLoading: searchLoading } = useQuery({
    queryKey: ["dishes", "tomorrow-picker", meal, keyword, category],
    queryFn: () => dishesApi.list({
      enabled: "true", meal_type: meal, pageSize: "100", sort: "sort_order", order: "asc",
      ...(keyword ? { search: keyword } : {}),
      ...(category !== "全部" ? { category } : {}),
    }),
    enabled: filtering,
  })
  const isLoading = filtering ? searchLoading : !browse
  const data = filtering ? searched : browse
  const dishes = useMemo(() => data?.items || [], [data])
  const candidates = useMemo(() => dishes.filter((d) => matchesMeal(d, meal)), [dishes, meal])

  const categories = useMemo(() => {
    const set = new Set<string>()
    ;(browse?.items || []).forEach((dish) => {
      if (dish.category && matchesMeal(dish, meal)) set.add(dish.category)
    })
    if (category !== "全部") set.add(category)
    return ["全部", ...Array.from(set)]
  }, [browse, meal, category])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return candidates.filter((dish) => {
      if (category !== "全部" && dish.category !== category) return false
      // Keeps results in step while the debounced request is still in flight.
      if (q && !dishSearchText(dish).includes(q) && q !== keyword.toLowerCase()) return false
      return true
    })
  }, [candidates, category, search, keyword])

  return (
    <div className="fixed inset-0 z-[220] flex items-end justify-center" onClick={onClose}>
      <div className="absolute inset-0 bg-black/40" />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`挑选${meta.shortLabel}`}
        onClick={(e) => e.stopPropagation()}
        className="relative flex max-h-[86vh] w-full max-w-[640px] flex-col rounded-t-3xl bg-card shadow-pop animate-fadeUp"
      >
        <div className="shrink-0 px-5">
          <SheetHeader title={`挑选${meta.shortLabel}`} description={`${filtered.length} 道可选`} onClose={onClose} />

          <label className="relative mb-3 block">
            <Search className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-text3" size={17} strokeWidth={2.2} aria-hidden="true" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="搜索菜名、分类、配料"
              aria-label="搜索菜名、分类、配料"
              className="h-12 w-full rounded-2xl bg-inset pl-11 pr-4 text-[15px] text-text outline-none transition-shadow placeholder:text-text3 focus:bg-card focus:shadow-[inset_0_0_0_1.5px_var(--color-primary)]"
              autoFocus
            />
          </label>

          <div className="-mx-5 flex gap-2 overflow-x-auto px-5 pb-3 scrollbar-none">
            {categories.map((item) => (
              <Chip key={item} size="sm" selected={category === item} onClick={() => setCategory(item)}>
                {item}
              </Chip>
            ))}
          </div>
        </div>

        <div className="app-scroll min-h-0 flex-1 overflow-y-auto px-5 pb-[calc(1.5rem+env(safe-area-inset-bottom))]">
          {isLoading ? (
            <div className="space-y-2 py-3">
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="h-16 rounded-2xl skeleton" />
              ))}
            </div>
          ) : filtered.length === 0 ? (
            <EmptyState icon={Search} title="没有找到合适的菜" description="换个关键词或分类试试" />
          ) : (
            <div className="divide-y divide-border/70">
              {filtered.map((dish) => {
                const selectedMeal = selectedMealById.get(dish.id)
                const selectedHere = selectedMeal === meal
                const selectedOther = selectedMeal && selectedMeal !== meal
                return (
                  <div key={dish.id} className="flex min-h-[72px] items-center gap-3 py-3">
                    <div className="h-14 w-14 shrink-0 overflow-hidden rounded-2xl bg-inset">
                      <DishImage dish={dish} className="h-full w-full" emojiSize="text-[27px]" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-[15px] font-semibold text-text">{dish.name}</div>
                      <div className="mt-1 flex min-w-0 items-center gap-1.5 text-[12px] text-text3">
                        {dish.category && <span className="max-w-[84px] truncate">{dish.category}</span>}
                        {dish.category && <span className="h-[3px] w-[3px] rounded-full bg-text4" />}
                        <span>{cookTimeText(dish)}</span>
                        <span className="h-[3px] w-[3px] rounded-full bg-text4" />
                        <span>{diffLabel(dish.difficulty)}</span>
                      </div>
                    </div>
                    {selectedOther ? (
                      <Button variant="soft" size="sm" disabled className="text-text3">
                        已在{mealMeta[selectedMeal].shortLabel}
                      </Button>
                    ) : selectedHere ? (
                      <Button variant="danger" size="sm" onClick={() => onRemove(meal, dish.id)}>
                        <X size={13} strokeWidth={2.5} />
                        移除
                      </Button>
                    ) : (
                      <Button size="sm" onClick={() => onAdd(dish)}>
                        <Plus size={13} strokeWidth={2.7} />
                        加入
                      </Button>
                    )}
                  </div>
                )
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

function LoadingState() {
  return (
    <div className="px-4 pt-2">
      <div className="mx-auto max-w-[640px] space-y-4">
        <div className="h-[214px] rounded-3xl skeleton" />
        <div className="h-[180px] rounded-3xl skeleton" />
        <div className="h-[180px] rounded-3xl skeleton" />
      </div>
    </div>
  )
}

interface SavePlanPayload {
  records: Partial<MealPlan>[]
  wasSaved: boolean
}

export default function Tomorrow() {
  const navigate = useNavigate()
  const qc = useQueryClient()
  const confettiRef = useRef<HTMLDivElement>(null)
  const { str: tomorrowStr, label: tomorrowLabel } = getTomorrow()

  const [profile, setProfile] = useState<PlanProfile>("balanced")
  const [targets, setTargets] = useState<Record<MealType, number>>(defaultTargets)
  const [lunch, setLunch] = useState<PlanDish[]>([])
  const [dinner, setDinner] = useState<PlanDish[]>([])
  const [originalRecords, setOriginalRecords] = useState<MealPlan[]>([])
  const [initializedFor, setInitializedFor] = useState<string | null>(null)
  const [pickerMeal, setPickerMeal] = useState<MealType | null>(null)
  const [picking, setPicking] = useState(false)
  const initStartedForRef = useRef<string | null>(null)

  const { data: tomorrowRecords, isLoading: recordsLoading } = useQuery({
    queryKey: ["meal-plans", "tomorrow", tomorrowStr],
    queryFn: () => mealPlansApi.list(tomorrowStr, tomorrowStr),
  })

  useEffect(() => {
    if (recordsLoading || initializedFor === tomorrowStr) return
    if (initStartedForRef.current === tomorrowStr) return
    initStartedForRef.current = tomorrowStr

    const records = tomorrowRecords || []
    setOriginalRecords(records)

    if (records.length > 0) {
      const nextLunch = mealRecords(records, "lunch").map(recordToDish)
      const nextDinner = mealRecords(records, "dinner").map(recordToDish)
      // Hydrate the plan editor from the selected date's server records.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setLunch(nextLunch)
      setDinner(nextDinner)
      setTargets({
        lunch: Math.min(maxPerMeal, Math.max(nextLunch.length, defaultTargets.lunch)),
        dinner: Math.min(maxPerMeal, Math.max(nextDinner.length, defaultTargets.dinner)),
      })
      setInitializedFor(tomorrowStr)
      return
    }

    setTargets(defaultTargets)
    void generateAll(profile, defaultTargets).finally(() => setInitializedFor(tomorrowStr))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initializedFor, recordsLoading, tomorrowRecords, tomorrowStr])

  const selectedMealById = useMemo(() => {
    const map = new Map<number, MealType>()
    lunch.forEach((dish) => map.set(dish.id, "lunch"))
    dinner.forEach((dish) => map.set(dish.id, "dinner"))
    return map
  }, [lunch, dinner])

  const recordsToSave = useMemo<Partial<MealPlan>[]>(() => {
    const records: Partial<MealPlan>[] = []
    lunch.forEach((dish) => records.push({ dish_id: dish.id, dish_name: dish.name, meal_type: "lunch", meal_date: tomorrowStr, recommendation_id: dish.recommendation_id }))
    dinner.forEach((dish) => records.push({ dish_id: dish.id, dish_name: dish.name, meal_type: "dinner", meal_date: tomorrowStr, recommendation_id: dish.recommendation_id }))
    return records
  }, [dinner, lunch, tomorrowStr])

  const hasSavedPlan = originalRecords.length > 0
  const totalCount = lunch.length + dinner.length
  const currentKey = keyFromDishes(lunch, dinner)
  const originalKey = keyFromRecords(originalRecords)
  const hasChanges = initializedFor === tomorrowStr && currentKey !== originalKey
  const loading = recordsLoading || initializedFor !== tomorrowStr
  const disabled = loading || picking

  const savePlanMut = useMutation({
    mutationFn: async ({ records }: SavePlanPayload) => {
      const created: MealPlan[] = []
      // Each meal is atomically replaced; failed writes leave that meal intact.
      for (const meal of mealOrder) {
        const ids = records.filter((record) => record.meal_type === meal).map((record) => record.dish_id!)
        const recommendationIds = Object.fromEntries(records.filter((record) => record.meal_type === meal && record.recommendation_id).map((record) => [record.dish_id!, record.recommendation_id!]))
        created.push(...await mealPlansApi.replace(tomorrowStr, meal, ids, recommendationIds))
      }
      return { created }
    },
    onSuccess: (res, variables) => {
      setOriginalRecords(res.created)
      qc.invalidateQueries({ queryKey: ["meal-plans"] })
      qc.invalidateQueries({ queryKey: ["week-plan"] })
      qc.invalidateQueries({ queryKey: ["achievements"] })
      qc.refetchQueries({ queryKey: ["shopping-list"] })
      launchConfetti(confettiRef.current)
      toast.success(variables.wasSaved ? "明天菜单已更新" : "明天菜单已保存")
    },
    onError: () => toast.error("保存失败，请重试"),
  })

  function getMeal(meal: MealType) {
    return meal === "lunch" ? lunch : dinner
  }

  function updateMeal(meal: MealType, updater: (prev: PlanDish[]) => PlanDish[]) {
    if (meal === "lunch") setLunch(updater)
    else setDinner(updater)
  }

  function updateTarget(meal: MealType, value: number) {
    const next = Math.max(0, Math.min(maxPerMeal, value))
    setTargets((prev) => ({ ...prev, [meal]: next }))
    updateMeal(meal, (prev) => (prev.length > next ? prev.slice(0, next) : prev))
  }

  async function requestTomorrowDishes(
    meal: MealType,
    count: number,
    nextProfile = profile,
    excludeIds: number[] = [],
  ) {
    if (count <= 0) return []
    const res = await pickApi.tomorrow({
      meal_type: meal,
      profile: nextProfile,
      count,
      exclude_ids: excludeIds,
    })
    return (res.dishes || []).map((dish) => ({ ...dish, recommendation_id: res.recommendation_id }))
  }

  async function fillMeal(meal: MealType) {
    const current = getMeal(meal)
    const needed = Math.max(0, targets[meal] - current.length)
    if (needed === 0) return
    const otherMeal = meal === "lunch" ? dinner : lunch
    const excludeIds = [
      ...otherMeal.map((dish) => dish.id),
      ...current.map((dish) => dish.id),
    ]
    setPicking(true)
    try {
      const picks = await requestTomorrowDishes(meal, needed, profile, excludeIds)
      if (picks.length === 0) {
        toast.error("没有更多合适的菜了")
        return
      }
      updateMeal(meal, (prev) => uniqueById([...prev, ...picks]).slice(0, maxPerMeal))
    } catch {
      toast.error("没有更多合适的菜了")
    } finally {
      setPicking(false)
    }
  }

  async function replaceMeal(meal: MealType) {
    const count = Math.max(1, targets[meal] || getMeal(meal).length || 1)
    const otherMeal = meal === "lunch" ? dinner : lunch
    setPicking(true)
    try {
      const picks = await requestTomorrowDishes(meal, count, profile, otherMeal.map((dish) => dish.id))
      if (picks.length === 0) {
        toast.error("暂无可推荐的菜品")
        return
      }
      updateMeal(meal, () => picks)
    } catch {
      toast.error("暂无可推荐的菜品")
    } finally {
      setPicking(false)
    }
  }

  async function swapDish(meal: MealType, dishId: number) {
    const current = getMeal(meal)
    const otherMeal = meal === "lunch" ? dinner : lunch
    const keepIds = current.filter((dish) => dish.id !== dishId).map((dish) => dish.id)
    const excludeIds = [...keepIds, ...otherMeal.map((dish) => dish.id), dishId]
    setPicking(true)
    try {
      const [pick] = await requestTomorrowDishes(meal, 1, profile, excludeIds)
      if (!pick) {
        toast.error("没有可替换的菜了")
        return
      }
      updateMeal(meal, (prev) => prev.map((dish) => (dish.id === dishId ? pick : dish)))
    } catch {
      toast.error("没有可替换的菜了")
    } finally {
      setPicking(false)
    }
  }

  function addManual(meal: MealType, dish: Dish) {
    const selectedMeal = selectedMealById.get(dish.id)
    if (selectedMeal) {
      toast.error(`这道菜已经在${mealMeta[selectedMeal].shortLabel}里了`)
      return
    }
    if (getMeal(meal).length >= maxPerMeal) {
      toast.error(`每餐最多 ${maxPerMeal} 道菜`)
      return
    }
    updateMeal(meal, (prev) => [...prev, dish])
    setTargets((prev) => ({ ...prev, [meal]: Math.max(prev[meal], getMeal(meal).length + 1) }))
  }

  function removeDish(meal: MealType, dishId: number) {
    updateMeal(meal, (prev) => prev.filter((dish) => dish.id !== dishId))
  }

  async function generateAll(nextProfile = profile, nextTargets = targets) {
    setPicking(true)
    try {
      const nextLunch = nextTargets.lunch > 0
        ? await requestTomorrowDishes("lunch", nextTargets.lunch, nextProfile)
        : []
      const nextDinner = nextTargets.dinner > 0
        ? await requestTomorrowDishes("dinner", nextTargets.dinner, nextProfile, nextLunch.map((dish) => dish.id))
        : []
      if (nextLunch.length === 0 && nextDinner.length === 0) {
        toast.error("暂无可推荐的菜品")
        return
      }
      setLunch(nextLunch)
      setDinner(nextDinner)
    } catch {
      toast.error("暂无可推荐的菜品")
    } finally {
      setPicking(false)
    }
  }

  function applyProfile(nextProfile: PlanProfile) {
    setProfile(nextProfile)
    void generateAll(nextProfile)
  }

  function savePlan() {
    if (recordsToSave.length === 0) {
      toast.error("至少选一道菜")
      return
    }
    if (hasSavedPlan && !hasChanges) {
      toast("菜单没有变化")
      return
    }
    savePlanMut.mutate({ records: recordsToSave, wasSaved: hasSavedPlan })
  }

  return (
    <div className="animate-fadeUp pb-[calc(128px+env(safe-area-inset-bottom))]">
      {createPortal(<div ref={confettiRef} className="fixed inset-0 z-50 pointer-events-none overflow-hidden" />, document.body)}

      <PageHeader
        title="明天吃什么"
        subtitle={tomorrowLabel}
        icon={CalendarClock}
        onBack={() => navigate(-1)}
      />

      {loading ? (
        <LoadingState />
      ) : (
        <main className="px-4 pt-2">
          <div className="mx-auto max-w-[640px] space-y-5">
            <PlanSummary
              dateLabel={tomorrowLabel}
              totalCount={totalCount}
              hasSavedPlan={hasSavedPlan}
              hasChanges={hasChanges}
              lunch={lunch}
              dinner={dinner}
              onGenerateAll={() => generateAll()}
              onOpenShopping={() => navigate("/more")}
              disabled={disabled}
            />

            <section>
              <div className="mb-3 flex items-end justify-between gap-3 px-1">
                <div>
                  <h2 className="text-[17px] font-bold tracking-tight">偏好</h2>
                  <p className="mt-0.5 text-[12px] text-text3">生成和替换都会按这里来</p>
                </div>
                <Button variant="ghost" size="sm" onClick={() => generateAll()} disabled={disabled}>
                  <Dice5 size={15} strokeWidth={2.3} />
                  试一版
                </Button>
              </div>
              <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-3 pt-0.5 scrollbar-none">
                {profileOptions.map((option) => (
                  <ProfileButton
                    key={option.key}
                    option={option}
                    active={profile === option.key}
                    onClick={() => applyProfile(option.key)}
                  />
                ))}
              </div>
            </section>

            <MealPlanner
              meal="lunch"
              dishes={lunch}
              target={targets.lunch}
              disabled={disabled}
              onTargetChange={(value) => updateTarget("lunch", value)}
              onOpenDish={(dish) => navigate(`/dishes/${dish.id}`)}
              onFill={() => fillMeal("lunch")}
              onReplaceMeal={() => replaceMeal("lunch")}
              onSwapDish={(dishId) => swapDish("lunch", dishId)}
              onRemoveDish={(dishId) => removeDish("lunch", dishId)}
              onOpenPicker={() => setPickerMeal("lunch")}
            />

            <MealPlanner
              meal="dinner"
              dishes={dinner}
              target={targets.dinner}
              disabled={disabled}
              onTargetChange={(value) => updateTarget("dinner", value)}
              onOpenDish={(dish) => navigate(`/dishes/${dish.id}`)}
              onFill={() => fillMeal("dinner")}
              onReplaceMeal={() => replaceMeal("dinner")}
              onSwapDish={(dishId) => swapDish("dinner", dishId)}
              onRemoveDish={(dishId) => removeDish("dinner", dishId)}
              onOpenPicker={() => setPickerMeal("dinner")}
            />
          </div>
        </main>
      )}

      {!loading && (
        <div
          className="fixed inset-x-0 bottom-0 z-[110] px-3"
          style={{ paddingBottom: "calc(12px + env(safe-area-inset-bottom))" }}
        >
          <div className="glass mx-auto flex max-w-[616px] items-center gap-3 rounded-3xl py-2.5 pl-5 pr-2.5 shadow-float">
            <div className="min-w-0 flex-1">
              <div className="truncate text-[14px] font-semibold text-text">
                {totalCount > 0 ? `${tomorrowLabel} · ${totalCount} 道菜` : "还没有选择菜品"}
              </div>
              <div className="mt-0.5 truncate text-[12px] text-text3">
                {hasSavedPlan ? (hasChanges ? "保存后会覆盖原明日菜单" : "当前菜单已同步到买菜清单") : "保存后自动生成买菜清单"}
              </div>
            </div>
            <Button
              size="lg"
              className="min-w-[136px]"
              onClick={savePlan}
              disabled={savePlanMut.isPending || totalCount === 0 || (hasSavedPlan && !hasChanges)}
            >
              <Check size={17} strokeWidth={2.6} />
              {savePlanMut.isPending ? "保存中" : hasSavedPlan ? (hasChanges ? "更新菜单" : "已保存") : "保存菜单"}
            </Button>
          </div>
        </div>
      )}

      {pickerMeal && (
        <DishPickerModal
          meal={pickerMeal}
          selectedMealById={selectedMealById}
          onAdd={(dish) => addManual(pickerMeal, dish)}
          onRemove={(meal, dishId) => removeDish(meal, dishId)}
          onClose={() => setPickerMeal(null)}
        />
      )}
    </div>
  )
}
