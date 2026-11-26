import { Link, useNavigate } from "react-router-dom"
import { ArrowUpRight, BookOpen, ShoppingBasket, Sparkles } from "lucide-react"
import PageHeader from "@/components/PageHeader"
import { aboutContent as content } from "@/lib/about-content"

const featureIcons = { "book-open": BookOpen, sparkles: Sparkles, "shopping-basket": ShoppingBasket }

export default function About() {
  const navigate = useNavigate()
  return <div className="app-canvas app-scroll h-dvh overflow-y-auto text-text">
    <PageHeader title="关于我们" subtitle="认识你的日常饮食小帮手" onBack={() => window.history.state?.idx > 0 ? navigate(-1) : navigate("/me")} />
    <main className="mx-auto max-w-[640px] space-y-6 px-4 pb-10 pt-2">
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-primary-light to-card p-6 shadow-card">
        <img src="/chef-mark.svg" alt="" className="mb-5 h-16 w-16 rounded-[20px] shadow-card" />
        <p className="text-[14px] font-semibold text-primary">{content.name}</p>
        <h2 className="mt-2 max-w-[18ch] text-[28px] font-bold leading-snug tracking-tight text-text">{content.tagline.split("，").map((line, index) => <span key={line} className="block">{line}{index === 0 ? "，" : ""}</span>)}</h2>
        <p className="mt-4 text-[14px] leading-7 text-text2">{content.intro}</p>
      </section>
      <section className="rounded-3xl bg-card p-5 shadow-card" aria-labelledby="about-features">
        <h2 id="about-features" className="mb-5 text-[17px] font-bold tracking-tight">在这里，你可以</h2>
        <div className="space-y-5">{content.features.map((feature) => {
          const Icon = featureIcons[feature.icon]
          return <div key={feature.title} className="flex items-start gap-4">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-primary-light text-primary" aria-hidden="true"><Icon size={21} /></span>
            <div><h3 className="text-[15px] font-semibold">{feature.title}</h3><p className="mt-1 text-[14px] leading-6 text-text2">{feature.text}</p></div>
          </div>
        })}</div>
      </section>
      <section className="rounded-3xl bg-card px-5 pb-1 pt-5 shadow-card" aria-labelledby="about-start">
        <h2 id="about-start" className="mb-1 text-[17px] font-bold tracking-tight">从这四步开始</h2>
        <ol className="divide-y divide-border/70">{content.steps.map((step) => <li key={step.number}>
          <Link to={step.web} className="flex min-h-11 items-center gap-3 py-4">
            <span className="tabular flex h-7 w-7 shrink-0 items-center justify-center self-start rounded-full bg-primary-light text-[13px] font-semibold text-primary">{step.number}</span>
            <span className="min-w-0 flex-1"><span className="block text-[15px] font-semibold">{step.title}</span><span className="mt-1 block text-[13px] leading-5 text-text2">{step.text}</span></span>
            <ArrowUpRight size={18} className="shrink-0 text-text4" aria-hidden="true" />
          </Link>
        </li>)}</ol>
      </section>
      <section className="rounded-3xl bg-card p-5 shadow-card" aria-labelledby="about-help">
        <h2 id="about-help" className="mb-4 text-[17px] font-bold tracking-tight">用之前，你可能想知道</h2>
        <dl className="space-y-5">{content.questions.map((question) => <div key={question.title}><dt className="text-[15px] font-semibold">{question.title}</dt><dd className="mt-1.5 text-[14px] leading-6 text-text2">{question.text}</dd></div>)}</dl>
      </section>
      <footer className="px-1 pt-2 text-center">
        <p className="text-[12px] leading-6 text-text3">愿每一餐，都更合你的心意。</p>
        <div className="flex flex-wrap justify-center gap-x-5"><Link to="/legal?type=terms" className="inline-flex min-h-11 items-center text-[12px] font-medium text-primary">用户服务协议</Link><Link to="/legal?type=privacy" className="inline-flex min-h-11 items-center text-[12px] font-medium text-primary">隐私政策</Link></div>
      </footer>
    </main>
  </div>
}
