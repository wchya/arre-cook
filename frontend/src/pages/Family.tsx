import RequestState from "@/components/RequestState"
import { useMemo, useState } from "react"
import { useLocation, useNavigate } from "react-router-dom"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { ArrowRight, BookOpen, Check, ChefHat, ChevronRight, Copy, Crown, Info, LogOut, MailOpen, Plus, Search, Send, ShoppingBasket, Trash2, UsersRound } from "lucide-react"
import toast from "react-hot-toast"
import { dishesApi, errorMessage, familyApi } from "@/api"
import PageHeader from "@/components/PageHeader"
import Button from "@/components/ui/Button"
import EmptyState from "@/components/ui/EmptyState"
import IconTile from "@/components/ui/IconTile"
import { Section, Tag, inputClass } from "@/components/ui/misc"
import { copyText } from "@/lib/clipboard"
import type { Dish } from "@/types"

type Tab = "members" | "plan" | "shopping" | "dishes"
const tabs: { id: Tab; label: string }[] = [
  { id: "members", label: "成员" }, { id: "plan", label: "菜单" },
  { id: "shopping", label: "买菜" }, { id: "dishes", label: "菜谱" },
]
const mealNames: Record<string, string> = { lunch: "午餐", dinner: "晚餐" }

function localDate(offset: number) {
  const date = new Date()
  date.setDate(date.getDate() + offset)
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`
}

export default function Family() {
  const navigate = useNavigate()
  const location = useLocation()
  const qc = useQueryClient()
  const token = new URLSearchParams(location.hash.slice(1)).get("invite") || ""
  const [tab, setTab] = useState<Tab>("members")
  const [busy, setBusy] = useState(false)
  const [name, setName] = useState("")
  const [email, setEmail] = useState("")
  const [inviteLink, setInviteLink] = useState("")
  const [itemName, setItemName] = useState("")
  const [amount, setAmount] = useState("")
  const [search, setSearch] = useState("")
  const { data, isLoading , error: loadError, refetch: retryLoad } = useQuery({ queryKey: ["family"], queryFn: familyApi.get })
  const hasFamily = !!data?.family
  const isOwner = data?.role === "owner"
  const { data: plan = [], error: planError, isLoading: planLoading, refetch: retryPlan } = useQuery({ queryKey: ["family-plan"], queryFn: () => familyApi.plan(), enabled: hasFamily })
  const { data: shopping = [], error: shoppingError, isLoading: shoppingLoading, refetch: retryShopping } = useQuery({ queryKey: ["family-shopping"], queryFn: familyApi.shopping, enabled: hasFamily })
  const { data: shared, error: sharedError, isLoading: sharedLoading, refetch: retryShared } = useQuery({ queryKey: ["family-dishes"], queryFn: () => dishesApi.list({ scope: "family", pageSize: "100" }), enabled: hasFamily })
  const { data: privateDishes, error: privateError, isLoading: privateLoading, refetch: retryPrivate } = useQuery({ queryKey: ["my-dishes-family"], queryFn: () => dishesApi.list({ scope: "private", pageSize: "100" }), enabled: hasFamily && tab === "dishes" })
  const { data: publicDishes, error: publicError, isLoading: publicLoading, refetch: retryPublic } = useQuery({ queryKey: ["public-dishes-family", search], queryFn: () => dishesApi.list({ scope: "public", search, pageSize: "100" }), enabled: hasFamily && tab === "plan" })
  const choices = useMemo(() => [...(shared?.items || []), ...(publicDishes?.items || [])], [shared, publicDishes])
  const dates = useMemo(() => Array.from({ length: 7 }, (_, i) => localDate(i)), [])

  async function run(action: () => Promise<unknown>, message: string): Promise<boolean> {
    if (busy) return false
    setBusy(true)
    try {
      await action()
      await Promise.all(["family", "family-plan", "family-shopping", "family-dishes", "my-dishes-family", "public-dishes-family", "dishes"].map((key) => qc.invalidateQueries({ queryKey: [key] })))
      toast.success(message)
      return true
    } catch (err) {
      toast.error(errorMessage(err))
      return false
    } finally {
      setBusy(false)
    }
  }

  async function join() {
    if (await run(() => familyApi.join(token), "已加入家庭")) navigate("/family", { replace: true })
  }

  async function invite() {
    if (!email.trim() || busy) return
    setBusy(true)
    try {
      const res = await familyApi.invite(email.trim())
      setInviteLink(res.link)
      setEmail("")
      await qc.invalidateQueries({ queryKey: ["family"] })
      toast.success(res.sent ? "邀请邮件已发送" : "邀请已创建，请复制链接发给对方")
    } catch (err) {
      toast.error(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  if (loadError) return <div><PageHeader title="我的家庭" onBack={() => navigate(-1)} /><RequestState error={loadError} onRetry={() => { void retryLoad() }} /></div>

  return (
    <div className="min-h-dvh pb-12 text-text">
      <PageHeader title="我的家庭" subtitle={data?.family?.name || "一起安排每一餐"} icon={UsersRound} onBack={() => navigate(-1)} />
      <main className="mx-auto max-w-[640px] px-4 pt-2">
        {isLoading ? <div className="skeleton h-40 rounded-3xl" /> : !hasFamily ? (
          <div className="space-y-4">
            {token && <section className="rounded-3xl bg-card p-5 shadow-card">
              <div className="mb-4 flex items-start gap-3">
                <IconTile icon={MailOpen} />
                <div className="min-w-0">
                  <h2 className="text-[17px] font-bold">收到家庭邀请</h2>
                  <p className="mt-1 text-[13px] leading-6 text-text2">使用受邀邮箱登录后，即可加入并共享菜单与买菜清单。</p>
                </div>
              </div>
              <Button block size="lg" disabled={busy} onClick={() => void join()}>接受邀请 <ArrowRight size={16} /></Button>
            </section>}
            <section className="rounded-3xl bg-card p-5 shadow-card">
              <div className="mb-4 flex items-center gap-3">
                <IconTile icon={UsersRound} />
                <h2 className="text-[17px] font-bold">创建家庭</h2>
              </div>
              <div className="flex gap-2">
                <input value={name} onChange={(e) => setName(e.target.value)} maxLength={30} placeholder="家庭名称" aria-label="家庭名称" className={`${inputClass} min-w-0 flex-1`} />
                <Button size="lg" className="h-12" disabled={!name.trim() || busy} onClick={() => void run(() => familyApi.create(name.trim()), "家庭已创建")}>创建</Button>
              </div>
            </section>
            {!token && <p className="px-1 text-[13px] leading-6 text-text3">已有家庭？请通过家庭创建者发送的邀请链接加入。</p>}
          </div>
        ) : (
          <>
            {token && <p className="mb-4 flex items-start gap-2 rounded-2xl bg-primary-light p-3.5 text-[13px] leading-6 text-text2"><Info size={16} className="mt-1 shrink-0 text-primary" aria-hidden="true" />你已加入家庭。需要加入其他家庭时，请先退出当前家庭。</p>}
            <div className="mb-6 grid grid-cols-4 gap-1 rounded-2xl bg-inset p-1" role="tablist" aria-label="家庭功能">
              {tabs.map((item) => <button key={item.id} role="tab" aria-selected={tab === item.id} onClick={() => setTab(item.id)} className={`h-10 rounded-xl text-[13px] transition-all duration-200 ${tab === item.id ? "bg-card font-semibold text-text shadow-card" : "font-medium text-text2 hover:text-text"}`}>{item.label}</button>)}
            </div>

            {tab === "members" && <div className="space-y-6">
              {isOwner && <form onSubmit={(e) => { e.preventDefault(); const nextName = String(new FormData(e.currentTarget).get("name") || "").trim(); if (nextName && nextName !== data?.family?.name) void run(() => familyApi.rename(nextName), "家庭名称已更新") }} className="rounded-3xl bg-card p-4 shadow-card"><label className="block px-0.5 text-[13px] font-semibold text-text">家庭名称<div className="mt-2 flex gap-2"><input key={data?.family?.id} name="name" defaultValue={data?.family?.name} maxLength={30} className={`${inputClass} min-w-0 flex-1`} /><Button type="submit" variant="secondary" size="lg" className="h-12" disabled={busy}>保存</Button></div></label></form>}
              <Section title="家庭成员" className="mb-0" action={<span className="tabular text-[12px] text-text3">{data?.members.length || 0}/12</span>}>
                <div className="rounded-3xl bg-card px-4 shadow-card">
                  <div className="divide-y divide-border/70">
                    {data?.members.map((member) => <div key={member.user_id} className="flex min-h-[64px] items-center gap-3 py-2.5">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary-light text-[15px] font-semibold text-primary">{member.nickname.slice(0, 1)}</div>
                      <div className="min-w-0 flex-1"><div className="flex items-center gap-1.5 truncate text-[15px] font-semibold">{member.nickname} {member.role === "owner" && <Tag tone="primary" icon={<Crown size={11} aria-hidden="true" />}>创建者</Tag>}</div><div className="truncate text-[12px] text-text3">{member.email}</div></div>
                      {isOwner && member.role !== "owner" && <Button variant="ghost" size="icon" title="移除成员" aria-label={`移除${member.nickname}`} onClick={() => confirm(`移除 ${member.nickname}？`) && void run(() => familyApi.kick(member.user_id), "成员已移除")} className="text-text3 hover:text-red"><Trash2 size={17} /></Button>}
                    </div>)}
                  </div>
                </div>
              </Section>
              {isOwner && <Section title="邀请成员" className="mb-0">
                <div className="rounded-3xl bg-card p-4 shadow-card">
                  <div className="flex gap-2"><input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="对方的邮箱" aria-label="对方的邮箱" className={`${inputClass} min-w-0 flex-1`} /><Button size="lg" className="h-12" disabled={!email.trim() || busy} onClick={() => void invite()}><Send size={15} aria-hidden="true" />邀请</Button></div>
                  {inviteLink && <Button variant="secondary" size="sm" className="mt-3" onClick={() => void copyText(inviteLink, "邀请链接已复制")}><Copy size={15} />复制邀请链接</Button>}
                  {(data?.invitations.length || 0) > 0 && <div className="mt-4 rounded-2xl bg-inset/60 px-3 py-2"><div className="py-1 text-[12px] font-semibold text-text3">待接受邀请</div><div className="divide-y divide-border/70">{data?.invitations.map((invite) => <div key={invite.id} className="flex min-h-11 items-center justify-between gap-2 text-[14px]"><span className="truncate">{invite.email}</span><Button variant="ghost" size="sm" onClick={() => void run(() => familyApi.revoke(invite.id), "邀请已撤销")} className="text-red hover:text-red">撤销</Button></div>)}</div></div>}
                </div>
              </Section>}
              <section className="rounded-3xl bg-card p-4 shadow-card">
                {isOwner ? <div className="space-y-4">
                  {data?.members.filter((m) => m.role !== "owner").length ? <label className="block px-0.5 text-[13px] font-semibold text-text">转让创建者身份<select defaultValue="" onChange={(e) => { const id = Number(e.target.value); if (id && confirm("确定转让家庭创建者身份？")) void run(() => familyApi.transfer(id), "已转让") }} className={`${inputClass} mt-2 font-normal`}><option value="">选择成员</option>{data?.members.filter((m) => m.role !== "owner").map((m) => <option key={m.user_id} value={m.user_id}>{m.nickname}</option>)}</select></label> : null}
                  <Button variant="danger" block onClick={() => confirm("解散后家庭菜单和买菜清单将删除，家庭菜谱也会移除。确定解散？") && void run(familyApi.remove, "家庭已解散")}>解散家庭</Button>
                </div> : <Button variant="danger" block onClick={() => confirm("确定退出家庭？") && void run(familyApi.leave, "已退出家庭")}><LogOut size={16} aria-hidden="true" />退出家庭</Button>}
              </section>
            </div>}

            {tab === "plan" && (planError || sharedError || publicError || planLoading || sharedLoading || publicLoading ? <RequestState error={planError || sharedError || publicError} onRetry={() => { void retryPlan(); void retryShared(); void retryPublic() }} /> : <div className="space-y-4">
              <p className="px-1 text-[13px] leading-6 text-text3">每个餐次由家庭成员共同安排。菜谱选择仅包含公共菜谱和家庭菜谱。</p>
              <div className="relative"><Search size={17} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-text3" aria-hidden="true" /><input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="搜索公共菜谱" aria-label="搜索公共菜谱" className={`${inputClass} !pl-11`} /></div>
              <div className="space-y-3">{dates.map((date) => <div key={date} className="rounded-3xl bg-card p-4 shadow-card"><div className="mb-3 flex items-center gap-2 text-[15px] font-semibold"><span className="tabular">{date.slice(5)}</span>{date === localDate(0) && <Tag tone="solid">今天</Tag>}</div><div className="grid grid-cols-1 gap-2 sm:grid-cols-2">{["lunch", "dinner"].map((meal) => {
                const selected = plan.find((p) => p.meal_date === date && p.meal_type === meal)?.dish.id || 0
                return <label key={meal} className="flex items-center gap-3 text-[14px]"><span className="w-9 shrink-0 text-[13px] font-medium text-text3">{mealNames[meal]}</span><select value={selected} disabled={busy} onChange={(e) => void run(() => familyApi.setPlan(date, meal, Number(e.target.value)), "家庭菜单已更新")} className={`${inputClass} h-11 min-w-0 flex-1 px-3 text-[14px]`}><option value={0}>暂未安排</option>{selected && !choices.some((d) => d.id === selected) && <option value={selected}>{plan.find((p) => p.dish.id === selected)?.dish.name}</option>}{choices.map((dish) => <option key={dish.id} value={dish.id}>{dish.name}</option>)}</select></label>
              })}</div></div>)}</div>
            </div>)}

            {tab === "shopping" && (shoppingError || shoppingLoading ? <RequestState error={shoppingError} onRetry={() => { void retryShopping() }} /> : <div className="space-y-4">
              <form onSubmit={(e) => { e.preventDefault(); if (itemName.trim()) void run(async () => { await familyApi.addShopping(itemName.trim(), amount.trim()); setItemName(""); setAmount("") }, "已加入买菜清单") }} className="flex gap-2 rounded-3xl bg-card p-3 shadow-card"><input value={itemName} onChange={(e) => setItemName(e.target.value)} placeholder="食材" aria-label="食材" className={`${inputClass} min-w-0 flex-1`} /><input value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="数量" aria-label="数量" className={`${inputClass} !w-20 shrink-0 px-3`} /><Button type="submit" size="icon" className="h-12 w-12" disabled={!itemName.trim() || busy} aria-label="添加食材" title="添加食材"><Plus size={20} /></Button></form>
              {shopping.length === 0 ? <div className="rounded-3xl bg-card shadow-card"><EmptyState icon={ShoppingBasket} compact title="买菜清单还没有食材" /></div> : <ul className="divide-y divide-border/70 rounded-3xl bg-card px-4 shadow-card">{shopping.map((item) => <li key={item.id} className="flex min-h-[60px] items-center gap-2"><button onClick={() => void run(() => familyApi.checkShopping(item.id, !item.checked), "已更新")} aria-label={item.checked ? "标记未购买" : "标记已购买"} aria-pressed={item.checked} className="pressable -ml-1.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-full"><span className={`flex h-6 w-6 items-center justify-center rounded-full transition-colors ${item.checked ? "bg-primary-action text-on-primary" : "shadow-[inset_0_0_0_1.5px_var(--color-border2)]"}`}>{item.checked && <Check size={14} strokeWidth={3} />}</span></button><div className={`min-w-0 flex-1 truncate text-[15px] ${item.checked ? "text-text3 line-through" : "text-text"}`}>{item.name} <span className="text-[13px] text-text3">{item.amount}</span></div><Button variant="ghost" size="icon" onClick={() => void run(() => familyApi.deleteShopping(item.id), "已删除")} title="删除" aria-label={`删除${item.name}`} className="text-text3 hover:text-red"><Trash2 size={17} /></Button></li>)}</ul>}
            </div>)}

            {tab === "dishes" && (sharedError || privateError || sharedLoading || privateLoading ? <RequestState error={sharedError || privateError} onRetry={() => { void retryShared(); void retryPrivate() }} /> : <div>
              <Section title="家庭菜谱">{!shared?.items.length ? <div className="rounded-3xl bg-card shadow-card"><EmptyState icon={BookOpen} compact title="还没有共享的菜谱" /></div> : <div className="divide-y divide-border/70 rounded-3xl bg-card px-4 shadow-card">{shared.items.map((dish) => <DishRow key={dish.id} dish={dish} onOpen={() => navigate(`/dishes/${dish.id}`)} action={<Button variant="secondary" size="sm" disabled={busy} onClick={() => void run(() => familyApi.importIngredients(dish.id), "食材已加入家庭买菜清单")} className="h-8 px-3 text-[12px]">加入买菜清单</Button>} />)}</div>}</Section>
              <Section title="分享我的私房菜" action={<Button variant="ghost" size="sm" onClick={() => navigate("/dishes/new")} className="text-primary"><Plus size={16} />新建私房菜</Button>}>{privateDishes?.items.length ? <div className="divide-y divide-border/70 rounded-3xl bg-card px-4 shadow-card">{privateDishes.items.map((dish) => <DishRow key={dish.id} dish={dish} onOpen={() => navigate(`/dishes/${dish.id}`)} action={<Button variant="secondary" size="sm" disabled={busy} onClick={() => void run(() => familyApi.shareDish(dish.id), "已复制到家庭菜谱")} className="h-8 px-3 text-[12px]">分享到家庭</Button>} />)}</div> : <div className="rounded-3xl bg-card shadow-card"><EmptyState icon={ChefHat} compact title="先创建私房菜，再分享给家庭。" /></div>}</Section>
            </div>)}
          </>
        )}
      </main>
    </div>
  )
}

function DishRow({ dish, onOpen, action }: { dish: Dish; onOpen: () => void; action?: React.ReactNode }) {
  return <div className="flex min-h-[60px] items-center gap-2 py-2"><button onClick={onOpen} className="min-w-0 flex-1 truncate text-left text-[15px] font-medium text-text">{dish.name}</button>{action}<button onClick={onOpen} aria-label={`查看${dish.name}`} className="pressable -mr-2 flex h-10 w-8 items-center justify-center text-text4 hover:text-text2"><ChevronRight size={18} /></button></div>
}
