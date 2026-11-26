import { useEffect, useRef, useState } from "react"
import { createPortal } from "react-dom"
import { Link, useNavigate } from "react-router-dom"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { AlertCircle, ArrowLeft, ArrowUp, ArrowUpRight, BookOpen, Check, Clock3, History, Info, Loader2, MessageCircle, Plus, RefreshCw, Sparkles, Trash2, Utensils, X } from "lucide-react"
import toast from "react-hot-toast"
import { assistantApi, errorMessage, streamChat, type ChatEvent } from "@/api"
import { ApiError } from "@/api/client"
import RequestState from "@/components/RequestState"
import Button from "@/components/ui/Button"
import IconTile from "@/components/ui/IconTile"
import { isImageUrl } from "@/lib/dish-image"
import { useDialog } from "@/lib/use-dialog"
import type { AssistantQuota, AssistantStatus, ChatCard, ChatMessage, ChatToolStep } from "@/types"

const fallbackSuggestions = ["今晚吃什么？", "我最近的饮食报告", "推荐一道省事的晚餐"]

function HistoryDrawer({ children, onClose }: { children: React.ReactNode; onClose: () => void }) {
  const panelRef = useRef<HTMLElement>(null)
  useDialog(panelRef, onClose)
  return createPortal(<div className="fixed inset-0 z-[150] flex justify-end bg-black/40 backdrop-blur-[2px]" onClick={onClose}>
    <aside ref={panelRef} tabIndex={-1} role="dialog" aria-modal="true" aria-label="对话记录" onClick={(event) => event.stopPropagation()} className="flex h-full w-[min(86vw,360px)] flex-col rounded-l-3xl bg-card pt-[env(safe-area-inset-top)] shadow-pop">{children}</aside>
  </div>, document.body)
}

function MessageCards({ cards }: { cards: ChatCard[] }) {
  return <div className="mt-3 space-y-3">
    {cards.map((card, index) => card.type === "action" ?
      <div key={index} className="flex items-start gap-2 rounded-2xl bg-primary-light px-3 py-2.5 text-[13px] text-text2"><Check size={15} className="mt-0.5 shrink-0 text-primary" aria-hidden="true" /><span className="min-w-0">{card.text}</span></div> :
      <div key={index} className="rounded-2xl bg-inset p-2">
        {card.title && <div className="mb-1 px-1.5 pt-0.5 text-[12px] font-semibold text-text3">{card.title}</div>}
        <div className="space-y-1">
          {card.items?.map(({ dish, reasons }) => <Link key={dish.id} to={`/dishes/${dish.id}`} className="pressable flex min-w-0 items-center gap-3 rounded-xl bg-card p-2 text-left">
            {isImageUrl(dish.image) ? <img src={dish.image} alt="" className="h-12 w-12 shrink-0 rounded-xl object-cover" /> : <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-primary-light text-primary"><Utensils size={20} aria-hidden="true" /></span>}
            <span className="min-w-0 flex-1"><span className="block truncate text-[14px] font-semibold text-text">{dish.name}</span><span className="mt-0.5 block truncate text-[12px] text-text3">{reasons?.join(" · ") || [dish.category, dish.cook_time > 0 ? `${dish.cook_time} 分钟` : ""].filter(Boolean).join(" · ")}</span></span>
          </Link>)}
        </div>
      </div>) }
  </div>
}

function ChatBubble({ message }: { message: ChatMessage }) {
  const mine = message.role === "user"
  return <div className={`flex ${mine ? "justify-end" : "justify-start"}`}>
    <div className={`min-w-0 max-w-[86%] px-4 py-3 text-[15px] leading-relaxed ${mine ? "rounded-3xl rounded-br-lg bg-primary-action text-on-primary" : "rounded-3xl rounded-bl-lg bg-card text-text shadow-card"}`}>
      {message.content ? <div className="whitespace-pre-wrap break-words">{message.content}</div> : message.streaming ? <div className="flex items-center gap-2 text-text3"><Loader2 size={15} className="animate-spin" aria-hidden="true" />正在整理...</div> : null}
      {message.tools && message.tools.length > 0 && <div className="mt-2.5 space-y-1 rounded-2xl bg-inset px-3 py-2 text-[12px] text-text3">
        {message.tools.map((tool) => <div key={tool.id} className="flex items-center gap-1.5"><span className={`flex shrink-0 ${tool.status === "error" ? "text-red" : "text-primary"}`} aria-hidden="true">{tool.status === "running" ? <Loader2 size={13} className="animate-spin" /> : tool.status === "ok" ? <Check size={13} /> : <AlertCircle size={13} />}</span><span>{tool.label}</span>{tool.error && <span className="truncate text-red">{tool.error}</span>}</div>)}
      </div>}
      {message.cards.length > 0 && <MessageCards cards={message.cards} />}
      {message.error && <p className="mt-2 rounded-xl bg-red-light px-2.5 py-1.5 text-[12px] text-red">{message.error}</p>}
    </div>
  </div>
}

export default function AssistantChat() {
  const navigate = useNavigate()
  const qc = useQueryClient()
  const [sessionId, setSessionId] = useState<number | null>(null)
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [draft, setDraft] = useState("")
  const [busy, setBusy] = useState(false)
  const [progress, setProgress] = useState("")
  const [loadingSession, setLoadingSession] = useState(false)
  const [showHistory, setShowHistory] = useState(false)
  const scrollRef = useRef<HTMLDivElement>(null)
  const controllerRef = useRef<AbortController | null>(null)
  const requestRef = useRef(0)
  const { data: status, error: statusError, refetch: reloadStatus, isFetching: refreshingStatus } = useQuery({ queryKey: ["assistant-status"], queryFn: assistantApi.status, staleTime: 0, refetchInterval: 60000 })
  const { data: sessions = [], error: sessionsError, refetch: reloadSessions } = useQuery({ queryKey: ["assistant-sessions"], queryFn: assistantApi.sessions })
  const quota = status?.quota
  const canSend = Boolean(quota && quota.remaining > 0 && !quota.blocked_reason && !statusError)
  const quotaText = !quota ? "正在读取今日次数…" : quota.blocked_reason === "site_limit" ? "今日助手服务次数已用完或已暂停" : quota.limit === 0 ? "管理员已暂停 AI 助手请求" : quota.remaining === 0 ? `今日 ${quota.limit} 次已用完` : `今日还可提问 ${quota.remaining} 次 / 每日 ${quota.limit} 次`

  useEffect(() => { scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }) }, [messages])
  useEffect(() => () => { controllerRef.current?.abort(); requestRef.current++ }, [])

  function stopCurrent() {
    controllerRef.current?.abort()
    controllerRef.current = null
    requestRef.current++
    setBusy(false)
    setMessages((current) => current.map((message) => message.streaming ? { ...message, streaming: false } : message))
    void qc.invalidateQueries({ queryKey: ["assistant-status"] })
  }

  function newChat() {
    stopCurrent()
    setSessionId(null)
    setMessages([])
    setDraft("")
    setLoadingSession(false)
    setShowHistory(false)
  }

  async function openSession(id: number) {
    stopCurrent()
    const request = requestRef.current
    setSessionId(id)
    setMessages([])
    setLoadingSession(true)
    setShowHistory(false)
    try {
      const result = await assistantApi.messages(id)
      if (request === requestRef.current) setMessages(result.messages)
    } catch (err) {
      if (request === requestRef.current) toast.error(errorMessage(err))
    } finally {
      if (request === requestRef.current) setLoadingSession(false)
    }
  }

  async function deleteSession(id: number) {
    if (!window.confirm("删除这段对话？")) return
    try {
      await assistantApi.deleteSession(id)
      if (sessionId === id) newChat()
      await qc.invalidateQueries({ queryKey: ["assistant-sessions"] })
    } catch (err) { toast.error(errorMessage(err)) }
  }

  function updateAssistant(id: string, update: (message: ChatMessage) => ChatMessage) {
    setMessages((current) => current.map((message) => message.id === id ? update(message) : message))
  }

  async function send(value = draft) {
    const text = value.trim()
    if (!text || busy || loadingSession || controllerRef.current) return
    if (!canSend) {
      setDraft(text)
      toast.error(statusError ? "请先重试加载助手次数" : (quota?.remaining === 0 || quota?.blocked_reason) ? quotaText : "正在读取助手次数，请稍候")
      return
    }
    setDraft("")
    setBusy(true)
    setProgress("正在确认你的食谱需求…")
    const assistantId = `assistant-${Date.now()}`
    const userId = `user-${Date.now()}`
    const controller = new AbortController()
    controllerRef.current = controller
    const request = ++requestRef.current
    let completed = false
    setMessages((current) => [...current,
      { id: userId, role: "user", content: text, cards: [] },
      { id: assistantId, role: "assistant", content: "", cards: [], streaming: true },
    ])

    try {
      await streamChat({ session_id: sessionId ?? undefined, message: text }, (event: ChatEvent) => {
        if (request !== requestRef.current) return
        if (event.event === "status") {
          setProgress(event.data.message)
        } else if (event.event === "cards") {
          updateAssistant(assistantId, (message) => ({ ...message, cards: [...message.cards, ...event.data.cards] }))
        } else if (event.event === "quota") {
          qc.setQueryData<AssistantStatus>(["assistant-status"], (current) => current ? { ...current, quota: event.data } : current)
        } else if (event.event === "session") {
          setSessionId(event.data.session_id)
          void qc.invalidateQueries({ queryKey: ["assistant-sessions"] })
        } else if (event.event === "delta") {
          updateAssistant(assistantId, (message) => ({ ...message, content: message.content + event.data.text }))
        } else if (event.event === "tool_start") {
          const step: ChatToolStep = { id: event.data.id, name: event.data.name, label: event.data.label, status: "running" }
          updateAssistant(assistantId, (message) => ({ ...message, tools: [...(message.tools || []), step] }))
        } else if (event.event === "tool_end") {
          updateAssistant(assistantId, (message) => ({ ...message,
            tools: message.tools?.map((step) => step.id === event.data.id ? { ...step, status: event.data.ok ? "ok" : "error", error: event.data.error } : step),
            cards: event.data.card ? [...message.cards, event.data.card] : message.cards,
          }))
        } else if (event.event === "error") {
          updateAssistant(assistantId, (message) => ({ ...message, error: event.data.message }))
        } else if (event.event === "done") {
          completed = true
          updateAssistant(assistantId, (message) => ({ ...message, id: event.data.message_id || message.id, streaming: false }))
        }
      }, controller.signal)
      if (!completed) throw new Error("连接中断，请查看对话记录后重试")
      await qc.invalidateQueries()
    } catch (err) {
      if (!controller.signal.aborted && request === requestRef.current) {
        if (err instanceof ApiError && err.status === 429) {
          const rejected = err.data as { quota?: AssistantQuota } | undefined
          if (rejected?.quota) qc.setQueryData<AssistantStatus>(["assistant-status"], (current) => current ? { ...current, quota: rejected.quota! } : current)
          setMessages((current) => current.filter((message) => message.id !== userId && message.id !== assistantId))
          toast.error(err.message)
        } else {
          updateAssistant(assistantId, (message) => ({ ...message, streaming: false, error: errorMessage(err) }))
        }
        setDraft((current) => current || text)
      }
    } finally {
      if (request === requestRef.current) {
        controllerRef.current = null
        setBusy(false)
        void qc.invalidateQueries({ queryKey: ["assistant-sessions"] })
      }
      void qc.invalidateQueries({ queryKey: ["assistant-status"] })
    }
  }

  return <div className="app-canvas flex h-dvh min-h-0 flex-col text-text">
    <header className="glass z-10 shrink-0 px-3 pt-[env(safe-area-inset-top)] shadow-[0_1px_0_var(--color-border)]">
      <div className="mx-auto flex h-14 max-w-[640px] items-center gap-2">
        <button onClick={() => navigate("/")} aria-label="返回首页" title="返回首页" className="pressable flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-text2 hover:bg-inset"><ArrowLeft size={21} /></button>
        <div className="min-w-0 flex-1"><h1 className="truncate text-[16px] font-semibold tracking-tight">AI 饮食助手</h1><p className="truncate text-[12px] text-text3">{status?.llm_enabled ? "可以聊饮食、菜谱与记录" : "基础推荐与饮食报告"}</p></div>
        <button onClick={() => setShowHistory(true)} title="对话记录" aria-label="对话记录" className="pressable flex h-11 w-11 items-center justify-center rounded-full text-text2 hover:bg-inset"><History size={20} /></button>
        <button onClick={newChat} title="新对话" aria-label="新对话" className="pressable flex h-11 w-11 items-center justify-center rounded-full text-text2 hover:bg-inset"><Plus size={21} /></button>
      </div>
    </header>

    <main ref={scrollRef} className="app-scroll min-h-0 flex-1 overflow-y-auto overscroll-y-contain">
      <div className="mx-auto max-w-[640px] space-y-4 px-4 py-5">
        {!status?.llm_enabled && status && <div className="flex items-start gap-2.5 rounded-2xl bg-inset px-3.5 py-3 text-[13px] leading-relaxed text-text2"><Info size={16} className="mt-0.5 shrink-0 text-primary" aria-hidden="true" /><span>当前未连接 AI 模型，可获取基础菜谱推荐和已记录的饮食报告。对话写入暂不可用，请使用饮食记录或菜谱页面填写。</span></div>}
        {messages.length === 0 && !loadingSession && <div className="pt-6">
          <div className="mb-6 flex flex-col items-center text-center"><IconTile icon={MessageCircle} size="lg" className="mb-3" /><h2 className="text-[22px] font-bold tracking-tight">今天想吃什么？</h2><p className="mt-1 text-[13px] text-text3">只聊食谱与日常饮食，回复会先核对再展示</p></div>
          <div className="space-y-2">{(status?.suggestions || fallbackSuggestions).map((suggestion) => <button key={suggestion} onClick={() => void send(suggestion)} disabled={!canSend || busy} className="pressable flex w-full items-center gap-3 rounded-2xl bg-card px-4 py-3.5 text-left text-[14px] text-text shadow-card disabled:opacity-50"><Sparkles size={16} className="shrink-0 text-primary" aria-hidden="true" /><span className="min-w-0 flex-1 break-words">{suggestion}</span><ArrowUpRight size={16} className="shrink-0 text-text4" aria-hidden="true" /></button>)}</div>
          <div className="mt-5 flex justify-center gap-2"><Button variant="secondary" size="sm" onClick={() => navigate("/health")}><Clock3 size={15} />饮食记录</Button><Button variant="secondary" size="sm" onClick={() => navigate("/assistant")}><BookOpen size={15} />选菜工具</Button></div>
        </div>}
        {loadingSession && <p className="flex items-center justify-center gap-2 py-8 text-sm text-text3"><Loader2 size={16} className="animate-spin" aria-hidden="true" />正在读取对话...</p>}
        {messages.map((message) => <ChatBubble key={message.id} message={message} />)}
      </div>
    </main>

    <form onSubmit={(event) => { event.preventDefault(); void send() }} className="glass-strong z-10 shrink-0 px-4 pb-[calc(10px+env(safe-area-inset-bottom))] pt-2.5 shadow-float">
      <div className="mx-auto max-w-[640px]">
        {busy && <p role="status" className="mb-1.5 flex items-center gap-1.5 px-1 text-[12px] leading-relaxed text-text3"><Loader2 size={13} className="shrink-0 animate-spin text-primary" aria-hidden="true" />{progress}</p>}
        {statusError ? <RequestState error={statusError} onRetry={() => { void reloadStatus() }} /> : <div className="mb-2 flex items-center gap-2">
          <div className="tabular min-w-0 flex-1 px-1 text-[12px] leading-relaxed text-text3" role="status"><span className="font-medium text-text2">{quotaText}</span><span className="block">两端共用 · 北京时间 00:00 重置</span></div>
          <button type="button" onClick={() => { void reloadStatus() }} disabled={refreshingStatus} aria-label="刷新助手次数" title="刷新助手次数" className="pressable flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-text3 hover:bg-inset disabled:opacity-40"><RefreshCw size={16} className={refreshingStatus ? "animate-spin" : ""} /></button>
          {busy && <Button variant="outline" size="sm" onClick={stopCurrent}>停止</Button>}
        </div>}
      </div>
      <div className="mx-auto flex max-w-[640px] items-end gap-2 rounded-[26px] bg-inset p-1.5 transition-shadow focus-within:bg-card focus-within:shadow-[inset_0_0_0_1.5px_var(--color-primary)]">
        <textarea value={draft} onChange={(event) => setDraft(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) { event.preventDefault(); void send() } }} rows={1} maxLength={1000} placeholder="聊聊今天吃什么" aria-label="发送给 AI 助手的消息" className="max-h-28 min-h-10 min-w-0 flex-1 resize-none bg-transparent px-3 py-2 text-[15px] text-text outline-none placeholder:text-text3" />
        <Button type="submit" size="icon" disabled={!draft.trim() || busy || loadingSession || !canSend} title="发送" aria-label="发送"><ArrowUp size={19} /></Button>
      </div>
    </form>

    {showHistory && <HistoryDrawer onClose={() => setShowHistory(false)}>
        <div className="flex h-14 shrink-0 items-center justify-between px-4"><h2 className="text-[17px] font-bold tracking-tight">对话记录</h2><button onClick={() => setShowHistory(false)} title="关闭" aria-label="关闭" className="pressable -mr-1 flex h-10 w-10 items-center justify-center rounded-full bg-inset text-text2"><X size={18} /></button></div>
        <div className="app-scroll min-h-0 flex-1 space-y-1 overflow-y-auto px-2">{sessionsError ? <RequestState error={sessionsError} onRetry={() => { void reloadSessions() }} /> : sessions.length === 0 ? <p className="p-5 text-sm text-text3">还没有对话记录</p> : sessions.map((session) => <div key={session.id} className={`flex items-center gap-1 rounded-2xl pl-3 ${sessionId === session.id ? "bg-primary-light" : "hover:bg-inset"}`}><button onClick={() => void openSession(session.id)} className="min-w-0 flex-1 py-3 text-left"><span className="block truncate text-[14px] font-medium">{session.title}</span><span className="tabular mt-0.5 block text-[12px] text-text3">{new Date(session.updated_at).toLocaleDateString("zh-CN")}</span></button><button onClick={() => void deleteSession(session.id)} title="删除对话" aria-label={`删除${session.title}`} className="pressable flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-text3 hover:text-red"><Trash2 size={16} /></button></div>)}</div>
        <Button onClick={newChat} className="m-4 mb-[calc(16px+env(safe-area-inset-bottom))]"><Plus size={18} />新对话</Button>
    </HistoryDrawer>}
  </div>
}
