import RequestState from "@/components/RequestState"
import { useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { Bell, ChevronRight, ShieldCheck, Sparkles, Wrench, HeartPulse, UsersRound, X } from "lucide-react"
import { useNavigate } from "react-router-dom"
import toast from "react-hot-toast"
import PageHeader from "@/components/PageHeader"
import AnimatedBottomSheet from "@/components/AnimatedBottomSheet"
import Button from "@/components/ui/Button"
import EmptyState from "@/components/ui/EmptyState"
import IconTile from "@/components/ui/IconTile"
import { errorMessage, notificationsApi } from "@/api"
import type { Notification } from "@/types"

const meta: Record<string, { icon: typeof Bell; danger?: boolean; label: string }> = {
  system_update: { icon: Bell, label: "系统" },
  feature: { icon: Sparkles, label: "新功能" },
  maintenance: { icon: Wrench, label: "维护" },
  health_tip: { icon: HeartPulse, label: "健康" },
  agent_security: { icon: ShieldCheck, danger: true, label: "安全" },
  family: { icon: UsersRound, label: "家庭" },
}

function timeLabel(raw: string) {
  const date = new Date(raw)
  const diff = Date.now() - date.getTime()
  if (diff < 60_000) return "刚刚"
  if (diff < 3_600_000) return `${Math.floor(diff / 60_000)} 分钟前`
  if (diff < 86_400_000) return `${Math.floor(diff / 3_600_000)} 小时前`
  return date.toLocaleDateString("zh-CN", { month: "short", day: "numeric" })
}

export default function Notifications() {
  const navigate = useNavigate()
  const qc = useQueryClient()
  const [selected, setSelected] = useState<Notification | null>(null)
  const { data, isLoading, isError , error: loadError, refetch: retryLoad } = useQuery({ queryKey: ["notifications"], queryFn: () => notificationsApi.list({ pageSize: 50 }) })
  const readMut = useMutation({
    mutationFn: (id: number) => notificationsApi.markRead(id),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ["notifications"] }),
    onError: (err) => toast.error(errorMessage(err)),
  })
  const allMut = useMutation({
    mutationFn: notificationsApi.markAllRead,
    onSuccess: () => void qc.invalidateQueries({ queryKey: ["notifications"] }),
    onError: (err) => toast.error(errorMessage(err)),
  })
  const items = data?.items || []
  if (loadError) return <div><PageHeader title="站内信" onBack={() => navigate(-1)} /><RequestState error={loadError} onRetry={() => { void retryLoad() }} /></div>

  return (
    <div className="min-h-dvh pb-10">
      <PageHeader title="站内信" subtitle={data?.unread ? `${data.unread} 条未读消息` : "消息与服务提醒"} icon={Bell} onBack={() => navigate(-1)} actions={data?.unread ? <Button variant="soft" size="sm" onClick={() => allMut.mutate()} disabled={allMut.isPending}>全部已读</Button> : undefined} />
      <main className="mx-auto max-w-[640px] space-y-2.5 px-4 pb-6 pt-2">
        {isLoading ? <div className="skeleton h-24 rounded-3xl" /> : isError ? <div role="alert" className="rounded-3xl bg-card p-5 text-[14px] text-text2 shadow-card">消息暂时无法加载，请稍后重试。</div> : items.length === 0 ? <div className="rounded-3xl bg-card shadow-card"><EmptyState icon={Bell} title="暂无站内信" description="系统更新、健康提醒和安全事件会显示在这里" /></div> : items.map((item) => <NotificationRow key={item.id} item={item} onRead={() => !item.read_at && readMut.mutate(item.id)} onOpen={() => setSelected(item)} />)}
      </main>
      {selected && <NotificationDetail item={selected} onClose={() => setSelected(null)} />}
    </div>
  )
}

function NotificationRow({ item, onRead, onOpen }: { item: Notification; onRead: () => void; onOpen: () => void }) {
  const info = meta[item.type] || meta.system_update
  const Icon = info.icon
  return <button onClick={() => { onRead(); onOpen() }} className={`pressable flex w-full items-start gap-3.5 rounded-3xl p-4 text-left shadow-card ${item.read_at ? "bg-card" : "bg-card shadow-[var(--shadow-card),inset_0_0_0_1.5px_color-mix(in_srgb,var(--color-primary)_28%,transparent)]"}`}>
    <IconTile icon={Icon} tone={info.danger ? "danger" : item.read_at ? "neutral" : "primary"} />
    <span className="min-w-0 flex-1"><span className="flex items-center gap-2"><span className={`truncate text-[15px] ${item.read_at ? "font-medium text-text" : "font-semibold text-text"}`}>{item.title}</span>{!item.read_at && <span className="h-2 w-2 shrink-0 rounded-full bg-primary-action" aria-label="未读" />}</span><span className="mt-1 line-clamp-3 block whitespace-pre-wrap text-[13px] leading-6 text-text2">{item.content}</span><span className="mt-1.5 block text-[12px] text-text3">{info.label} · {timeLabel(item.created_at)}</span></span>{item.link && <ChevronRight size={18} className="mt-2.5 shrink-0 text-text4" aria-hidden="true" />}</button>
}

function NotificationDetail({ item, onClose }: { item: Notification; onClose: () => void }) {
  const info = meta[item.type] || meta.system_update
  const Icon = info.icon
  return <AnimatedBottomSheet onClose={onClose} label="站内信详情" className="max-h-[82dvh] rounded-t-3xl p-5 pb-8">
    <div className="mb-4 flex items-start gap-3">
      <IconTile icon={Icon} tone={info.danger ? "danger" : "primary"} size="lg" />
      <div className="min-w-0 flex-1">
        <div className="text-[17px] font-bold leading-6 tracking-tight text-text">{item.title}</div>
        <div className="mt-1 text-[12px] text-text3">{info.label} · {timeLabel(item.created_at)}</div>
      </div>
      <button onClick={onClose} aria-label="关闭详情" className="pressable -mr-1 flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-inset text-text2 hover:text-text"><X size={16} /></button>
    </div>
    <div className="max-h-[52dvh] overflow-y-auto whitespace-pre-wrap break-words rounded-2xl bg-inset px-4 py-4 text-[14px] leading-7 text-text2">{item.content}</div>
  </AnimatedBottomSheet>
}
