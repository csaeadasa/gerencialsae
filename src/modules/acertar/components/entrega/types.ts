// Tipos compartilhados das páginas de entrega: Solicitações (CT) e Evidências (TS).
import type { LucideIcon } from 'lucide-react'
import type { ImportModo, ImportResult, StatusEntrega } from '../../lib/api'
import type { ImportColumn } from '../ui'

/** Campos comuns às linhas de solicitação e de evidência. */
export interface EntregaRow {
  id: number
  status: StatusEntrega
  inexistente: boolean
  observacao: string | null
  anexos: number
  atualizado_em: string
}

/** Valores do formulário já convertidos (mesma forma para CT e TS). */
export interface EntregaValues {
  codigo: string
  grupo_id: number | null
  texto: string
  observacao: string | null
  inexistente: boolean
  status: StatusEntrega
}

/** Cadastro que agrupa os itens: processo (CT) ou indicador/dado (TS). */
export type GrupoTipo = 'processos' | 'indicadores'

export interface GrupoOption {
  value: number
  /** Rótulo no combobox (ex.: "AG011 — VOLUME DE ÁGUA FATURADO"). */
  label: string
  /** Rótulo curto (nome do processo ou sigla do indicador). */
  short: string
  /** Texto à direita no combobox (grupo do indicador). */
  hint?: string
}

export interface EntregaConfig<R extends EntregaRow> {
  entidade: 'solicitacoes' | 'evidencias'
  anexoTipo: 'solicitacao' | 'evidencia'
  title: string
  description: string
  icon: LucideIcon
  /** Substantivo feminino, minúsculo: "solicitação" / "evidência". */
  singular: string
  plural: string
  /** "CT" / "TS". */
  codigoLabel: string
  /** Código sugerido quando ainda não há itens (ex.: "CT001"). */
  codigoPadrao: string
  /** Rótulo do texto principal (ex.: "Solicitação de informação"). */
  textoLabel: string
  textoPlaceholder: string
  exportName: string
  templateName: string
  importDescription: string
  grupo: {
    tipo: GrupoTipo
    label: string
    todos: string
    nenhum: string
    placeholder: string
    /** Números tabulares no badge (siglas como AG011). */
    tabular?: boolean
  }
  codigo: (r: R) => string
  /** Vários itens podem ter o mesmo código (ex.: um CT com várias solicitações). */
  codigoRepetido?: boolean
  texto: (r: R) => string
  grupoId: (r: R) => number | null
  grupoNome: (r: R) => string | null
  grupoDescricao?: (r: R) => string | null
  listar: (auditoriaId: number) => Promise<R[]>
  criar: (auditoriaId: number, v: EntregaValues) => Promise<R>
  atualizar: (id: number, v: EntregaValues) => Promise<R>
  atualizarStatus: (id: number, status: StatusEntrega) => Promise<R>
  excluir: (id: number) => Promise<void>
  importar: (auditoriaId: number, rows: Record<string, unknown>[], modo: ImportModo) => Promise<ImportResult>
  importColumns: ImportColumn[]
  keyColumns: string[]
}
