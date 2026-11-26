import { useRef, useState } from "react"
import { useNavigate } from "react-router-dom"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { achievementsApi, errorMessage, getUploadErrorMessage, meApi, notificationsApi, settingsApi, statsApi, suggestionsApi, uploadApi } from "@/api"
import { useAuthStore } from "@/store/useAuthStore"
import { useAppInfoStore } from "@/store/useAppInfoStore"
import { asString } from "@/lib/utils"
import AnimatedBottomSheet from "@/components/AnimatedBottomSheet"
import ThemePicker from "@/components/ThemePicker"
import Button from "@/components/ui/Button"
import { ListGroup, ListRow } from "@/components/ui/List"
import { SheetHeader, Switch, Tag, inputClass } from "@/components/ui/misc"
import toast from "react-hot-toast"
import {
  Bell, Camera, ChevronRight, Heart, ChefHat, Plus, Volume2, Repeat2, Images, Inbox, LayoutDashboard, LogOut, NotebookPen, Plug, Salad, Shield,
  ShoppingBasket, Sparkles, Trophy, UserRound, UsersRound, Activity, LoaderCircle, Info,
} from "lucide-react"

export default function Me() {
  const navigate = useNavigate()
  const qc = useQueryClient()
  const user = useAuthStore((s) => s.user)
  const setUser = useAuthStore((s) => s.setUser)
  const logout = useAuthStore((s) => s.logout)
  const appName = useAppInfoStore((s) => s.appName)
  const fileRef = useRef<HTMLInputElement>(null)
  const [editingName, setEditingName] = useState(false)
  const [nickname, setNickname] = useState("")
  const [repeatSheet, setRepeatSheet] = useState(false)
  const [uploadingAvatar, setUploadingAvatar] = useState(false)

  const { data: stats } = useQuery({ queryKey: ["stats"], queryFn: () => statsApi.get() })
  const { data: pending = [] } = useQuery({ queryKey: ["suggestions", "pending"], queryFn: () => suggestionsApi.list("pending") })
  const { data: notifications } = useQuery({ queryKey: ["notifications", "preview"], queryFn: () => notificationsApi.list({ pageSize: 1 }) })
  const { data: achievements = [] } = useQuery({ queryKey: ["achievements"], queryFn: () => achievementsApi.list() })
  const { data: settings } = useQuery({ queryKey: ["settings"], queryFn: () => settingsApi.get() })

  const settingsMut = useMutation({
    mutationFn: (s: Record<string, string>) => settingsApi.update(s),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["settings"] })
      qc.invalidateQueries({ queryKey: ["week-plan"] })
    },
    onError: (err) => toast.error(errorMessage(err)),
  })

  const profileMut = useMutation({
    mutationFn: (data: { nickname?: string; avatar?: string }) => meApi.update(data),
    onSuccess: (u) => {
      if (useAuthStore.getState().user?.id !== u.id) return
      setUser(u)
      toast.success("已更新")
      setEditingName(false)
    },
    onError: (err) => toast.error(errorMessage(err)),
  })

  async function onAvatar(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ""
    if (!file || uploadingAvatar || profileMut.isPending) return
    const accountId = user?.id
    setUploadingAvatar(true)
    try {
      const res = await uploadApi.image(file)
      if (useAuthStore.getState().user?.id !== accountId) return
      profileMut.mutate({ avatar: res.data.data.url })
    } catch (err) {
      toast.error(getUploadErrorMessage(err))
    } finally {
      setUploadingAvatar(false)
    }
  }

  if (!user) return null
  const unlocked = achievements.filter((a) => a.is_unlocked).length
  const voiceOn = asString(settings?.voice_enabled, "1") !== "0"
  const repeatDays = asString(settings?.repeat_days, "3")

  const statTiles = [
    { label: "记录", value: stats?.total_records ?? "-" },
    { label: "连续天数", value: stats?.current_streak ?? "-" },
    { label: "吃过的菜", value: stats?.distinct_dishes ?? "-" },
    { label: "收藏", value: stats?.favorite_count ?? "-" },
  ]

  return (
    <div className="animate-fadeUp">
      <div className="mx-auto max-w-[640px] px-4" style={{ paddingTop: "calc(16px + env(safe-area-inset-top))" }}>
        <section className="relative mb-6 overflow-hidden rounded-3xl bg-card p-5 shadow-card" aria-label="个人资料">
          <div className="pointer-events-none absolute -right-16 -top-20 h-48 w-48 rounded-full bg-primary-light blur-2xl" aria-hidden="true" />
          <div className="relative flex items-center gap-4">
            <button type="button" onClick={() => fileRef.current?.click()} disabled={uploadingAvatar || profileMut.isPending} className="pressable relative block shrink-0 cursor-pointer rounded-[22px] disabled:opacity-60" aria-label={uploadingAvatar ? "头像上传中" : "更换头像"} aria-busy={uploadingAvatar}>
              {user.avatar ? (
                <img src={user.avatar} alt="" className="h-[72px] w-[72px] rounded-[22px] object-cover" />
              ) : (
                <span className="flex h-[72px] w-[72px] items-center justify-center rounded-[22px] bg-primary-action text-[28px] font-bold text-on-primary">
                  {(user.nickname || "我").slice(0, 1).toUpperCase()}
                </span>
              )}
              <span className="absolute -bottom-1 -right-1 flex h-7 w-7 items-center justify-center rounded-full bg-card text-text2 shadow-card">
                {uploadingAvatar ? <LoaderCircle size={14} className="animate-spin" /> : <Camera size={14} strokeWidth={2.2} />}
              </span>
            </button>
            <input id="avatar-upload" ref={fileRef} type="file" accept="image/*" className="hidden" onChange={onAvatar} />
            <div className="min-w-0 flex-1">
              <button type="button" onClick={() => { setNickname(user.nickname); setEditingName(true) }} className="flex max-w-full items-center gap-1.5 text-left" aria-label="修改昵称">
                <span className="truncate text-[22px] font-bold tracking-tight text-text">{user.nickname}</span>
                <NotebookPen size={15} className="shrink-0 text-text3" aria-hidden="true" />
              </button>
              <button type="button" aria-label="查看个人资料" onClick={() => navigate("/me/account")} className="flex min-h-11 w-full items-center gap-2 text-left">
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[13px] text-text2">{user.email || user.username}</span>
                  <span className="mt-1.5 flex flex-wrap gap-1.5">
                    {user.role === "admin" && <Tag tone="solid">管理员</Tag>}
                    {user.wechat_bound && <Tag tone="primary">已绑定微信</Tag>}
                    <Tag icon={<Trophy size={11} aria-hidden="true" />}>{unlocked} 个成就</Tag>
                  </span>
                </span>
                <ChevronRight size={18} className="shrink-0 text-text4" aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="relative mt-5 grid grid-cols-4 gap-2 rounded-2xl bg-inset p-1">
            {statTiles.map((s) => (
              <div key={s.label} className="rounded-xl px-1 py-2.5 text-center">
                <div className="tabular text-[20px] font-bold leading-tight text-text">{s.value}</div>
                <div className="mt-0.5 text-[11px] text-text3">{s.label}</div>
              </div>
            ))}
          </div>
        </section>

        <ListGroup title="AI 与口味">
          <ListRow icon={Bell} title="站内信" desc={notifications?.unread ? `${notifications.unread} 条未读消息` : "系统更新、健康与安全提醒"} badge={notifications?.unread} onClick={() => navigate("/notifications")} />
          <ListRow icon={Inbox} title="AI 建议" desc={pending.length > 0 ? `${pending.length} 条待处理` : "智能体推送给你的菜单建议"} badge={pending.length} onClick={() => navigate("/suggestions")} />
          <ListRow icon={Sparkles} title="口味画像" desc="看看 AI 眼中的你，按条件挑菜" onClick={() => navigate("/taste-profile")} />
          <ListRow icon={Salad} title="饮食偏好" desc="忌口、过敏、辣度、做饭时长" onClick={() => navigate("/me/preferences")} />
          <ListRow icon={Plug} title="AI 连接" desc="接入 DeepSeek、Hermes 等第三方智能体" onClick={() => navigate("/me/ai")} />
        </ListGroup>

        <ListGroup title="我的内容">
          <ListRow icon={Activity} title="饮食记录与报告" desc="记录实际吃的菜系，查看饮食变化" onClick={() => navigate("/health")} />
          <ListRow icon={UsersRound} title="我的家庭" desc="共享菜谱、家庭菜单与买菜清单" onClick={() => navigate("/family")} />
          <ListRow icon={Heart} title="我的收藏" onClick={() => navigate("/favorites")} />
          <ListRow icon={ShoppingBasket} title="一周菜单与买菜清单" onClick={() => navigate("/plan")} />
          <ListRow icon={Images} title="照片墙" onClick={() => navigate("/photo-wall")} />
          <ListRow icon={Trophy} title="成就" desc={`已解锁 ${unlocked}/${achievements.length}`} onClick={() => navigate("/achievements")} />
          <ListRow icon={ChefHat} title="我的私房菜" desc={stats?.private_dishes ? `已有 ${stats.private_dishes} 道私房菜` : "查看你创建的食谱"} onClick={() => navigate("/dishes?scope=mine")} />
          <ListRow icon={Plus} title="新建私房菜" desc="只有你自己看得到" onClick={() => navigate("/dishes/new")} />
        </ListGroup>

        <ListGroup title="偏好设置">
          <ThemePicker variant="row" />
          <ListRow icon={Repeat2} tone="neutral" title="推荐去重" desc={`近 ${repeatDays} 天吃过的菜不优先推荐`} onClick={() => setRepeatSheet(true)} right={<span className="flex shrink-0 items-center gap-0.5 text-[13px] font-medium text-text3">{repeatDays} 天<ChevronRight size={16} className="text-text4" aria-hidden="true" /></span>} />
          <ListRow icon={Volume2} tone="neutral" title="语音播报" desc="做菜时朗读步骤" onClick={() => settingsMut.mutate({ voice_enabled: voiceOn ? "0" : "1" })} right={<Switch on={voiceOn} label="语音播报" />} />
        </ListGroup>

        <ListGroup>
          <ListRow icon={Info} tone="neutral" title="关于我们" desc="食谱站特色与使用指南" onClick={() => navigate("/about")} />
          <ListRow icon={Shield} tone="neutral" title="账号与安全" desc="密码、登录设备、导出与注销" onClick={() => navigate("/me/account")} />
          {user.role === "admin" && <ListRow icon={LayoutDashboard} tone="solid" title="管理后台" desc="菜谱、用户、AI 模型与站点设置" onClick={() => navigate("/admin/dashboard")} />}
        </ListGroup>

        <Button
          variant="danger"
          size="lg"
          block
          onClick={() => {
            if (confirm("确定退出登录吗？")) void logout()
          }}
          className="mb-6"
        >
          <LogOut size={17} strokeWidth={2.2} /> 退出登录
        </Button>
        <div className="flex items-center justify-center gap-1 pb-6 text-[12px] text-text4">
          <UserRound size={12} aria-hidden="true" />
          {appName} · 你的数据只属于你
        </div>
      </div>

      {editingName && (
        <AnimatedBottomSheet label="修改昵称" onClose={() => setEditingName(false)} className="rounded-t-3xl px-5 pb-8">
          {({ close }) => (
            <>
              <SheetHeader title="修改昵称" onClose={close} />
              <input
                autoFocus
                aria-label="昵称"
                value={nickname}
                maxLength={20}
                onChange={(e) => setNickname(e.target.value)}
                className={`mb-5 ${inputClass}`}
              />
              <div className="flex gap-3">
                <Button variant="soft" size="lg" onClick={close} className="flex-1">取消</Button>
                <Button
                  size="lg"
                  onClick={() => nickname.trim() && profileMut.mutate({ nickname: nickname.trim() })}
                  disabled={!nickname.trim() || profileMut.isPending}
                  className="flex-1"
                >
                  保存
                </Button>
              </div>
            </>
          )}
        </AnimatedBottomSheet>
      )}

      {repeatSheet && (
        <AnimatedBottomSheet onClose={() => setRepeatSheet(false)} className="rounded-t-3xl px-5 pb-8">
          {({ close }) => (
            <>
              <SheetHeader title="推荐去重天数" description="这几天内吃过的菜，推荐时会先避开" onClose={close} />
              <div className="grid grid-cols-4 gap-2">
                {["1", "2", "3", "5", "7", "10", "14", "0"].map((d) => (
                  <button
                    key={d}
                    onClick={() => {
                      settingsMut.mutate({ repeat_days: d === "0" ? "" : d })
                      close()
                    }}
                    aria-pressed={repeatDays === d}
                    className={`pressable h-12 rounded-2xl text-[14px] font-semibold transition-colors ${repeatDays === d ? "bg-primary-action text-on-primary" : "bg-inset text-text2 hover:text-text"}`}
                  >
                    {d === "0" ? "默认" : `${d} 天`}
                  </button>
                ))}
              </div>
            </>
          )}
        </AnimatedBottomSheet>
      )}
    </div>
  )
}
