import { Link, useNavigate } from 'react-router-dom'
import { ArrowRight, FolderKanban, Radar } from 'lucide-react'
import { AcertarWordmark } from '../components/brand/AcertarWordmark'
import { AdasaLogo } from '../components/brand/AdasaLogo'
import { NAV } from '../components/layout/nav'
import { Button } from '../components/ui'
import { useAuditoria } from '../lib/auditoria'

// o que cada área do módulo faz (atalhos da página inicial)
const DESCRICAO: Record<string, string> = {
  '/dashboard': 'Visão geral da auditoria selecionada: entregas, radar por processo e notas.',
  '/painel': 'Crie, acompanhe e gerencie as auditorias por prestadora, município e ano.',
  '/avaliacao': 'Avaliação de confiança (AC) e de exatidão (AE) de cada informação do SNIS.',
  '/solicitacoes': 'Solicitações de informação dos testes de controle (CT), com status e anexos.',
  '/evidencias': 'Evidências substantivas dos testes substantivos (TS), com status e anexos.',
  '/documentos': 'Acervo de documentos recebidos do prestador, com busca no conteúdo.',
  '/indicadores': 'Séries de dados extraídas das planilhas, por grupo e ano.',
  '/dash-autodiagnostico': 'Quantitativo do autodiagnóstico do prestador por processo.',
  '/dash-ct': 'Status dos testes de controle por processo, atributos e fatores de risco.',
  '/cadastros': 'Indicadores, processos, prestadoras, municípios e agências reguladoras.',
}

/** Página inicial do módulo: marca (nome "Acertar" + logo da Adasa) e atalhos para as áreas. */
export default function Home() {
  const navigate = useNavigate()
  const { selected } = useAuditoria()
  const atalhos = NAV.flatMap((g) => g.items.map((it) => ({ ...it, grupo: g.label }))).filter((it) => it.path !== '/home')

  return (
    <div className="space-y-6">
      <section className="relative overflow-hidden rounded-3xl border border-border bg-surface px-6 py-12 text-center shadow-ac-sm sm:py-16">
        <div aria-hidden className="pointer-events-none absolute -left-24 -top-24 h-72 w-72 rounded-full bg-primary/15 blur-3xl" />
        <div aria-hidden className="pointer-events-none absolute -bottom-28 -right-20 h-80 w-80 rounded-full bg-accent/15 blur-3xl" />

        <div className="relative mx-auto flex max-w-3xl flex-col items-center">
          <div aria-hidden className="mb-8 h-[3px] w-full max-w-xl rounded-full bg-linear-to-r from-primary via-primary to-accent opacity-70" />
          <AcertarWordmark size="xl" gradient />
          <div className="mt-6 flex items-center justify-center text-left">
            <AdasaLogo size={40} showTagline />
          </div>
          <div aria-hidden className="mt-8 h-[3px] w-full max-w-xl rounded-full bg-linear-to-r from-primary via-primary to-accent opacity-70" />

          <h2 className="mt-10 text-2xl font-light tracking-tight text-muted sm:text-3xl">Metodologia Acertar</h2>
          <p className="mt-2 text-xl font-light text-subtle sm:text-2xl">Plataforma de Intercâmbio de Dados e Informações</p>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-2.5">
            <Button size="lg" icon={Radar} onClick={() => navigate('/dashboard')}>
              {selected ? `Abrir o Dashboard · ${selected.prestadora_sigla} ${selected.ano}` : 'Abrir o Dashboard'}
            </Button>
            <Button size="lg" variant="outline" icon={FolderKanban} onClick={() => navigate('/painel')}>
              Gerenciar auditorias
            </Button>
          </div>
        </div>
      </section>

      <section aria-label="Áreas do Acertar" className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {atalhos.map((it, i) => {
          const Icon = it.icon
          return (
            <Link
              key={it.path}
              to={it.path}
              className="group flex animate-fade-up items-start gap-3.5 rounded-2xl border border-border bg-surface p-4 shadow-ac-xs outline-hidden transition-[transform,translate,scale,rotate,box-shadow,border-color] duration-200 ease-out hover:-translate-y-0.5 hover:border-primary/30 hover:shadow-ac-md focus-visible:ring-2 focus-visible:ring-primary/45"
              style={{ animationDelay: `${Math.min(i * 40, 360)}ms` }}
            >
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary-ink ring-1 ring-inset ring-primary/15">
                <Icon size={19} strokeWidth={1.9} aria-hidden />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-2xs font-semibold uppercase tracking-[0.08em] text-subtle">{it.grupo}</span>
                <span className="mt-0.5 flex items-center gap-1.5 text-[15px] font-semibold text-fg">
                  {it.label}
                  <ArrowRight size={14} aria-hidden className="text-subtle opacity-0 transition-all duration-200 group-hover:translate-x-0.5 group-hover:opacity-100" />
                </span>
                <span className="mt-1 block text-[13px] leading-snug text-muted">{DESCRICAO[it.path]}</span>
              </span>
            </Link>
          )
        })}
      </section>
    </div>
  )
}
