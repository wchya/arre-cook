import RequestState from "@/components/RequestState"
import { useState } from "react"
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { quotesApi } from "@/api"
import type { Quote } from "@/types"
import toast from "react-hot-toast"
import { Pencil, Plus, Trash2, X } from "lucide-react"
import Button from "@/components/ui/Button"
import Chip from "@/components/ui/Chip"
import { Field, Tag, textareaClass } from "@/components/ui/misc"

const scenes = [
  { key: "lunch", label: "午餐" },
  { key: "dinner", label: "晚餐" },
  { key: "quick", label: "快手菜" },
  { key: "soup", label: "汤品" },
  { key: "favorite", label: "收藏" },
  { key: "general", label: "通用" },
]

function sceneLabel(s: string) {
  return scenes.find((x) => x.key === s)?.label || s || "通用"
}

export default function AdminQuotes() {
  const qc = useQueryClient()
  const [showForm, setShowForm] = useState(false)
  const [editId, setEditId] = useState<number | null>(null)
  const [form, setForm] = useState({ content: "", scene: "general" })
  const [filterScene, setFilterScene] = useState("")

  const { data: rawQuotes, isLoading , error: loadError, refetch: retryLoad } = useQuery({
    queryKey: ["quotes"],
    queryFn: () => quotesApi.list(),
  })
  const allQuotes = Array.isArray(rawQuotes) ? rawQuotes : []
  const quotes = filterScene ? allQuotes.filter((q: Quote) => q.scene === filterScene) : allQuotes

  const createMut = useMutation({
    mutationFn: (data: { content: string; scene: string }) => quotesApi.create(data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["quotes"] })
      toast.success("语录已创建")
      resetForm()
    },
    onError: () => toast.error("创建失败"),
  })

  const updateMut = useMutation({
    mutationFn: ({ id, data }: { id: number; data: { content: string; scene: string } }) => quotesApi.update(id, data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["quotes"] })
      toast.success("语录已更新")
      resetForm()
    },
    onError: () => toast.error("更新失败"),
  })

  const deleteMut = useMutation({
    mutationFn: (id: number) => quotesApi.delete(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["quotes"] })
      toast.success("语录已删除")
    },
  })

  function resetForm() {
    setForm({ content: "", scene: "general" })
    setEditId(null)
    setShowForm(false)
  }

  function startEdit(q: Quote) {
    setForm({ content: q.content, scene: q.scene || "general" })
    setEditId(q.id)
    setShowForm(true)
  }

  function handleSubmit() {
    if (!form.content.trim()) {
      toast.error("请填写语录内容")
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
      <div className="mb-4 flex items-center justify-between gap-3 px-1">
        <h1 className="text-[26px] font-bold tracking-tight text-text">语录管理</h1>
        <Button size="sm" variant={showForm ? "secondary" : "primary"} onClick={() => { resetForm(); setShowForm(!showForm) }}>
          {showForm ? <><X size={15} aria-hidden="true" />取消</> : <><Plus size={15} aria-hidden="true" />添加语录</>}
        </Button>
      </div>

      {showForm && (
        <div className="mb-5 space-y-4 rounded-3xl bg-card p-5 shadow-card">
          <Field label="语录内容 *" htmlFor="quote-content">
            <textarea
              id="quote-content"
              value={form.content}
              onChange={(e) => setForm((f) => ({ ...f, content: e.target.value }))}
              placeholder="一句温暖的话..."
              rows={3}
              className={textareaClass}
            />
          </Field>
          <Field label="场景">
            <div className="flex flex-wrap gap-2">
              {scenes.map((s) => (
                <Chip key={s.key} selected={form.scene === s.key} onClick={() => setForm((f) => ({ ...f, scene: s.key }))}>
                  {s.label}
                </Chip>
              ))}
            </div>
          </Field>
          <Button block onClick={handleSubmit}>
            {editId ? "更新语录" : "创建语录"}
          </Button>
        </div>
      )}

      <div className="mb-4 flex flex-wrap gap-2">
        <Chip selected={filterScene === ""} onClick={() => setFilterScene("")}>
          全部 <span className="tabular">({allQuotes.length})</span>
        </Chip>
        {scenes.map((s) => {
          const count = allQuotes.filter((q: Quote) => q.scene === s.key).length
          return (
            <Chip key={s.key} selected={filterScene === s.key} onClick={() => setFilterScene(s.key)}>
              {s.label} <span className="tabular">({count})</span>
            </Chip>
          )
        })}
      </div>

      <div className="overflow-hidden rounded-3xl bg-card shadow-card">
        {quotes.map((q: Quote) => (
          <div key={q.id} className="flex min-h-[64px] items-center gap-3 border-b border-border/70 px-4 py-3.5 last:border-0">
            <div className="min-w-0 flex-1">
              <div className="text-[14px] font-medium leading-relaxed text-text">{q.content}</div>
              <div className="mt-1.5 flex gap-1.5">
                <Tag tone="primary">{sceneLabel(q.scene)}</Tag>
                {!q.enabled && <Tag>已禁用</Tag>}
              </div>
            </div>
            <div className="flex shrink-0 gap-1.5">
              <Button size="icon-sm" variant="soft" aria-label="编辑语录" onClick={() => startEdit(q)}><Pencil size={15} aria-hidden="true" /></Button>
              <button type="button" aria-label="删除语录" onClick={() => { if (confirm("确定删除这条语录？")) deleteMut.mutate(q.id) }} className="pressable flex h-9 w-9 items-center justify-center rounded-full bg-inset text-text3 transition-colors hover:bg-red-light hover:text-red"><Trash2 size={15} aria-hidden="true" /></button>
            </div>
          </div>
        ))}
        {quotes.length === 0 && (
          <div className="py-12 text-center text-[13px] text-text3">{filterScene ? "该场景下暂无语录" : "还没有语录，去添加第一条吧"}</div>
        )}
      </div>
    </div>
  )
}
