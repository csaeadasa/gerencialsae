// Relatório de Certificação das Informações (Guia, Encerramento e Anexo VI): prévia, impressão/PDF e Word.
import { useMemo, useRef } from 'react'
import { AlertTriangle, CheckCircle2, FileDown, FileText, Printer } from 'lucide-react'
import { api, type Auditoria } from '../lib/api'
import { useAuditoria } from '../lib/auditoria'
import { pluralize } from '../lib/format'
import { pendencias, relatorioHtml, tituloRelatorio } from '../lib/relatorio'
import { useFetch } from '../lib/useFetch'
import { Button, ErrorState, PageHeader, RequireAuditoria, Skeleton } from '../components/ui'

const TITLE = 'Relatório de certificação'

export default function RelatorioPage() {
  const { selected } = useAuditoria()
  if (selected) return <RelatorioView key={selected.id} auditoria={selected} />
  return (
    <>
      <PageHeader title={TITLE} icon={FileText} description="Relatório de Certificação das Informações (Guia, Anexo VI)." />
      <RequireAuditoria>{null}</RequireAuditoria>
    </>
  )
}

async function carregar(id: number) {
  const [avaliacoes, controles] = await Promise.all([api.avaliacoes(id), api.controles(id)])
  return { avaliacoes, controles }
}

function RelatorioView({ auditoria }: { auditoria: Auditoria }) {
  const dados = useFetch(() => carregar(auditoria.id), [auditoria.id])
  const frame = useRef<HTMLIFrameElement>(null)
  const html = useMemo(() => (dados.data ? relatorioHtml({ auditoria, ...dados.data }) : null), [auditoria, dados.data])
  const pend = useMemo(() => (dados.data ? pendencias({ auditoria, ...dados.data }) : null), [auditoria, dados.data])
  const nomeArquivo = `relatorio-certificacao-${auditoria.prestadora_sigla.toLowerCase()}-${auditoria.ano}`

  const baixar = (tipo: 'doc' | 'html') => {
    if (!html) return
    const blob = new Blob(['﻿', html], { type: tipo === 'doc' ? 'application/msword' : 'text/html' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${nomeArquivo}.${tipo}`
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  const totalPend = pend ? pend.confianca.length + pend.exatidao.length + pend.semNota.length : 0

  return (
    <>
      <PageHeader
        title={TITLE}
        icon={FileText}
        description={`${tituloRelatorio(auditoria)} · ${auditoria.prestadora_sigla} · ${auditoria.municipio}/${auditoria.uf} · ${auditoria.ano}`}
        actions={
          <>
            <Button variant="outline" icon={FileDown} disabled={!html} onClick={() => baixar('doc')}>
              Baixar para Word
            </Button>
            <Button icon={Printer} disabled={!html} onClick={() => frame.current?.contentWindow?.print()}>
              Imprimir / PDF
            </Button>
          </>
        }
      />

      <div className="space-y-4">
        {pend &&
          (totalPend ? (
            <div className="flex items-start gap-2 rounded-xl bg-warning/10 px-4 py-3 text-sm text-fg ring-1 ring-inset ring-warning/30">
              <AlertTriangle size={16} className="mt-0.5 shrink-0 text-warning-ink" aria-hidden />
              <div>
                <p className="font-semibold">Versão preliminar — há avaliações pendentes</p>
                <ul className="mt-1 list-disc space-y-0.5 pl-5 text-muted">
                  {pend.confianca.length > 0 && (
                    <li>
                      {pluralize(pend.confianca.length, 'informação com confiança pendente ou parcial', 'informações com confiança pendente ou parcial')}{' '}
                      (controles em auditoria): {pend.confianca.slice(0, 12).map((x) => x.sigla).join(', ')}
                      {pend.confianca.length > 12 ? '…' : ''}
                    </li>
                  )}
                  {pend.exatidao.length > 0 && (
                    <li>
                      {pluralize(pend.exatidao.length, 'informação sem teste de exatidão', 'informações sem teste de exatidão')}:{' '}
                      {pend.exatidao.slice(0, 12).map((x) => x.sigla).join(', ')}
                      {pend.exatidao.length > 12 ? '…' : ''}
                    </li>
                  )}
                  {pend.semNota.length > 0 && <li>{pluralize(pend.semNota.length, 'informação sem certificação (NC)', 'informações sem certificação (NC)')}</li>}
                </ul>
                <p className="mt-1 text-xs text-subtle">
                  Equipe, data do relatório, parecer do auditor independente e observações são editados em Auditorias → editar.
                </p>
              </div>
            </div>
          ) : (
            <p className="flex items-center gap-2 rounded-xl bg-success/10 px-4 py-3 text-sm text-fg ring-1 ring-inset ring-success/30">
              <CheckCircle2 size={16} className="shrink-0 text-success-ink" aria-hidden />
              Todas as informações do escopo estão avaliadas: o relatório pode ser emitido.
            </p>
          ))}

        {dados.error ? (
          <ErrorState message={dados.error} onRetry={() => void dados.reload()} />
        ) : !html ? (
          <Skeleton className="h-[70vh] w-full" />
        ) : (
          <iframe
            ref={frame}
            title="Prévia do relatório de certificação"
            srcDoc={html}
            className="h-[75vh] w-full rounded-xl bg-white ring-1 ring-inset ring-border"
          />
        )}
      </div>
    </>
  )
}
