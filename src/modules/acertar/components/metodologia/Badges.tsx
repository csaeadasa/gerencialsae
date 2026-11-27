// Selos da metodologia do Guia: nível de implementação do controle, fonte da classificação e situação do cálculo.
import {
  ROTULO_SITUACAO_CONFIANCA,
  ROTULO_SITUACAO_EXATIDAO,
  rotuloFonte,
  rotuloImplementacao,
  type FonteClassificacao,
  type NivelImplementacao,
  type SituacaoConfianca,
  type SituacaoExatidao,
} from '../../lib/metodologia'
import { Badge, type Tone } from '../ui'

export const TONE_IMPLEMENTACAO: Record<NivelImplementacao | 'EM', Tone> = {
  IM: 'success',
  PI: 'warning',
  NI: 'danger',
  NA: 'neutral',
  EM: 'info',
}

/** IM / PI / NI / N/A (null = em auditoria). `curto` mostra só a sigla. */
export function NivelImplementacaoBadge({ nivel, curto, className }: { nivel: NivelImplementacao | null | undefined; curto?: boolean; className?: string }) {
  const k = nivel ?? 'EM'
  const sigla = k === 'NA' ? 'N/A' : k === 'EM' ? '…' : k
  return (
    <Badge tone={TONE_IMPLEMENTACAO[k]} className={className} title={rotuloImplementacao(nivel)}>
      {curto ? sigla : rotuloImplementacao(nivel)}
    </Badge>
  )
}

const TONE_FONTE: Record<FonteClassificacao, Tone> = {
  TESTE: 'primary',
  AUDITOR_INDEPENDENTE: 'accent',
  AUDITORIA_INTERNA: 'info',
  CONGELADO: 'neutral',
}

export function FonteBadge({ fonte, ano, className }: { fonte: FonteClassificacao; ano?: number | null; className?: string }) {
  return (
    <Badge tone={TONE_FONTE[fonte]} className={className}>
      {rotuloFonte(fonte)}
      {fonte === 'CONGELADO' && ano ? ` (${ano})` : ''}
    </Badge>
  )
}

const TONE_SIT_CONF: Record<SituacaoConfianca, Tone> = {
  CALCULADA: 'success',
  PARCIAL: 'warning',
  INFORMADA: 'info',
  NAO_APLICAVEL: 'neutral',
  PENDENTE: 'neutral',
}
const TONE_SIT_EXAT: Record<SituacaoExatidao, Tone> = {
  CALCULADA: 'success',
  INFORMADA: 'info',
  NAO_AVALIADA: 'neutral',
  TRANSICAO: 'neutral',
  PENDENTE: 'warning',
}

export function SituacaoConfiancaBadge({ s, className }: { s: SituacaoConfianca; className?: string }) {
  return (
    <Badge tone={TONE_SIT_CONF[s]} className={className}>
      {ROTULO_SITUACAO_CONFIANCA[s]}
    </Badge>
  )
}

export function SituacaoExatidaoBadge({ s, className }: { s: SituacaoExatidao; className?: string }) {
  return (
    <Badge tone={TONE_SIT_EXAT[s]} className={className}>
      {ROTULO_SITUACAO_EXATIDAO[s]}
    </Badge>
  )
}
