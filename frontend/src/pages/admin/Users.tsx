import RequestState from "@/components/RequestState"
import { useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { Search, Shield, UserRound, UserX } from "lucide-react"
import toast from "react-hot-toast"
import { adminApi, errorMessage } from "@/api"
import { useAuthStore } from "@/store/useAuthStore"
import Button from "@/components/ui/Button"
import { Tag, inputClass } from "@/components/ui/misc"

export default function AdminUsers() {
  const queryClient = useQueryClient()
  const currentUser = useAuthStore((state) => state.user)
  const [input, setInput] = useState("")
  const [search, setSearch] = useState("")
  const [page, setPage] = useState(1)
  const { data, isLoading, isError , error: loadError, refetch: retryLoad } = useQuery({ queryKey: ["admin-users", search, page], queryFn: () => adminApi.users({ search, page: String(page), page_size: "20" }) })
  const updateMutation = useMutation({
    mutationFn: ({ id, disabled }: { id: number; disabled: boolean }) => adminApi.updateUser(id, { disabled }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["admin-users"] })
      toast.success("账号状态已更新")
    },
    onError: (error) => toast.error(errorMessage(error, "更新失败")),
  })

  if (loadError) return <div><RequestState error={loadError} onRetry={() => { void retryLoad() }} /></div>

  return (
    <main className="mx-auto max-w-[1080px] px-4 py-5 pb-20">
      <div className="mb-4 px-1">
        <h1 className="text-[26px] font-bold tracking-tight text-text">用户</h1>
        <p className="mt-0.5 text-[12px] text-text3">管理账号状态与使用情况</p>
      </div>
      <form onSubmit={(event) => { event.preventDefault(); setPage(1); setSearch(input.trim()) }} className="mb-4 flex gap-2">
        <label className="relative min-w-0 flex-1"><Search size={16} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-text3" aria-hidden="true" /><input value={input} onChange={(event) => setInput(event.target.value)} placeholder="按邮箱、昵称或用户名搜索" aria-label="搜索用户" className={`${inputClass} !pl-11`} /></label>
        <Button type="submit" className="h-12 px-5">搜索</Button>
      </form>
        <div className="tabular mb-2 flex items-center justify-between px-1 text-[12px] text-text3"><span>共 {data?.total ?? 0} 个账号</span><span>每页 20 个</span></div>
        {isLoading ? <div className="h-32 animate-pulse rounded-3xl bg-card shadow-card" /> : isError ? <div role="alert" className="rounded-3xl bg-card p-5 text-[14px] text-text2 shadow-card">用户列表加载失败，请稍后重试。</div> : (
          <div className="overflow-hidden rounded-3xl bg-card shadow-card">
            <div className="hidden grid-cols-[minmax(0,1fr)_110px_100px_130px] gap-4 border-b border-border/70 bg-inset/60 px-5 py-3 text-[12px] font-semibold text-text3 md:grid"><span>账号</span><span>角色</span><span>用餐记录</span><span>状态</span></div>
            {data?.items.map((user) => <article key={user.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center min-h-[64px] gap-x-3 gap-y-1 border-b border-border/70 px-4 py-3 last:border-0 md:px-5 md:grid-cols-[minmax(0,1fr)_110px_100px_130px] md:gap-4">
              <div className="min-w-0">
                <div className="flex min-w-0 items-center gap-2"><span className="truncate text-[15px] font-semibold text-text">{user.nickname || user.username || "未命名用户"}</span>{user.id === currentUser?.id && <Tag tone="primary" className="shrink-0">当前账号</Tag>}</div>
                <div className="truncate text-[12px] text-text3">{user.email || user.username}</div>
                <div className="tabular mt-1 text-[12px] text-text3 md:hidden">{user.role === "admin" ? "管理员" : "用户"} · {user.record_count} 条记录</div>
              </div>
              <span className="hidden items-center gap-1.5 text-[13px] text-text2 md:flex">{user.role === "admin" ? <><Shield size={13} />管理员</> : <><UserRound size={13} />用户</>}</span>
              <span className="tabular hidden text-[13px] text-text2 md:inline">{user.record_count}</span>
              <button onClick={() => { const disabled = !user.disabled; if (confirm(`${disabled ? "停用" : "启用"} ${user.nickname || user.email || "此账号"}？`)) updateMutation.mutate({ id: user.id, disabled }) }} disabled={user.id === currentUser?.id || updateMutation.isPending} className={`pressable flex h-9 items-center justify-center gap-1.5 rounded-full px-3 text-[12px] font-semibold disabled:opacity-40 ${user.disabled ? "bg-red-light text-red" : "bg-inset text-text2 hover:text-text"}`}>
                <UserX size={14} aria-hidden="true" />{user.disabled ? "已停用 · 启用" : "正常 · 停用"}
              </button>
            </article>)}
            {data?.items.length === 0 && <div className="px-4 py-12 text-center text-[13px] text-text3">没有匹配的账号</div>}
          </div>
        )}
        <div className="mt-4 flex items-center justify-between">
          <button onClick={() => setPage((value) => Math.max(1, value - 1))} disabled={page <= 1} className="pressable h-9 rounded-full bg-card px-4 text-[13px] font-medium text-text2 shadow-card disabled:opacity-40">上一页</button>
          <span className="tabular text-[12px] text-text3">第 {page} / {Math.max(1, Math.ceil((data?.total ?? 0) / 20))} 页</span>
          <button onClick={() => setPage((value) => value + 1)} disabled={page * 20 >= (data?.total ?? 0)} className="pressable h-9 rounded-full bg-card px-4 text-[13px] font-medium text-text2 shadow-card disabled:opacity-40">下一页</button>
        </div>
    </main>
  )
}
