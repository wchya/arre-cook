import { useState } from "react"
import { useNavigate } from "react-router-dom"
import { useMutation } from "@tanstack/react-query"
import { Download, KeyRound, LogOut, ShieldCheck, Trash2 } from "lucide-react"
import toast from "react-hot-toast"
import { errorMessage, meApi } from "@/api"
import PageHeader from "@/components/PageHeader"
import { getSessionEpoch, isCurrentSession } from "@/api/client"
import { useAuthStore } from "@/store/useAuthStore"

export default function Account() {
  const navigate = useNavigate()
  const user = useAuthStore((state) => state.user)
  const setSession = useAuthStore((state) => state.setSession)
  const logout = useAuthStore((state) => state.logout)
  const [oldPassword, setOldPassword] = useState("")
  const [newPassword, setNewPassword] = useState("")
  const [confirmPassword, setConfirmPassword] = useState("")
  const [deleteConfirm, setDeleteConfirm] = useState("")
  const [exporting, setExporting] = useState(false)
  const passwordMutation = useMutation({
    mutationFn: async () => {
      const epoch = getSessionEpoch()
      const result = await meApi.changePassword({ old_password: oldPassword, new_password: newPassword })
      return { result, epoch }
    },
    onSuccess: ({ result, epoch }) => {
      if (!isCurrentSession(epoch)) return
      setSession(result.token, result.user)
      setOldPassword("")
      setNewPassword("")
      setConfirmPassword("")
      toast.success("密码已更新")
    },
    onError: (error) => toast.error(errorMessage(error, "密码更新失败")),
  })
  const logoutAllMutation = useMutation({
    mutationFn: async () => { const epoch = getSessionEpoch(); await meApi.logoutAll(); return epoch },
    onSuccess: (epoch) => {
      if (!isCurrentSession(epoch)) return
      void logout()
      navigate("/login", { replace: true })
    },
    onError: (error) => toast.error(errorMessage(error, "退出其他设备失败")),
  })
  const deleteMutation = useMutation({
    mutationFn: async () => { const epoch = getSessionEpoch(); await meApi.remove(deleteConfirm); return epoch },
    onSuccess: async (epoch) => {
      if (!isCurrentSession(epoch)) return
      await logout()
      navigate("/login", { replace: true })
    },
    onError: (error) => toast.error(errorMessage(error, "注销失败")),
  })

  async function exportData() {
    if (exporting) return
    setExporting(true)
    try {
      const data = await meApi.export()
      const file = new Blob([JSON.stringify(data, null, 2)], { type: "application/json;charset=utf-8" })
      const url = URL.createObjectURL(file)
      const anchor = document.createElement("a")
      anchor.href = url
      anchor.download = `arre-cook-data-${new Date().toISOString().slice(0, 10)}.json`
      anchor.click()
      window.setTimeout(() => URL.revokeObjectURL(url), 1000)
    } catch (error) {
      toast.error(errorMessage(error, "导出失败"))
    } finally {
      setExporting(false)
    }
  }

  const passwordValid = newPassword.length >= 8 && newPassword === confirmPassword
  return (
    <div className="min-h-dvh pb-10">
      <PageHeader title="账号与安全" subtitle="登录方式、数据导出与账号管理" icon={ShieldCheck} onBack={() => navigate(-1)} />
      <main className="mx-auto max-w-[640px] space-y-4 px-4 pb-6 pt-2">
        <section className="flex items-center gap-4 rounded-3xl bg-card p-5 shadow-card" aria-label="个人信息">
          {user?.avatar ? <img src={user.avatar} alt="当前头像" className="h-16 w-16 shrink-0 rounded-[20px] object-cover" /> : <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-[20px] bg-primary-action text-2xl font-bold text-on-primary">{(user?.nickname || "我").slice(0, 1)}</span>}
          <div className="min-w-0"><h2 className="truncate text-[19px] font-bold tracking-tight text-text">{user?.nickname || "未命名"}</h2><p className="mt-0.5 truncate text-[13px] text-text2">{user?.email || user?.username || "微信用户"}</p><p className="mt-1 text-[12px] text-text3">{user?.wechat_bound ? "已绑定微信" : ""}{user?.wechat_bound && user?.has_password ? " · " : ""}{user?.has_password ? "已设置密码" : ""}</p></div>
        </section>
        <section className="rounded-3xl bg-card p-5 shadow-card">
          <h2 className="text-[16px] font-semibold text-text">登录邮箱</h2>
          <p className="mt-1 break-all text-[14px] text-text2">{user?.email || "未绑定邮箱"}</p>
          <p className="mt-2 text-[12px] leading-5 text-text3">验证码登录始终可用。设置密码后，也可以用邮箱和密码登录。</p>
        </section>

        <section className="rounded-3xl bg-card p-5 shadow-card">
          <h2 className="flex items-center gap-2 text-[16px] font-semibold text-text"><KeyRound size={16} />{user?.has_password ? "修改密码" : "设置密码"}</h2>
          {user?.has_password && <label className="mt-4 block text-[13px] font-semibold text-text">当前密码<input type="password" autoComplete="current-password" value={oldPassword} onChange={(event) => setOldPassword(event.target.value)} className="mt-1.5 h-12 w-full rounded-2xl bg-inset px-4 text-[15px] font-normal text-text outline-none transition-shadow focus:bg-card focus:shadow-[inset_0_0_0_1.5px_var(--color-primary)]" /></label>}
          <label className="mt-4 block text-[13px] font-semibold text-text">新密码<input type="password" autoComplete="new-password" minLength={8} value={newPassword} onChange={(event) => setNewPassword(event.target.value)} className="mt-1.5 h-12 w-full rounded-2xl bg-inset px-4 text-[15px] font-normal text-text outline-none transition-shadow focus:bg-card focus:shadow-[inset_0_0_0_1.5px_var(--color-primary)]" /></label>
          <label className="mt-3 block text-[13px] font-semibold text-text">确认新密码<input type="password" autoComplete="new-password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} className="mt-1.5 h-12 w-full rounded-2xl bg-inset px-4 text-[15px] font-normal text-text outline-none transition-shadow focus:bg-card focus:shadow-[inset_0_0_0_1.5px_var(--color-primary)]" /></label>
          {confirmPassword && newPassword !== confirmPassword && <p role="alert" className="mt-2 text-[12px] text-red">两次输入的密码不一致</p>}
          <button onClick={() => passwordMutation.mutate()} disabled={!passwordValid || passwordMutation.isPending || (Boolean(user?.has_password) && !oldPassword)} className="pressable mt-5 inline-flex h-11 items-center justify-center rounded-full bg-primary-action px-5 text-[14px] font-semibold text-on-primary disabled:pointer-events-none disabled:opacity-50">{passwordMutation.isPending ? "保存中…" : "保存密码"}</button>
        </section>

        <section className="rounded-3xl bg-card p-5 shadow-card">
          <h2 className="text-[16px] font-semibold text-text">个人数据</h2>
          <p className="mt-1 text-[12px] leading-5 text-text3">导出包含用餐记录、私房菜、偏好、AI 对话和建议。</p>
          <button onClick={() => void exportData()} disabled={exporting} className="pressable mt-4 inline-flex h-11 items-center gap-2 rounded-full bg-inset px-5 text-[14px] font-semibold text-text disabled:pointer-events-none disabled:opacity-50"><Download size={15} />{exporting ? "正在导出…" : "导出我的数据"}</button>
        </section>

        <section className="rounded-3xl bg-card p-5 shadow-card">
          <h2 className="text-[16px] font-semibold text-text">登录设备</h2>
          <p className="mt-1 text-[12px] leading-5 text-text3">让其他设备上的登录与 AI 连接令牌失效；当前设备也会退出。修改密码同样会撤销 AI 连接令牌。</p>
          <button onClick={() => { if (confirm("退出所有设备？你需要重新登录，AI 连接也需要重新创建令牌。")) logoutAllMutation.mutate() }} disabled={logoutAllMutation.isPending} className="pressable mt-4 inline-flex h-11 items-center gap-2 rounded-full bg-inset px-5 text-[14px] font-semibold text-text disabled:pointer-events-none disabled:opacity-50"><LogOut size={15} />退出所有设备</button>
        </section>

        <section className="rounded-3xl bg-card p-5 shadow-card">
          <h2 className="flex items-center gap-2 text-[16px] font-semibold text-red"><Trash2 size={15} />注销账号</h2>
          <p className="mt-1 text-[12px] leading-5 text-text3">账号和个人数据会被永久删除，公共菜谱不会删除。此操作无法撤销。</p>
          <label className="mt-3 block text-[13px] font-semibold text-text">输入“注销”确认<input value={deleteConfirm} onChange={(event) => setDeleteConfirm(event.target.value)} className="mt-1.5 h-12 w-full rounded-2xl bg-inset px-4 text-[15px] font-normal text-text outline-none transition-shadow focus:bg-card focus:shadow-[inset_0_0_0_1.5px_var(--color-red)]" /></label>
          <button onClick={() => deleteMutation.mutate()} disabled={deleteConfirm.trim() !== "注销" || deleteMutation.isPending} className="pressable mt-4 inline-flex h-11 items-center justify-center rounded-full bg-red px-5 text-[14px] font-semibold text-white disabled:pointer-events-none disabled:opacity-40">{deleteMutation.isPending ? "正在注销…" : "永久注销账号"}</button>
        </section>
      </main>
    </div>
  )
}
