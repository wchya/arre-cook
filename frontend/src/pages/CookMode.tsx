import PageHeader from "@/components/PageHeader"
import RequestState from "@/components/RequestState"
import EmptyState from "@/components/ui/EmptyState"
import { useState, useRef, useMemo, useCallback } from "react"
import { useParams, useNavigate } from "react-router-dom"
import { useQuery } from "@tanstack/react-query"
import { dishesApi } from "@/api"
import { asArray } from "@/lib/utils"
import toast from "react-hot-toast"
import { Check, ChefHat, Link2Off, Pause, Play, SkipBack, SkipForward, Volume2, X } from "lucide-react"

interface Step { text: string; time?: number }

function parseSteps(value: unknown): Step[] {
  return asArray(value).map((item) => {
    if (typeof item === "string") return { text: item }
    if (typeof item === "object" && item !== null) return { text: (item as Record<string, unknown>).text as string || "", time: (item as Record<string, unknown>).time as number | undefined }
    return { text: String(item) }
  })
}

export default function CookMode() {
  const { id } = useParams()
  const navigate = useNavigate()
  const dishId = Number(id)

  const { data: dish , error: loadError, refetch: retryLoad } = useQuery({
    queryKey: ["dish", dishId],
    queryFn: () => dishesApi.get(dishId),
    enabled: !!dishId,
  })

  const steps = useMemo(() => dish ? parseSteps(dish.steps) : [], [dish])
  const [currentStep, setCurrentStep] = useState(0)
  const [secondsLeft, setSecondsLeft] = useState(0)
  const [activeTotal, setActiveTotal] = useState(0)
  const [paused, setPaused] = useState(true)
  const [timerActive, setTimerActive] = useState(false)
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null)

  const stepTime = steps[currentStep]?.time || 0
  const totalSec = stepTime * 60

  const speakStep = useCallback(() => {
    if ("speechSynthesis" in window && steps[currentStep]) {
      speechSynthesis.cancel()
      const u = new SpeechSynthesisUtterance(steps[currentStep].text)
      u.lang = "zh-CN"; u.rate = 0.9
      speechSynthesis.speak(u)
      toast("正在播报当前步骤")
    }
  }, [steps, currentStep])

  function startTimer(secs: number) {
    if (timerRef.current) clearInterval(timerRef.current)
    setActiveTotal(secs)
    setSecondsLeft(secs)
    setPaused(false)
    setTimerActive(true)
    timerRef.current = setInterval(() => {
      setSecondsLeft((s) => {
        if (s <= 1) {
          clearInterval(timerRef.current!)
          timerRef.current = null
          setPaused(true)
          setTimerActive(false)
          toast("⏰ 时间到！该进行下一步了~", { icon: "⏰" })
          speakStep()
          setTimeout(() => {
            setCurrentStep((prev) => {
              if (prev < steps.length - 1) return prev + 1
              toast.success("🎉 全部步骤完成！")
              return prev
            })
          }, 3000)
          return 0
        }
        return s - 1
      })
    }, 1000)
  }

  function toggleTimer() {
    if (paused) {
      const secs = secondsLeft > 0 ? secondsLeft : totalSec
      if (secs > 0) startTimer(secs)
    } else {
      if (timerRef.current) { clearInterval(timerRef.current); timerRef.current = null }
      setPaused(true)
      setTimerActive(false)
    }
  }

  function goToStep(idx: number) {
    if (timerRef.current) { clearInterval(timerRef.current); timerRef.current = null }
    setPaused(true)
    setTimerActive(false)
    setSecondsLeft(0)
    setCurrentStep(idx)
  }

  if (loadError) return <div><PageHeader title="烹饪步骤" onBack={() => navigate(-1)} /><RequestState error={loadError} onRetry={() => { void retryLoad() }} /></div>

  if (!Number.isSafeInteger(dishId) || dishId <= 0) return <div><PageHeader title="菜谱链接无效" onBack={() => navigate(-1)} /><EmptyState icon={Link2Off} title="菜谱链接无效" description="请返回菜谱列表后重新打开。" /></div>
  if (!dish) return <div><PageHeader title="烹饪步骤" onBack={() => navigate(-1)} /><RequestState /></div>

  const step = steps[currentStep]
  const progress = steps.length > 0 ? ((currentStep + 1) / steps.length) * 100 : 0
  const circumference = 2 * Math.PI * 80
  const currentTotal = activeTotal || totalSec
  const offset = currentTotal > 0 ? circumference * (1 - secondsLeft / currentTotal) : 0

  return (
    <div className="fixed inset-0 z-[300] flex flex-col bg-[#14151f] text-white" style={{ paddingTop: "env(safe-area-inset-top)" }}>
      <div className="mx-auto flex w-full max-w-[640px] items-center justify-between gap-3 px-5 py-4">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full bg-white/10"><ChefHat size={18} className="text-primary-action" aria-hidden="true" /></span>
          <div className="truncate text-[17px] font-semibold text-white">{dish.name}</div>
        </div>
        <button type="button" aria-label="退出烹饪模式" onClick={() => { if (timerRef.current) clearInterval(timerRef.current); navigate(-1) }}
          className="pressable flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20"><X size={18} /></button>
      </div>

      <div className="mx-auto mb-2 w-full max-w-[640px] px-5">
        <div className="flex gap-1" role="progressbar" aria-label="步骤进度" aria-valuemin={0} aria-valuemax={steps.length} aria-valuenow={currentStep + 1}>
          {steps.map((_, i) => (
            <div key={i} className={`h-1 flex-1 rounded-full transition-colors duration-300 ${i <= currentStep ? "bg-primary-action" : "bg-white/12"}`} />
          ))}
          {steps.length === 0 && <div className="h-1 flex-1 rounded-full bg-white/12"><div className="h-full rounded-full bg-primary-action" style={{ width: `${progress}%` }} /></div>}
        </div>
      </div>

      <div className="flex flex-1 flex-col items-center justify-center px-8 text-center">
        <div className="tabular mb-3 text-[13px] font-medium tracking-wide text-white/60">步骤 <span>{currentStep + 1}</span> / <span>{steps.length}</span></div>
        <div className="tabular mb-5 text-[64px] font-bold leading-none text-primary-action">{currentStep + 1}</div>
        <div className="mb-8 max-w-[420px] text-[21px] font-medium leading-relaxed text-white/95">{step?.text}</div>

        {step?.time && step.time > 0 && (
          <div className="relative mb-6 h-[168px] w-[168px]">
            <svg viewBox="0 0 168 168" className="absolute inset-0" style={{ transform: "rotate(-90deg)" }} aria-hidden="true">
              <circle cx="84" cy="84" r="80" fill="none" stroke="rgba(255,255,255,.14)" strokeWidth="5" />
              <circle cx="84" cy="84" r="80" fill="none" stroke="var(--color-primary-action)" strokeWidth="5" strokeLinecap="round"
                strokeDasharray={circumference} strokeDashoffset={timerActive ? offset : 0} style={{ transition: "stroke-dashoffset .5s ease" }} />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <div className={`tabular text-[40px] font-bold tracking-wide text-white ${timerActive && secondsLeft <= 0 ? "animate-countdown-pulse" : ""}`}>
                {!timerActive && secondsLeft === 0 ? `${step.time}:00` : `${Math.floor(secondsLeft / 60)}:${String(secondsLeft % 60).padStart(2, "0")}`}
              </div>
              <div className="mt-1 text-[12px] text-white/55">{!timerActive ? "准备开始" : paused ? "已暂停" : "进行中..."}</div>
            </div>
          </div>
        )}
      </div>

      <div className="flex items-center justify-center gap-4 px-5 py-5" style={{ paddingBottom: "calc(20px + env(safe-area-inset-bottom))" }}>
        <button type="button" aria-label="上一步" disabled={currentStep === 0} onClick={() => currentStep > 0 && goToStep(currentStep - 1)} className={controlClass}><SkipBack size={22} /></button>
        <button type="button" aria-label="朗读当前步骤" onClick={speakStep} className={controlClass}><Volume2 size={22} /></button>
        <button type="button" aria-label={paused ? "开始计时" : "暂停计时"} aria-pressed={!paused} onClick={toggleTimer}
          className="pressable flex h-[72px] w-[72px] items-center justify-center rounded-full bg-primary-action text-on-primary shadow-[0_10px_30px_-10px_var(--color-primary-action)]">
          {paused ? <Play size={28} fill="currentColor" className="ml-1" /> : <Pause size={28} fill="currentColor" />}
        </button>
        <button type="button" aria-label="下一步" disabled={currentStep >= steps.length - 1} onClick={() => currentStep < steps.length - 1 && goToStep(currentStep + 1)} className={controlClass}><SkipForward size={22} /></button>
        <button type="button" aria-label="完成本步" onClick={() => { if (currentStep < steps.length - 1) goToStep(currentStep + 1); else toast.success("全部完成！") }} className={controlClass}><Check size={22} /></button>
      </div>
    </div>
  )
}

const controlClass = "pressable flex h-14 w-14 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20 disabled:opacity-30"
