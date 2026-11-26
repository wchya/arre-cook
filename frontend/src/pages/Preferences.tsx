import { useEffect, useMemo, useState } from "react"
import { useNavigate } from "react-router-dom"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { errorMessage, meApi, settingsApi } from "@/api"
import { asArray } from "@/lib/utils"
import PageHeader from "@/components/PageHeader"
import TagInput from "@/components/TagInput"
import RequestState from "@/components/RequestState"
import type { Preferences as Prefs } from "@/types"
import toast from "react-hot-toast"
import { Ban, Clock3, Flame, Heart, Minus, NotebookPen, Plus, Salad, ShieldAlert, Target, UsersRound, type LucideIcon } from "lucide-react"
import Button from "@/components/ui/Button"
import Chip from "@/components/ui/Chip"
import { textareaClass } from "@/components/ui/misc"

const SPICE = [
  { v: -1, label: "不限", emoji: "🙂" },
  { v: 0, label: "不吃辣", emoji: "🥛" },
  { v: 1, label: "微辣", emoji: "🌶" },
  { v: 2, label: "中辣", emoji: "🌶🌶" },
  { v: 3, label: "特辣", emoji: "🔥" },
]
const COOK_TIMES = [0, 20, 30, 45, 60]
const GOALS = ["减脂", "增肌", "控糖", "清淡养胃", "快手省事", "宝宝辅食"]
const COMMON_AVOID = ["香菜", "葱", "蒜", "内脏", "羊肉", "鱼", "肥肉", "芹菜", "苦瓜"]
const COMMON_ALLERGY = ["花生", "虾", "蟹", "贝类", "鸡蛋", "牛奶", "大豆", "芝麻", "坚果"]
const DEFAULT_TASTES = ["麻辣", "香辣", "酸辣", "鲜辣", "酸", "甜", "鲜", "清淡", "咸鲜", "蒜香", "酱香"]

const empty: Prefs = { avoid_ingredients: [], allergies: [], favorite_tastes: [], spice_level: -1, household_size: 0, max_cook_time: 0, goals: "", notes: "" }

function Section({ title, icon: Icon, hint, children }: { title: string; icon: LucideIcon; hint?: string; children: React.ReactNode }) {
  return (
    <section className="rounded-3xl bg-card p-5 shadow-card">
      <h2 className={`flex items-center gap-2 text-[16px] font-semibold text-text ${hint ? "mb-1" : "mb-3.5"}`}>
        <Icon size={17} strokeWidth={2.2} className="shrink-0 text-primary" aria-hidden="true" />{title}
      </h2>
      {hint && <p className="mb-3.5 text-[12px] leading-relaxed text-text3">{hint}</p>}
      {children}
    </section>
  )
}

export default function Preferences() {
  const navigate = useNavigate()
  const qc = useQueryClient()
  const { data, isLoading, error, refetch } = useQuery({ queryKey: ["preferences"], queryFn: () => meApi.preferences() })
  const { data: settings } = useQuery({ queryKey: ["settings"], queryFn: () => settingsApi.get() })
  const tasteOptions = useMemo(() => {
    const list = asArray<string>(settings?.tastes).filter((x) => typeof x === "string")
    return list.length > 0 ? list : DEFAULT_TASTES
  }, [settings])

  const [form, setForm] = useState<Prefs>(empty)
  const [dirty, setDirty] = useState(false)
  useEffect(() => {
    if (data && !dirty) {
      // Hydrate the editable form after the server preference query resolves.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setForm({ ...empty, ...data })
      setDirty(false)
    }
  }, [data, dirty])

  const patch = (p: Partial<Prefs>) => {
    setForm((f) => ({ ...f, ...p }))
    setDirty(true)
  }

  const saveMut = useMutation({
    mutationFn: () => meApi.updatePreferences(form),
    onSuccess: (res) => {
      qc.setQueryData(["preferences"], res)
      qc.invalidateQueries({ queryKey: ["profile"] })
      qc.invalidateQueries({ queryKey: ["week-plan"] })
      qc.invalidateQueries({ queryKey: ["pick"] })
      setDirty(false)
      toast.success("已保存，推荐会按新偏好来")
    },
    onError: (err) => toast.error(errorMessage(err, "保存失败")),
  })

  const goalList = form.goals ? form.goals.split(/[,，、\s]+/).filter(Boolean) : []

  return (
    <div className="animate-fadeUp pb-28">
      <PageHeader title="饮食偏好" subtitle="推荐引擎和 AI 助手都会遵守" icon={Salad} onBack={() => navigate(-1)} />
      {error ? <RequestState error={error} onRetry={() => { void refetch() }} /> : isLoading ? (
        <div className="mx-auto max-w-[640px] space-y-4 px-4 pb-4 pt-2">
          {[1, 2, 3].map((i) => <div key={i} className="skeleton h-32 rounded-3xl" />)}
        </div>
      ) : (
        <div className="mx-auto max-w-[640px] space-y-4 px-4 pb-4 pt-2">
          <Section title="过敏原" icon={ShieldAlert} hint="含有这些食材的菜一律不推荐（任何情况下都不会放宽）">
            <TagInput value={form.allergies} onChange={(v) => patch({ allergies: v })} placeholder="如：花生、虾" suggestions={COMMON_ALLERGY} tone="red" />
          </Section>

          <Section title="忌口" icon={Ban} hint="推荐会避开这些食材；没有合适的菜时会提示你调整条件">
            <TagInput value={form.avoid_ingredients} onChange={(v) => patch({ avoid_ingredients: v })} placeholder="如：香菜、内脏" suggestions={COMMON_AVOID} />
          </Section>

          <Section title="能吃多辣" icon={Flame}>
            <div className="grid grid-cols-5 gap-1.5">
              {SPICE.map((s) => (
                <button
                  key={s.v}
                  onClick={() => patch({ spice_level: s.v })}
                  aria-pressed={form.spice_level === s.v}
                  className={`pressable flex flex-col items-center gap-1 rounded-2xl py-3 text-[12px] font-medium transition-colors ${form.spice_level === s.v ? "bg-primary-action text-on-primary" : "bg-inset text-text2 hover:text-text"}`}
                >
                  <span className="text-[16px] leading-none" aria-hidden="true">{s.emoji}</span>
                  {s.label}
                </button>
              ))}
            </div>
          </Section>

          <Section title="喜欢的口味" icon={Heart} hint="会作为口味画像的起点，新用户也能一上来就推得准">
            <div className="flex flex-wrap gap-2">
              {tasteOptions.map((t) => {
                const on = form.favorite_tastes.includes(t)
                return (
                  <Chip key={t} selected={on} onClick={() => patch({ favorite_tastes: on ? form.favorite_tastes.filter((x) => x !== t) : [...form.favorite_tastes, t] })}>{t}</Chip>
                )
              })}
            </div>
          </Section>

          <Section title="一道菜最多花多久" icon={Clock3}>
            <div className="grid grid-cols-5 gap-1.5">
              {COOK_TIMES.map((m) => (
                <button
                  key={m}
                  onClick={() => patch({ max_cook_time: m })}
                  aria-pressed={form.max_cook_time === m}
                  className={`pressable rounded-2xl py-3 text-[12px] font-medium transition-colors ${form.max_cook_time === m ? "bg-primary-action text-on-primary" : "bg-inset text-text2 hover:text-text"}`}
                >
                  {m === 0 ? "不限" : `${m} 分钟`}
                </button>
              ))}
            </div>
          </Section>

          <Section title="几个人吃饭" icon={UsersRound}>
            <div className="flex items-center gap-3">
              <button onClick={() => patch({ household_size: Math.max(0, form.household_size - 1) })} aria-label="减少用餐人数" className="pressable flex h-11 w-11 items-center justify-center rounded-full bg-inset text-text"><Minus size={18} aria-hidden="true" /></button>
              <div className="tabular min-w-[80px] text-center text-[18px] font-bold text-text">{form.household_size === 0 ? "未设置" : `${form.household_size} 人`}</div>
              <button onClick={() => patch({ household_size: Math.min(20, form.household_size + 1) })} aria-label="增加用餐人数" className="pressable flex h-11 w-11 items-center justify-center rounded-full bg-inset text-text"><Plus size={18} aria-hidden="true" /></button>
            </div>
          </Section>

          <Section title="饮食目标" icon={Target}>
            <div className="flex flex-wrap gap-2">
              {GOALS.map((g) => {
                const on = goalList.includes(g)
                return (
                  <Chip key={g} selected={on} onClick={() => patch({ goals: (on ? goalList.filter((x) => x !== g) : [...goalList, g]).join("、") })}>{g}</Chip>
                )
              })}
            </div>
          </Section>

          <Section title="给 AI 的补充说明" icon={NotebookPen} hint="例如：孩子不吃辣、周末喜欢做硬菜、最近在控油">
            <textarea
              aria-label="给 AI 的补充说明"
              value={form.notes}
              maxLength={500}
              onChange={(e) => patch({ notes: e.target.value })}
              rows={3}
              className={`${textareaClass} resize-none`}
            />
          </Section>
        </div>
      )}

      <div className="fixed inset-x-0 bottom-0 z-[120] glass shadow-float px-4 pt-3" style={{ paddingBottom: "calc(12px + env(safe-area-inset-bottom))" }}>
        <div className="mx-auto max-w-[640px]">
          <Button
            size="lg"
            block
            onClick={() => saveMut.mutate()}
            disabled={!dirty || saveMut.isPending || isLoading || Boolean(error)}
          >
            {saveMut.isPending ? "保存中…" : dirty ? "保存偏好" : "已保存"}
          </Button>
        </div>
      </div>
    </div>
  )
}
