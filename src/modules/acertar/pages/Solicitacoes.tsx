import { FileQuestion } from 'lucide-react'
import { EntregaPage } from '../components/entrega/EntregaPage'
import type { EntregaConfig, EntregaValues } from '../components/entrega/types'
import { api, type Solicitacao, type SolicitacaoInput } from '../lib/api'

const toInput = (v: EntregaValues): SolicitacaoInput => ({
  ct: v.codigo,
  processo_id: v.grupo_id,
  solicitacao: v.texto,
  observacao: v.observacao,
  inexistente: v.inexistente,
  status: v.status,
})

const CONFIG: EntregaConfig<Solicitacao> = {
  entidade: 'solicitacoes',
  anexoTipo: 'solicitacao',
  title: 'Solicitações de informação',
  description: 'Atributos — CT’s',
  icon: FileQuestion,
  singular: 'solicitação',
  plural: 'solicitações',
  codigoLabel: 'CT',
  codigoPadrao: 'CT001',
  textoLabel: 'Solicitação de informação',
  textoPlaceholder: 'Descreva a informação ou o documento solicitado ao prestador…',
  exportName: 'solicitacoes',
  templateName: 'solicitacoes',
  importDescription:
    'A chave é o CT + a ordem da solicitação dentro dele: sem a coluna Ordem, as linhas de um mesmo CT viram a 1ª, 2ª, 3ª… na ordem do arquivo. Aceita a exportação da plataforma original. Processos ainda não cadastrados são criados automaticamente pelo nome.',
  grupo: {
    tipo: 'processos',
    label: 'Processo',
    todos: 'Todos os processos',
    nenhum: 'Sem processo',
    placeholder: 'Selecione ou cadastre…',
  },
  codigo: (r) => r.ct,
  codigoRepetido: true,
  texto: (r) => r.solicitacao,
  grupoId: (r) => r.processo_id,
  grupoNome: (r) => r.processo,
  listar: (aud) => api.solicitacoes(aud),
  criar: (aud, v) => api.criarSolicitacao(aud, toInput(v)),
  atualizar: (id, v) => api.atualizarSolicitacao(id, toInput(v)),
  atualizarStatus: (id, status) => api.atualizarSolicitacao(id, { status }),
  excluir: (id) => api.excluirSolicitacao(id),
  importar: (aud, rows, modo) =>
    api.importarSolicitacoes(aud, rows as unknown as Parameters<typeof api.importarSolicitacoes>[1], modo),
  // um CT pode se repetir (várias solicitações); a ordem é atribuída no servidor
  keyColumns: [],
  importColumns: [
    {
      key: 'ct',
      label: 'CT',
      required: true,
      parse: 'upper',
      aliases: ['teste de controle'],
      example: 'CT004',
      help: 'Código do teste de controle; pode se repetir',
    },
    {
      key: 'ordem',
      label: 'Ordem',
      parse: 'int',
      min: 1,
      example: '1',
      help: 'Posição da solicitação dentro do CT (opcional)',
    },
    { key: 'processo', label: 'Processo', example: 'Comercial', help: 'Criado automaticamente se não existir' },
    {
      key: 'solicitacao',
      label: 'Solicitação de informação',
      aliases: ['solicitacao', 'solicitação', 'descrição', 'descricao', 'pedido'],
      example: 'Normas e procedimentos de cadastro de usuários',
      help: 'Obrigatória para CT novo',
    },
    {
      key: 'inexistente',
      label: 'Inexistente?',
      aliases: ['inexistente', 'não se aplica', 'nao se aplica', 'n/a'],
      parse: 'bool',
      example: 'Não',
    },
    { key: 'observacao', label: 'Observação', aliases: ['observacao', 'obs', 'comentário', 'comentario'], example: '' },
    { key: 'status', label: 'Status', aliases: ['situação', 'situacao'], parse: 'status', example: 'Pendente' },
  ],
}

export default function Solicitacoes() {
  return <EntregaPage config={CONFIG} />
}
