import { useState, useMemo } from "react"
import { createPortal } from "react-dom"
import { useNavigate } from "react-router-dom"
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { recordsApi, statsApi, dayRatingApi, uploadApi, getUploadErrorMessage } from "@/api"
import { useAuthStore } from "@/store/useAuthStore"
import type { MealRecord, DayRating } from "@/types"
import StatCard from "@/components/StatCard"
import PageHeader from "@/components/PageHeader"
import RequestState from "@/components/RequestState"
import PhotoViewer from "@/components/PhotoViewer"
import SwipeDeleteRow from "@/components/SwipeDeleteRow"
import Button from "@/components/ui/Button"
import EmptyState from "@/components/ui/EmptyState"
import { Field, Section, SheetHeader, Tag, textareaClass } from "@/components/ui/misc"
import toast from "react-hot-toast"
import { CalendarDays, Camera, Check, ChevronLeft, ChevronRight, ImagePlus, MessageSquareText, Star, Utensils, X } from "lucide-react"

const weekdays = ["日", "一", "二", "三", "四", "五", "六"]

const moodOptions = [
  { key: "yum", emoji: "😋", label: "好吃" },
  { key: "ok", emoji: "😐", label: "一般" },
  { key: "no", emoji: "😵", label: "不想再吃" },
]

const mealMoodOptions = [
  { key: "great", emoji: "😋", label: "超满足" },
  { key: "ok", emoji: "😐", label: "还行吧" },
  { key: "meh", emoji: "😕", label: "不太行" },
]

const moodEmojiMap: Record<string, string> = { yum: "😋", ok: "😐", no: "😵", great: "😋", meh: "😕" }
const homeMoodEmojiMap: Record<string, string> = { happy: "😊", tired: "😫", lazy: "😌", spicy: "🤤", healthy: "🌿" }
const homeMoodLabelMap: Record<string, string> = { happy: "开心", tired: "疲惫", lazy: "想偷懒", spicy: "想吃辣", healthy: "想养生" }

const todayStr = () => `${new Date().getFullYear()}-${String(new Date().getMonth()+1).padStart(2,"0")}-${String(new Date().getDate()).padStart(2,"0")}`

function SwipeRowBg({ children, onDelete }: { children: React.ReactNode; onDelete: () => void }) {
  return (
    <SwipeDeleteRow actionWidth={80} onDelete={onDelete} className="bg-red">
      {children}
    </SwipeDeleteRow>
  )
}

function SwipeRowCard({ children, onDelete }: { children: React.ReactNode; onDelete: () => void }) {
  return (
    <SwipeDeleteRow actionWidth={72} onDelete={onDelete} className="rounded-3xl bg-card shadow-card">
      {children}
    </SwipeDeleteRow>
  )
}

function MoodBadge({ r, onRate }: { r: MealRecord; onRate: (r: MealRecord) => void }) {
  return r.mood ? (
    <button type="button" onClick={(e) => { e.stopPropagation(); onRate(r) }} aria-label={`修改评价：${r.dish_name}`}
      className="pressable flex shrink-0 items-center gap-1.5 rounded-full bg-inset py-1 pl-1.5 pr-2.5">
      <span className="text-lg leading-none">{moodEmojiMap[r.mood]}</span>
      {r.remark && <span className="max-w-[64px] truncate text-[12px] text-text2">{r.remark}</span>}
    </button>
  ) : (
    <Button size="sm" variant="secondary" className="h-8 px-3 text-[12px]" onClick={(e) => { e.stopPropagation(); onRate(r) }}>评价</Button>
  )
}

function DishThumb({ r, size, onOpen }: { r: MealRecord; size: "sm" | "md"; onOpen: () => void }) {
  return (
    <span onClick={onOpen}
      className={`flex shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-primary-light ${size === "sm" ? "h-11 w-11 text-xl" : "h-12 w-12 text-2xl"}`}>
      {r.dish_image_url ? <img src={r.dish_image_url} alt={r.dish_name} className="h-full w-full object-cover" /> : r.dish_emoji}
    </span>
  )
}

function MoodPicker({ options, value, onChange }: { options: { key: string; emoji: string; label: string }[]; value: string; onChange: (k: string) => void }) {
  return (
    <div role="radiogroup" aria-label="评价" className="mb-6 grid grid-cols-3 gap-2.5">
      {options.map((m) => {
        const active = value === m.key
        return (
          <button key={m.key} type="button" role="radio" aria-checked={active} onClick={() => onChange(m.key)}
            className={`pressable flex flex-col items-center gap-1.5 rounded-2xl py-3.5 transition-colors ${active ? "bg-primary-light shadow-[inset_0_0_0_1.5px_var(--color-primary)]" : "bg-inset"}`}>
            <span className="text-[30px] leading-none">{m.emoji}</span>
            <span className={`text-[12px] font-medium ${active ? "text-primary" : "text-text2"}`}>{m.label}</span>
          </button>
        )
      })}
    </div>
  )
}

function AddPhotoTile({ onClick, size, enabled }: { onClick: () => void; size: string; enabled: boolean }) {
  return (
    <button type="button" onClick={onClick} aria-label="添加照片"
      className={`pressable flex shrink-0 flex-col items-center justify-center gap-0.5 rounded-2xl bg-inset text-text3 shadow-[inset_0_0_0_1.5px_var(--color-border2)] hover:text-primary ${size} ${enabled ? "" : "opacity-70"}`}>
      <ImagePlus size={18} strokeWidth={2} aria-hidden="true" />
      <span className="text-[10px] font-medium">添加</span>
    </button>
  )
}

function RemovePhotoButton({ onClick }: { onClick: (e: React.MouseEvent) => void }) {
  return (
    <button type="button" onClick={onClick} aria-label="删除照片"
      className="absolute right-1 top-1 flex h-5 w-5 items-center justify-center rounded-full bg-black/55 text-white backdrop-blur-sm active:bg-red">
      <X size={12} strokeWidth={2.6} aria-hidden="true" />
    </button>
  )
}

export default function History() {
  const navigate = useNavigate()
  const qc = useQueryClient()
  const isAdminLoggedIn = useAuthStore((s) => s.isLoggedIn)
  const [calYear, setCalYear] = useState(new Date().getFullYear())
  const [calMonth, setCalMonth] = useState(new Date().getMonth())
  const [selectedDay, setSelectedDay] = useState<number | null>(new Date().getDate())
  const [ratingRecord, setRatingRecord] = useState<MealRecord | null>(null)
  const [ratingMood, setRatingMood] = useState<string>("")
  const [ratingRemark, setRatingRemark] = useState("")
  const [ratingPhoto, setRatingPhoto] = useState("")
  const [showMealRating, setShowMealRating] = useState(false)
  const [mealRatingMood, setMealRatingMood] = useState<string>("")
  const [mealRatingRemark, setMealRatingRemark] = useState("")
  const [mealPhotos, setMealPhotos] = useState<string[]>([])
  const [viewerPhotos, setViewerPhotos] = useState<string[]>([])
  const [viewerIdx, setViewerIdx] = useState(0)
  const [showViewer, setShowViewer] = useState(false)

  const deleteMut = useMutation({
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
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["records"] })
      qc.invalidateQueries({ queryKey: ["health-report"] })
      qc.invalidateQueries({ queryKey: ["stats"] })
      qc.invalidateQueries({ queryKey: ["achievements"] })
      toast.success("已删除")
    },
    onError: (_err, _id, context) => {
      context?.prev.forEach(([key, value]) => qc.setQueryData(key, value))
      toast.error("删除失败")
    },
  })

  const updateMut = useMutation({
    mutationFn: ({ id, data }: { id: number; data: Partial<MealRecord> }) => recordsApi.update(id, data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["records"] })
      qc.invalidateQueries({ queryKey: ["health-report"] })
      qc.invalidateQueries({ queryKey: ["achievements"] })
      toast.success("评价已保存")
      setRatingRecord(null)
    },
    onError: () => {
      toast.error("评价失败")
    },
  })

  const dayRatingMut = useMutation({
    mutationFn: (data: { meal_date: string; mood: string; remark?: string; photos?: string }) =>
      dayRatingApi.create(data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["day-rating"] })
      qc.invalidateQueries({ queryKey: ["day-ratings"] })
      qc.invalidateQueries({ queryKey: ["photo-wall"] })
      qc.invalidateQueries({ queryKey: ["achievements"] })
      toast.success("今日评价已保存")
      setShowMealRating(false)
      setMealPhotos([])
    },
    onError: () => {
      toast.error("评价保存失败")
    },
  })

  const updateDayPhotosMut = useMutation({
    mutationFn: (data: { meal_date: string; photos: string }) =>
      dayRatingApi.create(data),
    onMutate: async (data) => {
      const key = ["day-rating", data.meal_date]
      await qc.cancelQueries({ queryKey: key })
      const prev = qc.getQueryData(key)
      qc.setQueryData(key, (old: unknown) => {
        if (!old || typeof old !== "object" || old === null) return old
        const r = old as DayRating
        return { ...r, photos: data.photos }
      })
      return { prev, key }
    },
    onSuccess: (_, data) => {
      qc.invalidateQueries({ queryKey: ["day-rating", data.meal_date] })
      qc.invalidateQueries({ queryKey: ["day-ratings"] })
      qc.invalidateQueries({ queryKey: ["photo-wall"] })
      qc.invalidateQueries({ queryKey: ["achievements"] })
      toast.success("照片已删除")
    },
    onError: (_err, _data, context) => {
      if (context?.prev) qc.setQueryData(context.key, context.prev)
      toast.error("照片删除失败")
    },
  })

  const { data: stats } = useQuery({ queryKey: ["stats"], queryFn: () => statsApi.get() })
  const selectedDateKey = selectedDay !== null ? `${calYear}-${String(calMonth + 1).padStart(2, "0")}-${String(selectedDay).padStart(2, "0")}` : ""
  const monthStartKey = `${calYear}-${String(calMonth + 1).padStart(2, "0")}-01`
  const monthEndKey = `${calYear}-${String(calMonth + 1).padStart(2, "0")}-${String(new Date(calYear, calMonth + 1, 0).getDate()).padStart(2, "0")}`

  const { data: recordsData, error: recordsError, isLoading: recordsLoading, refetch: reloadRecords } = useQuery({
    queryKey: ["records", "month", monthStartKey],
    queryFn: () => recordsApi.forDates(monthStartKey, monthEndKey),
  })
  const { data: recentData, error: recentError, refetch: reloadRecent } = useQuery({
    queryKey: ["records", "recent"],
    queryFn: () => recordsApi.list({ pageSize: "5" }),
  })

  const { data: dayRatingData } = useQuery({
    queryKey: ["day-rating", selectedDateKey],
    queryFn: () => dayRatingApi.get(selectedDateKey),
    enabled: !!selectedDateKey,
  })
  const dayRating = (dayRatingData as DayRating | null) || null

  const { data: dayRatings = [] } = useQuery({
    queryKey: ["day-ratings", calYear, calMonth],
    queryFn: () => dayRatingApi.list({ date_from: monthStartKey, date_to: monthEndKey }),
  })

  const records = useMemo(() => recordsData?.items || [], [recordsData])
  const recent = recentData?.items || []

  const recordByDate = useMemo(() => {
    const m = new Map<string, MealRecord[]>()
    records.forEach((r) => {
      const arr = m.get(r.meal_date) || []
      arr.push(r)
      m.set(r.meal_date, arr)
    })
    return m
  }, [records])

  const dayRatingByDate = useMemo(() => {
    const m = new Map<string, DayRating>()
    dayRatings.forEach((r) => m.set(r.meal_date, r))
    return m
  }, [dayRatings])

  function openRating(r: MealRecord) {
    setRatingRecord(r)
    setRatingMood(r.mood || "")
    setRatingRemark(r.remark || "")
    setRatingPhoto(r.photo || "")
  }

  function submitRating() {
    if (!ratingRecord) return
    updateMut.mutate({
      id: ratingRecord.id,
      data: { mood: ratingMood, remark: ratingRemark, photo: ratingPhoto },
    })
  }

  async function handleRatingPhotoUpload() {
    if (!isAdminLoggedIn) {
      toast.error("上传照片需要先进入管理模式")
      navigate("/admin/login")
      return
    }
    const input = document.createElement("input")
    input.type = "file"
    input.accept = "image/jpg,image/jpeg,image/png,image/webp"
    input.onchange = async () => {
      const file = input.files?.[0]
      if (!file) return
      try {
        const res = await uploadApi.image(file)
        const url = res.data.data.url
        if (url) setRatingPhoto(url)
        else toast.error("上传返回异常")
      } catch (err) {
        toast.error(getUploadErrorMessage(err))
      }
    }
    input.click()
  }

  function parsePhotos(photosStr: string): string[] {
    try {
      const arr = JSON.parse(photosStr)
      return Array.isArray(arr) ? arr : []
    } catch {
      return []
    }
  }

  function openMealRating() {
    setMealRatingMood(dayRating?.mood || "")
    setMealRatingRemark(dayRating?.remark || "")
    setMealPhotos(dayRating?.photos ? parsePhotos(dayRating.photos) : [])
    setShowMealRating(true)
  }

  function submitMealRating() {
    if (!mealRatingMood || !selectedDateKey) return
    dayRatingMut.mutate({
      meal_date: selectedDateKey,
      mood: mealRatingMood,
      remark: mealRatingRemark,
      photos: JSON.stringify(mealPhotos),
    })
  }

  async function handlePhotoUpload() {
    if (!isAdminLoggedIn) {
      toast.error("上传照片需要先进入管理模式")
      navigate("/admin/login")
      return
    }

    const input = document.createElement("input")
    input.type = "file"
    input.multiple = true
    input.accept = "image/jpg,image/jpeg,image/png,image/webp"
    input.onchange = async () => {
      const files = Array.from(input.files || [])
      if (files.length === 0) return
      const remaining = 9 - mealPhotos.length
      if (remaining <= 0) {
        toast.error("最多上传9张照片")
        return
      }
      const toUpload = files.slice(0, remaining)
      if (files.length > remaining) {
        toast.error(`已选${files.length}张，仅上传前${remaining}张`)
      }
      let failed = 0
      let lastErrMsg = ""
      for (const file of toUpload) {
        try {
          const res = await uploadApi.image(file)
          const url = res.data.data.url
          if (url) {
            setMealPhotos((prev) => [...prev, url])
          } else {
            failed++
          }
        } catch (err) {
          failed++
          lastErrMsg = getUploadErrorMessage(err)
        }
      }
      if (failed > 0) toast.error(lastErrMsg || `${failed}张上传失败`)
    }
    input.click()
  }

  function removeMealPhoto(idx: number) {
    setMealPhotos((prev) => prev.filter((_, i) => i !== idx))
  }

  function removeDayPhoto(idx: number) {
    if (!isAdminLoggedIn) {
      toast.error("删除照片需要先进入管理模式")
      navigate("/admin/login")
      return
    }
    const dayPhotos = dayRating?.photos ? parsePhotos(dayRating.photos) : []
    const updated = dayPhotos.filter((_, i) => i !== idx)
    updateDayPhotosMut.mutate({
      meal_date: selectedDateKey,
      photos: JSON.stringify(updated),
    })
  }

  function openViewer(photos: string[], idx: number) {
    setViewerPhotos(photos)
    setViewerIdx(idx)
    setShowViewer(true)
  }

  function closeViewer() {
    setShowViewer(false)
  }

  function buildCalendar() {
    const firstDay = new Date(calYear, calMonth, 1).getDay()
    const daysInMonth = new Date(calYear, calMonth + 1, 0).getDate()
    const prevDays = new Date(calYear, calMonth, 0).getDate()
    const today = new Date()
    const cells: { day: number; isCurrentMonth: boolean; isToday: boolean; dateKey: string }[] = []

    for (let i = firstDay - 1; i >= 0; i--) {
      const d = prevDays - i
      const pm = calMonth === 0 ? 11 : calMonth - 1
      const py = calMonth === 0 ? calYear - 1 : calYear
      cells.push({ day: d, isCurrentMonth: false, isToday: false, dateKey: `${py}-${String(pm + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}` })
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const isToday = calYear === today.getFullYear() && calMonth === today.getMonth() && d === today.getDate()
      cells.push({ day: d, isCurrentMonth: true, isToday, dateKey: `${calYear}-${String(calMonth + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}` })
    }
    const remaining = (7 - (firstDay + daysInMonth) % 7) % 7
    for (let i = 1; i <= remaining; i++) {
      const nm = calMonth === 11 ? 0 : calMonth + 1
      const ny = calMonth === 11 ? calYear + 1 : calYear
      cells.push({ day: i, isCurrentMonth: false, isToday: false, dateKey: `${ny}-${String(nm + 1).padStart(2, "0")}-${String(i).padStart(2, "0")}` })
    }
    return cells
  }

  const calCells = buildCalendar()
  const selectedRecords = selectedDay !== null ? (recordByDate.get(selectedDateKey) || []) : []

  function changeMonth(dir: number) {
    let m = calMonth + dir
    let y = calYear
    if (m > 11) { m = 0; y++ }
    if (m < 0) { m = 11; y-- }
    setCalMonth(m)
    setCalYear(y)
    setSelectedDay(null)
  }

  const topDish = stats?.top_dishes?.[0]

  const mealLabel = (t: string) => (t === "breakfast" ? "早餐" : t === "lunch" ? "午餐" : "晚餐")
  const dayPhotos = dayRating?.photos ? parsePhotos(dayRating.photos) : []
  const isTodaySelected = selectedDateKey === todayStr()

  return (
    <div className="animate-fadeUp">
      <PageHeader title="记录" subtitle="查看日历、评价和最近吃过的菜" icon={CalendarDays} />

      <div className="mx-auto max-w-[640px] px-4 pb-8 pt-2">
        <div className="mb-5 rounded-3xl bg-card p-4 shadow-card">
          <div className="mb-3 flex items-center justify-between pl-1">
            <div className="tabular text-[17px] font-bold tracking-tight text-text">{calYear} 年 {calMonth + 1} 月</div>
            <div className="flex gap-1.5">
              <Button variant="soft" size="icon-sm" onClick={() => changeMonth(-1)} aria-label="上个月"><ChevronLeft size={18} aria-hidden="true" /></Button>
              <Button variant="soft" size="icon-sm" onClick={() => changeMonth(1)} aria-label="下个月"><ChevronRight size={18} aria-hidden="true" /></Button>
            </div>
          </div>
          <div className="grid grid-cols-7 gap-y-1 text-center">
            {weekdays.map((w) => <div key={w} className="pb-1 text-[11px] font-medium text-text3">{w}</div>)}
            {calCells.map((cell, i) => {
              const recs = recordByDate.get(cell.dateKey) || []
              const hasLunch = recs.some((r) => r.meal_type === "lunch")
              const hasDinner = recs.some((r) => r.meal_type === "dinner")
              const hasOther = recs.length > 0 && !hasLunch && !hasDinner
              const isSelected = cell.isCurrentMonth && selectedDay === cell.day
              const homeMood = cell.isCurrentMonth ? dayRatingByDate.get(cell.dateKey)?.home_mood : ""
              const homeMoodEmoji = homeMood ? homeMoodEmojiMap[homeMood] : ""
              const dotClass = isSelected ? "bg-on-primary" : "bg-primary"
              return (
                <div key={i} className="flex justify-center">
                  <button
                    type="button"
                    onClick={() => cell.isCurrentMonth && setSelectedDay(cell.day)}
                    aria-label={cell.dateKey} aria-pressed={isSelected} disabled={!cell.isCurrentMonth}
                    aria-current={cell.isToday ? "date" : undefined}
                    className={`tabular relative flex h-11 w-11 flex-col items-center justify-center rounded-full text-[14px] transition-colors duration-200 ${
                      !cell.isCurrentMonth ? "text-text4/70" :
                      isSelected ? "bg-primary-action font-semibold text-on-primary shadow-[0_6px_14px_-8px_var(--color-primary-action)]" :
                      cell.isToday ? "font-semibold text-primary shadow-[inset_0_0_0_1.5px_var(--color-primary)]" :
                      "text-text hover:bg-inset active:bg-primary-light"
                    }`}
                  >
                    <span className="leading-none">{cell.day}</span>
                    {recs.length > 0 && (
                      <span className="absolute bottom-[5px] flex gap-[3px]" aria-hidden="true">
                        {hasLunch && <span className={`h-1 w-1 rounded-full ${dotClass}`} />}
                        {hasDinner && <span className={`h-1 w-1 rounded-full ${dotClass} opacity-55`} />}
                        {hasOther && <span className={`h-1 w-1 rounded-full ${dotClass}`} />}
                      </span>
                    )}
                    {homeMoodEmoji && <span className="absolute -right-0.5 -top-0.5 text-[10px] leading-none" aria-hidden="true">{homeMoodEmoji}</span>}
                  </button>
                </div>
              )
            })}
          </div>
          <div className="mt-3 flex items-center justify-center gap-4 text-[11px] text-text3" aria-hidden="true">
            <span className="flex items-center gap-1.5"><span className="h-1.5 w-1.5 rounded-full bg-primary" />午餐</span>
            <span className="flex items-center gap-1.5"><span className="h-1.5 w-1.5 rounded-full bg-primary opacity-55" />晚餐</span>
          </div>
        </div>

        {(recordsError || recordsLoading) && <RequestState error={recordsError} onRetry={() => { void reloadRecords() }} compact />}
        {selectedDay !== null && !recordsError && !recordsLoading && (
          <div className="mb-7 overflow-hidden rounded-3xl bg-card shadow-card animate-pop-soft">
            <div className="flex items-center justify-between gap-3 px-4 pb-3 pt-4">
              <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                <span className="tabular mr-0.5 text-[16px] font-semibold text-text">{calMonth + 1}月{selectedDay}日</span>
                {isTodaySelected && <Tag tone="solid">今天</Tag>}
                {dayRating?.home_mood && (
                  <Tag tone="primary">{homeMoodEmojiMap[dayRating.home_mood] || "😃"} {homeMoodLabelMap[dayRating.home_mood] || "心情"}</Tag>
                )}
              </div>
              <Button size="sm" variant={dayRating?.mood ? "secondary" : "primary"} onClick={openMealRating} className="h-8 px-3 text-[12px]">
                {dayRating?.mood ? <><Check size={14} aria-hidden="true" />已评价</> : <><Star size={14} aria-hidden="true" />评价</>}
              </Button>
            </div>
            {selectedRecords.length === 0 ? (
              <EmptyState compact icon={Utensils} title={isTodaySelected ? "今天还没有记录哦~" : "这天没有记录"} className="py-6" />
            ) : (
              <div className="[&>*+*]:border-t [&>*+*]:border-border/70">
                {selectedRecords.map((r) => (
                  <SwipeRowBg key={r.id} onDelete={() => deleteMut.mutate(r.id)}>
                    <div className="flex w-full min-h-[64px] cursor-pointer items-center gap-3 px-4 py-2.5 text-left transition-colors active:bg-inset">
                      <DishThumb r={r} size="sm" onOpen={() => navigate(`/dishes/${r.dish_id}`)} />
                      <div className="min-w-0 flex-1" onClick={() => navigate(`/dishes/${r.dish_id}`)}>
                        <div className="truncate text-[15px] font-medium text-text">{r.dish_name}</div>
                        <div className="mt-0.5 text-[12px] text-text3">{mealLabel(r.meal_type)}</div>
                      </div>
                      <MoodBadge r={r} onRate={openRating} />
                    </div>
                  </SwipeRowBg>
                ))}
              </div>
            )}
            {dayRating?.mood && (
              <div className="mx-4 mb-3 mt-1 flex items-center gap-3 rounded-2xl bg-inset px-3.5 py-2.5 text-[13px]">
                <MessageSquareText size={16} className="shrink-0 text-text3" aria-hidden="true" />
                <span className="min-w-0 flex-1 text-text2">
                  {selectedRecords.length > 1 ? "午餐+晚餐" : "一餐"} · 整体评价
                  {dayRating.remark && <span className="ml-1 text-text"> {dayRating.remark}</span>}
                </span>
                <span className="text-xl leading-none">{moodEmojiMap[dayRating.mood] || "😋"}</span>
              </div>
            )}
            {(dayPhotos.length > 0 || selectedDateKey) && (
              <div className="border-t border-border/70 px-4 pb-4 pt-3">
                <div className="mb-2 flex items-center gap-1.5 text-[12px] font-medium text-text3">
                  <Camera size={14} aria-hidden="true" />
                  {dayPhotos.length > 0 ? `照片 (${dayPhotos.length})` : "拍张照记录一下？"}
                </div>
                <div className="scrollbar-none flex gap-2 overflow-x-auto pb-0.5">
                  {dayPhotos.map((p, i) => (
                    <div key={i} className="pressable relative h-16 w-16 shrink-0 cursor-pointer overflow-hidden rounded-2xl bg-inset" onClick={() => openViewer(dayPhotos, i)}>
                      <img src={p} alt="" className="h-full w-full object-cover" />
                      {isAdminLoggedIn && <RemovePhotoButton onClick={(e) => { e.stopPropagation(); removeDayPhoto(i) }} />}
                    </div>
                  ))}
                  <AddPhotoTile onClick={openMealRating} size="h-16 w-16" enabled={isAdminLoggedIn} />
                </div>
              </div>
            )}
          </div>
        )}

        <div className="mb-7 grid grid-cols-2 gap-3">
          <StatCard value={stats?.total_records || 0} label="累计做饭" />
          <StatCard value={topDish?.dish_name || "-"} label="最常吃的菜" small />
          <StatCard value={stats?.lunch_count || 0} label="午餐次数" />
          <StatCard value={stats?.dinner_count || 0} label="晚餐次数" />
        </div>

        <Section title="最近记录" className="mb-0">
          <div className="flex flex-col gap-2.5">
            {recentError && <RequestState error={recentError} onRetry={() => { void reloadRecent() }} compact />}
            {recent.map((r) => (
              <SwipeRowCard key={r.id} onDelete={() => deleteMut.mutate(r.id)}>
                <div className="flex w-full cursor-pointer items-center gap-3.5 px-4 py-3.5 text-left transition-colors active:bg-inset">
                  <DishThumb r={r} size="md" onOpen={() => navigate(`/dishes/${r.dish_id}`)} />
                  <div className="min-w-0 flex-1" onClick={() => navigate(`/dishes/${r.dish_id}`)}>
                    <div className="truncate text-[15px] font-semibold text-text">{r.dish_name}</div>
                    <div className="tabular mt-0.5 text-[12px] text-text3">{r.meal_date} · {mealLabel(r.meal_type)}</div>
                  </div>
                  <MoodBadge r={r} onRate={openRating} />
                </div>
              </SwipeRowCard>
            ))}
            {!recentError && recent.length === 0 && (
              <div className="rounded-3xl bg-card shadow-card">
                <EmptyState icon={CalendarDays} title="还没有记录" description="去首页推荐一道菜吧~" />
              </div>
            )}
          </div>
        </Section>
      </div>

      {ratingRecord && createPortal(
        <div className="fixed inset-0 z-[400] flex items-end justify-center bg-black/45 backdrop-blur-sm" onClick={() => setRatingRecord(null)}>
          <div role="dialog" aria-modal="true" aria-label="评价菜品" className="w-full max-w-[640px] rounded-t-3xl bg-card px-5 pb-[calc(20px+env(safe-area-inset-bottom))] shadow-pop animate-slide-in-up" onClick={(e) => e.stopPropagation()}>
            <SheetHeader title={`${ratingRecord.dish_name} — 这道菜怎么样？`} onClose={() => setRatingRecord(null)} />
            <MoodPicker options={moodOptions} value={ratingMood} onChange={setRatingMood} />
            <Field label="备注（可选）" className="mb-5">
              <textarea value={ratingRemark} onChange={(e) => setRatingRemark(e.target.value)} placeholder="这道菜怎么样..." rows={2} className={`${textareaClass} min-h-0 resize-none`} />
            </Field>
            <Field label="成品照（可选，限1张）" className="mb-6">
              {ratingPhoto ? (
                <div className="relative h-20 w-20 overflow-hidden rounded-2xl bg-inset">
                  <img src={ratingPhoto} alt="" className="h-full w-full object-cover" />
                  <RemovePhotoButton onClick={() => setRatingPhoto("")} />
                </div>
              ) : (
                <AddPhotoTile onClick={handleRatingPhotoUpload} size="h-20 w-20" enabled={isAdminLoggedIn} />
              )}
            </Field>
            <Button block size="lg" onClick={submitRating} disabled={!ratingMood}>保存评价</Button>
          </div>
        </div>,
        document.body
      )}

      {showMealRating && createPortal(
        <div className="fixed inset-0 z-[400] flex items-end justify-center bg-black/45 backdrop-blur-sm" onClick={() => setShowMealRating(false)}>
          <div role="dialog" aria-modal="true" aria-label="评价这顿饭" className="w-full max-w-[640px] rounded-t-3xl bg-card px-5 pb-[calc(20px+env(safe-area-inset-bottom))] shadow-pop animate-slide-in-up" onClick={(e) => e.stopPropagation()}>
            <SheetHeader title="这顿饭怎么样？" description={`评价 ${selectedDateKey} 的整体用餐感受`} onClose={() => setShowMealRating(false)} />
            <MoodPicker options={mealMoodOptions} value={mealRatingMood} onChange={setMealRatingMood} />
            <Field label="备注（可选）" className="mb-5">
              <textarea value={mealRatingRemark} onChange={(e) => setMealRatingRemark(e.target.value)} placeholder="今天这顿饭的整体感受..." rows={2} className={`${textareaClass} min-h-0 resize-none`} />
            </Field>
            <Field label="上传照片（可选，最多9张）" className="mb-6">
              <div className="flex flex-wrap gap-2">
                <AddPhotoTile onClick={handlePhotoUpload} size="h-16 w-16" enabled={isAdminLoggedIn} />
                {mealPhotos.map((p, i) => (
                  <div key={i} className="relative h-16 w-16 overflow-hidden rounded-2xl bg-inset">
                    <img src={p} alt="" className="h-full w-full object-cover" />
                    <RemovePhotoButton onClick={(e) => { e.stopPropagation(); removeMealPhoto(i) }} />
                  </div>
                ))}
              </div>
            </Field>
            <Button block size="lg" onClick={submitMealRating} disabled={!mealRatingMood}>保存评价</Button>
          </div>
        </div>,
        document.body
      )}

      {showViewer && viewerPhotos.length > 0 && createPortal(
        <PhotoViewer photos={viewerPhotos} idx={viewerIdx} setIdx={setViewerIdx} onClose={closeViewer} />,
        document.body
      )}
    </div>
  )
}
