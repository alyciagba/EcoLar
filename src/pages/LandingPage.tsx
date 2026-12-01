import { Link } from "react-router-dom";
import {
  ArrowRight,
  CheckCircle2,
  ClipboardList,
  CloudSun,
  Hammer,
  Leaf,
  ShieldCheck,
  Wallet,
} from "lucide-react";

const PILLARS = [
  {
    icon: ClipboardList,
    title: "Planejamento personalizado",
    description:
      "Responda a quatro etapas objetivas sobre sua obra e compare três propostas (Econômica, Equilibrada e Sustentável) com premissas explícitas.",
  },
  {
    icon: Hammer,
    title: "Acompanhamento real da execução",
    description:
      "Registre o diário com fotografias privadas, atualize o progresso real por etapa e receba orientações ligadas à fase da sua construção.",
  },
  {
    icon: Wallet,
    title: "Controle financeiro sem duplicidade",
    description:
      "Compare orçamento previsto e valores realizados por etapa, com sincronização automática entre gastos do diário e compras de materiais.",
  },
  {
    icon: CloudSun,
    title: "Sustentabilidade e alertas reais",
    description:
      "Acompanhe economia e impacto a partir dos dados cadastrados na obra, com alertas operacionais e previsão meteorológica real pela localização.",
  },
];

const AUDIENCE_ITEMS = [
  "Famílias construindo ou reformando que precisam organizar orçamento e etapas sem perder o controle dos gastos.",
  "Pessoas que buscam escolhas mais sustentáveis e econômicas com orientações práticas e transparentes.",
  "Quem quer substituir planilhas soltas e anotações dispersas por um acompanhamento único, privado e confiável.",
];

export function LandingPage() {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      {/* Navegação pública */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur dark:border-slate-800 dark:bg-slate-900/90">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-700 text-white dark:bg-emerald-600">
              <Leaf className="h-5 w-5" />
            </div>
            <div>
              <span className="font-display text-lg font-bold tracking-tight">
                EcoLar
              </span>
              <span className="ml-2 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                Beta
              </span>
            </div>
          </Link>

          <nav className="flex items-center gap-2 sm:gap-3" aria-label="Acesso à conta">
            <Link
              to="/login"
              className="inline-flex min-h-10 items-center justify-center rounded-lg px-3.5 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              Entrar
            </Link>
            <Link
              to="/cadastro"
              className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white transition hover:bg-emerald-800 dark:bg-emerald-600 dark:hover:bg-emerald-500"
            >
              Criar conta
              <ArrowRight className="h-4 w-4" />
            </Link>
          </nav>
        </div>
      </header>

      <main>
        {/* Hero */}
        <section className="mx-auto max-w-6xl px-4 pb-16 pt-14 sm:px-6 sm:pt-20 lg:px-8">
          <div className="max-w-3xl">
            <p className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3.5 py-1 text-xs font-semibold text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-300">
              <ShieldCheck className="h-3.5 w-3.5" />
              Gestão de construções e reformas sustentáveis
            </p>
            <h1 className="mt-5 font-display text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-50 sm:text-5xl sm:leading-tight">
              Planeje, acompanhe e controle sua obra com clareza e dados reais.
            </h1>
            <p className="mt-5 text-base leading-relaxed text-slate-600 dark:text-slate-300 sm:text-lg">
              O EcoLar reúne planejamento personalizado, etapas de execução, diário de obra,
              controle de gastos e recomendações sustentáveis em um único ambiente — sem números
              inventados e com total privacidade das suas informações.
            </p>

            <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
              <Link
                to="/cadastro"
                className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-emerald-700 px-6 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-800 dark:bg-emerald-600 dark:hover:bg-emerald-500"
              >
                Começar meu planejamento
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to="/login"
                className="inline-flex min-h-12 items-center justify-center rounded-xl border border-slate-300 bg-white px-6 py-3 text-sm font-semibold text-slate-800 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
              >
                Já tenho conta
              </Link>
            </div>
          </div>
        </section>

        {/* 4 pilares funcionais */}
        <section className="border-y border-slate-200 bg-white py-16 dark:border-slate-800 dark:bg-slate-900/60">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl">
              <h2 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">
                Como o EcoLar ajuda da primeira etapa até a conclusão
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-400 sm:text-base">
                Cada área do aplicativo resolve uma necessidade prática do canteiro, mantendo
                orçamento, progresso e decisões sempre consistentes entre si.
              </p>
            </div>

            <div className="mt-10 grid grid-cols-1 gap-5 md:grid-cols-2">
              {PILLARS.map((pillar) => {
                const Icon = pillar.icon;
                return (
                  <article
                    key={pillar.title}
                    className="rounded-2xl border border-slate-200 bg-slate-50/70 p-6 dark:border-slate-800 dark:bg-slate-900"
                  >
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-700/10 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-400">
                      <Icon className="h-5 w-5" />
                    </div>
                    <h3 className="mt-4 font-display text-lg font-semibold">
                      {pillar.title}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                      {pillar.description}
                    </p>
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        {/* Para quem foi criado + Fluxo */}
        <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
            <div className="rounded-2xl border border-slate-200 bg-white p-7 dark:border-slate-800 dark:bg-slate-900">
              <h2 className="font-display text-xl font-bold">Para quem o EcoLar foi criado</h2>
              <ul className="mt-5 space-y-4">
                {AUDIENCE_ITEMS.map((item) => (
                  <li key={item} className="flex items-start gap-3 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700 dark:text-emerald-400" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-7 dark:border-emerald-900/70 dark:bg-emerald-950/30">
              <h2 className="font-display text-xl font-bold">Como começar em poucos minutos</h2>
              <ol className="mt-5 space-y-4 text-sm text-slate-700 dark:text-slate-200">
                <li className="flex items-start gap-3">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-700 text-xs font-bold text-white dark:bg-emerald-600">
                    1
                  </span>
                  <span>
                    <strong className="font-semibold">Crie sua conta gratuita</strong> com acesso
                    privado e isolado às suas próprias obras.
                  </span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-700 text-xs font-bold text-white dark:bg-emerald-600">
                    2
                  </span>
                  <span>
                    <strong className="font-semibold">Preencha o planejamento guiado</strong> e
                    escolha a proposta mais adequada ao seu orçamento e objetivos.
                  </span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-700 text-xs font-bold text-white dark:bg-emerald-600">
                    3
                  </span>
                  <span>
                    <strong className="font-semibold">Acompanhe a execução real</strong> com
                    etapas, diário, gastos sincronizados, alertas e recomendações sustentáveis.
                  </span>
                </li>
              </ol>

              <div className="mt-7">
                <Link
                  to="/cadastro"
                  className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-800 dark:bg-emerald-600 dark:hover:bg-emerald-500"
                >
                  Criar minha conta agora
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200 bg-white py-8 dark:border-slate-800 dark:bg-slate-900">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 text-xs text-slate-500 dark:text-slate-400 sm:flex-row sm:px-6 lg:px-8">
          <div className="flex items-center gap-2">
            <Leaf className="h-4 w-4 text-emerald-700 dark:text-emerald-400" />
            <span>EcoLar Beta — Gestão de construções e reformas sustentáveis.</span>
          </div>
          <div className="flex items-center gap-4">
            <Link to="/login" className="hover:text-slate-900 dark:hover:text-slate-200">
              Entrar
            </Link>
            <Link to="/cadastro" className="hover:text-slate-900 dark:hover:text-slate-200">
              Criar conta
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
