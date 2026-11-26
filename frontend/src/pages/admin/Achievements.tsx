import RequestState from "@/components/RequestState"
import { useState } from "react"
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { achievementsApi } from "@/api"
import type { Achievement } from "@/types"
import toast from "react-hot-toast"
import { Pencil, Plus, Trash2, X } from "lucide-react"
import Button from "@/components/ui/Button"
import { Field, Tag, inputClass } from "@/components/ui/misc"

const emojiOptions = ["🍳", "🥢", "🔥", "💯", "🥘", "🍲", "⚡", "👨‍🍳", "🌶️", "🗺️", "🌙", "🥗", "🏠", "👅", "🍽️", "🌸", "🌅", "📸", "❤", "🛒", "🎯", "🎁", "📅", "📚", "📝", "⭐", "🏆", "💎", "🌟", "🧺"]

export default function AdminAchievements() {
  const qc = useQueryClient()
  const [showForm, setShowForm] = useState(false)
  const [editId, setEditId] = useState<number | null>(null)
  const [form, setForm] = useState({ code: "", name: "", description: "", icon: "🏆", condition: "manual" })

  const { data: rawAchievements, isLoading , error: loadError, refetch: retryLoad } = useQuery({
    queryKey: ["achievements"],
    queryFn: () => achievementsApi.list(),
  })
  const achievements = Array.isArray(rawAchievements) ? rawAchievements : []

  const createMut = useMutation({
    mutationFn: (data: Partial<Achievement>) => achievementsApi.create(data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["achievements"] })
      toast.success("成就已创建")
      resetForm()
    },
  })

  const updateMut = useMutation({
    mutationFn: ({ id, data }: { id: number; data: Partial<Achievement> }) => achievementsApi.update(id, data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["achievements"] })
      toast.success("成就已更新")
      resetForm()
    },
  })

  const deleteMut = useMutation({
    mutationFn: (id: number) => achievementsApi.delete(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["achievements"] })
      toast.success("成就已删除")
    },
  })

  function resetForm() {
    setForm({ code: "", name: "", description: "", icon: "🏆", condition: "manual" })
    setEditId(null)
    setShowForm(false)
  }

  function startEdit(a: Achievement) {
    setForm({ code: a.code, name: a.name, description: a.description, icon: a.icon, condition: a.condition })
    setEditId(a.id)
    setShowForm(true)
  }

  function handleSubmit() {
    if (!form.code || !form.name || !form.description) {
      toast.error("请填写必填项")
      return
    }
    if (editId) {
      updateMut.mutate({ id: editId, data: form })
    } else {
      createMut.mutate(form)
    }
  }

  if (loadError) return <div><RequestState error={loadError} onRetry={() => { void retryLoad() }} /></div>

  if (isLoading) return <div className="p-8 text-center text-[14px] text-text3">加载中...</div>

  return (
    <div className="mx-auto max-w-[1080px] px-4 py-5 pb-20">
      <div className="mb-4 flex items-center gap-3 px-1">
        <h1 className="text-[26px] font-bold tracking-tight text-text">成就管理</h1>
        <div className="tabular ml-auto text-[12px] text-text3">{achievements.filter((a: Achievement) => a.is_unlocked).length}/{achievements.length} 已解锁</div>
        <Button size="sm" variant={showForm ? "secondary" : "primary"} onClick={() => { resetForm(); setShowForm(!showForm) }}>
          {showForm ? <><X size={15} aria-hidden="true" />取消</> : <><Plus size={15} aria-hidden="true" />添加成就</>}
        </Button>
      </div>

      {showForm && (
        <div className="mb-5 space-y-4 rounded-3xl bg-card p-5 shadow-card">
          <Field label="图标">
            <div className="flex flex-wrap gap-2">
              {emojiOptions.map((e) => (
                <button
                  type="button"
                  key={e}
                  aria-pressed={form.icon === e}
                  onClick={() => setForm((f) => ({ ...f, icon: e }))}
                  className={`pressable flex h-11 w-11 items-center justify-center rounded-2xl text-xl transition-colors ${form.icon === e ? "bg-primary-light shadow-[inset_0_0_0_2px_var(--color-primary)]" : "bg-inset"}`}
                >
                  {e}
                </button>
              ))}
            </div>
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="编码 *" htmlFor="ach-code">
              <input id="ach-code" value={form.code} onChange={(e) => setForm((f) => ({ ...f, code: e.target.value }))} className={inputClass} placeholder="如 first_pick" />
            </Field>
            <Field label="名称 *" htmlFor="ach-name">
              <input id="ach-name" value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} className={inputClass} placeholder="如 初入厨房" />
            </Field>
          </div>
          <Field label="描述 *" htmlFor="ach-desc">
            <input id="ach-desc" value={form.description} onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))} className={inputClass} placeholder="如 第一次点菜" />
          </Field>
          <Field label="条件类型" htmlFor="ach-cond">
            <select id="ach-cond" value={form.condition} onChange={(e) => setForm((f) => ({ ...f, condition: e.target.value }))} className={inputClass}>
              <option value="manual">手动激活</option>
              <option value="auto">自动检测</option>
            </select>
          </Field>
          <Button block onClick={handleSubmit}>
            {editId ? "更新成就" : "创建成就"}
          </Button>
        </div>
      )}

      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        {achievements.map((a: Achievement) => (
          <div key={a.id} className="flex min-w-0 items-center gap-3.5 rounded-3xl bg-card p-4 shadow-card">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-primary-light text-2xl">
              {a.icon}
            </div>
            <div className="min-w-0 flex-1">
              <div className="truncate text-[15px] font-semibold text-text">{a.name}</div>
              <div className="truncate text-[12px] text-text3">{a.description} · {a.code}</div>
              <div className="mt-1.5 flex gap-1.5">
                <Tag tone={a.condition === "auto" ? "primary" : "neutral"}>
                  {a.condition === "auto" ? "自动检测" : "手动"}
                </Tag>
                {a.is_unlocked && <Tag tone="solid">已解锁</Tag>}
              </div>
            </div>
            <div className="flex shrink-0 gap-1.5">
              <Button size="icon-sm" variant="soft" aria-label={`编辑「${a.name}」`} onClick={() => startEdit(a)}><Pencil size={15} aria-hidden="true" /></Button>
              <button
                type="button"
                aria-label={`删除「${a.name}」`}
                onClick={() => { if (confirm(`确定删除「${a.name}」吗？`)) deleteMut.mutate(a.id) }}
                className="pressable flex h-9 w-9 items-center justify-center rounded-full bg-inset text-text3 transition-colors hover:bg-red-light hover:text-red"
              >
                <Trash2 size={15} aria-hidden="true" />
              </button>
            </div>
          </div>
        ))}
        {achievements.length === 0 && (
          <div className="rounded-3xl bg-card py-12 text-center text-[13px] text-text3 shadow-card md:col-span-2">还没有成就，去添加第一个吧</div>
        )}
      </div>
    </div>
  )
}
