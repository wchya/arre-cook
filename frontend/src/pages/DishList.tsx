import { useState, useMemo, useRef, useEffect, useCallback } from "react"
import { useNavigate, useSearchParams } from "react-router-dom"
import { useQuery, useInfiniteQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { dishesApi, favoritesApi, settingsApi, recordsApi } from "@/api"
import { asArray } from "@/lib/utils"
import { gsap, scrollToElement } from "@/lib/gsap"
import AnimatedBottomSheet from "@/components/AnimatedBottomSheet"
import DishImage from "@/components/DishImage"
import { isImageUrl } from "@/lib/dish-image"
import type { Dish, MealRecord } from "@/types"
import PageHeader, { HeaderIconButton } from "@/components/PageHeader"
import { useAuthStore } from "@/store/useAuthStore"
import toast from "react-hot-toast"
import RequestState from "@/components/RequestState"
import Button from "@/components/ui/Button"
import Chip from "@/components/ui/Chip"
import Segmented from "@/components/ui/Segmented"
import EmptyState from "@/components/ui/EmptyState"
import { Tag, inputClass } from "@/components/ui/misc"
import { Settings, UtensilsCrossed, Plus, ChefHat, X, Trash2, Search, Heart, Sun, MoonStar, Check, ClipboardList, type LucideIcon } from "lucide-react"

const DEFAULT_CATEGORIES = ["川菜", "湘菜", "贵州菜", "云南菜", "粤菜"]
const DEFAULT_TASTES = ["辣", "麻辣", "香辣", "酸辣", "鲜辣", "酸", "甜", "鲜", "清淡", "咸鲜", "蒜香", "酱香"]

function parseList(raw: unknown, fallback: string[]): string[] {
  const arr = asArray<string>(raw).filter((x) => typeof x === "string")
  return arr.length > 0 ? arr : fallback
}

function diffLabel(d: string) { return d === "easy" ? "简单" : d === "medium" ? "中等" : "困难" }
function dateKey(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`
}

const PAGE_SIZE = 30
const RECIPE_SCOPES = [
  { value: "", label: "全部菜谱" },
  { value: "mine", label: "我的私房菜" },
  { value: "family", label: "家庭菜谱" },
  { value: "public", label: "公共菜谱" },
]

export default function DishList() {
  const [searchParams] = useSearchParams()
  const requestedScope = searchParams.get("scope") || ""
  const scope = RECIPE_SCOPES.some((item) => item.value === requestedScope) ? requestedScope : ""
  // A navigation from the personal entry to the main tab starts a fresh view.
  return <DishCatalogue key={scope} scope={scope} />
}

function DishCatalogue({ scope }: { scope: string }) {
  const navigate = useNavigate()
  const qc = useQueryClient()
  const isAdmin = useAuthStore((s) => s.user?.role === "admin")
  const [search, setSearch] = useState("")
  const [activeCategory, setActiveCategory] = useState("全部")
  const [activeTaste, setActiveTaste] = useState("全部")
  const [showTodayModal, setShowTodayModal] = useState(false)
  const listRef = useRef<HTMLDivElement>(null)
  const today = dateKey()

  function changeScope(value: string) {
    setSearch("")
    setActiveCategory("全部")
    setActiveTaste("全部")
    navigate(value ? `/dishes?scope=${value}` : "/dishes")
  }

  const { data: settings } = useQuery({
    queryKey: ["settings"],
    queryFn: () => settingsApi.get(),
  })

  const { data: categoryCountsData } = useQuery({
    queryKey: ["dishes", "category-counts", scope],
    queryFn: () => dishesApi.categoryCounts(scope),
  })
  const categoryCountMap = useMemo(() => {
    const m = new Map<string, number>()
    if (categoryCountsData?.categories) {
      for (const c of categoryCountsData.categories) m.set(c.category, c.count)
    }
    return m
  }, [categoryCountsData])
  const enabledTotal = categoryCountsData?.total ?? 0

  const tastes = useMemo(() => ["全部", ...parseList(settings?.tastes, DEFAULT_TASTES)], [settings])
  const sidebarCats = useMemo(() => {
    const cats = parseList(settings?.categories, DEFAULT_CATEGORIES)
    return ["全部", ...new Set([...cats, ...categoryCountMap.keys()])]
  }, [settings, categoryCountMap])

  const queryParams = useMemo(() => {
    const params: Record<string, string> = {
      pageSize: String(PAGE_SIZE),
      sort: "sort_order",
      order: "asc",
      page: "1",
    }
    if (activeCategory !== "全部") params.category = activeCategory
    if (activeTaste !== "全部") params.taste = activeTaste
    if (search) params.search = search
    if (scope) params.scope = scope
    if (scope !== "mine") params.enabled = "true"
    return params
  }, [activeCategory, activeTaste, search, scope])

  const { data: dishPages, isLoading, error: listError, refetch, fetchNextPage, hasNextPage, isFetchingNextPage, isFetchNextPageError } = useInfiniteQuery({
    queryKey: ["dishes", "list", queryParams],
    initialPageParam: 1,
    queryFn: ({ pageParam }) => dishesApi.list({ ...queryParams, page: String(pageParam) }),
    getNextPageParam: (last, pages) => pages.reduce((sum, page) => sum + page.items.length, 0) < last.total ? pages.length + 1 : undefined,
  })
  const allDishes = useMemo(() => Array.from(new Map((dishPages?.pages.flatMap((page) => page.items) || []).map((dish) => [dish.id, dish])).values()), [dishPages])
  const hasMore = Boolean(hasNextPage)
  const loadMore = useCallback(() => {
    if (hasNextPage && !isFetchingNextPage) void fetchNextPage()
  }, [hasNextPage, isFetchingNextPage, fetchNextPage])
  const loadMoreRef = useRef<HTMLDivElement | null>(null)
  useEffect(() => {
    const el = loadMoreRef.current
    if (!hasMore || !el || isFetchNextPageError || isFetchingNextPage) return
    const observer = new IntersectionObserver(([entry]) => { if (entry.isIntersecting) loadMore() }, { rootMargin: "200px" })
    observer.observe(el)
    return () => observer.disconnect()
  }, [hasMore, loadMore, isFetchNextPageError, isFetchingNextPage])

  const { data: favDishes } = useQuery({
    queryKey: ["favorites"],
    queryFn: () => favoritesApi.list(),
  })
  const favIds = useMemo(() => new Set((favDishes || []).map((d: Dish) => d.id)), [favDishes])

  const { data: recordsData } = useQuery({
    queryKey: ["records", "date", today],
    queryFn: () => recordsApi.forDates(today, today),
  })
  const todayRecords = useMemo(() => (recordsData?.items || []) as MealRecord[], [recordsData])

  const todayLunchIds = useMemo(() => new Set(
    todayRecords.filter(r => r.meal_type === "lunch" && r.meal_date === today).map(r => r.dish_id)
  ), [todayRecords, today])
  const todayDinnerIds = useMemo(() => new Set(
    todayRecords.filter(r => r.meal_type === "dinner" && r.meal_date === today).map(r => r.dish_id)
  ), [todayRecords, today])

  const favMut = useMutation({
    mutationFn: ({ id, active }: { id: number; active: boolean }) =>
      active ? favoritesApi.remove(id) : favoritesApi.add(id),
    onSuccess: (_, { active }) => {
      qc.invalidateQueries({ queryKey: ["favorites"] })
      qc.invalidateQueries({ queryKey: ["achievements"] })
      toast.success(active ? "已取消收藏" : "❤ 已收藏")
    },
    onError: () => toast.error("操作失败"),
  })

  const recordMut = useMutation({
    mutationFn: (data: { dish_id: number; dish_name: string; meal_type: string; meal_date: string }) =>
      recordsApi.create(data),
    onSuccess: () => {
      toast.success("❤ 已记录！")
      qc.invalidateQueries({ queryKey: ["records"] })
      qc.invalidateQueries({ queryKey: ["achievements"] })
    },
    onError: (err: unknown) => {
      const msg = (err instanceof Error ? err.message : "") || "记录失败"
      toast.error(msg)
    },
  })

  const deleteRecordMut = useMutation({
    mutationFn: (id: number) => recordsApi.delete(id),
    onMutate: async (id) => {
      await qc.cancelQueries({ queryKey: ["records"] })
      const prev = qc.getQueriesData({ queryKey: ["records"] })
      qc.setQueriesData({ queryKey: ["records"] }, (old: unknown) => {
        if (!old || typeof old !== "object" || old === null) return old
        const o = old as { items?: MealRecord[] }
        if (!o.items) return old
        return { ...o, items: o.items.filter((r) => r.id !== id) }
      })
      return { prev }
    },
    onSettled: () => { void qc.invalidateQueries({ queryKey: ["records"] }) },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["achievements"] })
    },
    onError: (_err, _id, context) => {
      context?.prev.forEach(([key, value]) => qc.setQueryData(key, value))
      toast.error("删除失败")
    },
  })

  function toggleMeal(dish: Dish, mealType: "lunch" | "dinner") {
    const isAdded = mealType === "lunch" ? todayLunchIds.has(dish.id) : todayDinnerIds.has(dish.id)
    if (isAdded) {
      const record = todayRecords.find(r => r.dish_id === dish.id && r.meal_type === mealType && r.meal_date === today)
      if (record) deleteRecordMut.mutate(record.id)
    } else {
      recordMut.mutate({
        dish_id: dish.id,
        dish_name: dish.name,
        meal_type: mealType,
        meal_date: today,
      })
    }
  }

  const groupedByCategory = useMemo(() => {
    const map = new Map<string, Dish[]>()
    for (const d of allDishes) {
      const cat = d.category || "其他"
      if (!map.has(cat)) map.set(cat, [])
      map.get(cat)!.push(d)
    }
    return map
  }, [allDishes])

  const categoryRefs = useRef<Map<string, HTMLDivElement>>(new Map())
  const [highlightCat, setHighlightCat] = useState("")

  const categoryRefCallback = useCallback((cat: string) => (el: HTMLDivElement | null) => {
    if (el) categoryRefs.current.set(cat, el)
    else categoryRefs.current.delete(cat)
  }, [])

  useEffect(() => {
    const container = listRef.current
    if (!container) return
    const sections = categoryRefs.current
    if (sections.size === 0) return
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setHighlightCat(entry.target.getAttribute("data-category") || "")
          }
        }
      },
      { root: container, rootMargin: "-60px 0px -70% 0px", threshold: 0 }
    )
    sections.forEach((el) => observer.observe(el))
    return () => observer.disconnect()
  }, [allDishes])

  function scrollToCategory(cat: string) {
    setActiveCategory(cat)
    setSearch("")
    if (cat === "全部") {
      gsap.to(listRef.current, { scrollTo: { y: 0 }, duration: 0.36, ease: "power2.out" })
      return
    }
    setTimeout(() => {
      const el = categoryRefs.current.get(cat)
      scrollToElement(el || null, { block: "start", duration: 0.36 })
    }, 100)
  }

  const totalPicked = todayLunchIds.size + todayDinnerIds.size

  const dishMap = useMemo(() => {
    const map = new Map<number, Dish>()
    for (const d of allDishes) map.set(d.id, d)
    return map
  }, [allDishes])

  const todayLunchRecords = useMemo(() =>
    todayRecords.filter(r => r.meal_type === "lunch" && r.meal_date === today),
    [todayRecords, today]
  )
  const todayDinnerRecords = useMemo(() =>
    todayRecords.filter(r => r.meal_type === "dinner" && r.meal_date === today),
    [todayRecords, today]
  )
  const todayMenuCount = todayLunchRecords.length + todayDinnerRecords.length
  const todayLunchCookMinutes = useMemo(() => (
    todayLunchRecords.reduce((sum, record) => {
      const cookTime = dishMap.get(record.dish_id)?.cook_time || 0
      return sum + Math.max(0, cookTime)
    }, 0)
  ), [dishMap, todayLunchRecords])
  const todayDinnerCookMinutes = useMemo(() => (
    todayDinnerRecords.reduce((sum, record) => {
      const cookTime = dishMap.get(record.dish_id)?.cook_time || 0
      return sum + Math.max(0, cookTime)
    }, 0)
  ), [dishMap, todayDinnerRecords])

  const showGrouped = activeCategory === "全部" && activeTaste === "全部" && !search


  return (
    <div className="animate-fadeUp flex flex-col h-full">
      <PageHeader
        title={RECIPE_SCOPES.find((item) => item.value === scope)?.label}
        subtitle={scope === "mine" ? "你创建的菜谱，包含家庭里的做法" : "选菜加餐，一键搞定"}
        icon={UtensilsCrossed}
        actions={
          <HeaderIconButton onClick={() => navigate(isAdmin ? "/admin/dashboard" : "/me/preferences")} aria-label={isAdmin ? "管理设置" : "饮食偏好"}>
            <Settings size={18} strokeWidth={2.3} />
          </HeaderIconButton>
        }
      />

      <div className="mx-auto w-full max-w-[640px] flex-shrink-0 space-y-3 px-4 pb-3 pt-1">
        <Segmented label="菜谱范围" size="sm" value={scope} onChange={changeScope}
          options={RECIPE_SCOPES.map((item) => ({ value: item.value, label: item.label }))} />
        <div className="relative">
          <Search size={17} strokeWidth={2.2} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-text3" aria-hidden="true" />
          <input
            type="search"
            aria-label="搜索菜品、配料"
            placeholder="搜索菜品、配料..."
            value={search}
            onChange={(e) => { setSearch(e.target.value); setActiveCategory("全部"); setActiveTaste("全部") }}
            className={`${inputClass} h-11 !pl-11`}
          />
        </div>
        <div className="-mx-4 flex items-center gap-2 overflow-x-auto px-4 scrollbar-none" role="group" aria-label="菜系分类">
          {sidebarCats.map((cat) => {
            const count = cat === "全部" ? enabledTotal : (categoryCountMap.get(cat) ?? 0)
            const selected = activeCategory === cat
            const scrollingIn = cat !== "全部" && activeCategory === "全部" && showGrouped && highlightCat === cat
            return (
              <Chip key={cat} selected={selected} onClick={() => scrollToCategory(cat)} className={scrollingIn ? "bg-primary-light text-primary" : undefined}>
                {cat}<span className={`tabular text-[11px] ${selected ? "opacity-80" : scrollingIn ? "text-primary/75" : "text-text3"}`}>{count}</span>
              </Chip>
            )
          })}
        </div>
        <div className="-mx-4 flex items-center gap-1.5 overflow-x-auto px-4 scrollbar-none" role="group" aria-label="口味">
          {tastes.map((t) => (
            <Chip key={t} size="sm" selected={activeTaste === t} onClick={() => setActiveTaste(t)}>{t}</Chip>
          ))}
        </div>
      </div>

      <div ref={listRef} className="app-scroll min-h-0 flex-1 overflow-y-auto overscroll-y-contain scrollbar-none">
        <div className="mx-auto w-full max-w-[640px] px-4 pb-4">
          {isLoading ? (
            <div className="space-y-2.5">
              {Array.from({ length: 5 }).map((_, i) => (
                <div key={i} className="flex gap-3 rounded-3xl bg-card p-3 shadow-card">
                  <div className="skeleton h-[72px] w-[72px] flex-shrink-0 rounded-2xl" />
                  <div className="flex-1 space-y-2 py-2">
                    <div className="skeleton h-3.5 w-3/4 rounded" />
                    <div className="skeleton h-2.5 w-1/2 rounded" />
                  </div>
                </div>
              ))}
            </div>
          ) : listError && allDishes.length === 0 ? <RequestState error={listError} onRetry={() => { void refetch() }} compact /> : allDishes.length === 0 ? (
            <EmptyState
              icon={UtensilsCrossed}
              title={scope === "mine" && !search && activeCategory === "全部" && activeTaste === "全部" ? "还没有创建菜谱" : "当前范围没有找到菜品"}
              description={scope === "mine" ? "这里显示你创建的个人菜谱和仍可访问的家庭菜谱，也可以切换到全部查看公共菜谱。" : "可以清除筛选，重新查看全部菜谱。"}
              action={
                <div className="flex flex-col items-center gap-2">
                  {scope === "mine" && <Button onClick={() => navigate("/dishes/new")}><Plus size={16} />创建第一道私房菜</Button>}
                  <Button variant="secondary" onClick={() => changeScope("")}>查看全部菜谱</Button>
                  {scope === "mine" && <Button variant="ghost" onClick={() => changeScope("family")}>查看家庭菜谱</Button>}
                </div>
              }
            />
          ) : showGrouped ? (
            Array.from(groupedByCategory.entries()).map(([cat, dishes]) => (
              <section key={cat} ref={categoryRefCallback(cat)} data-category={cat} className="mb-3">
                <div className="glass sticky top-0 z-10 -mx-4 flex items-baseline gap-2 px-5 py-2">
                  <h2 className="text-[15px] font-bold text-text">{cat}</h2>
                  <span className="tabular text-[12px] text-text3">{categoryCountMap.get(cat) ?? dishes.length} 道</span>
                </div>
                <div className="space-y-2.5">
                  {dishes.map((d) => (
                    <DishRow
                      key={d.id}
                      dish={d}
                      isFav={favIds.has(d.id)}
                      isLunch={todayLunchIds.has(d.id)}
                      isDinner={todayDinnerIds.has(d.id)}
                      onToggleFav={() => favMut.mutate({ id: d.id, active: favIds.has(d.id) })}
                      onToggleMeal={(mt) => toggleMeal(d, mt)}
                      onClick={() => navigate(`/dishes/${d.id}`)}
                    />
                  ))}
                </div>
              </section>
            ))
          ) : (
            <div className="space-y-2.5">
              {allDishes.map((d) => (
                <DishRow
                  key={d.id}
                  dish={d}
                  isFav={favIds.has(d.id)}
                  isLunch={todayLunchIds.has(d.id)}
                  isDinner={todayDinnerIds.has(d.id)}
                  onToggleFav={() => favMut.mutate({ id: d.id, active: favIds.has(d.id) })}
                  onToggleMeal={(mt) => toggleMeal(d, mt)}
                  onClick={() => navigate(`/dishes/${d.id}`)}
                />
              ))}
            </div>
          )}

          {hasMore && (
            <div ref={loadMoreRef} className="py-5 text-center text-[12px] text-text3">
              {isFetchNextPageError ? <Button variant="secondary" size="sm" onClick={loadMore}>加载失败，点击重试</Button> : isFetchingNextPage ? "正在加载更多…" : "下滑加载更多"}
            </div>
          )}
          {!hasMore && allDishes.length > 0 && (
            <div className="tabular py-4 text-center text-[12px] text-text4">共 {allDishes.length} 道菜</div>
          )}
        </div>
      </div>

      {totalPicked > 0 && (
        <div className="z-20 flex-shrink-0 px-4 pb-3 pt-2">
          <div className="glass-strong mx-auto flex max-w-[640px] items-center gap-3 rounded-full py-2 pl-4 pr-2 shadow-float">
            <div className="relative">
              <ChefHat size={22} className="text-primary" aria-hidden="true" />
              <span className="tabular absolute -right-2 -top-1.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-primary-action px-1 text-[10px] font-bold text-on-primary">{totalPicked}</span>
            </div>
            <div className="flex min-w-0 flex-1 items-center gap-1.5 text-[13px] font-medium text-text2">
              {todayLunchIds.size > 0 && <span className="tabular">午餐 {todayLunchIds.size} 道</span>}
              {todayLunchIds.size > 0 && todayDinnerIds.size > 0 && <span className="text-text4">·</span>}
              {todayDinnerIds.size > 0 && <span className="tabular">晚餐 {todayDinnerIds.size} 道</span>}
            </div>
            <Button size="sm" onClick={() => setShowTodayModal(true)}>今日菜单</Button>
          </div>
        </div>
      )}

      {showTodayModal && (
        <AnimatedBottomSheet
          label="今日菜单"
          onClose={() => setShowTodayModal(false)}
          className="flex max-h-[70dvh] flex-col rounded-t-3xl"
        >
          {({ close }) => (
            <>
              <div className="flex items-center justify-between px-5 pb-3 pt-4">
                <div className="flex items-center gap-2 text-[17px] font-bold text-text"><ClipboardList size={18} className="text-primary" aria-hidden="true" />今日菜单</div>
                <Button variant="soft" size="icon" onClick={close} aria-label="关闭今日菜单">
                  <X size={16} />
                </Button>
              </div>

              <div className="app-scroll flex-1 overflow-y-auto px-5 pb-3 scrollbar-none">
                <div className="mb-5 grid grid-cols-3 gap-2">
                  <div className="rounded-2xl bg-inset px-3 py-2.5">
                    <div className="text-[11px] font-medium text-text3">菜品</div>
                    <div className="tabular text-[17px] font-bold leading-tight text-text">{todayMenuCount} 道</div>
                  </div>
                  <div className="rounded-2xl bg-inset px-3 py-2.5">
                    <div className="tabular text-[17px] font-bold leading-tight text-text">午餐 {todayLunchRecords.length} 道</div>
                    <div className="tabular mt-0.5 truncate text-[11px] font-medium text-text3">
                      约用时 {todayLunchCookMinutes > 0 ? `${todayLunchCookMinutes}m` : "-"}
                    </div>
                  </div>
                  <div className="rounded-2xl bg-inset px-3 py-2.5">
                    <div className="tabular text-[17px] font-bold leading-tight text-text">晚餐 {todayDinnerRecords.length} 道</div>
                    <div className="tabular mt-0.5 truncate text-[11px] font-medium text-text3">
                      约用时 {todayDinnerCookMinutes > 0 ? `${todayDinnerCookMinutes}m` : "-"}
                    </div>
                  </div>
                </div>

                {todayLunchRecords.length > 0 && (
                  <div className="mb-5">
                    <div className="mb-2.5 flex items-center gap-1.5 text-[13px] font-semibold text-text2"><Sun size={15} className="text-primary" aria-hidden="true" />午餐</div>
                    <div className="space-y-2">
                      {todayLunchRecords.map((r) => (
                        <TodayMenuItem
                          key={r.id}
                          record={r}
                          dish={dishMap.get(r.dish_id)}
                          onDelete={() => deleteRecordMut.mutate(r.id)}
                          onClick={() => { close(); navigate(`/dishes/${r.dish_id}`) }}
                        />
                      ))}
                    </div>
                  </div>
                )}
                {todayDinnerRecords.length > 0 && (
                  <div className="mb-2">
                    <div className="mb-2.5 flex items-center gap-1.5 text-[13px] font-semibold text-text2"><MoonStar size={15} className="text-primary" aria-hidden="true" />晚餐</div>
                    <div className="space-y-2">
                      {todayDinnerRecords.map((r) => (
                        <TodayMenuItem
                          key={r.id}
                          record={r}
                          dish={dishMap.get(r.dish_id)}
                          onDelete={() => deleteRecordMut.mutate(r.id)}
                          onClick={() => { close(); navigate(`/dishes/${r.dish_id}`) }}
                        />
                      ))}
                    </div>
                  </div>
                )}
                {todayLunchRecords.length === 0 && todayDinnerRecords.length === 0 && (
                  <EmptyState compact icon={ClipboardList} title="还没有选择今日菜品" />
                )}
              </div>

              <div className="px-5 pt-3" style={{ paddingBottom: "calc(12px + env(safe-area-inset-bottom))" }}>
                <Button block onClick={close}>继续选菜</Button>
              </div>
            </>
          )}
        </AnimatedBottomSheet>
      )}
    </div>
  )
}

function DishMeta({ dish }: { dish: Dish }) {
  const parts = [dish.category, dish.cook_time > 0 ? `${dish.cook_time}分钟` : "", diffLabel(dish.difficulty)].filter(Boolean)
  return <>{parts.join(" · ")}</>
}

function TodayMenuItem({ record, dish, onDelete, onClick }: { record: MealRecord; dish?: Dish; onDelete: () => void; onClick: () => void }) {
  const dishHasImage = dish && isImageUrl(dish.image_url)
  const recordHasImage = !dishHasImage && isImageUrl(record.dish_image_url)
  return (
    <div className="flex items-center gap-3 rounded-2xl bg-inset p-2.5">
      <button type="button" onClick={onClick} className="pressable flex min-w-0 flex-1 items-center gap-3 text-left" aria-label={`查看${record.dish_name}`}>
        <div className="h-[52px] w-[52px] flex-shrink-0 overflow-hidden rounded-xl bg-primary-light">
          {dishHasImage ? (
            <DishImage dish={dish!} className="w-full h-full" emojiSize="text-[20px]" />
          ) : recordHasImage ? (
            <img src={record.dish_image_url} alt={record.dish_name} className="w-full h-full object-cover" />
          ) : (
            <div className="w-full h-full flex items-center justify-center text-[20px]">{record.dish_emoji || "🍽"}</div>
          )}
        </div>
        <div className="min-w-0 flex-1">
          <div className="truncate text-[14px] font-semibold text-text">{record.dish_name}</div>
          {dish && <div className="mt-0.5 truncate text-[12px] text-text3"><DishMeta dish={dish} /></div>}
        </div>
      </button>
      <Button variant="danger" size="icon" onClick={onDelete} aria-label={`从今日菜单移除${record.dish_name}`}>
        <Trash2 size={15} />
      </Button>
    </div>
  )
}

interface DishRowProps {
  dish: Dish
  isFav: boolean
  isLunch: boolean
  isDinner: boolean
  onToggleFav: () => void
  onToggleMeal: (mealType: "lunch" | "dinner") => void
  onClick: () => void
}

function DishRow({ dish, isFav, isLunch, isDinner, onToggleFav, onToggleMeal, onClick }: DishRowProps) {
  return (
    <div className="flex items-center gap-3 rounded-3xl bg-card p-3 shadow-card">
      <button type="button" onClick={onClick} aria-label={`查看${dish.name}`} className="pressable flex min-w-0 flex-1 items-center gap-3 text-left">
        <div className="h-[72px] w-[72px] flex-shrink-0 overflow-hidden rounded-2xl bg-primary-light">
          <DishImage dish={dish} className="w-full h-full" emojiSize="text-[28px]" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="line-clamp-2 text-[15px] font-semibold leading-snug text-text">{dish.name}</div>
          <div className="mt-1 truncate text-[12px] text-text3"><DishMeta dish={dish} /></div>
          {(!!dish.family_id || dish.taste) && (
            <div className="mt-1.5 flex min-w-0 items-center gap-1.5 overflow-hidden">
              {!!dish.family_id && <Tag tone="primary">家庭共享</Tag>}
              {dish.taste && <Tag className="max-w-[9rem] truncate">{dish.taste}</Tag>}
            </div>
          )}
        </div>
      </button>
      <div className="flex flex-shrink-0 flex-col items-center gap-1">
        <button
          type="button"
          onClick={(e) => { e.stopPropagation(); onToggleFav() }}
          aria-label={`${isFav ? "取消收藏" : "收藏"}${dish.name}`} aria-pressed={isFav}
          className={`pressable flex h-9 w-9 items-center justify-center rounded-full ${isFav ? "text-primary" : "text-text4 hover:text-text2"}`}
        >
          <Heart size={18} strokeWidth={2.2} fill={isFav ? "currentColor" : "none"} />
        </button>
        <div className="flex gap-1">
          <MealToggle active={isLunch} icon={Sun} label="午餐" onClick={() => onToggleMeal("lunch")} />
          <MealToggle active={isDinner} icon={MoonStar} label="晚餐" onClick={() => onToggleMeal("dinner")} />
        </div>
      </div>
    </div>
  )
}

interface MealToggleProps {
  active: boolean
  icon: LucideIcon
  label: string
  onClick: () => void
}

function MealToggle({ active, icon: Icon, label, onClick }: MealToggleProps) {
  return (
    <button
      type="button"
      onClick={(e) => { e.stopPropagation(); onClick() }}
      aria-pressed={active} aria-label={`${active ? "移出" : "加入"}${label}`} title={label}
      className={`pressable relative flex h-9 w-9 items-center justify-center rounded-full transition-colors ${
        active ? "bg-primary-action text-on-primary" : "bg-inset text-text2 hover:text-text"
      }`}
    >
      <Icon size={16} strokeWidth={2.2} />
      <span className={`absolute -bottom-0.5 -right-0.5 flex h-3.5 w-3.5 items-center justify-center rounded-full ${active ? "bg-card text-primary" : "bg-card text-text3"} shadow-card`}>
        {active ? <Check size={9} strokeWidth={3} /> : <Plus size={9} strokeWidth={3} />}
      </span>
    </button>
  )
}
