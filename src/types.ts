/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type { FiscalizacaoEtapa } from './lib/fiscalizacao';

export type ActionType = 'view' | 'create' | 'edit' | 'delete';
export type ModuleId = 
  | 'planning_my_tasks' | 'planning_dashboard' | 'planning_tasks' | 'planning_plans' | 'planning_areas' | 'planning_categories' | 'planning_responsibles' | 'planning_import' | 'planning_models' | 'planning_radar'
  | 'water_balances' | 'systems' | 'supply_sources' | 'demands' | 'explore' | 'analyze' | 'compare' | 'templates'
  | 'reg_cadastro' | 'reg_painel' | 'reg_agenda' | 'reg_agenda_painel' | 'reg_pdi' | 'reg_pdi_painel' | 'reg_guardiao' | 'reg_guardiao_painel'
  | 'reg_subsidios' | 'reg_subsidios_painel' | 'reg_subsidios_portal' | 'reg_subsidios_oral' | 'reg_subsidios_analise' | 'reg_subsidios_minuta'
  | 'pub_cadastro' | 'pub_painel'
  | 'fisc_operational' | 'recurso_painel' | 'fisc_acertar'
  | 'dashboard' | 'public_hub' | 'geo' | 'users' | 'overview_panels';

export interface RadarComment {
  id: string;
  autor: string;
  autorEmail?: string;
  dataHora: string;
  texto: string;
}

export interface RadarActivity {
  id: number;
  titulo: string;
  descricao: string;
  area_tematica: string;
  assunto: string;
  resultado_esperado: string;
  prioridade: string;
  justificativa: string;
  status: string;
  observacoes?: string;
  created_at?: string;
  updated_at?: string;
}

export interface AppPermission {
  moduleId: ModuleId;
  actions: ActionType[];
}

export interface UserRole {
  id: string;
  name: string;
  description: string;
  permissions: AppPermission[];
}

export interface Department {
  id: number;
  sigla: string;
  nome: string;
}

export interface AppUser {
  id: string;
  name: string;
  email: string;
  roleId: string;
  
  departmentId?: number;
  department?: Department;
  status: 'active' | 'inactive';
}

export interface System {
  id: number;
  code?: string;
  name: string;
  waterBalanceId?: number;
}

export interface Region {
  id: number;
  code?: string;
  name: string;
  systemId: number;
  description?: string;
  waterBalanceId?: number;
}

export interface DemandEntry {
  regionId: number;
  year: number;
  population: number;
  coverage: number; // 0 to 1
  perCapitaConsumption: number; // L/hab.dia
  losses: number; // 0 to 1
}

export interface DemandModifiers {
  population: number;
  coverage: number | null;
  perCapitaConsumption: number;
  losses: number | null;
}

export interface Demand {
  id: number;
  name: string;
  description?: string;
  entries: DemandEntry[];
  modifiers: DemandModifiers;
  waterBalanceId?: number;
}

export interface SupplySource {
  id: number;
  code?: string;
  systemId: number;
  name: string;
  type: string;
  grantedFlow: number;
  operationalFlow: number;
  unavailableFlow: number;
  unavailabilityReason: string;
  waterBalanceId?: number;
}

export type AdjustmentType = 'Aumento da vazão' | 'Redução da vazão' | 'Transferência';

export interface OperationalAdjustment {
  id: number;
  systemId: number;
  type: AdjustmentType;
  description: string;
  startYear: number;
  endYear: number;
  flowValue: number;
  waterBalanceId?: number;
  linkedAdjustmentId?: number;
}

export const WATER_BALANCE_ETAPAS = [
  "Criado",
  "Entregue",
  "Recebido",
  "Validado",
  "Finalizado"
] as const;

export type WaterBalanceEtapa = typeof WATER_BALANCE_ETAPAS[number];

export interface WaterBalanceCategory {
  id: string;
  name: string;
  color?: string;
  description?: string;
  createdAt?: string;
}

export interface WaterBalance {
  id: number;
  description: string;
  tipoBalanco?: 'Projetado' | 'Estimado';
  systemDemands?: Record<string, number>;
  category?: string;
  responsible?: string;
  deliveryDate?: string;
  receivedBy?: string;
  receiptDate?: string;
  status?: 'Validado' | 'Pendente' | string;
  etapa?: WaterBalanceEtapa | string;
  datasEtapas?: Record<string, string>;
  responsaveisEtapas?: Record<string, string>;
  createdAt?: string;
  createdBy?: string;
}

export interface CalculationResult extends DemandEntry {
  projectedDemand: number; // L/s
}

export interface AppNotification {
  id: string;
  userId: string;
  title: string;
  message: string;
  type: 'info' | 'warning' | 'alert' | 'success';
  read: boolean;
  createdAt: string;
  link?: string;
  relatedTaskId?: number;
}

export interface TaskComment {
  id: string;
  author: string;
  content: string;
  createdAt: string;
  updatedAt?: string;
}

export interface TaskLink {
  id: string;
  url: string;
  title: string;
  createdAt: string;
}

export interface DocumentoFiscalizacao {
  id: string;
  tipo: string;
  numeroSei: string;
  data: string;
  objetivo: string;
  destinatario: string;
}

export interface ConstatacaoFiscalizacao {
  id: string;
  codigo: string;
  descricao: string;
  situacao: 'Conforme' | 'Não Conforme';
  descricaoNaoConformidade?: string;
  prazoCorrecao?: string; // used when inside Termo
  alertaPrazo?: boolean; // defaults to true, when false ignores prazo
  situacaoNaoConforme?: 'Tratada Adequadamente' | 'Não Tratada'; // used when inside Termo
}

export interface TermoNotificacao {
  id: string;
  numeroSei: string;
  dataEmissao: string;
  dataResposta: string;
  respondidoEm?: string;
  constatacoesIds: string[]; // references ConstatacaoFiscalizacao
}

export interface AutoDeInfracao {
  id: string;
  numeroSei: string;
  dataEmissao: string;
  referencia: string;
  caracterizacao: string;
  infracoes: string;
  penalidade: 'Advertência' | 'Multa' | 'Embargo de obras' | 'Interdição administrativa' | 'Caducidade da concessão' | string;
  descricaoPenalidade: string;
  dataLimiteRecurso: string;
  constatacoesIds: string[]; // references ConstatacaoFiscalizacao
}

export interface FiscalizacaoData {
  codigo: string;
  etapa?: FiscalizacaoEtapa;
  objetivo: string;
  regiaoAdministrativa: string;
  latitude: string;
  longitude: string;
  tipo: 'Direta' | 'Indireta';
  tipoFiscalizacao?: 'Operacional' | 'Atendimento' | string;
  servico?: 'Água' | 'Esgoto' | 'Atendimento' | string;
  programacao: 'Programada' | 'Não Programada';
  imagens: string[];
  documentos: DocumentoFiscalizacao[];
  constatacoes: ConstatacaoFiscalizacao[];
  termosNotificacao: TermoNotificacao[];
  autosDeInfracao?: AutoDeInfracao[];
  datasEtapas?: Record<string, string>;
  mapasMetadata?: FiscalizacaoMapasMetadata;
}

export interface FiscalizacaoMapasMetadata {
  ano?: number;
  origem?: 'GerencialSAE' | 'Importado';
  identificacaoExterna?: string;
  situacaoOriginal?: string;
  conformidadeInformada?: number;
  constataçõesAgregadas?: number;
  naoConformidadesAgregadas?: number;
  recomendacoes?: number;
  determinacoes?: number;
  termosNotificacaoAgregados?: number;
  autosInfracaoAgregados?: number;
  tac?: number;
  coordenadaOrigem?: 'real' | 'referencia';
}

export interface ChecklistItem {
  id: string;
  text: string;
  completed: boolean;
  level?: number;
}

export interface Task {
  id: number;
  title: string;
  description: string;
  startDate: string | null;
  endDate: string | null;
  status: 'pending' | 'in_progress' | 'completed' | string;
  parentId: number | null;
  progress: number;
  weight?: number;
  isProgrammed?: boolean;
  seiProcess?: string;
  relatedSeiProcesses?: string[];
  priority?: string;
  categoryIds?: number[];
  assignedTo?: string;
  createdBy?: string;
  createdAt?: string;
  completedAt?: string;
  completedBy?: string;
  notes?: string;
  checklist?: ChecklistItem[];
  planId?: number | null;
  areaId?: number | null;
  areaIds?: number[];
  responsibleIds?: number[];
  dependsOnTaskId?: number | null;
  updatedAt?: string | null;
  updatedBy?: string | null;
  comments?: TaskComment[];
  links?: TaskLink[];
  type?: 'default' | 'fiscalizacao' | 'demanda_ouvidoria' | 'recurso_revisao' | 'recurso' | 'agenda_regulatoria';
  fiscalizacaoData?: FiscalizacaoData;
  ouvidoriaData?: RecursoData;
  recursoData?: RecursoData;
  recursoRevData?: RecursoRevisaoData;
  agendaRegulatoriaData?: AgendaRegulatoriaData;
}

export const TEMAS_AGENDA_REGULATORIA = [
  "Gestão dos Recursos Hídricos no DF",
  "Estruturação da Prestação de Serviços",
  "Produção de Referencial Técnico do Serviço",
  "Qualidade da Prestação de Serviços",
  "Reajuste Tarifário"
] as const;

export type TemaAgendaRegulatoria = typeof TEMAS_AGENDA_REGULATORIA[number];

export const AGENDA_REGULATORIA_ETAPAS = [
  "Minuta do Normativo",
  "Consulta e Audiência Pública",
  "Aprovação Final",
  "Finalizada"
] as const;

export type AgendaRegulatoriaEtapa = typeof AGENDA_REGULATORIA_ETAPAS[number];

export interface AgendaRegulatoriaData {
  agendaId?: number | null;
  agendaVinculada?: string;
  temaRegulatorio?: TemaAgendaRegulatoria | string;
  entregaMeta?: string;
  linkArquivoEntrega?: string;
  etapa?: AgendaRegulatoriaEtapa | string;
  datasEtapas?: Record<string, string>;
}

export interface PlanQuarterStats {
  total: number;
  pending: number;
  inProgress: number;
  completed: number;
  sumProgress?: number;
  progress: number;
}

export interface PlanAreaSnapshot {
  areaId: number;
  areaName: string;
  totalTasks: number;
  completedTasks: number;
  inProgressTasks: number;
  pendingTasks: number;
  progress: number;
  startDate: string | null;
  endDate: string | null;
  quarters: Record<number, PlanQuarterStats>;
}

export interface PlanTaskSnapshotItem {
  id: number;
  title: string;
  status: string;
  progress: number;
  startDate?: string | null;
  endDate?: string | null;
  seiProcess?: string | null;
  relatedSeiProcesses?: string[];
  areaNames?: string[];
}

export interface PlanSnapshot {
  closedAt: string;
  closedBy: string;
  notes?: string;
  totalTasks: number;
  completedTasks: number;
  inProgressTasks: number;
  pendingTasks: number;
  progress: number;
  startDate: string | null;
  endDate: string | null;
  quarters: Record<number, PlanQuarterStats>;
  areas: PlanAreaSnapshot[];
  tasks?: PlanTaskSnapshotItem[];
}

export interface Plan {
  id: number;
  name: string;
  description: string;
  isActive?: boolean;
  isClosed?: boolean;
  closedAt?: string | null;
  closedBy?: string | null;
  snapshotData?: PlanSnapshot | null;
  createdAt?: string | null;
  createdBy?: string | null;
  updatedAt?: string | null;
  updatedBy?: string | null;
}

export interface Area {
  id: number;
  name: string;
  abbreviation?: string;
  description?: string;
  categoryIds?: number[];
  createdAt?: string | null;
  createdBy?: string | null;
  updatedAt?: string | null;
  updatedBy?: string | null;
}

export interface CategoryAreaStatus {
  isArchived: boolean;
  archivedAt?: string | null;
  archivedBy?: string | null;
}

export interface Category {
  id: number;
  name: string;
  areaIds: number[];
  isArchived?: boolean;
  archivedAt?: string | null;
  archivedBy?: string | null;
  archivedAreaIds?: number[];
  areaStatuses?: Record<number, CategoryAreaStatus>;
  createdAt?: string | null;
  createdBy?: string | null;
  updatedAt?: string | null;
  updatedBy?: string | null;
}

export interface Responsible {
  id: number;
  name: string;
  email?: string;
  role?: string;
  areaIds: number[];
  isActive?: boolean;
  createdAt?: string | null;
  createdBy?: string | null;
  updatedAt?: string | null;
  updatedBy?: string | null;
  userId?: number | null;
}


export interface RecursoData {
  nomeUsuario?: string;
  enderecoUsuario?: string;
  regiaoAdministrativa?: string;
  classificacaoImovel?: 'Comercial' | 'Residencial' | 'Industrial' | 'Pública' | 'Não se aplica' | string;
  apuracao?: string;
  tipoManifestacao?: 'Denúncia' | 'Reclamação' | 'Solicitação' | string;
  servico?: 'Água' | 'Esgoto' | 'Comercial' | string;
  categoria?: string;
  numeroSei?: string;
  numeroDocumentoSei?: string;
  posicionamentoOuvidoria?: string;
  posicionamentoSAE?: string;
  posicionamentoJuridico?: string;
  posicionamentoDiretoria?: string;
  situacao?: 'Recebido' | 'Em Análise Técnica' | 'Tramitado para a Ouvidoria' | 'Encaminhado à Diretoria' | 'Retornado da Diretoria' | 'Finalizado' | string;
  resultadoProcesso?: 'Atendido' | 'Atendido Parcialmente' | 'Não Atendido' | 'Acordo' | 'Desistência do Usuário' | 'Em Análise' | string;
  complexidade?: 'Alta' | 'Média' | 'Baixa' | string;
  observacao?: string;
  datasEtapas?: Record<string, string>;
}

export interface RecursoRevisaoData {
  numeroProcesso?: string;
  numeroSei?: string;
  numeroNotaTecnica?: string;
  recorrente?: string;
  cpfCnpj?: string;
  inscricaoCaesb?: string;
  numeroProcessoCaesb?: string;
  autoInfracaoOrigem?: string;
  regiaoAdministrativa?: string;
  latitude?: string;
  longitude?: string;
  servico?: 'Água' | 'Esgoto' | 'Comercial' | 'Drenagem' | string;
  tipoRecurso?: string;
  classificacaoImovel?: 'Pública' | 'Residencial' | 'Comercial' | 'Industrial' | string;
  tipoInfracao?: string;
  irregularidade?: string;
  irregularidadeEncontrada?: string;
  qtdeIrregularidades?: number | string;
  situacao?: string;
  resultado?: string;
  dataProtocolo?: string;
  dataDistribuicao?: string;
  dataExtratoDiretoria?: string;
  dataNotificacaoUsuario?: string;
  relator?: string;
  valorMultaQuestionada?: number | string;
  valorMultaMantida?: number | string;
  diferencaFavorUsuario?: number | string;
  resumoRecurso?: string;
  parecerTecnico?: string;
  parecerJuridico?: string;
  posicionamentoDiretoria?: string;
  decisaoDiretoria?: string;
  reuniaoPublicaDiretoria?: string;
  observacao?: string;
  datasEtapas?: Record<string, string>;
}

export interface Article {
  id: string | number;
  tomadaId: string | number;
  order: number;
  contentType?: 'text' | 'table' | 'ementa' | 'considerandos';
  originalText: string;
  proposedText?: string;
  finalText?: string;
  finalJustification?: string;
}

export interface Participation {
  id: string | number;
  numero: string;
  tipoResolucao?: "nova" | "alteracao";
  meioParticipacao?: "Consulta Pública" | "Tomada de Subsídios" | string;
  title: string;
  objeto: string;
  dataInicio: string;
  dataFim: string;
  createdAt: string;
  anexos?: { id: string | number; name: string; url: string }[];
}

export interface Contribution {
  id: string | number;
  articleId: string | number;
  userId?: string | number | null;
  authorName: string;
  authorEmail?: string;
  authorInstitution?: string;
  originType?: 'online' | 'oral' | 'documental' | 'email' | string;
  protocolNumber?: string;
  registeredById?: string | number | null;
  registeredByName?: string;
  proposedText: string;
  justification: string;
  decision?: string;
  complexity?: string;
  technicalJustification?: string;
  notes?: string;
  createdAt: string;
}

export interface Publication {
  id: number;
  titulo_assunto: string;
  descricao: string;
  tipo_documento: string;
  responsavel_autor: string;
  data_publicacao: string;
  link_acesso: string;
  observacoes: string;
  imagem_capa?: string;
  formato_capa?: 'retrato' | 'paisagem';
}
