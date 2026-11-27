import { FileCheck2 } from 'lucide-react'
import { EntregaPage } from '../components/entrega/EntregaPage'
import type { EntregaConfig, EntregaValues } from '../components/entrega/types'
import { api, type Evidencia, type EvidenciaInput } from '../lib/api'

const toInput = (v: EntregaValues): EvidenciaInput => ({
  ts: v.codigo,
  indicador_id: v.grupo_id,
  evidencia: v.texto,
  observacao: v.observacao,
  inexistente: v.inexistente,
  status: v.status,
})

const CONFIG: EntregaConfig<Evidencia> = {
  entidade: 'evidencias',
  anexoTipo: 'evidencia',
  title: 'Evidências substantivas',
  description: 'Testes substantivos — TS',
  icon: FileCheck2,
  singular: 'evidência',
  plural: 'evidências',
  codigoLabel: 'TS',
  codigoPadrao: 'TS01',
  textoLabel: 'Evidência substantiva',
  textoPlaceholder: 'Descreva a evidência (memória de cálculo, relatório, extrato…) solicitada ao prestador…',
  exportName: 'evidencias',
  templateName: 'evidencias',
  importDescription:
    'A chave é o TS: códigos novos são criados e os existentes podem ser atualizados. O Dado deve ser a sigla de um indicador já cadastrado (Cadastros › Indicadores).',
  grupo: {
    tipo: 'indicadores',
    label: 'Dado',
    todos: 'Todos os dados',
    nenhum: 'Sem dado',
    placeholder: 'Indicador (ex.: AG011)…',
    tabular: true,
  },
  codigo: (r) => r.ts,
  texto: (r) => r.evidencia,
  grupoId: (r) => r.indicador_id,
  grupoNome: (r) => r.dado,
  grupoDescricao: (r) => r.dado_descricao,
  listar: (aud) => api.evidencias(aud),
  criar: (aud, v) => api.criarEvidencia(aud, toInput(v)),
  atualizar: (id, v) => api.atualizarEvidencia(id, toInput(v)),
  atualizarStatus: (id, status) => api.atualizarEvidencia(id, { status }),
  excluir: (id) => api.excluirEvidencia(id),
  importar: (aud, rows, modo) =>
    api.importarEvidencias(aud, rows as unknown as Parameters<typeof api.importarEvidencias>[1], modo),
  keyColumns: ['ts'],
  importColumns: [
    { key: 'ts', label: 'TS', required: true, parse: 'upper', example: 'TS05', help: 'Código da evidência' },
    { key: 'dado', label: 'Dado', aliases: ['indicador', 'sigla'], parse: 'upper', example: 'AG011', help: 'Sigla de indicador cadastrado' },
    {
      key: 'evidencia',
      label: 'Evidência substantiva',
      aliases: ['evidencia', 'evidência', 'teste substantivo', 'descrição', 'descricao'],
      example: 'Memória de cálculo do volume faturado',
      help: 'Obrigatória para TS novo',
    },
    { key: 'observacao', label: 'Observação', aliases: ['observacao', 'obs', 'comentário', 'comentario'], example: '' },
    {
      key: 'inexistente',
      label: 'Inexistente?',
      aliases: ['inexistente', 'não se aplica', 'nao se aplica', 'n/a'],
      parse: 'bool',
      example: 'Não',
    },
    { key: 'status', label: 'Status', aliases: ['situação', 'situacao'], parse: 'status', example: 'Pendente' },
  ],
}

export default function Evidencias() {
  return <EntregaPage config={CONFIG} />
}
