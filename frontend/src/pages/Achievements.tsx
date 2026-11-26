import RequestState from "@/components/RequestState"
import { useNavigate } from "react-router-dom"
import { useQuery } from "@tanstack/react-query"
import { achievementsApi } from "@/api"
import PageHeader from "@/components/PageHeader"
import type { Achievement } from "@/types"
import EmptyState from "@/components/ui/EmptyState"
import { Tag } from "@/components/ui/misc"
import { Trophy } from "lucide-react"

function formatUnlockedAt(value?: string | null) {
  if (!value) return ""
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return ""
  return `${d.getMonth() + 1}月${d.getDate()}日`
}

export default function Achievements() {
  const navigate = useNavigate()

  const { data: rawAchievements , error: loadError, refetch: retryLoad, isLoading: pageLoading } = useQuery({ queryKey: ["achievements"], queryFn: () => achievementsApi.list() })
  const achievements = Array.isArray(rawAchievements) ? rawAchievements : []

  const unlockedCount = achievements.filter((a: Achievement) => a.is_unlocked).length
  const autoCount = achievements.filter((a: Achievement) => a.condition === "auto").length
  const manualCount = achievements.length - autoCount
  const progress = achievements.length > 0 ? Math.round((unlockedCount / achievements.length) * 100) : 0
  const sortedAchievements = achievements.slice().sort((a: Achievement, b: Achievement) => {
    if (a.is_unlocked !== b.is_unlocked) return a.is_unlocked ? -1 : 1
    return a.id - b.id
  })

  if (loadError) return <div><PageHeader title="成就墙" onBack={() => navigate(-1)} /><RequestState error={loadError} onRetry={() => { void retryLoad() }} /></div>

  if (pageLoading) return <div><PageHeader title="成就墙" onBack={() => navigate(-1)} /><RequestState /></div>

  return (
    <div className="animate-fadeUp">
      <PageHeader
        title="成就墙"
        subtitle="记录你们一起解锁的小目标"
        meta={`${unlockedCount}/${achievements.length}`}
        onBack={() => navigate(-1)}
      />

      <div className="mx-auto max-w-[640px] px-4 pb-8 pt-2">
        <div className="mb-6 rounded-3xl bg-card p-5 shadow-card">
          <div className="mb-4 flex items-end justify-between">
            <div>
              <div className="mb-1 text-[13px] font-medium text-text3">成就进度</div>
              <div className="tabular text-[30px] font-bold leading-none tracking-tight text-text">{progress}%</div>
            </div>
            <div className="flex gap-1.5">
              <Tag tone="neutral" className="tabular">自动 {autoCount}</Tag>
              <Tag tone="neutral" className="tabular">手动 {manualCount}</Tag>
            </div>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-inset" role="progressbar" aria-label="成就进度" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100}>
            <div className="h-full rounded-full bg-primary-action transition-all duration-500" style={{ width: `${progress}%` }} />
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2.5">
          {sortedAchievements.map((a: Achievement) => (
            <div
              key={a.id}
              className={`relative flex flex-col items-center overflow-hidden rounded-3xl bg-card px-2.5 pb-3.5 pt-4 text-center shadow-card transition-all ${a.is_unlocked ? "" : "opacity-50 grayscale-[.9]"}`}
            >
              <span className={`mb-2 flex h-14 w-14 items-center justify-center rounded-full text-[30px] ${a.is_unlocked ? "bg-primary-light" : "bg-inset"}`}>{a.icon}</span>
              <div className="mb-0.5 text-[13px] font-semibold text-text">{a.name}</div>
              <div className="min-h-[30px] text-[11px] leading-snug text-text3">{a.description}</div>
              <Tag tone={a.is_unlocked ? "primary" : "neutral"} className="mt-2 text-[10px]">
                {a.is_unlocked ? `已解锁 ${formatUnlockedAt(a.unlocked_at)}` : a.condition === "auto" ? "自动检测" : "手动成就"}
              </Tag>
            </div>
          ))}
        </div>
        {achievements.length === 0 && (
          <EmptyState icon={Trophy} title="还没有成就" />
        )}
      </div>
    </div>
  )
}
