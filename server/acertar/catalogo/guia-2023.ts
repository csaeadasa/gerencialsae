// Catálogo da metodologia Acertar — GERADO, não editar à mão.
// Fontes:
//  - "Guia de Auditoria e Certificação das Informações do SNIS" (ABAR / Ministério das Cidades, out/2023):
//    Tabela 1 (informações certificadas), Anexo VIII (testes de controle) e Anexo IX (testes substantivos);
//  - Planilha oficial "De-Para SINISA x SNIS – Acertar" (versão ajustada de 12/11/2025), Ministério das Cidades,
//    metodologia de transição SNIS → SINISA (Nota Informativa SNSA nº 1/2025).
// Gerado a partir dos textos extraídos dos PDFs/planilha; o processo de cada CT foi associado ao processo
// cadastrado no módulo (o texto original fica em `subprocesso`).

export interface ControleGuia {
  ct: string
  processo: string
  subprocesso: string
  objetivo: string | null
  atividade: string | null
  informacoes: string[]
  riscos: string[]
  fatores: string[]
  atributos: { numero: number; titulo: string }[]
  criterios: { NI?: string; PI?: string; IM?: string }
  auditor_independente: boolean
}

export interface TesteSubstantivoGuia {
  ts: string
  informacoes: string[]
  grupo: string | null
  descricao: string | null
  /** Nível de confiança a que o teste se aplica pelo fluxo do Guia ("media", "media e alta"; vazio = conforme o fluxo). */
  confianca: string | null
  condicao: string | null
}

export interface DeParaSinisa {
  snis: string
  expressao: string
  sinisa: string[]
  comentario: string | null
  foraEscopo2025: boolean
}

/** Guia, Tabela 1: informações do SNIS a serem auditadas e certificadas. */
export const INFORMACOES_SNIS: { codigo: string; descricao: string; grupo: string }[] = [
 {
  "codigo": "FN005",
  "descricao": "Receita operacional total (direta + indireta)",
  "grupo": "Contábeis"
 },
 {
  "codigo": "FN001",
  "descricao": "Receita operacional direta total",
  "grupo": "Contábeis"
 },
 {
  "codigo": "FN002",
  "descricao": "Receita operacional direta de água",
  "grupo": "Contábeis"
 },
 {
  "codigo": "FN003",
  "descricao": "Receita operacional direta de esgoto",
  "grupo": "Contábeis"
 },
 {
  "codigo": "FN004",
  "descricao": "Receita operacional indireta",
  "grupo": "Contábeis"
 },
 {
  "codigo": "FN017",
  "descricao": "Despesas totais com os serviços (dts)",
  "grupo": "Contábeis"
 },
 {
  "codigo": "FN015",
  "descricao": "Despesas de Exploração (DEX)",
  "grupo": "Contábeis"
 },
 {
  "codigo": "FN010",
  "descricao": "Despesa com pessoal próprio",
  "grupo": "Contábeis"
 },
 {
  "codigo": "FN011",
  "descricao": "Despesa com produtos químicos",
  "grupo": "Contábeis"
 },
 {
  "codigo": "FN013",
  "descricao": "Despesa com energia elétrica",
  "grupo": "Contábeis"
 },
 {
  "codigo": "FN014",
  "descricao": "Despesa com serviços de terceiros",
  "grupo": "Contábeis"
 },
 {
  "codigo": "FN020",
  "descricao": "Despesa com água importada (bruta ou tratada)",
  "grupo": "Contábeis"
 },
 {
  "codigo": "FN039",
  "descricao": "Despesa com esgoto exportado",
  "grupo": "Contábeis"
 },
 {
  "codigo": "FN021",
  "descricao": "Despesas fiscais ou tributárias computadas na dex",
  "grupo": "Contábeis"
 },
 {
  "codigo": "FN027",
  "descricao": "Outras despesas de exploração",
  "grupo": "Contábeis"
 },
 {
  "codigo": "FN037",
  "descricao": "Despesas totais com o serviço da dívida",
  "grupo": "Contábeis"
 },
 {
  "codigo": "FN016",
  "descricao": "Despesas com juros e encargos do serviço da dívida",
  "grupo": "Contábeis"
 },
 {
  "codigo": "FN019",
  "descricao": "Despesas com depreciação, amortização do ativo diferido e provisão para devedores duvidosos",
  "grupo": "Contábeis"
 },
 {
  "codigo": "FN022",
  "descricao": "Despesas fiscais ou tributárias não computadas na dex",
  "grupo": "Contábeis"
 },
 {
  "codigo": "FN028",
  "descricao": "Outras despesas com os serviços",
  "grupo": "Contábeis"
 },
 {
  "codigo": "FN018",
  "descricao": "Despesas capitalizáveis realizadas pelo prestador de serviços",
  "grupo": "Contábeis"
 },
 {
  "codigo": "FN023",
  "descricao": "Investimento realizado em abastecimento de água pelo prestador de serviços",
  "grupo": "Contábeis"
 },
 {
  "codigo": "FN024",
  "descricao": "Investimento realizado em esgotamento sanitário pelo prestador de serviços",
  "grupo": "Contábeis"
 },
 {
  "codigo": "FN025",
  "descricao": "Outros investimentos realizados pelo prestador de serviços",
  "grupo": "Contábeis"
 },
 {
  "codigo": "FN030",
  "descricao": "Investimento com recursos próprios realizado pelo prestador de serviços",
  "grupo": "Sociais, Econômicas e Comerciais"
 },
 {
  "codigo": "FN031",
  "descricao": "Investimento com recursos onerosos realizado pelo prestador de serviços",
  "grupo": "Sociais, Econômicas e Comerciais"
 },
 {
  "codigo": "FN032",
  "descricao": "Investimento com recursos não onerosos realizado pelo prestador de serviços",
  "grupo": "Sociais, Econômicas e Comerciais"
 },
 {
  "codigo": "FN041",
  "descricao": "Despesas capitalizáveis realizadas pelo(s) município(s)",
  "grupo": "Sociais, Econômicas e Comerciais"
 },
 {
  "codigo": "FN042",
  "descricao": "Investimento realizado em abastecimento de água pelo(s) município(s)",
  "grupo": "Sociais, Econômicas e Comerciais"
 },
 {
  "codigo": "FN043",
  "descricao": "Investimento realizado em esgotamento sanitário pelo(s) município(s)",
  "grupo": "Sociais, Econômicas e Comerciais"
 },
 {
  "codigo": "FN044",
  "descricao": "Outros investimentos realizados pelo(s) município(s)",
  "grupo": "Sociais, Econômicas e Comerciais"
 },
 {
  "codigo": "FN045",
  "descricao": "Investimento com recursos próprios realizado pelo(s) município(s)",
  "grupo": "Sociais, Econômicas e Comerciais"
 },
 {
  "codigo": "FN046",
  "descricao": "Investimento com recursos onerosos realizado pelo(s) municípios(s)",
  "grupo": "Sociais, Econômicas e Comerciais"
 },
 {
  "codigo": "FN047",
  "descricao": "Investimento com recursos não onerosos realizado pelo(s) município(s)",
  "grupo": "Sociais, Econômicas e Comerciais"
 },
 {
  "codigo": "FN051",
  "descricao": "Despesas capitalizáveis realizadas pelo estado",
  "grupo": "Sociais, Econômicas e Comerciais"
 },
 {
  "codigo": "FN052",
  "descricao": "Investimento realizado em abastecimento de água pelo estado",
  "grupo": "Sociais, Econômicas e Comerciais"
 },
 {
  "codigo": "FN053",
  "descricao": "Investimento realizado em esgotamento sanitário pelo estado",
  "grupo": "Sociais, Econômicas e Comerciais"
 },
 {
  "codigo": "FN054",
  "descricao": "Outros investimentos realizados pelo estado",
  "grupo": "Sociais, Econômicas e Comerciais"
 },
 {
  "codigo": "FN055",
  "descricao": "Investimento com recursos próprios realizado pelo estado",
  "grupo": "Sociais, Econômicas e Comerciais"
 },
 {
  "codigo": "FN056",
  "descricao": "Investimento com recursos onerosos realizado pelo estado",
  "grupo": "Sociais, Econômicas e Comerciais"
 },
 {
  "codigo": "FN057",
  "descricao": "Investimento com recursos não onerosos realizado pelo estado",
  "grupo": "Sociais, Econômicas e Comerciais"
 },
 {
  "codigo": "AG001",
  "descricao": "População total atendida com abastecimento de água",
  "grupo": "Sociais, Econômicas e Comerciais"
 },
 {
  "codigo": "AG026",
  "descricao": "População urbana atendida com abastecimento de água",
  "grupo": "Sociais, Econômicas e Comerciais"
 },
 {
  "codigo": "ES001",
  "descricao": "População total atendida com esgotamento sanitário",
  "grupo": "Técnicas e Operacionais"
 },
 {
  "codigo": "ES026",
  "descricao": "População Urbana Atendida com Esgotamento Sanitário",
  "grupo": "Sociais, Econômicas e Comerciais"
 },
 {
  "codigo": "FN006",
  "descricao": "Arrecadação total",
  "grupo": "Sociais, Econômicas e Comerciais"
 },
 {
  "codigo": "FN026",
  "descricao": "Quantidade total de empregados próprios",
  "grupo": "Sociais, Econômicas e Comerciais"
 },
 {
  "codigo": "AG021",
  "descricao": "Quantidade de ligações totais de água",
  "grupo": "Técnicas e Operacionais"
 },
 {
  "codigo": "AG002",
  "descricao": "Quantidade de ligações ativas de água",
  "grupo": "Técnicas e Operacionais"
 },
 {
  "codigo": "AG004",
  "descricao": "Quantidade de ligações ativas de água micromedidas",
  "grupo": "Técnicas e Operacionais"
 },
 {
  "codigo": "AG003",
  "descricao": "Quantidade de economias ativas de água",
  "grupo": "Técnicas e Operacionais"
 },
 {
  "codigo": "AG013",
  "descricao": "Quantidade de economias residenciais ativas de água",
  "grupo": "Técnicas e Operacionais"
 },
 {
  "codigo": "ES002",
  "descricao": "Quantidade de ligações ativas de esgoto",
  "grupo": "Técnicas e Operacionais"
 },
 {
  "codigo": "ES003",
  "descricao": "Quantidade de economias ativas de esgoto",
  "grupo": "Técnicas e Operacionais"
 },
 {
  "codigo": "AG005",
  "descricao": "Extensão da rede de água",
  "grupo": "Técnicas e Operacionais"
 },
 {
  "codigo": "ES004",
  "descricao": "Extensão da rede de esgoto",
  "grupo": "Técnicas e Operacionais"
 },
 {
  "codigo": "AG006",
  "descricao": "Volume de água produzido",
  "grupo": "Técnicas e Operacionais"
 },
 {
  "codigo": "AG010",
  "descricao": "Volume de água consumido",
  "grupo": "Técnicas e Operacionais"
 },
 {
  "codigo": "AG011",
  "descricao": "Volume de água faturado",
  "grupo": "Técnicas e Operacionais"
 },
 {
  "codigo": "AG012",
  "descricao": "Volume de água macromedido",
  "grupo": "Técnicas e Operacionais"
 },
 {
  "codigo": "AG024",
  "descricao": "Volume de água de serviço",
  "grupo": "Técnicas e Operacionais"
 },
 {
  "codigo": "AG018",
  "descricao": "Volume de água tratada importado",
  "grupo": "Técnicas e Operacionais"
 },
 {
  "codigo": "AG019",
  "descricao": "Volume de água tratada exportado",
  "grupo": "Técnicas e Operacionais"
 },
 {
  "codigo": "ES005",
  "descricao": "Volume de esgoto coletado",
  "grupo": "Técnicas e Operacionais"
 },
 {
  "codigo": "ES006",
  "descricao": "Volume de esgoto tratado",
  "grupo": "Técnicas e Operacionais"
 },
 {
  "codigo": "ES007",
  "descricao": "Volume de esgoto faturado",
  "grupo": "Técnicas e Operacionais"
 },
 {
  "codigo": "ES013",
  "descricao": "Volume de esgoto bruto importado",
  "grupo": "Técnicas e Operacionais"
 },
 {
  "codigo": "ES014",
  "descricao": "Volume de esgoto bruto importado tratado nas instalações do importador",
  "grupo": "Técnicas e Operacionais"
 },
 {
  "codigo": "ES015",
  "descricao": "Volume de esgoto bruto exportado tratado nas instalações do importador",
  "grupo": "Técnicas e Operacionais"
 },
 {
  "codigo": "AG028",
  "descricao": "Consumo total de energia elétrica nos sistemas de água",
  "grupo": "Técnicas e Operacionais"
 },
 {
  "codigo": "ES028",
  "descricao": "Consumo total de energia elétrica nos sistemas de esgotos",
  "grupo": "Técnicas e Operacionais"
 },
 {
  "codigo": "QD011",
  "descricao": "Quantidade de extravasamentos de esgotos registrados",
  "grupo": "Técnicas e Operacionais"
 },
 {
  "codigo": "QD026",
  "descricao": "Quantidade de amostras analisadas para aferição de coliformes totais",
  "grupo": "Técnicas e Operacionais"
 },
 {
  "codigo": "QD027",
  "descricao": "Quantidade de amostras analisadas para aferição de coliformes totais com resultados fora do padrão",
  "grupo": "Técnicas e Operacionais"
 }
]

/** Guia, Anexo VIII: testes de controle (119). */
export const CONTROLES_GUIA_2023: ControleGuia[] = [
 {
  "ct": "CT001",
  "processo": "Comercial",
  "subprocesso": "Comercial/ Cadastro e Classificação",
  "objetivo": "Governança",
  "atividade": "Políticas, normas e/ou procedimentos formalmente definidos, atualizados e divulgados a todos os colaboradores envolvidos, que contemplem, entre outros aspectos, os responsáveis, os prazos e a descrição das atividades críticas do processo de cadastro e classificação, tais como: - Cadastro e classificação de novos usuários; - Cadastro de ligações, economias e imóveis; - Cadastro de usuários com…",
  "informacoes": [
   "AG002",
   "AG003",
   "AG004",
   "AG013",
   "AG021",
   "ES002",
   "ES003",
   "FN001",
   "FN002",
   "FN003",
   "FN004",
   "FN005"
  ],
  "riscos": [
   "R1 - Atividades executadas em desacordo com políticas, normas e expectativas dos prestadores de serviço."
  ],
  "fatores": [
   "F1 - Ausência de políticas, normas e/ou procedimentos para atividades críticas do processo.",
   "F2 - Políticas, normas e/ou procedimentos desatualizados, não divulgados e/ou aprovados por profissional não autorizado."
  ],
  "atributos": [
   {
    "numero": 1,
    "titulo": "Existência de normas, políticas e/ou procedimentos."
   },
   {
    "numero": 2,
    "titulo": "Vigência de normas, políticas e/ou procedimentos."
   },
   {
    "numero": 3,
    "titulo": "Divulgação de normas, políticas e/ou procedimentos."
   }
  ],
  "criterios": {
   "NI": "Não possui políticas, normas e/ou procedimentos para as atividades do processo de cadastro e classificação.",
   "PI": "Possui políticas, normas e/ou procedimentos para algumas das atividades do processo ou as diretrizes definidas não estão atualizadas ou formalmente divulgadas aos colaboradores envolvidos nas atividades do processo de cadastro e classificação.",
   "IM": "Possui políticas, normas e/ou procedimentos formalmente definidos, atualizados e divulgados a todos os colaboradores envolvidos nas atividades do processo de cadastro e classificação."
  },
  "auditor_independente": true
 },
 {
  "ct": "CT002",
  "processo": "Comercial",
  "subprocesso": "Comercial/ Cadastro e Classificação",
  "objetivo": "Governança",
  "atividade": "Segregação de funções para as atividades críticas do processo de cadastro e classificação: - Efetivação do cadastro; - Faturamento; - Arrecadação; - Corte e religação.",
  "informacoes": [
   "AG002",
   "AG003",
   "AG004",
   "AG013",
   "AG021",
   "ES002",
   "ES003",
   "FN001",
   "FN002",
   "FN003",
   "FN004",
   "FN005"
  ],
  "riscos": [
   "R1 - Atividades executadas em desacordo com políticas, normas e expectativas dos prestadores de serviço."
  ],
  "fatores": [
   "F4 - Atividades conflitantes realizadas pelo mesmo colaborador, desrespeitando os princípios de segregação de funções."
  ],
  "atributos": [
   {
    "numero": 1,
    "titulo": "Existência de segregação de função entre as atividades listadas na atividade de controle, considerando as atribuições e responsabilidades descritas nas políticas, normas e/ou procedimentos internos ou outros meios que possam evidenciar tais atribuições."
   }
  ],
  "criterios": {
   "NI": "Não há segregação de função entre as atividades listadas na atividade de controle.",
   "PI": "Há segregação parcial entre as atividades listadas na atividade de controle.",
   "IM": "Todas as atividades listadas na atividade de controle estão segregadas."
  },
  "auditor_independente": true
 },
 {
  "ct": "CT003",
  "processo": "Comercial",
  "subprocesso": "Comercial/ Cadastro e Classificação",
  "objetivo": "Governança",
  "atividade": "Procedimentos definidos para concessão, revogação e revisão de acessos do sistema comercial, assegurando que somente usuários autorizados possuem acesso às transações críticas do processo de negócio.",
  "informacoes": [
   "AG002",
   "AG003",
   "AG004",
   "AG010",
   "AG011",
   "AG013",
   "AG021",
   "ES002",
   "ES003",
   "ES005",
   "ES007",
   "FN001",
   "FN002",
   "FN003",
   "FN004",
   "FN005",
   "FN006",
   "QD011"
  ],
  "riscos": [
   "R1 - Atividades executadas em desacordo com políticas, normas e expectativas dos prestadores de serviço."
  ],
  "fatores": [
   "F3 - Acesso indevido e/ou não autorizado às transações críticas dos processos relacionados a geração das informações do prestador."
  ],
  "atributos": [
   {
    "numero": 1,
    "titulo": "Política de gestão de acessos definida."
   },
   {
    "numero": 2,
    "titulo": "Procedimentos de revisão executados no período de certificação, conforme diretrizes internas."
   }
  ],
  "criterios": {
   "NI": "Não possui política de gestão de acessos ou procedimentos definidos para concessão, revogação e revisão dos acessos ao sistema comercial.",
   "PI": "Possui uma política de gestão de acessos que não contempla todos os procedimentos citados na prática de controle (concessão, revogação e revisão) ou não há evidência da realização do procedimento de revisão para a amostra selecionada no atributo 2.",
   "IM": "Possui política de gestão de acessos que contempla todos os procedimentos citados na prática de controle e não foram identificados desvios no teste do Atributo 2."
  },
  "auditor_independente": true
 },
 {
  "ct": "CT004",
  "processo": "Comercial",
  "subprocesso": "Comercial/ Cadastro e Classificação",
  "objetivo": "Governança",
  "atividade": "Monitoramento das transações críticas do processo comercial através da revisão periódica do \"log\" do sistema aplicativo (trilha de auditoria).",
  "informacoes": [
   "AG002",
   "AG003",
   "AG004",
   "AG010",
   "AG011",
   "AG013",
   "AG021",
   "ES002",
   "ES003",
   "ES005",
   "ES007",
   "FN001",
   "FN002",
   "FN003",
   "FN004",
   "FN005",
   "FN006",
   "QD011"
  ],
  "riscos": [
   "R1 - Atividades executadas em desacordo com políticas, normas e expectativas dos prestadores de serviço."
  ],
  "fatores": [
   "F6 - Ausência de rastreamento de transações realizadas no sistema aplicativo e/ou em informações críticas."
  ],
  "atributos": [
   {
    "numero": 1,
    "titulo": "Existência de trilha de auditoria habilitada para as transações críticas do processo comercial."
   },
   {
    "numero": 2,
    "titulo": "Procedimento de monitoramento periódico dos \"logs\" de eventos críticos do sistema comercial."
   }
  ],
  "criterios": {
   "NI": "Não há rastreamento das principais transações do processo comercial, seja através de relatórios extraídos do sistema ou de trilha de auditoria do banco de dados.",
   "PI": "Apesar do sistema ou banco de dados possibilitar o rastreamento das principais transações do processo comercial, não há procedimento ou ferramentas específicas para revisão periódica do \"log\" de eventos críticos do sistema.",
   "IM": "Há rastreamento das principais transações do processo comercial, sendo possível identificar a data, horário, transação e usuário responsável por inclusões, alterações ou exclusões de registros, bem como há procedimento estabelecido e/ou ferramentas específicas para revisão periódica do \"log\" de eventos críticos do sistema."
  },
  "auditor_independente": true
 },
 {
  "ct": "CT005",
  "processo": "Comercial",
  "subprocesso": "Comercial/ Cadastro e Classificação",
  "objetivo": "Ocorrência / Precisão / Exatidão",
  "atividade": "Consistências automáticas para restringir o cadastramento de clientes em duplicidade e/ou o preenchimento incorreto de campos-chave (exemplos: razão social, CNPJ/CPF, endereço, inscrição do imóvel).",
  "informacoes": [
   "AG002",
   "AG003",
   "AG004",
   "AG013",
   "AG021",
   "ES002",
   "ES003",
   "FN001",
   "FN002",
   "FN003",
   "FN004",
   "FN005"
  ],
  "riscos": [
   "R2 - Faturamento incorreto ou incompleto de usuários."
  ],
  "fatores": [
   "F7 - Consumidores e Serviços (adicionais e tarifários) cadastrados em duplicidade ou com campos-chave e valores inconsistentes."
  ],
  "atributos": [
   {
    "numero": 1,
    "titulo": "Sistema de gestão restringindo o cadastramento de clientes em duplicidade e/ou preenchimento incorreto de campos-chave."
   }
  ],
  "criterios": {
   "NI": "Não há consistências automáticas para restringir o cadastramento em duplicidade e o preenchimento incorreto dos campos-chave.",
   "PI": "Não há consistências automáticas para restringir o cadastramento em duplicidade ou o preenchimento incorreto de todos os campos-chave.",
   "IM": "Há consistências automáticas para restringir o cadastramento em duplicidade e o preenchimento incorreto de todos os campos-chave."
  },
  "auditor_independente": true
 },
 {
  "ct": "CT006",
  "processo": "Comercial",
  "subprocesso": "Comercial/ Cadastro e Classificação",
  "objetivo": "Ocorrência / Integridade",
  "atividade": "Atualização tempestiva do cadastro com base nas informações verificadas em campo pelos agentes fiscalizadores, a partir de vínculo sistêmico com o fechamento da Ordem de Serviço correspondente.",
  "informacoes": [
   "AG002",
   "AG003",
   "AG004",
   "AG013",
   "AG021",
   "ES002",
   "ES003",
   "FN001",
   "FN002",
   "FN003",
   "FN004",
   "FN005"
  ],
  "riscos": [
   "R2 - Faturamento incorreto ou incompleto de usuários."
  ],
  "fatores": [
   "F7 - Consumidores e Serviços (adicionais e tarifários) cadastrados em duplicidade ou com campos-chave e valores inconsistentes."
  ],
  "atributos": [
   {
    "numero": 1,
    "titulo": "Atualização automática no sistema comercial mediante fechamento da ordem de serviço."
   }
  ],
  "criterios": {
   "NI": "Não há vínculo entre a ordem de serviço e o cadastro de consumidores. As atualizações são realizadas manualmente após a baixa da ordem de serviço.",
   "PI": "Há vínculo entre a ordem de serviço e o cadastro de clientes apenas para um dos cenários simulados.",
   "IM": "Há vínculo entre a ordem de serviço e o cadastro de consumidores para todos os cenários simulados, permitindo atualização automática com base em informações verificadas em campo pelos agentes fiscalizadores, seja de forma direta ou após revisão ou aprovação por um nível de supervisão adequado."
  },
  "auditor_independente": true
 },
 {
  "ct": "CT007",
  "processo": "Comercial",
  "subprocesso": "Comercial/ Cadastro e Classificação",
  "objetivo": "Ocorrência / Integridade",
  "atividade": "Críticas automáticas para cadastramento e manutenção de clientes no benefício da Tarifa Social, conforme critérios definidos pela entidade reguladora.",
  "informacoes": [
   "FN001",
   "FN002",
   "FN003",
   "FN005"
  ],
  "riscos": [
   "R2 - Faturamento incorreto ou incompleto de usuários."
  ],
  "fatores": [
   "F7 - Consumidores e Serviços (adicionais e tarifários) cadastrados em duplicidade ou com campos-chave e valores inconsistentes."
  ],
  "atributos": [
   {
    "numero": 1,
    "titulo": "Cadastramento e manutenção do benefício de Tarifa Social para usuários que não cumprem os requisitos estabelecidos pela entidade reguladora."
   }
  ],
  "criterios": {
   "NI": "O sistema de gestão / comercial não possui consistências para cadastramento e manutenção de clientes no benefício da Tarifa Social, conforme critérios definidos pela entidade reguladora.",
   "PI": "O sistema de gestão / comercial possui consistências para cadastramento e manutenção de clientes no benefício da Tarifa Social apenas para alguns dos critérios parametrizáveis definidos pela entidade reguladora.",
   "IM": "O sistema de gestão / comercial possui consistências para cadastramento e manutenção de clientes no benefício da Tarifa Social, conforme critérios definidos pela entidade reguladora."
  },
  "auditor_independente": true
 },
 {
  "ct": "CT008",
  "processo": "Comercial",
  "subprocesso": "Comercial/ Cadastro e Classificação",
  "objetivo": "Ocorrência / Integridade",
  "atividade": "Monitoramento periódico da base cadastral, a fim de verificar se os usuários estão enquadrados nos critérios adequados.",
  "informacoes": [
   "AG002",
   "AG003",
   "AG021",
   "FN001",
   "FN002",
   "FN003",
   "FN005"
  ],
  "riscos": [
   "R2 - Faturamento incorreto ou incompleto de usuários."
  ],
  "fatores": [
   "F7 - Consumidores e Serviços (adicionais e tarifários) cadastrados em duplicidade ou com campos-chave e valores inconsistentes."
  ],
  "atributos": [
   {
    "numero": 1,
    "titulo": "Realização de monitoramento periódico da base cadastral."
   }
  ],
  "criterios": {
   "NI": "Não há um monitoramento periódico da base cadastral, seja através de diretrizes às equipes de campo ou monitoramento periódico de distorções de consumo.",
   "PI": "O monitoramento da base cadastral é realizado apenas pelas indicações das equipes de campo e não há um monitoramento periódico de distorções de consumo. ou O monitoramento da base cadastral é realizado apenas através do monitoramento periódico de distorções de consumo e não há diretrizes às equipes de campo das atividades que devem ser verificadas para identificação de possíveis inconsistências cadastrais.",
   "IM": "Há monitoramento periódico da base cadastral através de diretrizes às equipes de campo e monitoramento periódico de distorções de consumo."
  },
  "auditor_independente": true
 },
 {
  "ct": "CT009",
  "processo": "Comercial",
  "subprocesso": "Comercial/ Cadastro e Hidrometração",
  "objetivo": "Precisão / Exatidão",
  "atividade": "Hidrometração das ligações ativas de água, incluindo aquelas que possuem fonte de abastecimento alternativa.",
  "informacoes": [
   "AG010",
   "AG011",
   "ES005",
   "ES007",
   "FN001",
   "FN002",
   "FN003",
   "FN005"
  ],
  "riscos": [
   "R3 - Estimativas incorretas de consumo."
  ],
  "fatores": [
   "F11 - Ausência de hidrometração nas ligações e/ou economias."
  ],
  "atributos": [
   {
    "numero": 1,
    "titulo": "Hidrometração das ligações ativas de água."
   }
  ],
  "criterios": {
   "NI": "Não há vínculo entre a ligação e o hidrômetro instalado, impossibilitando a apuração consistente do índice de hidrometração do prestador ou o índice de hidrometração apurado é inferior a 80%.",
   "PI": "Percentual de hidrometração encontra-se entre 80% e 95%.",
   "IM": "Percentual de hidrometração é superior a 95%."
  },
  "auditor_independente": false
 },
 {
  "ct": "CT010",
  "processo": "Comercial",
  "subprocesso": "Comercial/ Cadastro e Hidrometração",
  "objetivo": "Precisão / Exatidão",
  "atividade": "Verificação e/ou substituição periódica dos hidrômetros, conforme estabelecido na legislação metrológica em vigor",
  "informacoes": [
   "AG010",
   "AG011",
   "ES005",
   "ES007",
   "FN001",
   "FN002",
   "FN003",
   "FN005"
  ],
  "riscos": [
   "R2 - Faturamento incorreto ou incompleto de usuários."
  ],
  "fatores": [
   "F8 - Ausência de verificação / substituição periódica dos hidrômetros instalados ou em espaço de tempo superior ao estabelecido na legislação em vigor."
  ],
  "atributos": [
   {
    "numero": 1,
    "titulo": "Tempo médio de substituição/ última verificação dos hidrômetros instalados."
   },
   {
    "numero": 2,
    "titulo": "Análise das datas de instalação e/ou verificação dos hidrômetros."
   }
  ],
  "criterios": {
   "NI": "Não há registro das datas de instalação e/ou verificação, impossibilitando a apuração consistente do tempo médio.",
   "PI": "Tempo médio de substituição ou verificação maior que 07 anos ou periodicidade estabelecida na legislação metrológica em vigor ou houve desvios no teste de checagem das ordens de serviço do Atributo 2.",
   "IM": "Tempo médio de substituição ou verificação menor que 07 anos ou periodicidade estabelecida na legislação metrológica em vigor e não houve desvios no teste de checagem da ordens de serviço do Atributo 2."
  },
  "auditor_independente": false
 },
 {
  "ct": "CT011",
  "processo": "Comercial",
  "subprocesso": "Comercial / Leitura e Faturamento",
  "objetivo": "Governança",
  "atividade": "Políticas, procedimentos e normas formalmente definidos, atualizados e divulgados a todos os colaboradores envolvidos, que contemplem, entre outros aspectos, os responsáveis, os prazos e a descrição das atividades críticas dos Processos de Leitura e Faturamento, tais como: - Definição de cronograma de leitura e de meios de carregamento e retorno dos dados; - Leitura de hidrômetros e faturamento…",
  "informacoes": [
   "AG010",
   "AG011",
   "ES005",
   "ES007",
   "FN001",
   "FN002",
   "FN003",
   "FN004",
   "FN005"
  ],
  "riscos": [
   "R1 - Atividades executadas em desacordo com políticas, normas e expectativas dos prestadores de serviço."
  ],
  "fatores": [
   "F1 - Ausência de políticas, normas e/ou procedimentos para atividades críticas do processo.",
   "F2 - Políticas, normas e/ou procedimentos desatualizados, não divulgados e/ou aprovados por profissional não autorizado."
  ],
  "atributos": [
   {
    "numero": 1,
    "titulo": "Existência de normas, políticas e/ou procedimentos."
   },
   {
    "numero": 2,
    "titulo": "Vigência de normas, políticas e/ou procedimentos."
   },
   {
    "numero": 3,
    "titulo": "Divulgação de normas, políticas e/ou procedimentos."
   }
  ],
  "criterios": {
   "NI": "Não possui políticas, normas e/ou procedimentos para as atividades do processo de leitura e faturamento.",
   "PI": "Possui políticas, normas e/ou procedimentos para algumas das atividades do processo ou as diretrizes definidas não estão atualizadas ou formalmente divulgadas aos colaboradores envolvidos nas atividades do processo de leitura e faturamento.",
   "IM": "Possui políticas, normas e/ou procedimentos formalmente definidos, atualizados e divulgados a todos os colaboradores envolvidos nas atividades do processo de leitura e faturamento."
  },
  "auditor_independente": true
 },
 {
  "ct": "CT012",
  "processo": "Comercial",
  "subprocesso": "Comercial / Leitura e Faturamento",
  "objetivo": "Governança",
  "atividade": "Segregação de funções entre os responsáveis pela realização das atividades críticas de: - Processamento em campo da leitura; - Registro de tarifas no sistema comercial; - Processamento do faturamento; - Retificação e cancelamento de contas; - Monitoramento de variações e/ou anormalidades no faturamento.",
  "informacoes": [
   "AG010",
   "AG011",
   "ES005",
   "ES007",
   "FN001",
   "FN002",
   "FN003",
   "FN004",
   "FN005"
  ],
  "riscos": [
   "R1 - Atividades executadas em desacordo com políticas, normas e expectativas dos prestadores de serviço."
  ],
  "fatores": [
   "F4 - Atividades conflitantes realizadas pelo mesmo colaborador, desrespeitando os princípios de segregação de funções."
  ],
  "atributos": [
   {
    "numero": 1,
    "titulo": "Existência de segregação de função entre as atividades listadas na atividade de controle, considerando as atribuições e responsabilidades descritas nas políticas, normas e/ou procedimentos internos ou outros meios que possam evidenciar tais atribuições."
   }
  ],
  "criterios": {
   "NI": "Não há segregação de função entre as atividades listadas na atividade de controle.",
   "PI": "Há segregação parcial entre as atividades listadas na atividade de controle.",
   "IM": "Todas as atividades listadas na atividade de controle estão segregadas."
  },
  "auditor_independente": true
 },
 {
  "ct": "CT013",
  "processo": "Comercial",
  "subprocesso": "Comercial / Leitura e Faturamento",
  "objetivo": "Governança",
  "atividade": "Definição de níveis e limites de autoridade para as atividades críticas dos processos de leitura e faturamento: - Aprovação de inclusões ou alterações na estrutura tarifária cadastrada no sistema de gestão. - Aprovação de alterações nos dados de leitura. - Aprovação para retificação de contas. - Aprovação do cancelamento de contas. - Aprovação de abono de juros e multas",
  "informacoes": [
   "AG010",
   "AG011",
   "ES005",
   "ES007",
   "FN001",
   "FN002",
   "FN003",
   "FN004",
   "FN005"
  ],
  "riscos": [
   "R1 - Atividades executadas em desacordo com políticas, normas e expectativas dos prestadores de serviço."
  ],
  "fatores": [
   "F5 - Limites de alçada não definidos ou incompatíveis com as atribuições do colaborador."
  ],
  "atributos": [
   {
    "numero": 1,
    "titulo": "Limites de autoridade definidos para as principais atividades do processo de leitura e faturamento."
   }
  ],
  "criterios": {
   "NI": "Limites de autoridade não definidos para as atividades citadas na prática de controle.",
   "PI": "Limites de autoridade definidos para algumas das atividades listadas na prática de controle.",
   "IM": "Limites de autoridade definidos para a totalidade das atividades listadas na prática de controle."
  },
  "auditor_independente": true
 },
 {
  "ct": "CT014",
  "processo": "Comercial",
  "subprocesso": "Comercial / Leitura e Faturamento",
  "objetivo": "Integridade / Precisão / Exatidão",
  "atividade": "Registro das leituras dos consumidores através de dispositivos automatizados (microcoletores ou PDA’s) integrados ao sistema comercial para faturamento automático e apresentando críticas quanto aos valores medidos",
  "informacoes": [
   "AG010",
   "AG011",
   "ES005",
   "ES007",
   "FN001",
   "FN002",
   "FN003",
   "FN005"
  ],
  "riscos": [
   "R2 - Faturamento incorreto ou incompleto de usuários."
  ],
  "fatores": [
   "F9 - Leitura manual do consumo."
  ],
  "atributos": [
   {
    "numero": 1,
    "titulo": "Utilização de dispositivos automatizados (microcoletores ou PDA's) para registro das leituras."
   },
   {
    "numero": 2,
    "titulo": "Integração dos dispositivos de coleta com o sistema comercial mediante a transmissão de dados para faturamento."
   },
   {
    "numero": 3,
    "titulo": "Dispositivos parametrizados para crítica automática quando do input de valores não usuais."
   }
  ],
  "criterios": {
   "NI": "O registro das leituras é realizado através de fichas de leitura impressas preenchidas manualmente.",
   "PI": "Menos de 80% das leituras são realizadas através de dispositivos automatizados ou não há integração do coletor com o sistema comercial ou os dispositivos não apresentam crítica automática quando do input de valores não usuais.",
   "IM": "Mais de 80% do registro das leituras é realizado através de dispositivos automatizados, bem como existe integração do coletor com o sistema comercial e os dispositivo estão parametrizados para crítica automática quando do input de valores não usuais."
  },
  "auditor_independente": true
 },
 {
  "ct": "CT015",
  "processo": "Comercial",
  "subprocesso": "Comercial / Leitura e Faturamento",
  "objetivo": "Ocorrência / Integridade / Precisão / Exatidão",
  "atividade": "Cadastro no sistema comercial de todos os serviços prestados e taxas cobradas vinculados às receitas indiretas com realização de consistência para cobrança automática mediante fechamento da ordem de serviço.",
  "informacoes": [
   "FN004",
   "FN005"
  ],
  "riscos": [
   "R2 - Faturamento incorreto ou incompleto de usuários."
  ],
  "fatores": [
   "F7 - Consumidores e Serviços (adicionais e tarifários) cadastrados em duplicidade ou com campos-chave e valores inconsistentes."
  ],
  "atributos": [
   {
    "numero": 1,
    "titulo": "Cadastro no sistema comercial dos serviços adicionais e taxas vinculadas às receitas operacionais indiretas."
   },
   {
    "numero": 2,
    "titulo": "Verificar se o sistema possui vínculo com a ordem de serviço para faturamento automático após o seu encerramento."
   }
  ],
  "criterios": {
   "NI": "Serviços e taxas vinculados às receitas indiretas não estão cadastrados no sistema comercial e não há consistência para cobrança automática mediante fechamento da ordem de serviço.",
   "PI": "Serviços e taxas vinculados às receitas indiretas estão cadastrados no sistema comercial, entretanto não há consistência para cobrança automática ou a simulação realizada evidenciou problemas na cobrança do cliente.",
   "IM": "Serviços e taxas vinculados às receitas indiretas estão cadastrados no sistema comercial, com consistências para cobrança automática e sem desvios na simulação de cobrança realizada."
  },
  "auditor_independente": true
 },
 {
  "ct": "CT016",
  "processo": "Comercial",
  "subprocesso": "Comercial / Leitura e Faturamento",
  "objetivo": "Ocorrência / Integridade / Precisão / Exatidão",
  "atividade": "Faturamento automático dos clientes de acordo com as leituras registradas, contratos estabelecidos, consumo médio ou mínimo para os clientes ativos que apresentarem irregularidades na leitura.",
  "informacoes": [
   "AG010",
   "AG011",
   "ES005",
   "ES007",
   "FN001",
   "FN002",
   "FN003",
   "FN005"
  ],
  "riscos": [
   "R2 - Faturamento incorreto ou incompleto de usuários."
  ],
  "fatores": [
   "F7 - Consumidores e Serviços (adicionais e tarifários) cadastrados em duplicidade ou com campos-chave e valores inconsistentes."
  ],
  "atributos": [
   {
    "numero": 1,
    "titulo": "Faturamento automático dos clientes por meio do sistema comercial."
   }
  ],
  "criterios": {
   "NI": "O faturamento não é realizado de forma automática pelo sistema.",
   "PI": "O sistema está parametrizado para faturar automaticamente os clientes, porém foi identificada exceção em alguma das simulações realizadas.",
   "IM": "O sistema está parametrizado para faturar automaticamente os clientes e nenhuma exceção foi identificada nas simulações realizadas."
  },
  "auditor_independente": true
 },
 {
  "ct": "CT017",
  "processo": "Comercial",
  "subprocesso": "Comercial / Leitura e Faturamento",
  "objetivo": "Ocorrência / Precisão / Exatidão",
  "atividade": "Análise crítica das retificações de contas ocorridas no ciclo de faturamento",
  "informacoes": [
   "AG010",
   "AG011",
   "ES005",
   "ES007",
   "FN001",
   "FN002",
   "FN003",
   "FN004",
   "FN005"
  ],
  "riscos": [
   "R4 - Retificação em valor divergente do devido ou cancelamento indevido de contas."
  ],
  "fatores": [
   "F12 - Ausência de monitoramento das retificações e cancelamentos de contas."
  ],
  "atributos": [
   {
    "numero": 1,
    "titulo": "Procedimento de análise das contas retificadas no ciclo de faturamento."
   },
   {
    "numero": 2,
    "titulo": "Revisão de contas retificadas e canceladas realizada adequadamente."
   }
  ],
  "criterios": {
   "NI": "Não há procedimento definido de análise das retificações de conta ou o prestador não conseguiu evidenciar que as análises foram realizadas no ano de certificação.",
   "PI": "Há procedimento definido de análise das retificações de conta, porém esse não contempla todos os aspectos necessários descritos no teste de controle ou o procedimento não foi realizado para todos os meses selecionados no atributo 2 ou, apensar da análise ser realizada de forma automática, não foi possível evidenciar que as inconsistências sinalizadas pelo sistema são objeto de análise por uma alçada competente do prestador.",
   "IM": "Há procedimento definido de análise das retificações, considerando todos os aspectos necessários listados no teste de controle, e o procedimento foi realizado adequadamente para todos os meses selecionados no atributo 2 ou a análise é realizada de forma automática pelo sistema e foi possível constatar que as inconsistências sinalizadas pelo sistema são objeto de análise por uma alçada competente do prestador."
  },
  "auditor_independente": true
 },
 {
  "ct": "CT018",
  "processo": "Comercial",
  "subprocesso": "Comercial/ Arrecadação",
  "objetivo": "Ocorrência / Precisão / Exatidão",
  "atividade": "Cálculo e cobrança automático de multa de mora e juros moratórios, pro-rata-die, de acordo com as políticas de cobrança homologadas pela entidade reguladora",
  "informacoes": [
   "FN004",
   "FN005",
   "FN006"
  ],
  "riscos": [
   "R5 - Informações contábeis incorretas, incompletas ou em desacordo com exigências legais ou normas estabelecidas pelos órgãos reguladores."
  ],
  "fatores": [
   "F10 - Ausência de cálculo automático de multas e juros moratórios."
  ],
  "atributos": [
   {
    "numero": 1,
    "titulo": "Parametrização sistêmica para cálculo automático de juros moratórios e multa de mora."
   }
  ],
  "criterios": {
   "NI": "Sistema de gestão não calcula automaticamente juros moratórios e multa de mora ou calcula de forma divergente à política de cobrança do prestador e/ou resolução definida pela entidade reguladora.",
   "PI": "Sistema de gestão calcula automaticamente juros moratórios e multa de mora em consonância com a política de cobrança do prestador e/ou resolução definida pela entidade reguladora, porém não há consistências sistêmicas para cobrança automática no mês posterior.",
   "IM": "Sistema de gestão calcula automaticamente juros moratórios e multa de mora em consonância com a política de cobrança do prestador e/ou resolução definida pela entidade reguladora e há parametrização sistêmica para cobrança no mês posterior."
  },
  "auditor_independente": true
 },
 {
  "ct": "CT019",
  "processo": "Comercial",
  "subprocesso": "Comercial/ Contábil",
  "objetivo": "Integridade / Corte / Competência / Classificação / Precisão / Exatidão",
  "atividade": "Contabilização automática das receitas provenientes do faturamento em centro de lucro / conta contábil específica por município e atividade",
  "informacoes": [
   "FN001",
   "FN002",
   "FN003",
   "FN004",
   "FN005"
  ],
  "riscos": [
   "R5 - Informações contábeis incorretas, incompletas ou em desacordo com exigências legais ou normas estabelecidas pelos órgãos reguladores."
  ],
  "fatores": [
   "F14 - Ausência de segregação das receitas em centro de lucro / conta contábil por município e atividade.",
   "F71 - Contabilização manual das receitas provenientes do sistema comercial ou de faturamento."
  ],
  "atributos": [
   {
    "numero": 1,
    "titulo": "Registro automático dos dados de faturamento na contabilidade com a segurança adequada no processo."
   },
   {
    "numero": 2,
    "titulo": "Segregação das receitas na contabilidade em centros de lucro / contas contábeis por município e atividade (água e esgoto)."
   },
   {
    "numero": 3,
    "titulo": "Verificar se as receitas foram corretamente contabilizadas no período de auditoria, a partir dos dados de faturamento e considerando valor, competência e classificação."
   }
  ],
  "criterios": {
   "NI": "A contabilização é realizada manualmente mediante análise das contas faturadas e/ou não há segregação das receitas em centro de lucro / conta contábil por município e atividade.",
   "PI": "A contabilização é realizada de forma automática, porém sem segurança devida no processo de integração entre sistemas. Ou A contabilização das receitas é realizada de forma automática, com segurança adequada no processo de integração entre sistemas, segregadas em centro de lucro / conta contábil específica por município e atividade, porém foram identificados desvios relevantes no teste de efetividade do Atributo 3.",
   "IM": "A contabilização das receitas é realizada de forma automática, com segurança adequada no processo de integração entre sistemas, segregadas em centro de lucro / conta contábil específica por município e atividade e não foram identificados desvios relevantes no teste de efetividade do Atributo 3."
  },
  "auditor_independente": true
 },
 {
  "ct": "CT020",
  "processo": "Comercial",
  "subprocesso": "Comercial/ Arrecadação",
  "objetivo": "Governança",
  "atividade": "Políticas, procedimentos e normas formalmente definidos, atualizados e divulgados a todos os colaboradores envolvidos, que contemplem, entre outros aspectos, os responsáveis, os prazos e a descrição das atividades críticas do processo de arrecadação, tais como: - Conciliação com extratos bancários; - Efetivação de baixas manuais;",
  "informacoes": [
   "FN006"
  ],
  "riscos": [
   "R1 - Atividades executadas em desacordo com políticas, normas e expectativas dos prestadores de serviço."
  ],
  "fatores": [
   "F2 - Políticas, normas e/ou procedimentos desatualizados, não divulgados e/ou aprovados por profissional não autorizado."
  ],
  "atributos": [
   {
    "numero": 1,
    "titulo": "Existência de normas, políticas e/ou procedimentos."
   },
   {
    "numero": 2,
    "titulo": "Vigência de normas, políticas e/ou procedimentos."
   },
   {
    "numero": 3,
    "titulo": "Divulgação de normas, políticas e/ou procedimentos."
   }
  ],
  "criterios": {
   "NI": "Não possui políticas, normas e/ou procedimentos para as atividades do processo de arrecadação.",
   "PI": "Possui políticas, normas e/ou procedimentos para algumas das atividades do processo ou as diretrizes definidas não estão atualizadas ou formalmente divulgadas aos colaboradores envolvidos nas atividades do processo de arrecadação.",
   "IM": "Possui políticas, normas e/ou procedimentos formalmente definidos, atualizados e divulgados a todos os colaboradores envolvidos nas atividades do processo de arrecadação."
  },
  "auditor_independente": true
 },
 {
  "ct": "CT021",
  "processo": "Comercial",
  "subprocesso": "Comercial/ Arrecadação",
  "objetivo": "Governança",
  "atividade": "Segregação de funções entre os responsáveis por: - Processamento do faturamento; - Conciliação bancária.",
  "informacoes": [
   "FN006"
  ],
  "riscos": [
   "R1 - Atividades executadas em desacordo com políticas, normas e expectativas dos prestadores de serviço."
  ],
  "fatores": [
   "F4 - Atividades conflitantes realizadas pelo mesmo colaborador, desrespeitando os princípios de segregação de funções."
  ],
  "atributos": [
   {
    "numero": 1,
    "titulo": "Existência de segregação de função entre as atividades listadas na atividade de controle, considerando as atribuições e responsabilidades descritas nas políticas, normas e/ou procedimentos internos ou outros meios que possam evidenciar tais atribuições."
   }
  ],
  "criterios": {
   "NI": "Não há segregação de função entre as atividades listadas na atividade de controle.",
   "IM": "As atividades listadas na atividade de controle estão segregadas em áreas distintas."
  },
  "auditor_independente": true
 },
 {
  "ct": "CT022",
  "processo": "Comercial",
  "subprocesso": "Comercial/ Arrecadação",
  "objetivo": "Integridade / Precisão / Exatidão",
  "atividade": "Consistência entre os módulos de faturamento e contas a receber, garantindo que os recebíveis sejam gerados de forma íntegra",
  "informacoes": [
   "FN006"
  ],
  "riscos": [
   "R5 - Informações contábeis incorretas, incompletas ou em desacordo com exigências legais ou normas estabelecidas pelos órgãos reguladores."
  ],
  "fatores": [
   "F13 - Ausência de consistência entre os sistemas comercial e contábil / financeiro."
  ],
  "atributos": [
   {
    "numero": 1,
    "titulo": "Consistência entre os módulos de faturamento e o módulo financeiro."
   }
  ],
  "criterios": {
   "NI": "Não há consistência entre os módulos / sistemas financeiro e comercial / faturamento.",
   "PI": "Há integração entre os módulos / sistemas financeiro e comercial / faturamento, porém sem a devida segurança no processo de transferência dos dados ou a simulação realizada no teste B apresentou inconsistências relevantes.",
   "IM": "Há integração entre os módulos / sistemas financeiro e comercial / faturamento, com a devida segurança no processo de transferência dos dados e a simulação realizada no teste B não apresentou inconsistências relevantes."
  },
  "auditor_independente": true
 },
 {
  "ct": "CT023",
  "processo": "Comercial",
  "subprocesso": "Comercial/ Arrecadação",
  "objetivo": "Integridade / Precisão / Exatidão",
  "atividade": "Transferência e processamento automático de arquivos enviados pelos Bancos e Agentes Arrecadadores com acesso restrito ao(s) diretório(s) de armazenamento e bloqueio para alteração.",
  "informacoes": [
   "FN006"
  ],
  "riscos": [
   "R6 - Posição divergente entre o contas a receber e movimentação bancária."
  ],
  "fatores": [
   "F15 - Ausência de processamento automático dos arquivos bancários."
  ],
  "atributos": [
   {
    "numero": 1,
    "titulo": "Transferência e processamento automático dos arquivos enviados pelos Bancos e Agentes Arrecadadores para o sistema de gestão para baixa do contas a receber."
   },
   {
    "numero": 2,
    "titulo": "Armazenamento adequado dos arquivos de transferência."
   }
  ],
  "criterios": {
   "NI": "Não há transferência eletrônica de dados (EDI) para processamento automático das baixas dos títulos a receber.",
   "PI": "Há transferência eletrônica de dados (EDI), porém sem segurança adequada ou com inconsistências, como exemplo: divergência nos valores baixados, ausência de baixa ou erros na importação sem emissão de alertas ou relatórios que permitam rastrear o problema.",
   "IM": "Há transferência eletrônica de dados (EDI) com segurança adequada e não houve inconsistências no processo de transferência."
  },
  "auditor_independente": true
 },
 {
  "ct": "CT024",
  "processo": "Comercial",
  "subprocesso": "Comercial/ Arrecadação",
  "objetivo": "Ocorrência / Precisão / Exatidão",
  "atividade": "Conciliação periódica entre Contas a Receber, Extratos Bancários e Contabilidade.",
  "informacoes": [
   "FN006"
  ],
  "riscos": [
   "R6 - Posição divergente entre o contas a receber e movimentação bancária."
  ],
  "fatores": [
   "F16 - Ausência de procedimento para conciliação periódica."
  ],
  "atributos": [
   {
    "numero": 1,
    "titulo": "Conciliação periódica entre contas a receber, extratos bancários e contabilidade."
   }
  ],
  "criterios": {
   "NI": "Não há procedimento de conciliação periódica entre contas a receber, extratos bancários e contabilidade.",
   "PI": "Há procedimento de conciliação periódica, no entanto não foi possível evidenciar sua realização para a totalidade de meses / dias selecionados ou a simulação e/ou walkthrough realizado apresentou desvios para os prestadores em que a conciliação é realizada de forma automática.",
   "IM": "Há procedimento de conciliação periódica e foi possível evidenciar sua realização para todos os meses / dias selecionados ou a conciliação é realizada de forma automática pelo sistema e não foram encontrados desvios na simulação e/ou walkthrough realizado."
  },
  "auditor_independente": true
 },
 {
  "ct": "CT025",
  "processo": "Recursos Humanos",
  "subprocesso": "Folha de Pagamento",
  "objetivo": "Governança",
  "atividade": "Políticas, normas e/ou procedimentos formalmente definidos, atualizados e divulgados a todos os colaboradores envolvidos, que contemplem, entre outros aspectos, os responsáveis, os prazos e a descrição das atividades críticas do processo de folha de pagamento, tais como: - Admissão de pessoal; - Gestão do cadastro de colaboradores (inclusões e alterações); - Cadastramento e cálculo de benefícios…",
  "informacoes": [
   "FN010",
   "FN026"
  ],
  "riscos": [
   "R1 - Atividades executadas em desacordo com políticas, normas e expectativas dos prestadores de serviço."
  ],
  "fatores": [
   "F1 - Ausência de políticas, normas e/ou procedimentos para atividades críticas do processo.",
   "F2 - Políticas, normas e/ou procedimentos desatualizados, não divulgados e/ou aprovados por profissional não autorizado."
  ],
  "atributos": [
   {
    "numero": 1,
    "titulo": "Existência de normas, políticas e/ou procedimentos."
   },
   {
    "numero": 2,
    "titulo": "Vigência de normas, políticas e/ou procedimentos."
   },
   {
    "numero": 3,
    "titulo": "Divulgação de normas, políticas e/ou procedimentos."
   }
  ],
  "criterios": {
   "NI": "Não possui políticas, normas e/ou procedimentos para as atividades do processo de folha de pagamento.",
   "PI": "Possui políticas, normas e/ou procedimentos para algumas das atividades do processo ou as diretrizes definidas não estão atualizadas ou formalmente divulgadas aos colaboradores envolvidos nas atividades do processo de folha de pagamento.",
   "IM": "Possui políticas, normas e/ou procedimentos formalmente definidos, atualizados e divulgados a todos os colaboradores envolvidos nas atividades do processo de folha de pagamento."
  },
  "auditor_independente": true
 },
 {
  "ct": "CT026",
  "processo": "Recursos Humanos",
  "subprocesso": "Folha de Pagamento",
  "objetivo": "Governança",
  "atividade": "Segregação de funções para as atividades críticas do processo de Folha de Pagamento: - Registro e Manutenção do cadastro de colaboradores; - Processamento da folha de pagamento e rescisões; - Conferência e aprovação dos cálculos; - Contabilização das despesas/custos sobre a folha de pagamento.",
  "informacoes": [
   "FN010",
   "FN026"
  ],
  "riscos": [
   "R1 - Atividades executadas em desacordo com políticas, normas e expectativas dos prestadores de serviço.",
   "R7 - Cálculo incorreto de valores sobre a folha de pagamento (proventos, descontos, encargos, impostos, benefício, PLR, pró-labore, férias, horas extras, comissões, stock option e rescisões)."
  ],
  "fatores": [
   "F4 - Atividades conflitantes realizadas pelo mesmo colaborador, desrespeitando os princípios de segregação de funções."
  ],
  "atributos": [
   {
    "numero": 1,
    "titulo": "Existência de segregação de função entre as atividades listadas na atividade de controle, considerando as atribuições e responsabilidades descritas nas políticas, normas e/ou procedimentos internos ou outros meios que possam evidenciar tais atribuições."
   }
  ],
  "criterios": {
   "NI": "Não há segregação de função entre as atividades listadas na atividade de controle.",
   "PI": "Há segregação parcial entre as atividades listadas na atividade de controle.",
   "IM": "Todas as atividades listadas na atividade de controle estão segregadas."
  },
  "auditor_independente": true
 },
 {
  "ct": "CT027",
  "processo": "Recursos Humanos",
  "subprocesso": "Folha de Pagamento",
  "objetivo": "Governança",
  "atividade": "Procedimentos definidos para concessão, revogação e revisão de acessos do sistema de folha de pagamento, assegurando que somente usuários autorizados possuem acesso às transações críticas do processo de negócio.",
  "informacoes": [
   "FN010",
   "FN026"
  ],
  "riscos": [
   "R1 - Atividades executadas em desacordo com políticas, normas e expectativas dos prestadores de serviço."
  ],
  "fatores": [
   "F3 - Acesso indevido e/ou não autorizado às transações críticas dos processos relacionados a geração das informações do prestador."
  ],
  "atributos": [
   {
    "numero": 1,
    "titulo": "Política de gestão de acessos definida."
   },
   {
    "numero": 2,
    "titulo": "Procedimentos de revisão executados no período de certificação, conforme diretrizes internas."
   }
  ],
  "criterios": {
   "NI": "Não possui política de gestão de acessos ou procedimentos definidos para concessão, revogação e revisão dos acessos ao sistema de folha de pagamento.",
   "PI": "Possui uma política de gestão de acessos que não contempla todos os procedimentos citados na prática de controle (concessão, revogação e revisão) ou não há evidência da realização do procedimento de revisão para a amostra selecionada no atributo 2.",
   "IM": "Possui política de gestão de acessos que contempla todos os procedimentos citados na prática de controle e não foram identificados desvios no teste do Atributo 2."
  },
  "auditor_independente": true
 },
 {
  "ct": "CT028",
  "processo": "Recursos Humanos",
  "subprocesso": "Folha de Pagamento",
  "objetivo": "Governança",
  "atividade": "Monitoramento das transações críticas do processo de folha de pagamento através da revisão periódica do \"log\" do sistema aplicativo (trilha de auditoria).",
  "informacoes": [
   "FN010",
   "FN026"
  ],
  "riscos": [
   "R1 - Atividades executadas em desacordo com políticas, normas e expectativas dos prestadores de serviço."
  ],
  "fatores": [
   "F6 - Ausência de rastreamento de transações realizadas no sistema aplicativo e/ou em informações críticas."
  ],
  "atributos": [
   {
    "numero": 1,
    "titulo": "Existência de trilha de auditoria habilitada para as transações críticas do processo de folha de pagamento."
   },
   {
    "numero": 2,
    "titulo": "Procedimento de monitoramento periódico dos \"logs\" de eventos críticos do sistema de folha de pagamento."
   }
  ],
  "criterios": {
   "NI": "Não há rastreamento das principais transações do processo de folha de pagamento, seja através de relatórios extraídos do sistema ou de trilha de auditoria do banco de dados.",
   "PI": "Apesar do sistema ou banco de dados possibilitar o rastreamento das principais transações do processo de folha de pagamento, não há procedimento ou ferramentas específicas para revisão periódica do \"log\"de eventos críticos do sistema.",
   "IM": "Há rastreamento das principais transações do processo de folha de pagamento, sendo possível identificar a data, horário, transação e usuário responsável por inclusões, alterações ou exclusões de registros, bem como há procedimento estabelecido e/ou ferramentas específicas para revisão periódica do \"log\" de eventos críticos do sistema."
  },
  "auditor_independente": true
 },
 {
  "ct": "CT029",
  "processo": "Recursos Humanos",
  "subprocesso": "Folha de Pagamento",
  "objetivo": "Integridade / Ocorrência / Precisão / Exatidão",
  "atividade": "Aprovação e/ou revisão formal de inclusões e/ou alterações no cadastro dos colaboradores, considerando: - Salário (Promoção e Dissídio Anual). - Cargo. - Benefícios.",
  "informacoes": [
   "FN010",
   "FN026"
  ],
  "riscos": [
   "R1 - Atividades executadas em desacordo com políticas, normas e expectativas dos prestadores de serviço.",
   "R7 - Cálculo incorreto de valores sobre a folha de pagamento (proventos, descontos, encargos, impostos, benefício, PLR, pró-labore, férias, horas extras, comissões, stock option e rescisões)."
  ],
  "fatores": [
   "F21 - Inclusões ou Alterações incorretas ou indevidas no cadastro de funcionários (salários, benefícios, informações pessoais)."
  ],
  "atributos": [
   {
    "numero": 1,
    "titulo": "Verificar se o procedimento de revisão foi realizado adequadamente no período de certificação."
   }
  ],
  "criterios": {
   "NI": "Não há procedimento definido de revisão e/ou aprovação das inclusões e alterações no cadastro de colaboradores. Não foi apresentado evidências para nenhum dos casos selecionados na amostra.",
   "PI": "Há um procedimento definido de revisão e/ou aprovação das inclusões e alterações no cadastro de colaboradores, porém 1 ou mais desvios foram encontrados na amostra selecionada.",
   "IM": "Há um procedimento definido de revisão e/ou aprovação das inclusões e alterações no cadastro de colaboradores e não foram encontrados desvios na amostra selecionada."
  },
  "auditor_independente": true
 },
 {
  "ct": "CT030",
  "processo": "Recursos Humanos",
  "subprocesso": "Folha de Pagamento",
  "objetivo": "Integridade / Precisão / Exatidão / Ocorrência",
  "atividade": "Revisão e aprovação dos eventos de frequência (horas extras, faltas, atrasos e abonos) e transferência automática para o sistema de processamento da folha de pagamento",
  "informacoes": [
   "FN010"
  ],
  "riscos": [
   "R7 - Cálculo incorreto de valores sobre a folha de pagamento (proventos, descontos, encargos, impostos, benefício, PLR, pró-labore, férias, horas extras, comissões, stock option e rescisões)."
  ],
  "fatores": [
   "F17 - Captura ou digitação incorreta dos dados variáveis de folha de pagamento (horas extras, férias, faltas, empréstimos, dentre outras)."
  ],
  "atributos": [
   {
    "numero": 1,
    "titulo": "Procedimento de revisão e aprovação formal dos eventos de frequência antes do processamento da folha de pagamentos."
   },
   {
    "numero": 2,
    "titulo": "Integração dos sistemas de registro de frequência e processamento da folha de pagamento."
   }
  ],
  "criterios": {
   "NI": "Não há procedimento de revisão e aprovação dos eventos de frequência e esses não são transferidos automaticamente para o sistema de processamento da folha de pagamento.",
   "PI": "Há procedimento de revisão e aprovação dos eventos de frequência, porém esses não são transferidos automaticamente para o sistema de processamento da folha de pagamentos. ou Os eventos de frequência são transferidos automaticamente para o sistema de folha de pagamento, porém não há revisão / aprovação desses anterior ao processamento.",
   "IM": "Há procedimento de revisão e aprovação dos eventos de frequência e esses são transferidos automaticamente para o sistema de processamento de folha de pagamento."
  },
  "auditor_independente": true
 },
 {
  "ct": "CT031",
  "processo": "Recursos Humanos",
  "subprocesso": "Folha de Pagamento",
  "objetivo": "Precisão / Exatidão / Integridade",
  "atividade": "Cálculo automático dos proventos, descontos e encargos sociais e trabalhistas sobre a folha de pagamento",
  "informacoes": [
   "FN010"
  ],
  "riscos": [
   "R7 - Cálculo incorreto de valores sobre a folha de pagamento (proventos, descontos, encargos, impostos, benefício, PLR, pró-labore, férias, horas extras, comissões, stock option e rescisões)."
  ],
  "fatores": [
   "F18 - Ausência de parametrização sistêmica para cálculo automático dos proventos, descontos e encargos sobre a folha de pagamento ou processamento incorreto das rotinas de cálculo."
  ],
  "atributos": [
   {
    "numero": 1,
    "titulo": "Sistema de folha de pagamentos parametrizado para realizar o cálculo automático dos proventos, descontos e encargos sociais e trabalhistas."
   }
  ],
  "criterios": {
   "NI": "A folha de pagamentos, férias e 13º é calculada manualmente pelo departamento pessoal.",
   "PI": "Há um sistema de folha de pagamentos parametrizado para o cálculo de proventos, descontos e encargos sociais e trabalhistas, porém foram identificadas inconsistências nos recálculos realizados.",
   "IM": "O sistema de folha de pagamentos calcula automaticamente e corretamente os proventos, descontos e encargos sociais e trabalhistas."
  },
  "auditor_independente": true
 },
 {
  "ct": "CT032",
  "processo": "Recursos Humanos",
  "subprocesso": "Folha de Pagamento",
  "objetivo": "Precisão / Exatidão",
  "atividade": "Conferência e aprovação formal dos cálculos rescisórios antes do desembolso.",
  "informacoes": [
   "FN010"
  ],
  "riscos": [
   "R7 - Cálculo incorreto de valores sobre a folha de pagamento (proventos, descontos, encargos, impostos, benefício, PLR, pró-labore, férias, horas extras, comissões, stock option e rescisões)."
  ],
  "fatores": [
   "F20 - Ausência de monitoramento e revisão do cálculo da folha."
  ],
  "atributos": [
   {
    "numero": 1,
    "titulo": "Revisão dos cálculos rescisórios para garantia da acuracidade anterior ao pagamento e contabilização."
   }
  ],
  "criterios": {
   "NI": "Não há procedimento de conferência / revisão dos cálculos rescisórios. Não foram disponibilizadas evidências para nenhum dos casos selecionados na amostra.",
   "PI": "Há procedimento de conferência / revisão dos cálculos rescisórios, porém foram identificados 1 ou mais colaboradores desligados sem evidência de revisão/aprovação do cálculo rescisório.",
   "IM": "Há procedimento de conferência / revisão dos cálculos rescisório e não houve exceções na amostra selecionada."
  },
  "auditor_independente": true
 },
 {
  "ct": "CT033",
  "processo": "Recursos Humanos",
  "subprocesso": "Folha de Pagamento",
  "objetivo": "Precisão / Exatidão",
  "atividade": "Revisão e aprovação formal por alçada competente dos valores finais gerados pelo sistema da folha de pagamento, anteriormente ao envio desses dados para registro no contas a pagar e na contabilidade.",
  "informacoes": [
   "FN010"
  ],
  "riscos": [
   "R7 - Cálculo incorreto de valores sobre a folha de pagamento (proventos, descontos, encargos, impostos, benefício, PLR, pró-labore, férias, horas extras, comissões, stock option e rescisões)."
  ],
  "fatores": [
   "F20 - Ausência de monitoramento e revisão do cálculo da folha."
  ],
  "atributos": [
   {
    "numero": 1,
    "titulo": "Revisão e Aprovação das folhas de pagamento por alçada competente anterior ao envio dos dados para registro na contabilidade e no contas a pagar."
   }
  ],
  "criterios": {
   "NI": "Não foram disponibilizadas evidências de revisão por alçada competente para nenhum dos meses selecionados na amostra.",
   "PI": "Há evidências de revisão por alçada competente e aprovação das folhas de pagamentos anterior ao envio dos dados para registro na contabilidade e no contas a pagar para alguns dos meses da amostra.",
   "IM": "Há evidências de revisão e aprovação das folhas de pagamento para todos os meses da amostra por uma alçada competente e anterior ao envio dos dados para registro na contabilidade e no contas a pagar."
  },
  "auditor_independente": true
 },
 {
  "ct": "CT034",
  "processo": "Recursos Humanos",
  "subprocesso": "Folha de Pagamento",
  "objetivo": "Integridade / Classificação / Corte / Competência",
  "atividade": "Interface entre o sistema de processamento da folha de pagamentos e módulos contábeis para lançamento automático dos valores na contabilidade com segurança adequada.",
  "informacoes": [
   "FN010"
  ],
  "riscos": [
   "R5 - Informações contábeis incorretas, incompletas ou em desacordo com as exigências legais ou normas estabelecidas pelos órgãos reguladores."
  ],
  "fatores": [
   "F22 - Ausência de interfaces automatizadas entre os sistemas de folha de pagamentos e contábil / financeiro."
  ],
  "atributos": [
   {
    "numero": 1,
    "titulo": "Valores calculados na folha de pagamentos são registrados na contabilidade de forma automática e com segurança adequada no processo."
   },
   {
    "numero": 2,
    "titulo": "Despesas corretamente contabilizadas, a partir dos dados da folha de pagamentos processada."
   }
  ],
  "criterios": {
   "NI": "A contabilização é realizada manualmente mediante conferência das rúbricas da folha de pagamentos.",
   "PI": "A contabilização é realizada de forma automática, porém sem segurança adequada no processo de integração entre sistemas. ou A contabilização é realizada de forma automática, com segurança adequada no processo de integração entre sistemas, porém foram identificados desvios relevantes no teste de efetividade do atributo 2.",
   "IM": "A contabilização é realizada de forma automática, com segurança adequada no processo de integração entre sistemas e não foram identificados desvios relevantes no teste de efetividade do atributo 2."
  },
  "auditor_independente": true
 },
 {
  "ct": "CT035",
  "processo": "Contábil",
  "subprocesso": "Contábil",
  "objetivo": "Classificação / Corte / Competência",
  "atividade": "Rateio automático das despesas / custos para os municípios atendidos, conforme critérios previstos no guia de certificação",
  "informacoes": [
   "FN010",
   "FN011",
   "FN013",
   "FN014",
   "FN015",
   "FN016",
   "FN017",
   "FN018",
   "FN019",
   "FN020",
   "FN021",
   "FN022",
   "FN023",
   "FN024",
   "FN025",
   "FN026",
   "FN027",
   "FN028",
   "FN030",
   "FN031",
   "FN032",
   "FN037",
   "FN039",
   "FN051",
   "FN052",
   "FN053",
   "FN054",
   "FN055",
   "FN056",
   "FN057"
  ],
  "riscos": [
   "R5 - Informações contábeis incorretas, incompletas ou em desacordo com as exigências legais ou normas estabelecidas pelos órgãos reguladores."
  ],
  "fatores": [
   "F23 - Ausência de segregação e rateio das despesas em centro de custo / conta contábil por município."
  ],
  "atributos": [
   {
    "numero": 1,
    "titulo": "Estrutura contábil gerencial que permita a segregação das despesas / custos por município e atividade"
   },
   {
    "numero": 2,
    "titulo": "Sistema/módulo contábil parametrizado para realizar o rateio automático, conforme critérios estabelecidos no guia de certificação ou glossário do SNIS."
   }
  ],
  "criterios": {
   "NI": "Não há segregação das despesas / custos em uma estrutura contábil gerencial que permita ratear estes gastos por município.",
   "PI": "Há uma estrutura contábil gerencial que permite segregar as despesas/custos por município, no entanto o processo de rateio é realizado de forma extremamente manual pelo prestador.",
   "IM": "Há uma estrutura contábil gerencial que permite segregar as despesas/custos por município e o processo de rateio é automatizado com pouca intervenção manual."
  },
  "auditor_independente": false
 },
 {
  "ct": "CT036",
  "processo": "Suprimentos / Compras",
  "subprocesso": "Suprimentos/Compras/Gestão de Contratos",
  "objetivo": "Governança",
  "atividade": "Políticas, procedimentos e normas formalmente definidos, atualizados e divulgados a todos os colaboradores envolvidos, que contemplem, entre outros aspectos, os responsáveis, os prazos e a descrição das atividades críticas dos processos de compras, suprimentos e gestão de contratos, tais como: - Criação e aprovação de requisições de compra; - Criação e aprovação de pedidos de compra; - Cadastro e…",
  "informacoes": [
   "FN011",
   "FN013",
   "FN014",
   "FN015",
   "FN017",
   "FN018",
   "FN020",
   "FN023",
   "FN024",
   "FN025",
   "FN027",
   "FN028",
   "FN030",
   "FN031",
   "FN032",
   "FN039"
  ],
  "riscos": [
   "R1 - Atividades executadas em desacordo com políticas, normas e expectativas dos prestadores de serviço."
  ],
  "fatores": [
   "F1 - Ausência de políticas, normas e/ou procedimentos para atividades críticas do processo.",
   "F2 - Políticas, normas e/ou procedimentos desatualizados, não divulgados e/ou aprovados por profissional não autorizado."
  ],
  "atributos": [
   {
    "numero": 1,
    "titulo": "Existência de normas, políticas e/ou procedimentos."
   },
   {
    "numero": 2,
    "titulo": "Vigência de normas, políticas e/ou procedimentos."
   },
   {
    "numero": 3,
    "titulo": "Divulgação de normas, políticas e/ou procedimentos."
   }
  ],
  "criterios": {
   "NI": "Não possui políticas, normas e/ou procedimentos para as atividades dos processos de compras, suprimentos e gestão de contratos.",
   "PI": "Possui políticas, normas e/ou procedimentos para algumas das atividades do processo ou as diretrizes definidas não estão atualizadas ou formalmente divulgadas aos colaboradores envolvidos nas atividades do processo de suprimentos/compras/gestão de contratos.",
   "IM": "Possui políticas, normas e/ou procedimentos formalmente definidos, atualizados e divulgados a todos os colaboradores envolvidos nas atividades dos processos compras, suprimentos e gestão de contratos."
  },
  "auditor_independente": true
 },
 {
  "ct": "CT037",
  "processo": "Suprimentos / Compras",
  "subprocesso": "Suprimentos/Compras/Gestão de Contratos",
  "objetivo": "Governança",
  "atividade": "Segregação de funções entre os responsáveis por: - Inclusão e manutenção de dados cadastrais (fornecedores, materiais e serviços); - Criação, modificação e aprovação de requisições de compra; - Negociação e efetivação de compras (emissão de pedidos de compra ou de contratos no sistema); - Recebimento físico de produtos e mercadorias; - Ateste dos serviços prestados; - Recebimento fiscal.",
  "informacoes": [
   "FN011",
   "FN013",
   "FN014",
   "FN015",
   "FN017",
   "FN018",
   "FN020",
   "FN023",
   "FN024",
   "FN025",
   "FN027",
   "FN028",
   "FN030",
   "FN031",
   "FN032",
   "FN039"
  ],
  "riscos": [
   "R1 - Atividades executadas em desacordo com políticas, normas e expectativas dos prestadores de serviço."
  ],
  "fatores": [
   "F4 - Atividades conflitantes realizadas pelo mesmo colaborador, desrespeitando os princípios de segregação de funções."
  ],
  "atributos": [
   {
    "numero": 1,
    "titulo": "Existência de segregação de função entre as atividades listadas na atividade de controle, considerando as atribuições e responsabilidades descritas nas políticas, normas e/ou procedimentos internos ou outros meios que possam evidenciar tais atribuições."
   }
  ],
  "criterios": {
   "NI": "Não há segregação de função entre as atividades listadas na atividade de controle.",
   "PI": "Há segregação parcial entre as atividades listadas na atividade de controle.",
   "IM": "Todas as atividades listadas na atividade de controle estão segregadas."
  },
  "auditor_independente": true
 },
 {
  "ct": "CT038",
  "processo": "Suprimentos / Compras",
  "subprocesso": "Suprimentos/Compras/Gestão de Contratos",
  "objetivo": "Governança",
  "atividade": "Procedimentos definidos para concessão, revogação e revisão de acessos do sistema/módulo de compras, suprimentos e gestão de contratos assegurando que somente usuários autorizados possuem acesso à transações críticas dos processos de negócio.",
  "informacoes": [
   "FN011",
   "FN013",
   "FN014",
   "FN015",
   "FN017",
   "FN018",
   "FN020",
   "FN023",
   "FN024",
   "FN025",
   "FN027",
   "FN028",
   "FN030",
   "FN031",
   "FN032",
   "FN039"
  ],
  "riscos": [
   "R1 - Atividades executadas em desacordo com políticas, normas e expectativas dos prestadores de serviço."
  ],
  "fatores": [
   "F3 - Acesso indevido e/ou não autorizado às transações críticas dos processos relacionados a geração das informações do prestador."
  ],
  "atributos": [
   {
    "numero": 1,
    "titulo": "Política de gestão de acessos definida."
   },
   {
    "numero": 2,
    "titulo": "Procedimentos de revisão executados no período de certificação, conforme diretrizes internas."
   }
  ],
  "criterios": {
   "NI": "Não possui política de gestão de acessos ou procedimentos definidos para concessão, revogação e revisão dos acessos ao sistema/módulo de compras, suprimentos e gestão de contratos.",
   "PI": "Possui uma política de gestão de acessos que não contempla todos os procedimentos citados na prática de controle (concessão, revogação e revisão) ou não há evidência da realização do procedimento de revisão para a amostra selecionada no atributo 2.",
   "IM": "Possui política de gestão de acessos que contempla todos os procedimentos citados na prática de controle e não foram identificados desvios no teste do Atributo 2."
  },
  "auditor_independente": true
 },
 {
  "ct": "CT039",
  "processo": "Suprimentos / Compras",
  "subprocesso": "Suprimentos/Compras/Gestão de Contratos",
  "objetivo": "Governança",
  "atividade": "Monitoramento das transações críticas dos processos de suprimentos / gestão de contratos / compras através da revisão periódica do \"log\" do sistema aplicativo (trilha de auditoria).",
  "informacoes": [
   "FN011",
   "FN013",
   "FN014",
   "FN015",
   "FN017",
   "FN018",
   "FN020",
   "FN023",
   "FN024",
   "FN025",
   "FN027",
   "FN028",
   "FN030",
   "FN031",
   "FN032",
   "FN039"
  ],
  "riscos": [
   "R1 - Atividades executadas em desacordo com políticas, normas e expectativas dos prestadores de serviço."
  ],
  "fatores": [
   "F6 - Ausência de rastreamento de transações realizadas no sistema aplicativo e/ou em informações críticas."
  ],
  "atributos": [
   {
    "numero": 1,
    "titulo": "Existência de trilha de auditoria habilitada para as transações críticas do processo de suprimentos / gestão de contratos / compras."
   },
   {
    "numero": 2,
    "titulo": "Procedimento de monitoramento periódico dos \"logs\" de eventos críticos do sistema de suprimentos / gestão de contratos / compras."
   }
  ],
  "criterios": {
   "NI": "Não há rastreamento das principais transações do processo de suprimentos / gestão de contratos / compras, seja através de relatórios extraídos do sistema ou de trilha de auditoria do banco de dados.",
   "PI": "Apesar do sistema ou banco de dados possibilitar o rastreamento das principais transações do processo de suprimentos / gestão de contratos / compras, não há procedimento ou ferramentas específicas para revisão periódica do \"log\"de eventos críticos do sistema.",
   "IM": "Há rastreamento das principais transações do processo de suprimentos / gestão de contratos / compras, sendo possível identificar a data, horário, transação e usuário responsável por inclusões, alterações ou exclusões de registros, bem como há procedimento estabelecido e/ou ferramentas específicas para revisão periódica do \"log\" de eventos críticos do sistema."
  },
  "auditor_independente": true
 },
 {
  "ct": "CT040",
  "processo": "Suprimentos / Compras",
  "subprocesso": "Suprimentos/Compras/Gestão de Contratos",
  "objetivo": "Classificação",
  "atividade": "Sistema parametrizado para permitir o vínculo automático entre os itens dos pedidos de compra / contratos e a respectiva conta do razão e centros de custos.",
  "informacoes": [
   "FN011",
   "FN013",
   "FN014",
   "FN015",
   "FN017",
   "FN018",
   "FN020",
   "FN023",
   "FN024",
   "FN025",
   "FN027",
   "FN028",
   "FN030",
   "FN031",
   "FN032",
   "FN039"
  ],
  "riscos": [
   "R5 - Informações contábeis incorretas, incompletas ou em desacordo com as exigências legais ou normas estabelecidas pelos órgãos reguladores."
  ],
  "fatores": [
   "F24 - Ausência de vinculação entre os itens dos pedidos de compras e contratos e a respectiva conta do razão e centros de custos."
  ],
  "atributos": [
   {
    "numero": 1,
    "titulo": "Sistema/módulo de compras, suprimentos e gestão de contratos parametrizado para realizar o vínculo entre os itens do pedido de compras / contrato e a respectiva conta contábil e centro de custos."
   }
  ],
  "criterios": {
   "NI": "Não há vínculo automático entre os itens dos pedidos de compras / contratos e a conta contábil e centros de custos.",
   "PI": "Há vínculo apenas entre os itens dos pedidos de compras / contratos com o centro de custos ou apenas com a conta contábil.",
   "IM": "Há vínculo automático entre os itens dos pedidos de compra / contratos e a conta contábil e centros de custos."
  },
  "auditor_independente": true
 },
 {
  "ct": "CT041",
  "processo": "Suprimentos / Compras",
  "subprocesso": "Suprimentos/Compras/Gestão de Contratos",
  "objetivo": "Governança / Ocorrência",
  "atividade": "Aprovação da requisição / solicitação de compra de material ou serviço por funcionário autorizado, conforme limites de alçada, antes do envio à área de compras.",
  "informacoes": [
   "FN011",
   "FN013",
   "FN014",
   "FN015",
   "FN017",
   "FN018",
   "FN020",
   "FN023",
   "FN024",
   "FN025",
   "FN027",
   "FN028",
   "FN030",
   "FN031",
   "FN032",
   "FN039"
  ],
  "riscos": [
   "R8 - Aquisição de produtos em desacordo com as necessidades (a maior ou menor) ou contratação de serviços desnecessários ou inexistentes."
  ],
  "fatores": [
   "F43 - Requisições e/ou Pedidos de compra incorretos ou não autorizados."
  ],
  "atributos": [
   {
    "numero": 1,
    "titulo": "Verificar se as requisições / solicitações de compra são aprovadas por funcionário autorizado, conforme limites de alçada, antes do envio à área de Compras / Licitações."
   }
  ],
  "criterios": {
   "NI": "Não há procedimento de aprovação das requisições / solicitações de compra.",
   "PI": "Há procedimento de aprovação das requisições / solicitações de compra, porém foram identificadas uma ou mais requisições / solicitações sem evidências de aprovação ou aprovadas por funcionário não autorizado.",
   "IM": "Há procedimento de aprovação das requisições / solicitações de compra e não foram identificadas exceções na amostra analisada."
  },
  "auditor_independente": true
 },
 {
  "ct": "CT042",
  "processo": "Suprimentos / Compras",
  "subprocesso": "Suprimentos/Compras/Gestão de Contratos",
  "objetivo": "Integridade / Precisão / Exatidão",
  "atividade": "Registro dos contratos e condições negociadas entre a Companhia e o fornecedor/prestador de serviço no sistema aplicativo.",
  "informacoes": [
   "FN011",
   "FN013",
   "FN014",
   "FN015",
   "FN017",
   "FN018",
   "FN020",
   "FN023",
   "FN024",
   "FN025",
   "FN027",
   "FN028",
   "FN030",
   "FN031",
   "FN032",
   "FN039"
  ],
  "riscos": [
   "R9 - Pagamentos efetuados por materiais não recebidos, não solicitados ou recebidos em desacordo com o pedido de compras / contratos.",
   "R10 - Pagamentos efetuados por serviços não realizados, realizados parcialmente ou em desacordo com o pedido de compras."
  ],
  "fatores": [
   "F44 - Ausência de controle sistêmico das condições contratuais firmadas com os fornecedores."
  ],
  "atributos": [
   {
    "numero": 1,
    "titulo": "Verificar se os contratos firmados com os fornecedores são cadastrados no sistema/módulo de compra, suprimentos e gestão de contratos."
   },
   {
    "numero": 2,
    "titulo": "Verificar se o sistema controla o saldo e as condições contratuais negociadas."
   }
  ],
  "criterios": {
   "NI": "Não há funcionalidade no sistema/módulo de compras, suprimentos para cadastro dos contratos firmados entre o prestador de serviços e seus fornecedores.",
   "PI": "Os contratos são cadastrados no módulo/sistema de gestão, no entanto não há consistências para controle do saldo e condições contratuais negociadas.",
   "IM": "Os contratos são cadastrados no módulo/sistema de gestão e há consistências para controle do saldo e condições contratuais negociadas."
  },
  "auditor_independente": true
 },
 {
  "ct": "CT043",
  "processo": "Suprimentos / Compras",
  "subprocesso": "Suprimentos/Compras/Gestão de Contratos",
  "objetivo": "Governança / Ocorrência",
  "atividade": "Aprovação formal do pedido de compra emitido com base nas informações das requisições / solicitações de compras ou contrato aprovado.",
  "informacoes": [
   "FN011",
   "FN013",
   "FN014",
   "FN015",
   "FN017",
   "FN018",
   "FN020",
   "FN023",
   "FN024",
   "FN025",
   "FN027",
   "FN028",
   "FN030",
   "FN031",
   "FN032",
   "FN039"
  ],
  "riscos": [
   "R8 - Aquisição de produtos em desacordo com as necessidades (a maior ou menor) ou contratação de serviços desnecessários ou inexistentes."
  ],
  "fatores": [
   "F43 - Requisições e/ou Pedidos de compra incorretos ou não autorizados."
  ],
  "atributos": [
   {
    "numero": 1,
    "titulo": "Pedidos de compra aprovados por funcionário autorizado conforme limites de alçada."
   }
  ],
  "criterios": {
   "NI": "Não há procedimento de aprovação dos pedidos de compra.",
   "PI": "Há procedimento de aprovação dos pedidos de compra, porém, foram identificados um ou mais pedidos sem evidência de aprovação ou aprovado por funcionário(s) não autorizado(s)).",
   "IM": "Há procedimento de aprovação dos pedidos de compra e não foram identificadas exceções na amostra analisada."
  },
  "auditor_independente": true
 },
 {
  "ct": "CT044",
  "processo": "Suprimentos / Compras",
  "subprocesso": "Suprimentos/Compras/Gestão de Contratos",
  "objetivo": "Precisão / Exatidão / Ocorrência / Integridade",
  "atividade": "Conferência física dos itens recebidos considerando quantidade, especificações técnicas, condições comerciais, qualidade ou avarias e de acordo com o pedido efetuado ao fornecedor",
  "informacoes": [
   "FN011",
   "FN015",
   "FN017",
   "FN023",
   "FN024",
   "FN025",
   "FN027",
   "FN028",
   "FN030",
   "FN031",
   "FN032"
  ],
  "riscos": [
   "R9 - Pagamentos efetuados por materiais não recebidos, não solicitados ou recebidos em desacordo com o pedido de compras / contratos."
  ],
  "fatores": [
   "F45 - Ausência de conferência entre o pedido de compra, nota fiscal e material recebido."
  ],
  "atributos": [
   {
    "numero": 1,
    "titulo": "Conferência física dos produtos / materiais recebidos."
   }
  ],
  "criterios": {
   "NI": "Não há procedimento de conferência dos materiais / produtos recebidos.",
   "PI": "Há procedimento de conferência dos materiais / produtos recebidos, porém foi identificado um ou mais desvios na amostra analisada (ex: nota fiscal sem evidências de conferência).",
   "IM": "Há procedimento de conferência dos materiais / produtos recebidos e não foi identificada exceção na amostra analisada."
  },
  "auditor_independente": true
 },
 {
  "ct": "CT045",
  "processo": "Suprimentos / Compras",
  "subprocesso": "Suprimentos/Compras/Gestão de Contratos",
  "objetivo": "Precisão / Exatidão / Ocorrência / Integridade",
  "atividade": "Ateste formal da prestação dos serviços de acordo com o pedido efetuado ao prestador de serviços",
  "informacoes": [
   "FN013",
   "FN014",
   "FN015",
   "FN017",
   "FN018",
   "FN020",
   "FN023",
   "FN024",
   "FN025",
   "FN027",
   "FN028",
   "FN030",
   "FN031",
   "FN032",
   "FN039"
  ],
  "riscos": [
   "R10 - Pagamentos efetuados por serviços não realizados, realizados parcialmente ou em desacordo com o pedido de compras."
  ],
  "fatores": [
   "F46 - Registro de notas fiscais de serviço sem aprovação por pessoa autorizada."
  ],
  "atributos": [
   {
    "numero": 1,
    "titulo": "Ateste formal dos serviços prestados"
   }
  ],
  "criterios": {
   "NI": "Não há procedimento de ateste dos serviços prestados.",
   "PI": "Há procedimento de ateste dos serviços prestados, porém foi identificado um ou mais desvios na amostra analisada (ex: nota fiscal sem evidências de aprovação).",
   "IM": "Há procedimento de ateste dos serviços prestados e não foi identificada exceção na amostra analisada."
  },
  "auditor_independente": true
 },
 {
  "ct": "CT046",
  "processo": "Suprimentos / Compras",
  "subprocesso": "Suprimentos/Compras/Gestão de Contratos",
  "objetivo": "Precisão / Exatidão / Ocorrência / Integridade",
  "atividade": "Consistências automáticas no recebimento de materiais/ serviços, a fim de evitar o registro de notas fiscais que: - Não estejam vinculadas a um pedido de compra ou contrato. - Apresentem quantidade e/ou preço dos itens superiores aos constantes nos pedidos ou contratos. - Estejam duplicadas ou com informações incorretas e/ou inadequadas.",
  "informacoes": [
   "FN011",
   "FN013",
   "FN014",
   "FN015",
   "FN017",
   "FN018",
   "FN020",
   "FN023",
   "FN024",
   "FN025",
   "FN027",
   "FN028",
   "FN030",
   "FN031",
   "FN032",
   "FN039"
  ],
  "riscos": [
   "R9 - Pagamentos efetuados por materiais não recebidos, não solicitados ou recebidos em desacordo com o pedido de compras / contratos.",
   "R10 - Pagamentos efetuados por serviços não realizados, realizados parcialmente ou em desacordo com o pedido de compras."
  ],
  "fatores": [
   "F47 - Ausência de consistências sistêmicas que impossibilite o registro de notas fiscais em duplicidade, sem vinculação ou com quantidade / preço divergente do pedido de compra."
  ],
  "atributos": [
   {
    "numero": 1,
    "titulo": "Consistências automáticas para inclusão de notas fiscais."
   }
  ],
  "criterios": {
   "NI": "O sistema não possui consistências automáticas para nenhuma das condições relacionadas na prática de controle.",
   "PI": "O sistema possui consistências automáticas para algumas das condições relacionadas na prática de controle.",
   "IM": "O sistema possui consistências automáticas para todas as condições relacionadas na prática de controle."
  },
  "auditor_independente": true
 },
 {
  "ct": "CT047",
  "processo": "Suprimentos / Compras",
  "subprocesso": "Suprimentos/Compras/Gestão de Contratos",
  "objetivo": "Integridade / Precisão / Exatidão",
  "atividade": "Atualização automática da posição de estoques / ativos, contas a pagar, contabilidade e livros fiscais após o registro do documento fiscal / cobrança e considerando os dados do pedido / requisição de compras (conta contábil e objeto/centros de custos).",
  "informacoes": [
   "FN011",
   "FN013",
   "FN014",
   "FN015",
   "FN017",
   "FN018",
   "FN019",
   "FN020",
   "FN021",
   "FN023",
   "FN024",
   "FN025",
   "FN027",
   "FN028",
   "FN030",
   "FN031",
   "FN032",
   "FN039"
  ],
  "riscos": [
   "R5 - Informações contábeis incorretas, incompletas ou em desacordo com as exigências legais ou normas estabelecidas pelos órgãos reguladores."
  ],
  "fatores": [
   "F25 - Informações de notas fiscais de entrada não contabilizadas automaticamente após seu registro no sistema."
  ],
  "atributos": [
   {
    "numero": 1,
    "titulo": "Atualização automática da posição contábil após registro das notas fiscais de entrada."
   }
  ],
  "criterios": {
   "NI": "Não há atualização automática da posição de estoques / ativos, contas a pagar, contabilidade e livros fiscais após registro da nota fiscal de entrada ou todas as simulações realizadas apresentaram exceções.",
   "PI": "Há atualização automática da posição de estoques, ativos, contas a pagar, contabilidade e livros fiscais após registro da nota fiscal de entrada, porém uma ou duas simulações apresentaram exceções.",
   "IM": "Há atualização automática da posição de estoques, ativos, contas a pagar, contabilidade e livros fiscais após registro da nota fiscal de entrada e nenhuma das simulações apresentou exceção."
  },
  "auditor_independente": true
 },
 {
  "ct": "CT048",
  "processo": "Suprimentos / Compras",
  "subprocesso": "Suprimentos/Compras/Gestão de Contratos",
  "objetivo": "Integridade / Precisão / Exatidão / Ocorrência",
  "atividade": "Requisição eletrônica para retirada de produtos do estoque ou almoxarifado e atualização automática da posição contábil após a baixa.",
  "informacoes": [
   "FN011",
   "FN015",
   "FN017",
   "FN023",
   "FN024",
   "FN025",
   "FN027",
   "FN028",
   "FN030",
   "FN031",
   "FN032"
  ],
  "riscos": [
   "R5 - Informações contábeis incorretas, incompletas ou em desacordo com as exigências legais ou normas estabelecidas pelos órgãos reguladores."
  ],
  "fatores": [
   "F26 - Retirada de produtos em estoque sem requisição formal e/ou ausência de atualização automática da posição contábil após a baixa do produto."
  ],
  "atributos": [
   {
    "numero": 1,
    "titulo": "Sistema de gestão parametrizado para emissão de requisições para retirada de produtos do estoque / almoxarifado."
   },
   {
    "numero": 2,
    "titulo": "Atualização da posição contábil após a baixa de um produto em estoque."
   }
  ],
  "criterios": {
   "NI": "O sistema de gestão não permite emitir requisições para a retirada de produtos do estoque / almoxarifado, bem como não está parametrizado para atualização automática da posição contábil após a baixa.",
   "PI": "O sistema de gestão permite emitir requisições para a retirada de produtos do estoque / almoxarifado, contendo o objeto de custos a qual o gasto será debitado, porém a posição contábil não é automaticamente atualizada após a baixa. ou A posição contábil é automaticamente atualizada após a baixa de um produto em estoque ou almoxarifado, porém o sistema de gestão não permite emitir requisições para a retirada de produtos do estoque / almoxarifado.",
   "IM": "O sistema de gestão permite emitir requisições para a retirada de produtos do estoque / almoxarifado, contendo o objeto de custos a qual o gasto será debitado, assim como está parametrizado para atualização automática da posição contábil após a baixa."
  },
  "auditor_independente": true
 },
 {
  "ct": "CT049",
  "processo": "Suprimentos / Compras",
  "subprocesso": "Suprimentos/Compras/Gestão de Contratos",
  "objetivo": "Governança / Ocorrência",
  "atividade": "Aprovação formal para inclusão de pagamentos não vinculados a pedidos de compra.",
  "informacoes": [
   "FN011",
   "FN013",
   "FN014",
   "FN015",
   "FN017",
   "FN018",
   "FN020",
   "FN021",
   "FN023",
   "FN024",
   "FN025",
   "FN027",
   "FN028",
   "FN030",
   "FN031",
   "FN032",
   "FN039"
  ],
  "riscos": [
   "R8 - Aquisição de produtos em desacordo com as necessidades (a maior ou menor) ou contratação de serviços desnecessários ou inexistentes.",
   "R9 - Pagamentos efetuados por materiais não recebidos, não solicitados ou recebidos em desacordo com o pedido de compras / contratos."
  ],
  "fatores": [
   "F43 - Requisições e/ou Pedidos de compra incorretos ou não autorizados.",
   "F44 - Ausência de controle sistêmico das condições contratuais firmadas com os fornecedores.",
   "F46 - Registro de notas fiscais de serviço sem aprovação por pessoa autorizada."
  ],
  "atributos": [
   {
    "numero": 1,
    "titulo": "Pagamentos não vinculados a pedidos de compra são formalmente solicitados e aprovados por funcionário autorizado conforme limites de alçada definidos pelo prestador."
   }
  ],
  "criterios": {
   "NI": "Não há procedimento de solicitação e aprovação formal de títulos inseridos diretamente no financeiro (não vinculados a pedidos de compra).",
   "PI": "Há procedimento de solicitação e aprovação formal de títulos inseridos diretamente no financeiro (não vinculados à pedidos de compra), porém, foram identificados mais de um pagamento sem evidências de aprovação ou solicitados e/ou aprovados por funcionário(s) não autorizado(s).",
   "IM": "Há procedimento de solicitação e aprovação formal de títulos inseridos diretamente no financeiro (não vinculados à pedidos de compra) e não foram identificadas exceções na amostra analisada."
  },
  "auditor_independente": true
 },
 {
  "ct": "CT050",
  "processo": "Tributário / Fiscal",
  "subprocesso": "Tributário / Fiscal",
  "objetivo": "Governança",
  "atividade": "Políticas, normas e/ou procedimentos formalmente definidos, atualizados e divulgados a todos os colaboradores envolvidos, que contemplem, entre outros aspectos, os responsáveis, os prazos e a descrição das atividades críticas do processo fiscal/ tributário, tais como: - Cronograma para apuração dos impostos diretos e indiretos; - Definição dos critérios para composição da base de cálculo dos…",
  "informacoes": [
   "FN021",
   "FN022"
  ],
  "riscos": [
   "R1 - Atividades executadas em desacordo com políticas, normas e expectativas dos prestadores de serviço."
  ],
  "fatores": [
   "F1 - Ausência de políticas, normas e/ou procedimentos para atividades críticas do processo.",
   "F2 - Políticas, normas e/ou procedimentos desatualizados, não divulgados e/ou aprovados por profissional não autorizado."
  ],
  "atributos": [
   {
    "numero": 1,
    "titulo": "Existência de normas, políticas e/ou procedimentos."
   },
   {
    "numero": 2,
    "titulo": "Vigência de normas, políticas e/ou procedimentos."
   },
   {
    "numero": 3,
    "titulo": "Divulgação de normas, políticas e/ou procedimentos."
   }
  ],
  "criterios": {
   "NI": "Não possui políticas, normas e/ou procedimentos para as atividades do processo Fiscal / Tributário.",
   "PI": "Possui políticas, normas e/ou procedimentos para algumas das atividades do processo ou as diretrizes definidas não estão atualizadas ou formalmente divulgadas aos colaboradores envolvidos nas atividades do processo Fiscal / Tributário.",
   "IM": "Possui políticas, normas e/ou procedimentos formalmente definidos, atualizados e divulgados a todos os colaboradores envolvidos nas atividades do processo Fiscal / Tributário."
  },
  "auditor_independente": true
 },
 {
  "ct": "CT051",
  "processo": "Tributário / Fiscal",
  "subprocesso": "Tributário / Fiscal",
  "objetivo": "Precisão / Exatidão",
  "atividade": "Cálculo automático dos impostos indiretos federais e municipal incidentes sobre a receita.",
  "informacoes": [
   "FN001",
   "FN002",
   "FN003",
   "FN004",
   "FN005",
   "FN021"
  ],
  "riscos": [
   "R5 - Informações contábeis incorretas, incompletas ou em desacordo com as exigências legais ou normas estabelecidas pelos órgãos reguladores."
  ],
  "fatores": [
   "F27 - Ausência de cálculo automático dos impostos incidentes sobre a receita."
  ],
  "atributos": [
   {
    "numero": 1,
    "titulo": "Sistema integrado para cálculo automático dos impostos federais e municipal incidentes sobre a receita."
   }
  ],
  "criterios": {
   "NI": "O sistema de gestão não está parametrizado para calcular automaticamente os impostos incidentes sobre o faturamento ou a parametrização atual está em desacordo com a legislação vigente.",
   "PI": "O sistema de gestão não está parametrizado para calcular automaticamente todos os impostos incidentes sobre o faturamento.",
   "IM": "O sistema de gestão está parametrizado para calcular automaticamente os impostos incidentes sobre a receita conforme legislação vigente."
  },
  "auditor_independente": true
 },
 {
  "ct": "CT052",
  "processo": "Tributário / Fiscal",
  "subprocesso": "Tributário / Fiscal",
  "objetivo": "Precisão / Exatidão / Ocorrência / Classificação / Corte / Competência",
  "atividade": "Conferência e aprovação formal da apuração dos impostos indiretos anterior à contabilização e emissão da guia de recolhimento e realizado por funcionário autorizado e diferente do responsável pela elaboração.",
  "informacoes": [
   "FN001",
   "FN002",
   "FN003",
   "FN004",
   "FN005",
   "FN021"
  ],
  "riscos": [
   "R1 - Atividades executadas em desacordo com políticas, normas e expectativas dos prestadores de serviço.",
   "R5 - Informações contábeis incorretas, incompletas ou em desacordo com as exigências legais ou normas estabelecidas pelos órgãos reguladores."
  ],
  "fatores": [
   "F4 - Atividades conflitantes realizadas pelo mesmo colaborador, desrespeitando os princípios de segregação de funções.",
   "F28 - Impostos apurados por funcionário não autorizado, cujas atribuições não sejam compatíveis com essa atividade, e/ou sem revisão e aprovação por funcionário autorizado."
  ],
  "atributos": [
   {
    "numero": 1,
    "titulo": "Conferência e aprovação da apuração dos impostos indiretos por funcionário autorizado e diferente do responsável pela elaboração."
   },
   {
    "numero": 2,
    "titulo": "Valores apurados são corretamente contabilizados e utilizados para geração das guias de pagamento posterior à conferência e aprovação da apuração."
   }
  ],
  "criterios": {
   "NI": "A apuração dos impostos indiretos não é conferida e aprovada ou é realizada por funcionário não autorizado ou que não tenha atribuição compatível com esta atividade.",
   "PI": "A apuração dos impostos indiretos é realizada por funcionário autorizado, com atribuição compatível à esta atividade, assim como a apuração é conferida e revisada também por funcionário autorizado e diferente do responsável pela elaboração. No entanto, foram identificadas divergências relevantes entre a apuração aprovada e os registros contábeis e/ou as guias de recolhimento emitidas.",
   "IM": "A apuração dos impostos indiretos é realizada por funcionário autorizado, com atribuição compatível à esta atividade, assim como a apuração é conferida e revisada também por funcionário autorizado e diferente do responsável pela elaboração. Não foram identificadas divergências relevantes entre a apuração aprovada e os registros contábeis e/ou as guias de recolhimento emitidas."
  },
  "auditor_independente": true
 },
 {
  "ct": "CT053",
  "processo": "Tributário / Fiscal",
  "subprocesso": "Tributário / Fiscal",
  "objetivo": "Precisão / Exatidão / Ocorrência / Classificação / Corte / Competência",
  "atividade": "Conferência e aprovação formal da apuração dos impostos diretos anterior à contabilização e emissão da guia de recolhimento e realizado por funcionário autorizado e diferente do responsável pela elaboração.",
  "informacoes": [
   "FN022"
  ],
  "riscos": [
   "R1 - Atividades executadas em desacordo com políticas, normas e expectativas dos prestadores de serviço.",
   "R5 - Informações contábeis incorretas, incompletas ou em desacordo com as exigências legais ou normas estabelecidas pelos órgãos reguladores."
  ],
  "fatores": [
   "F4 - Atividades conflitantes realizadas pelo mesmo colaborador, desrespeitando os princípios de segregação de funções.",
   "F28 - Impostos apurados por funcionário não autorizado, cujas atribuições não sejam compatíveis com essa atividade, e/ou sem revisão e aprovação por funcionário autorizado."
  ],
  "atributos": [
   {
    "numero": 1,
    "titulo": "Conferência e aprovação da apuração dos impostos diretos por funcionário autorizado e diferente do responsável pela elaboração."
   },
   {
    "numero": 2,
    "titulo": "Valores apurados são corretamente contabilizados e utilizados para geração das guias de pagamento posterior à conferência e aprovação da apuração."
   }
  ],
  "criterios": {
   "NI": "A apuração dos impostos diretos não é conferida e aprovada ou é realizada por funcionário não autorizado ou que não tenha atribuição compatível com esta atividade.",
   "PI": "A apuração dos impostos diretos é realizada por funcionário autorizado, com atribuição compatível à esta atividade, assim como a apuração é conferida e revisada também por funcionário autorizado e diferente do responsável pela elaboração. No entanto, foram identificadas divergências relevantes entre a apuração aprovada e os registros contábeis e/ou as guias de recolhimento emitidas.",
   "IM": "A apuração dos impostos diretos é realizada por funcionário autorizado, com atribuição compatível à esta atividade, assim como a apuração é conferida e revisada também por funcionário autorizado e diferente do responsável pela elaboração. Não foram identificadas divergências relevantes entre a apuração aprovada e os registros contábeis e/ou as guias de recolhimento emitidas."
  },
  "auditor_independente": true
 },
 {
  "ct": "CT054",
  "processo": "Ativos e Investimentos",
  "subprocesso": "Gestão de Ativos / Gestão de Investimentos",
  "objetivo": "Governança",
  "atividade": "Políticas, normas e/ou procedimentos formalmente definidos, atualizados e divulgados a todos os colaboradores envolvidos, que contemplem, entre outros aspectos, os responsáveis, os prazos e a descrição das atividades críticas do processo de gestão de ativos e de investimentos, tais como: - Cadastro de ativo imobilizado e intangível e responsabilidades pela manipulação do arquivo mestre.…",
  "informacoes": [
   "FN018",
   "FN019",
   "FN023",
   "FN024",
   "FN025",
   "FN030",
   "FN031",
   "FN032",
   "FN041",
   "FN042",
   "FN043",
   "FN044",
   "FN045",
   "FN046",
   "FN047",
   "FN051",
   "FN052",
   "FN053",
   "FN054",
   "FN055",
   "FN056",
   "FN057"
  ],
  "riscos": [
   "R1 - Atividades executadas em desacordo com políticas, normas e expectativas dos prestadores de serviço."
  ],
  "fatores": [
   "F1 - Ausência de políticas, normas e/ou procedimentos para atividades críticas do processo.",
   "F2 - Políticas, normas e/ou procedimentos desatualizados, não divulgados e/ou aprovados por profissional não autorizado."
  ],
  "atributos": [
   {
    "numero": 1,
    "titulo": "Existência de normas, políticas e/ou procedimentos."
   },
   {
    "numero": 2,
    "titulo": "Vigência de normas, políticas e/ou procedimentos."
   },
   {
    "numero": 3,
    "titulo": "Divulgação de normas, políticas e/ou procedimentos."
   }
  ],
  "criterios": {
   "NI": "Não possui políticas, normas e/ou procedimentos para as atividades do processo de Gestão de Ativos e Investimentos.",
   "PI": "Possui políticas, normas e/ou procedimentos para algumas das atividades do processo ou as diretrizes definidas não estão atualizadas ou formalmente divulgadas aos colaboradores envolvidos nas atividades do processo de Gestão de Ativos e Investimentos.",
   "IM": "Possui políticas, normas e/ou procedimentos formalmente definidos, atualizados e divulgados a todos os colaboradores envolvidos nas atividades do processo de Gestão de Ativos e Investimentos."
  },
  "auditor_independente": true
 },
 {
  "ct": "CT055",
  "processo": "Ativos e Investimentos",
  "subprocesso": "Gestão de Ativos / Gestão de Investimentos",
  "objetivo": "Governança",
  "atividade": "Segregação de funções críticas das seguintes atividades do processo de gestão de ativos: - Aprovação dos investimentos; - Abertura de projetos de investimentos no sistema aplicativo; - Cadastro do ativo imobilizado e intangível, manipulação do arquivo mestre do ativo, cadastro e manutenção da taxa de depreciação e amortização; - Aquisição de materiais e contratação de serviços para os projetos de…",
  "informacoes": [
   "FN018",
   "FN019",
   "FN023",
   "FN024",
   "FN025",
   "FN030",
   "FN031",
   "FN032",
   "FN041",
   "FN042",
   "FN043",
   "FN044",
   "FN045",
   "FN046",
   "FN047",
   "FN051",
   "FN052",
   "FN053",
   "FN054",
   "FN055",
   "FN056",
   "FN057"
  ],
  "riscos": [
   "R1 - Atividades executadas em desacordo com políticas, normas e expectativas dos prestadores de serviço."
  ],
  "fatores": [
   "F4 - Atividades conflitantes realizadas pelo mesmo colaborador, desrespeitando os princípios de segregação de funções."
  ],
  "atributos": [
   {
    "numero": 1,
    "titulo": "Existência de segregação de função entre as atividades listadas na atividade de controle, considerando as atribuições e responsabilidades descritas nas políticas, normas e/ou procedimentos internos ou outros meios que possam evidenciar tais atribuições."
   }
  ],
  "criterios": {
   "NI": "Não há segregação de função entre as atividades listadas na atividade de controle.",
   "PI": "Há segregação parcial entre as atividades listadas na atividade de controle.",
   "IM": "Todas as atividades listadas na atividade de controle estão segregadas."
  },
  "auditor_independente": true
 },
 {
  "ct": "CT056",
  "processo": "Ativos e Investimentos",
  "subprocesso": "Gestão de Ativos / Gestão de Investimentos",
  "objetivo": "Governança",
  "atividade": "Procedimentos definidos para concessão, revogação e revisão de acessos dos módulos/ sistemas de gestão de ativos e gestão de investimentos, assegurando que somente usuários autorizados possuam acesso às transações críticas dos processos.",
  "informacoes": [
   "FN018",
   "FN019",
   "FN023",
   "FN024",
   "FN025",
   "FN030",
   "FN031",
   "FN032",
   "FN041",
   "FN042",
   "FN043",
   "FN044",
   "FN045",
   "FN046",
   "FN047",
   "FN051",
   "FN052",
   "FN053",
   "FN054",
   "FN055",
   "FN056",
   "FN057"
  ],
  "riscos": [
   "R1 - Atividades executadas em desacordo com políticas, normas e expectativas dos prestadores de serviço."
  ],
  "fatores": [
   "F3 - Acesso indevido e/ou não autorizado às transações críticas dos processos relacionados a geração das informações do prestador."
  ],
  "atributos": [
   {
    "numero": 1,
    "titulo": "Política de gestão de acessos definida."
   },
   {
    "numero": 2,
    "titulo": "Procedimentos de revisão executados no período de certificação, conforme diretrizes internas."
   }
  ],
  "criterios": {
   "NI": "Não possui política de gestão de acessos ou procedimentos definidos para concessão, revogação e revisão dos acessos aos módulos/ sistemas de gestão de ativos e gestão de investimentos.",
   "PI": "Possui uma política de gestão de acessos que não contempla todos os procedimentos citados na prática de controle (concessão, revogação e revisão) ou não há evidência da realização do procedimento de revisão para a amostra selecionada no atributo 2.",
   "IM": "Possui política de gestão de acessos que contempla todos os procedimentos citados na prática de controle e não foram identificados desvios no teste do Atributo 2."
  },
  "auditor_independente": true
 },
 {
  "ct": "CT057",
  "processo": "Ativos e Investimentos",
  "subprocesso": "Gestão de Ativos / Gestão de Investimentos",
  "objetivo": "Governança",
  "atividade": "Monitoramento das transações críticas do processo de gestão de ativos e gestão de investimentos, através da revisão periódica do \"log\" do sistema aplicativo (trilha de auditoria).",
  "informacoes": [
   "FN018",
   "FN019",
   "FN023",
   "FN024",
   "FN025",
   "FN030",
   "FN031",
   "FN032",
   "FN041",
   "FN042",
   "FN043",
   "FN044",
   "FN045",
   "FN046",
   "FN047",
   "FN051",
   "FN052",
   "FN053",
   "FN054",
   "FN055",
   "FN056",
   "FN057"
  ],
  "riscos": [
   "R1 - Atividades executadas em desacordo com políticas, normas e expectativas dos prestadores de serviço."
  ],
  "fatores": [
   "F6 - Ausência de rastreamento de transações realizadas no sistema aplicativo e/ou em informações críticas."
  ],
  "atributos": [
   {
    "numero": 1,
    "titulo": "Existência de trilha de auditoria habilitada para as transações críticas do processo de gestão de ativos e gestão de investimentos."
   },
   {
    "numero": 2,
    "titulo": "Procedimento de monitoramento periódico dos \"logs\" de eventos críticos do sistema de gestão de ativos e gestão de investimentos"
   }
  ],
  "criterios": {
   "NI": "Não há rastreamento das principais transações do processo de gestão de ativos e gestão de investimentos, seja através de relatórios extraídos do sistema ou de trilha de auditoria do banco de dados.",
   "PI": "Apesar do sistema ou banco de dados possibilitar o rastreamento das principais transações do processo de gestão de ativos e gestão de investimentos, não há procedimento ou ferramentas específicas para revisão periódica do \"log\"de eventos críticos do sistema.",
   "IM": "Há rastreamento das principais transações do processo de gestão de ativos e gestão de investimentos, sendo possível identificar a data, horário, transação e usuário responsável por inclusões, alterações ou exclusões de registros, bem como há procedimento estabelecido e/ou ferramentas específicas para revisão periódica do \"log\" de eventos críticos do sistema."
  },
  "auditor_independente": true
 },
 {
  "ct": "CT058",
  "processo": "Ativos e Investimentos",
  "subprocesso": "Gestão de Ativos",
  "objetivo": "Ocorrência / Corte / Competência / Classificação",
  "atividade": "Comunicação à contabilidade / área de patrimônio sobre o encerramento dos projetos para que sejam efetuados os lançamentos contábeis, transferindo do ativo em andamento para o ativo em operação.",
  "informacoes": [
   "FN019"
  ],
  "riscos": [
   "R5 - Informações contábeis incorretas, incompletas ou em desacordo com as exigências legais ou normas estabelecidas pelos órgãos reguladores."
  ],
  "fatores": [
   "F29 - Projetos de investimento encerrados e não transferidos para o ativo em operação."
  ],
  "atributos": [
   {
    "numero": 1,
    "titulo": "Procedimento de comunicação formal para transferência de projetos encerrados para o imobilizado ou intangível em operação."
   },
   {
    "numero": 2,
    "titulo": "Ativos foram corretamente transferidos para o ativo em operação"
   }
  ],
  "criterios": {
   "NI": "Não há procedimento de comunicação à contabilidade / área de patrimônio dos projetos encerrados. Todos os projetos encerrados selecionados na amostra ainda constavam no ativo em andamento.",
   "PI": "Apesar de constatado procedimento de comunicação à contabilidade / área de patrimônio dos projetos encerrados, esses não foram transferidos tempestivamente para o ativo em operação ou não foram registrados corretamente ou ativados para depreciação ou amortização em sua plenitude.",
   "IM": "Há procedimento de comunicação à contabilidade / área de patrimônio dos projetos encerrados, bem como esses foram corretamente e tempestivamente registrados no ativo em operação e ativados para depreciação ou amortização."
  },
  "auditor_independente": true
 },
 {
  "ct": "CT059",
  "processo": "Ativos e Investimentos",
  "subprocesso": "Gestão de Ativos",
  "objetivo": "Precisão / Exatidão",
  "atividade": "Análise periódica dos ativos em operação, a fim de verificar mudanças significativas no seu valor justo e suportadas por laudo emitido por empresa especializada ou área competente para reavaliações ou teste de impairment.",
  "informacoes": [
   "FN019"
  ],
  "riscos": [
   "R5 - Informações contábeis incorretas, incompletas ou em desacordo com as exigências legais ou normas estabelecidas pelos órgãos reguladores.",
   "R11 - Super ou subavaliação dos ativos da Companhia."
  ],
  "fatores": [
   "F30 - Ativos reavaliados sem parecer / laudo por empresa especializada ou área competente."
  ],
  "atributos": [
   {
    "numero": 1,
    "titulo": "Análise periódica do valor justo dos ativos em operação ou capacidade de geração de caixa futuro realizada por empresa especializada ou área competente."
   }
  ],
  "criterios": {
   "NI": "Não há um procedimento estabelecido para análise periódica de possíveis reavaliações de ativos (valor justo x contábil) ou teste de impairment ou os ativos reavaliados ou que sofreram impairment no período de certificação não estão suportados por laudo emitido por área competente ou empresa especializada.",
   "PI": "Há um procedimento estabelecido para análise periódica de possíveis reavaliações de ativos (valor justo x contábil) ou teste de impairment, porém nem todos os ativos reavaliados ou que sofreram impairment selecionados na amostra do atributo 1 estão suportados por laudo emitido por empresa especializada.",
   "IM": "Há um procedimento estabelecido para análise periódica de possíveis reavaliações de ativos (valor justo x contábil) ou teste de impairment e todos os reavaliados ou que sofreram impairment selecionados na amostra do atributo 1 estão suportados por laudo emitido por empresa especializada."
  },
  "auditor_independente": true
 },
 {
  "ct": "CT060",
  "processo": "Ativos e Investimentos",
  "subprocesso": "Gestão de Ativos",
  "objetivo": "Precisão / Exatidão",
  "atividade": "Cálculo automático mensal da depreciação/amortização dos ativos imobilizados ou intangíveis com base nas taxas previamente estabelecidas e de acordo com a categoria do ativo.",
  "informacoes": [
   "FN019"
  ],
  "riscos": [
   "R5 - Informações contábeis incorretas, incompletas ou em desacordo com as exigências legais ou normas estabelecidas pelos órgãos reguladores."
  ],
  "fatores": [
   "F31 - Ausência de cálculo automático da depreciação ou amortização."
  ],
  "atributos": [
   {
    "numero": 1,
    "titulo": "Parametrização do módulo / sistema de gestão para o cálculo automático com base na taxa de depreciação / amortização cadastrada."
   }
  ],
  "criterios": {
   "NI": "O sistema / módulo de gestão de ativos não calcula automaticamente ou calcula incorretamente a depreciação ou amortização dos ativos em operação.",
   "IM": "O sistema / módulo de gestão de ativos calcula automaticamente e corretamente a depreciação ou amortização dos ativos em operação, conforme taxas cadastradas ou vida útil."
  },
  "auditor_independente": true
 },
 {
  "ct": "CT061",
  "processo": "Ativos e Investimentos",
  "subprocesso": "Gestão de Ativos",
  "objetivo": "Precisão / Exatidão / Ocorrência",
  "atividade": "Revisão independente dos itens inseridos nos ativos imobilizado ou intangível, de forma a garantir que a vida útil, classe e taxa de depreciação ou amortização estejam cadastradas corretamente.",
  "informacoes": [
   "FN019",
   "FN041",
   "FN042",
   "FN043",
   "FN044",
   "FN045",
   "FN046",
   "FN047",
   "FN051",
   "FN052",
   "FN053",
   "FN054",
   "FN055",
   "FN056",
   "FN057"
  ],
  "riscos": [
   "R1 - Atividades executadas em desacordo com políticas, normas e expectativas dos prestadores de serviço.",
   "R5 - Informações contábeis incorretas, incompletas ou em desacordo com as exigências legais ou normas estabelecidas pelos órgãos reguladores."
  ],
  "fatores": [
   "F4 - Atividades conflitantes realizadas pelo mesmo colaborador, desrespeitando os princípios de segregação de funções.",
   "F32 - Ausência de procedimento de revisão dos novos itens ativados no ativo imobilizado, intangível e financeiro."
  ],
  "atributos": [
   {
    "numero": 1,
    "titulo": "Procedimento de revisão dos novos itens inseridos nos ativos imobilizado e intangível."
   }
  ],
  "criterios": {
   "NI": "Não há procedimento de revisão dos itens inseridos no ativo imobilizado ou intangível (não foram apresentadas evidências da revisão para nenhum dos itens selecionados na amostra) ou esse é realizado por funcionário sem a qualificação (incompatível às suas atribuições) necessária ou pelo mesmo funcionário responsável pelo cadastro / registro dos ativos.",
   "PI": "Há procedimento de revisão independente dos itens inseridos no ativo imobilizado ou intangível, porém não foram disponibilizadas evidências da revisão para todos os itens selecionados na amostra do atributo 1.",
   "IM": "Há procedimento de revisão independente, por funcionário qualificado (compatível com suas atribuições), dos itens inseridos no ativo imobilizado ou intangível e esse foi realizado para todos os itens selecionados na amostra do atributo 1."
  },
  "auditor_independente": true
 },
 {
  "ct": "CT062",
  "processo": "Contábil",
  "subprocesso": "Contábil / Gestão de Ativos",
  "objetivo": "Precisão / Exatidão / Integridade",
  "atividade": "Procedimentos formais para cálculo e constituição da Provisão para Crédito de Liquidação Duvidosa (PCLD) e revisão por funcionário independente antes da contabilização",
  "informacoes": [
   "FN019"
  ],
  "riscos": [
   "R5 - Informações contábeis incorretas, incompletas ou em desacordo com as exigências legais ou normas estabelecidas pelos órgãos reguladores."
  ],
  "fatores": [
   "F33 - Constituição de provisão para devedores duvidosos sem procedimentos formais de cálculo e/ou sem revisão adequada."
  ],
  "atributos": [
   {
    "numero": 1,
    "titulo": "Procedimento formal para cálculo e constituição da PCLD."
   },
   {
    "numero": 2,
    "titulo": "Cálculo da provisão de devedores duvidosos efetuado por funcionário autorizado e qualificado e revisado por funcionário independente antes da contabilização"
   }
  ],
  "criterios": {
   "NI": "O cálculo da PCLD é realizado sem critérios formais ou por funcionário sem qualificação ou não autorizado (incompatível às suas atribuições) ou o cálculo é não realizado pelo prestador de serviço.",
   "PI": "O cálculo da PCLD é realizado baseado em critérios formais definidos, por funcionário qualificado e autorizado, porém não há procedimento de revisão ou esse é realizado pelo mesmo funcionário responsável pelo cálculo. Caso seja verificado que o valor contabilizado não está em consonância com a memória de cálculo ou critérios internos, este controle também deverá ser classificado como parcialmente implementado.",
   "IM": "O cálculo da PCLD é realizado baseado em critérios formais definidos, por funcionário qualificado e autorizado e revisado por funcionário diferente do responsável pelo cálculo, ou o cálculo é realizado de forma automática pelo sistema conforme diretrizes internas e /ou legais. Ademais, não foi identificada divergência entre o valor contabilizado e a memória de cálculo e critérios internos."
  },
  "auditor_independente": true
 },
 {
  "ct": "CT063",
  "processo": "Financeira",
  "subprocesso": "Financeiro",
  "objetivo": "Precisão / Exatidão",
  "atividade": "Revisão dos cálculos dos juros, variação monetária e taxas/encargos financeiros dos contratos de financiamento/empréstimo/captação",
  "informacoes": [
   "FN016",
   "FN037"
  ],
  "riscos": [
   "R5 - Informações contábeis incorretas, incompletas ou em desacordo com as exigências legais ou normas estabelecidas pelos órgãos reguladores."
  ],
  "fatores": [
   "F34 - Ausência de revisão das despesas e encargos financeiros a serem amortizados."
  ],
  "atributos": [
   {
    "numero": 1,
    "titulo": "Revisão dos cálculos dos juros, variação monetária e taxas/encargos financeiros dos contratos de financiamento/empréstimo/captação."
   }
  ],
  "criterios": {
   "NI": "Não há procedimento estabelecido de revisão dos cálculos ou as operações de empréstimo/financiamento/captação não são cadastradas em sistema / módulo ou esse está calculando incorretamente os juros, encargos financeiros e variações monetárias.",
   "PI": "Há procedimento estabelecido de revisão dos cálculos, no entanto, nem todos os meses selecionados na amostra apresentaram evidências de revisão por profissional independente e diferente do responsável pela elaboração dos cálculos.",
   "IM": "Há procedimento estabelecido de revisão dos cálculos e todos os meses selecionados na amostra apresentaram evidências de revisão por profissional independente e diferente do responsável pela elaboração dos cálculos. ou As operações de empréstimo/financiamento/captação são cadastradas em sistema / módulo e os juros, encargos financeiros e variações monetárias são calculadas automaticamente e corretamente."
  },
  "auditor_independente": true
 },
 {
  "ct": "CT064",
  "processo": "Contábil",
  "subprocesso": "Contábil",
  "objetivo": "Governança",
  "atividade": "Políticas, procedimentos e normas formalmente definidos, atualizados e divulgados a todos os colaboradores envolvidos, que contemplem, entre outros aspectos, os responsáveis, os prazos e a descrição das atividades críticas do Processo Contábil, tais como: - Preparação e manutenção do Plano de Contas da organização. - Conciliações periódicas entre as contas do balanço /demonstração de resultados e…",
  "informacoes": [
   "FN010",
   "FN011",
   "FN013",
   "FN014",
   "FN015",
   "FN016",
   "FN017",
   "FN018",
   "FN019",
   "FN020",
   "FN021",
   "FN022",
   "FN023",
   "FN024",
   "FN025",
   "FN027",
   "FN028",
   "FN030",
   "FN031",
   "FN032",
   "FN037",
   "FN039",
   "FN041",
   "FN042",
   "FN043",
   "FN044",
   "FN045",
   "FN046",
   "FN047",
   "FN051",
   "FN052",
   "FN053",
   "FN054",
   "FN055",
   "FN056",
   "FN057"
  ],
  "riscos": [
   "R1 - Atividades executadas em desacordo com políticas, normas e expectativas dos prestadores de serviço."
  ],
  "fatores": [
   "F1 - Ausência de políticas, normas e/ou procedimentos para atividades críticas do processo.",
   "F2 - Políticas, normas e/ou procedimentos desatualizados, não divulgados e/ou aprovados por profissional não autorizado"
  ],
  "atributos": [
   {
    "numero": 1,
    "titulo": "Existência de normas, políticas e/ou procedimentos."
   },
   {
    "numero": 2,
    "titulo": "Vigência de normas, políticas e/ou procedimentos."
   },
   {
    "numero": 3,
    "titulo": "Divulgação de normas, políticas e/ou procedimentos."
   }
  ],
  "criterios": {
   "NI": "Não possui políticas, normas e/ou procedimentos para as atividades do processo Contábil.",
   "PI": "Possui políticas, normas e/ou procedimentos para algumas das atividades do processo ou as diretrizes definidas não estão atualizadas ou formalmente divulgadas aos colaboradores envolvidos nas atividades do processo Contábil.",
   "IM": "Possui políticas, normas e/ou procedimentos formalmente definidos, atualizados e divulgados a todos os colaboradores envolvidos nas atividades do processo Contábil."
  },
  "auditor_independente": true
 },
 {
  "ct": "CT065",
  "processo": "Contábil",
  "subprocesso": "Contábil",
  "objetivo": "Governança",
  "atividade": "Procedimentos definidos para concessão, revogação e revisão de acessos do sistema/módulo contábil, assegurando que somente usuários autorizados possuam acesso às transações críticas do processo contábil",
  "informacoes": [
   "FN010",
   "FN011",
   "FN013",
   "FN014",
   "FN015",
   "FN016",
   "FN017",
   "FN018",
   "FN019",
   "FN020",
   "FN021",
   "FN022",
   "FN023",
   "FN024",
   "FN025",
   "FN027",
   "FN028",
   "FN030",
   "FN031",
   "FN032",
   "FN037",
   "FN039",
   "FN041",
   "FN042",
   "FN043",
   "FN044",
   "FN045",
   "FN046",
   "FN047",
   "FN051",
   "FN052",
   "FN053",
   "FN054",
   "FN055",
   "FN056",
   "FN057"
  ],
  "riscos": [
   "R1 - Atividades executadas em desacordo com políticas, normas e expectativas dos prestadores de serviço."
  ],
  "fatores": [
   "F3 - Acesso indevido e/ou não autorizado às transações críticas dos processos relacionados a geração das informações do prestador."
  ],
  "atributos": [
   {
    "numero": 1,
    "titulo": "Política de gestão de acessos definida."
   },
   {
    "numero": 2,
    "titulo": "Procedimentos de revisão executados no período de certificação, conforme diretrizes internas."
   }
  ],
  "criterios": {
   "NI": "Não possui política de gestão de acessos ou procedimentos definidos para concessão, revogação e revisão dos acessos ao módulo/sistema contábil.",
   "PI": "Possui uma política de gestão de acessos que não contempla todos os procedimentos citados na prática de controle (concessão, revogação e revisão) ou não há evidência da realização do procedimento de revisão para a amostra selecionada no atributo 2.",
   "IM": "Possui política de gestão de acessos que contempla todos os procedimentos citados na prática de controle e não foram identificados desvios no teste do Atributo 2."
  },
  "auditor_independente": true
 },
 {
  "ct": "CT066",
  "processo": "Contábil",
  "subprocesso": "Contábil",
  "objetivo": "Governança",
  "atividade": "Monitoramento das transações críticas do processo contábil, através da revisão periódica do \"log\" do sistema aplicativo (trilha de auditoria).",
  "informacoes": [
   "FN010",
   "FN011",
   "FN013",
   "FN014",
   "FN015",
   "FN016",
   "FN017",
   "FN018",
   "FN019",
   "FN020",
   "FN021",
   "FN022",
   "FN023",
   "FN024",
   "FN025",
   "FN027",
   "FN028",
   "FN030",
   "FN031",
   "FN032",
   "FN037",
   "FN039",
   "FN041",
   "FN042",
   "FN043",
   "FN044",
   "FN045",
   "FN046",
   "FN047",
   "FN051",
   "FN052",
   "FN053",
   "FN054",
   "FN055",
   "FN056",
   "FN057"
  ],
  "riscos": [
   "R1 - Atividades executadas em desacordo com políticas, normas e expectativas dos prestadores de serviço."
  ],
  "fatores": [
   "F6 - Ausência de rastreamento de transações realizadas no sistema aplicativo e/ou em informações críticas."
  ],
  "atributos": [
   {
    "numero": 1,
    "titulo": "Existência de trilha de auditoria habilitada para as transações críticas do processo Contábil."
   },
   {
    "numero": 2,
    "titulo": "Procedimento de monitoramento periódico dos \"logs\" de eventos críticos do sistema contábil."
   }
  ],
  "criterios": {
   "NI": "Não há rastreamento das principais transações do processo contábil, seja através de relatórios extraídos do sistema ou de trilha de auditoria do banco de dados.",
   "PI": "Apesar do sistema ou banco de dados possibilitar o rastreamento das principais transações do contábil, não há procedimento ou ferramentas específicas para revisão periódica do \"log\"de eventos críticos do sistema.",
   "IM": "Há rastreamento das principais transações do processo contábil, sendo possível identificar a data, horário, transação e usuário responsável por inclusões, alterações ou exclusões de registros, bem como há procedimento estabelecido e/ou ferramentas específicas para revisão periódica do \"log\" de eventos críticos do sistema."
  },
  "auditor_independente": true
 },
 {
  "ct": "CT067",
  "processo": "Contábil",
  "subprocesso": "Contábil",
  "objetivo": "Precisão / Exatidão / Ocorrência / Classificação / Corte / Competência",
  "atividade": "Revisão independente dos lançamentos e ajustes manuais realizados na contabilidade.",
  "informacoes": [
   "FN010",
   "FN011",
   "FN013",
   "FN014",
   "FN015",
   "FN016",
   "FN017",
   "FN018",
   "FN019",
   "FN020",
   "FN021",
   "FN022",
   "FN023",
   "FN024",
   "FN025",
   "FN027",
   "FN028",
   "FN030",
   "FN031",
   "FN032",
   "FN037",
   "FN039",
   "FN041",
   "FN042",
   "FN043",
   "FN044",
   "FN045",
   "FN046",
   "FN047",
   "FN051",
   "FN052",
   "FN053",
   "FN054",
   "FN055",
   "FN056",
   "FN057"
  ],
  "riscos": [
   "R5 - Informações contábeis incorretas, incompletas ou em desacordo com as exigências legais ou normas estabelecidas pelos órgãos reguladores."
  ],
  "fatores": [
   "F35 - Lançamentos manuais incorretos ou não autorizados efetuados diretamente no razão contábil."
  ],
  "atributos": [
   {
    "numero": 1,
    "titulo": "Revisão ou aprovação dos lançamentos manuais realizados na contabilidade por funcionário autorizado e diferente do responsável por efetivar o lançamento.."
   }
  ],
  "criterios": {
   "NI": "Não há procedimento de revisão dos lançamentos e ajustes manuais direto no razão",
   "PI": "Há procedimento de revisão dos lançamentos e ajustes manuais direto no razão, porém foram identificadas exceções nos testes amostrais, tais quais: - Lançamentos manuais não revisados; - Meses sem evidência da revisão dos lançamentos manuais; - O revisor é o mesmo que efetuou algum dos lançamentos ou não tem atribuições compatíveis para realizar a atividade de revisão de lançamentos contábeis.",
   "IM": "Há procedimento de revisão dos lançamentos e ajustes manuais direto no razão e não foram identificadas exceções nos testes amostrais."
  },
  "auditor_independente": true
 },
 {
  "ct": "CT068",
  "processo": "Contábil",
  "subprocesso": "Contábil",
  "objetivo": "Ocorrência / Classificação / Corte / Competência",
  "atividade": "Procedimentos analíticos de variações e valores fora do padrão (análise vertical e horizontal) são aplicados mensalmente nas contas do balancete contábil",
  "informacoes": [
   "FN010",
   "FN011",
   "FN013",
   "FN014",
   "FN015",
   "FN016",
   "FN017",
   "FN018",
   "FN019",
   "FN020",
   "FN021",
   "FN022",
   "FN023",
   "FN024",
   "FN025",
   "FN027",
   "FN028",
   "FN030",
   "FN031",
   "FN032",
   "FN037",
   "FN039",
   "FN041",
   "FN042",
   "FN043",
   "FN044",
   "FN045",
   "FN046",
   "FN047",
   "FN051",
   "FN052",
   "FN053",
   "FN054",
   "FN055",
   "FN056",
   "FN057"
  ],
  "riscos": [
   "R5 - Informações contábeis incorretas, incompletas ou em desacordo com as exigências legais ou normas estabelecidas pelos órgãos reguladores."
  ],
  "fatores": [
   "F36 - Ausência de aplicação de procedimentos analíticos para análise de variações nos demonstrativos financeiros."
  ],
  "atributos": [
   {
    "numero": 1,
    "titulo": "Procedimentos analíticos para análise de inconsistências nos balancetes mensais"
   }
  ],
  "criterios": {
   "NI": "O prestador não executa procedimentos analíticos para identificação de potenciais inconsistências nos demonstrativos financeiros.",
   "PI": "Apesar de haver procedimentos analíticos de inconsistências nos demonstrativos, não foi possível evidenciar sua execução para todos os meses selecionados na amostra do atributo 1.",
   "IM": "O prestador executa procedimentos analíticos para identificação de potenciais inconsistências nos demonstrativos financeiros e esses foram realizados para todos os meses selecionados na amostra do atributo 1."
  },
  "auditor_independente": true
 },
 {
  "ct": "CT069",
  "processo": "Contábil",
  "subprocesso": "Contábil",
  "objetivo": "Integridade / Classificação / Corte / Competência",
  "atividade": "Bloqueio no sistema contábil para lançamentos inconsistentes e lançamentos retroativos após data de fechamento contábil",
  "informacoes": [
   "FN010",
   "FN011",
   "FN013",
   "FN014",
   "FN015",
   "FN016",
   "FN017",
   "FN018",
   "FN019",
   "FN020",
   "FN021",
   "FN022",
   "FN023",
   "FN024",
   "FN025",
   "FN027",
   "FN028",
   "FN030",
   "FN031",
   "FN032",
   "FN037",
   "FN039",
   "FN041",
   "FN042",
   "FN043",
   "FN044",
   "FN045",
   "FN046",
   "FN047",
   "FN051",
   "FN052",
   "FN053",
   "FN054",
   "FN055",
   "FN056",
   "FN057"
  ],
  "riscos": [
   "R5 - Informações contábeis incorretas, incompletas ou em desacordo com as exigências legais ou normas estabelecidas pelos órgãos reguladores."
  ],
  "fatores": [
   "F37 - Ausência de bloqueio sistêmico para impossibilitar lançamentos inconsistentes ou após o fechamento do período contábil."
  ],
  "atributos": [
   {
    "numero": 1,
    "titulo": "Parametrização do sistema / módulo contábil para impossibilitar lançamentos inconsistentes ou após o fechamento do período contábil."
   }
  ],
  "criterios": {
   "NI": "O sistema / módulo contábil não está parametrizado para impossibilitar lançamentos inconsistentes ou após o fechamento do período.",
   "PI": "O sistema / módulo contábil está parcialmente parametrizado para impossibilitar lançamentos inconsistentes ou após o fechamento do período.",
   "IM": "O sistema / módulo contábil está parametrizado para impossibilitar lançamentos inconsistentes ou após o fechamento do período."
  },
  "auditor_independente": true
 },
 {
  "ct": "CT070",
  "processo": "Contábil",
  "subprocesso": "Contábil",
  "objetivo": "Precisão / Exatidão / Classificação / Corte / Competência",
  "atividade": "Revisão mensal das demonstrações financeiras por nível de supervisão adequado",
  "informacoes": [
   "FN010",
   "FN011",
   "FN013",
   "FN014",
   "FN015",
   "FN016",
   "FN017",
   "FN018",
   "FN019",
   "FN020",
   "FN021",
   "FN022",
   "FN023",
   "FN024",
   "FN025",
   "FN027",
   "FN028",
   "FN030",
   "FN031",
   "FN032",
   "FN037",
   "FN039",
   "FN041",
   "FN042",
   "FN043",
   "FN044",
   "FN045",
   "FN046",
   "FN047",
   "FN051",
   "FN052",
   "FN053",
   "FN054",
   "FN055",
   "FN056",
   "FN057"
  ],
  "riscos": [
   "R5 - Informações contábeis incorretas, incompletas ou em desacordo com as exigências legais ou normas estabelecidas pelos órgãos reguladores."
  ],
  "fatores": [
   "F70 - Ausência de revisão das demonstrações financeiras."
  ],
  "atributos": [
   {
    "numero": 1,
    "titulo": "Revisão das demonstrações financeiras por um nível de supervisão adequado."
   }
  ],
  "criterios": {
   "NI": "Não há evidências da revisão das demonstrações financeiras para todos os meses selecionados na amostra do atributo 1.",
   "PI": "Há evidências da revisão das demonstrações financeiras para alguns dos meses selecionados na amostra do atributo 1.",
   "IM": "Há evidências da revisão das demonstrações financeiras para todos os dos meses selecionados na amostra do atributo 1."
  },
  "auditor_independente": true
 },
 {
  "ct": "CT071",
  "processo": "Ativos e Investimentos",
  "subprocesso": "Gestão de Ativos",
  "objetivo": "Ocorrência / Precisão / Exatidão",
  "atividade": "Realização periódica de inventário físico de bens e ajustes provenientes do resultado do inventário na contabilidade.",
  "informacoes": [
   "FN019"
  ],
  "riscos": [
   "R5 - Informações contábeis incorretas, incompletas ou em desacordo com as exigências legais ou normas estabelecidas pelos órgãos reguladores."
  ],
  "fatores": [
   "F38 - Ausência de inventários periódicos dos bens registrados no ativo em operação."
  ],
  "atributos": [
   {
    "numero": 1,
    "titulo": "Procedimento de realização de inventário físico dos bens registrados no ativo imobilizado e intangível."
   },
   {
    "numero": 2,
    "titulo": "Realização dos ajustes provenientes do resultado do inventário na contabilidade."
   }
  ],
  "criterios": {
   "NI": "Os bens registrados no ativo imobilizado ou intangível não são inventariados periodicamente.",
   "PI": "Há procedimento de realização periódica de inventário dos bens registrados no ativo imobilizado ou intangível, no entanto foram identificadas divergências entre a posição do último inventário e os ajustes efetuados na contabilidade.",
   "IM": "Há procedimento de realização periódica de inventário dos bens registrados no ativo imobilizado ou intangível e os ajustes decorrentes do inventário foram corretamente realizados na contabilidade."
  },
  "auditor_independente": true
 },
 {
  "ct": "CT072",
  "processo": "Ativos e Investimentos",
  "subprocesso": "Gestão de Investimentos",
  "objetivo": "Integridade / Precisão / Exatidão",
  "atividade": "Utilização de sistema para gerenciamento financeiro de projetos de investimento, permitindo o cadastro de cada projeto e estrutura analítica para acompanhamento dos custos incorridos.",
  "informacoes": [
   "FN018",
   "FN023",
   "FN024",
   "FN025",
   "FN030",
   "FN031",
   "FN032"
  ],
  "riscos": [
   "R5 - Informações contábeis incorretas, incompletas ou em desacordo com as exigências legais ou normas estabelecidas pelos órgãos reguladores.",
   "R11 - Super ou subavaliação dos ativos da Companhia."
  ],
  "fatores": [
   "F39 - Ausência de sistemas para gestão financeira dos projetos de investimentos."
  ],
  "atributos": [
   {
    "numero": 1,
    "titulo": "Existência de sistema para o gerenciamento de projetos de investimento."
   }
  ],
  "criterios": {
   "NI": "Não é utilizado sistema (ou módulo específico) para gerenciamento financeiro dos projetos ou o sistema existente não possibilita o controle individualizado dos custos incorridos em cada projeto de investimento em andamento do prestador.",
   "IM": "Utiliza sistema para o gerenciamento financeiro dos projetos de investimento, permitindo o controle individualizado dos custos incorridos por projeto."
  },
  "auditor_independente": false
 },
 {
  "ct": "CT073",
  "processo": "Ativos e Investimentos",
  "subprocesso": "Gestão de Investimentos",
  "objetivo": "Classificação",
  "atividade": "Abertura formal dos projetos de investimento contendo a(s) fonte(s) de recurso(s) (estrutura de capital -> recursos próprios, onerosos e não onerosos) utilizada(s) para financiamento.",
  "informacoes": [
   "FN030",
   "FN031",
   "FN032"
  ],
  "riscos": [
   "R5 - Informações contábeis incorretas, incompletas ou em desacordo com as exigências legais ou normas estabelecidas pelos órgãos reguladores."
  ],
  "fatores": [
   "F40 - Ausência de segregação da fonte e destino dos investimentos realizados pelo prestador."
  ],
  "atributos": [
   {
    "numero": 1,
    "titulo": "Abertura formal dos projetos de investimento e segegação da fonte de recursos."
   }
  ],
  "criterios": {
   "NI": "Os projetos não são abertos formalmente ou não há como constatar qual a fonte dos recursos.",
   "PI": "Os projetos são abertos formalmente, sendo possível constatar qual a fonte dos recursos, no entanto,.não foi possível verificar a fonte dos recursos de todos os projetos selecionados na amostra do atributo 1.",
   "IM": "Os projetos são abertos formalmente, sendo possível verificar quais as fontes dos recursos utilizadas para financiamento e não houve desvios nos projetos selecionados na amostra do atributo 1."
  },
  "auditor_independente": false
 },
 {
  "ct": "CT074",
  "processo": "Ativos e Investimentos",
  "subprocesso": "Gestão de Investimentos",
  "objetivo": "Classificação",
  "atividade": "Abertura formal dos projetos de investimento, contendo o destino / objetivo do investimento (abastecimento de água, esgotamento sanitário e outros investimentos).",
  "informacoes": [
   "FN023",
   "FN024",
   "FN025"
  ],
  "riscos": [
   "R5 - Informações contábeis incorretas, incompletas ou em desacordo com as exigências legais ou normas estabelecidas pelos órgãos reguladores."
  ],
  "fatores": [
   "F40 - Ausência de segregação da fonte e destino dos investimentos realizados pelo prestador."
  ],
  "atributos": [
   {
    "numero": 1,
    "titulo": "Abertura formal dos projetos de investimento e segregação do destino do investimento."
   }
  ],
  "criterios": {
   "NI": "Os projetos não são abertos formalmente ou não há como constatar o destino dos investimentos.",
   "PI": "Os projetos são abertos formalmente, sendo possível constatar qual o destino dos investimentos, no entanto,.não foi possível verificar o destino de todos os projetos selecionados na amostra do atributo 1.",
   "IM": "Os projetos são abertos formalmente, sendo possível verificar o destino dos investimentos e não houve desvios nos projetos selecionados na amostra do atributo 1."
  },
  "auditor_independente": false
 },
 {
  "ct": "CT075",
  "processo": "Ativos e Investimentos",
  "subprocesso": "Gestão de Investimentos",
  "objetivo": "Ocorrência",
  "atividade": "Bloqueio de lançamentos contábeis e financeiros quando do encerramento dos projetos concluídos no sistema.",
  "informacoes": [
   "FN018",
   "FN023",
   "FN024",
   "FN025",
   "FN030",
   "FN031",
   "FN032"
  ],
  "riscos": [
   "R5 - Informações contábeis incorretas, incompletas ou em desacordo com as exigências legais ou normas estabelecidas pelos órgãos reguladores."
  ],
  "fatores": [
   "F41 - Ausência de bloqueio sistêmico para impossibilitar lançamentos financeiros e contábeis em projetos de investimentos encerrados."
  ],
  "atributos": [
   {
    "numero": 1,
    "titulo": "Parametrização do sistema para impossibilitar lançamentos contábeis e financeiros para projetos de investimentos encerrados."
   }
  ],
  "criterios": {
   "NI": "O sistema de gestão não está parametrizado para impossibilitar lançamentos contábeis e financeiros para projetos de investimentos encerrados.",
   "IM": "O sistema de gestão está parametrizado para impossibilitar lançamentos contábeis e financeiros para projetos de investimentos encerrados."
  },
  "auditor_independente": true
 },
 {
  "ct": "CT076",
  "processo": "Ativos e Investimentos",
  "subprocesso": "Gestão de Investimentos",
  "objetivo": "Classificação",
  "atividade": "Critérios definidos para capitalização de despesas incorridas pelo funcionamento de suas áreas internas (área de gerenciamento de projetos e fiscalização de obras, como exemplo)",
  "informacoes": [
   "FN018"
  ],
  "riscos": [
   "R5 - Informações contábeis incorretas, incompletas ou em desacordo com as exigências legais ou normas estabelecidas pelos órgãos reguladores."
  ],
  "fatores": [
   "F42 - Ausência de critérios definidos para capitalização de despesas incorridas de áreas internas."
  ],
  "atributos": [
   {
    "numero": 1,
    "titulo": "Critérios de capitalização das despesas incorridas pelas áreas internas do prestador."
   }
  ],
  "criterios": {
   "NI": "Não há critérios definidos ou contas formalmente mapeadas para capitalização.",
   "PI": "Há critérios para capitalização, porém esses não estão em plena consonância com a atuação de suas áreas internas.",
   "IM": "Há critérios para capitalização e esses foram corretamente definidos considerando a atuação de suas áreas internas."
  },
  "auditor_independente": true
 },
 {
  "ct": "CT077",
  "processo": "Monitoramento dos Índices de Atendimento",
  "subprocesso": "Monitoramento dos Índices de Atendimento",
  "objetivo": "Governança",
  "atividade": "Políticas, normas e/ou procedimentos formalmente definidos, atualizados e divulgados a todos os colaboradores envolvidos, que contemplem, entre outros aspectos, os responsáveis, os prazos e a descrição das atividades críticas do processo de monitoramento dos índices de atendimento, tais como: - Identificação das fontes de informação para o cálculo / estimativa de população atendida. - Coleta das…",
  "informacoes": [
   "AG001",
   "AG026",
   "ES001",
   "ES026"
  ],
  "riscos": [
   "R1 - Atividades executadas em desacordo com políticas, normas e expectativas dos prestadores de serviço."
  ],
  "fatores": [
   "F1 - Ausência de políticas, normas e/ou procedimentos para atividades críticas do processo.",
   "F2 - Políticas, normas e/ou procedimentos desatualizados, não divulgados e/ou aprovados por profissional não autorizado."
  ],
  "atributos": [
   {
    "numero": 1,
    "titulo": "Existência de normas, políticas e/ou procedimentos."
   },
   {
    "numero": 2,
    "titulo": "Vigência de normas, políticas e/ou procedimentos."
   },
   {
    "numero": 3,
    "titulo": "Divulgação de normas, políticas e/ou procedimentos."
   }
  ],
  "criterios": {
   "NI": "Não possui políticas, normas e/ou procedimentos para as atividades do processo de monitoramento dos índices de atendimento.",
   "PI": "Possui políticas, normas e/ou procedimentos para algumas das atividades do processo ou as diretrizes definidas não estão atualizadas ou formalmente divulgadas aos colaboradores envolvidos nas atividades do processo de monitoramento dos índices de atendimento.",
   "IM": "Possui políticas, normas e/ou procedimentos formalmente definidos, atualizados e divulgados a todos os colaboradores envolvidos nas atividades do processo de monitoramento dos índices de atendimento."
  },
  "auditor_independente": false
 },
 {
  "ct": "CT078",
  "processo": "Monitoramento dos Índices de Atendimento",
  "subprocesso": "Monitoramento dos Índices de Atendimento",
  "objetivo": "Integridade",
  "atividade": "Registro atualizado dos domicílios atendidos e que não contam com população residente (ex: domicílios utilizados para veraneio, domicílios utilizados somente em finais de semana, imóveis desocupados, dentre outros)",
  "informacoes": [
   "AG001",
   "AG026",
   "ES001",
   "ES026"
  ],
  "riscos": [
   "R12 - Cálculo incorreto dos índices de atendimento."
  ],
  "fatores": [
   "F49 - Registro de domicílios incompleto ou desatualizado."
  ],
  "atributos": [
   {
    "numero": 1,
    "titulo": "Existência de cadastro atualizado de domicílios atendidos informando quais não contam com população residente"
   }
  ],
  "criterios": {
   "NI": "O prestador não possui registro dos domicílios atendidos que não contam com população residente, nem utiliza as taxas de sazonalidade divulgadas pelo IBGE.",
   "PI": "O prestador possui um registro desatualizado dos domicílios atendidos que não contam com população residente ou utiliza as taxas de sazonalidade do IBGE para estimar a população não residente.",
   "IM": "O prestador possui registro atualizado dos domicílios atendidos que não contam com população residente e/ou utiliza bases / fontes externas atualizadas para estimativa."
  },
  "auditor_independente": false
 },
 {
  "ct": "CT079",
  "processo": "Monitoramento dos Índices de Atendimento",
  "subprocesso": "Monitoramento dos Índices de Atendimento",
  "objetivo": "Integridade",
  "atividade": "Registro atualizado dos domicílios atendidos, possibilitando a identificação das economias localizadas em áreas urbanas.",
  "informacoes": [
   "AG026",
   "ES026"
  ],
  "riscos": [
   "R12 - Cálculo incorreto dos índices de atendimento."
  ],
  "fatores": [
   "F49 - Registro de domicílios incompleto ou desatualizado."
  ],
  "atributos": [
   {
    "numero": 1,
    "titulo": "Existência de cadastro atualizado domicílios atendidos, informando quais economias estão localizadas em áreas urbanas."
   }
  ],
  "criterios": {
   "NI": "O prestador não possui registro dos domicílios atendidos localizados em áreas urbanas, nem utiliza estimativas do IBGE de população residente em área urbana.",
   "PI": "O prestador possui um registro desatualizado dos domicílios localizados em áreas urbanas ou utiliza estimativas do IBGE de população residente em área urbana.",
   "IM": "O prestador possui registro atualizado dos domicílios localizados em área urbana."
  },
  "auditor_independente": false
 },
 {
  "ct": "CT080",
  "processo": "Monitoramento dos Índices de Atendimento",
  "subprocesso": "Monitoramento dos Índices de Atendimento",
  "objetivo": "Precisão / Exatidão",
  "atividade": "Realização do cálculo: - Por meio de estimativa da população atendida, através do produto da quantidade de economias residenciais ativas (de água e esgoto, totais ou apenas na zona urbana), multiplicada pela taxa média de habitantes por domicílio do respectivo município, obtida no último Censo ou Contagem de População do IBGE. Ou - Através da utilização de procedimento próprio que permita o…",
  "informacoes": [
   "AG001",
   "AG026",
   "ES001",
   "ES026"
  ],
  "riscos": [
   "R12 - Cálculo incorreto dos índices de atendimento."
  ],
  "fatores": [
   "F48 - Procedimento inadequado para cálculo da população atendida."
  ],
  "atributos": [
   {
    "numero": 1,
    "titulo": "Realização do cálculo (estimado ou preciso) da população atendida nos serviços de abastecimento de água e esgotamento sanitário."
   }
  ],
  "criterios": {
   "NI": "O prestador não realiza o cálculo da população atendida utilizando informações do IBGE e de quantidades de economias, nem possui procedimento próprio que permita o cálculo preciso ou estimado das informações de população atendida.",
   "PI": "O prestador realiza um cálculo estimado da população atendida a partir da utilização de uma metodologia desenvolvida internamente.",
   "IM": "O prestador realiza o cálculo da população atendida utilizando informações do IBGE e de quantidades de economias, ou possui procedimento próprio que permite o cálculo preciso das informações de população atendida."
  },
  "auditor_independente": false
 },
 {
  "ct": "CT081",
  "processo": "Manutenção do Cadastro de Redes",
  "subprocesso": "Manutenção do Cadastro de Redes",
  "objetivo": "Governança",
  "atividade": "Políticas, normas e/ou procedimentos formalmente definidos, atualizados e divulgados a todos os colaboradores envolvidos, que contemplem, entre outros aspectos, os responsáveis, os prazos e a descrição das atividades críticas do processo de manutenção do cadastro de redes, tais como: - Conferência e aprovação da documentação suporte das obras de ampliação e substituição das redes de água e…",
  "informacoes": [
   "AG005",
   "ES004"
  ],
  "riscos": [
   "R1 - Atividades executadas em desacordo com políticas, normas e expectativas dos prestadores de serviço."
  ],
  "fatores": [
   "F1 - Ausência de políticas, normas e/ou procedimentos para atividades críticas do processo.",
   "F2 - Políticas, normas e/ou procedimentos desatualizados, não divulgados e/ou aprovados por profissional não autorizado."
  ],
  "atributos": [
   {
    "numero": 1,
    "titulo": "Existência de normas, políticas e/ou procedimentos."
   },
   {
    "numero": 2,
    "titulo": "Vigência de normas, políticas e/ou procedimentos."
   },
   {
    "numero": 3,
    "titulo": "Divulgação de normas, políticas e/ou procedimentos."
   }
  ],
  "criterios": {
   "NI": "Não possui políticas, normas e/ou procedimentos para as atividades do processo de manutenção do cadastro de redes.",
   "PI": "Possui políticas, normas e/ou procedimentos para algumas das atividades do processo ou as diretrizes definidas não estão atualizadas ou formalmente divulgadas aos colaboradores envolvidos nas atividades do processo de manutenção do cadastro de redes.",
   "IM": "Possui políticas, normas e/ou procedimentos formalmente definidos, atualizados e divulgados a todos os colaboradores envolvidos nas atividades do processo de manutenção do cadastro de redes."
  },
  "auditor_independente": false
 },
 {
  "ct": "CT082",
  "processo": "Manutenção do Cadastro de Redes",
  "subprocesso": "Manutenção do Cadastro de Redes",
  "objetivo": "Governança",
  "atividade": "Segregação de funções para as atividades críticas do processo de manutenção do cadastro de redes: - Execução das obras de ampliação e substituição das redes de água e esgoto. - Realização de alterações no cadastro de redes.",
  "informacoes": [
   "AG005",
   "ES004"
  ],
  "riscos": [
   "R1 - Atividades executadas em desacordo com políticas, normas e expectativas dos prestadores de serviço."
  ],
  "fatores": [
   "F4 - Atividades conflitantes realizadas pelo mesmo colaborador, desrespeitando os princípios de segregação de funções."
  ],
  "atributos": [
   {
    "numero": 1,
    "titulo": "Existência de segregação de função entre as atividades listadas na atividade de controle, considerando as atribuições e responsabilidades descritas nas políticas, normas e/ou procedimentos internos ou outros meios que possam evidenciar tais atribuições."
   }
  ],
  "criterios": {
   "NI": "Não há segregação de função entre as atividades listadas na atividade de controle.",
   "IM": "Todas as atividades listadas na atividade de controle estão segregadas em áreas ou profissionais distintos.."
  },
  "auditor_independente": false
 },
 {
  "ct": "CT083",
  "processo": "Manutenção do Cadastro de Redes",
  "subprocesso": "Manutenção do Cadastro de Redes",
  "objetivo": "Integridade",
  "atividade": "Aprovação formal das plantas as built de obras de ampliação e substituição de redes de água encerradas e arquivamento junto à documentação da obra",
  "informacoes": [
   "AG005"
  ],
  "riscos": [
   "R13 - Atualizações do cadastro de redes realizadas indevidamente ou sem documentação suporte adequada."
  ],
  "fatores": [
   "F52 - Ausência de aprovação e arquivamento das plantas as built das obras de ampliação e substituição de redes."
  ],
  "atributos": [
   {
    "numero": 1,
    "titulo": "Aprovação e arquivamento das plantas as built."
   }
  ],
  "criterios": {
   "NI": "As plantas as built das obras encerradas não são aprovadas e arquivadas.",
   "PI": "As plantas as built são arquivadas, contudo, não foram verificadas evidências das aprovações.",
   "IM": "As plantas as built são formalmente aprovadas e arquivadas."
  },
  "auditor_independente": false
 },
 {
  "ct": "CT084",
  "processo": "Manutenção do Cadastro de Redes",
  "subprocesso": "Manutenção do Cadastro de Redes",
  "objetivo": "Integridade",
  "atividade": "Aprovação formal das plantas as built de obras de ampliação e substituição de redes de esgoto encerradas e arquivamento junto à documentação da obra",
  "informacoes": [
   "ES004"
  ],
  "riscos": [
   "R13 - Atualizações do cadastro de redes realizadas indevidamente ou sem documentação suporte adequada."
  ],
  "fatores": [
   "F52 - Ausência de aprovação e arquivamento das plantas as built das obras de ampliação e substituição de redes."
  ],
  "atributos": [
   {
    "numero": 1,
    "titulo": "Aprovação e arquivamento das plantas as built."
   }
  ],
  "criterios": {
   "NI": "As plantas as built das obras encerradas não são aprovadas e arquivadas.",
   "PI": "As plantas as built são arquivadas, contudo, não foram verificadas evidências das aprovações.",
   "IM": "As plantas as built são formalmente aprovadas e arquivadas."
  },
  "auditor_independente": false
 },
 {
  "ct": "CT085",
  "processo": "Manutenção do Cadastro de Redes",
  "subprocesso": "Manutenção do Cadastro de Redes",
  "objetivo": "Integridade / Precisão / Exatidão",
  "atividade": "Existência de cadastro de redes em sistema de informações georreferenciadas, possibilitando o cálculo automático da extensão de rede do sistema de água.",
  "informacoes": [
   "AG005"
  ],
  "riscos": [
   "R13 - Atualizações do cadastro de redes realizadas indevidamente ou sem documentação suporte adequada."
  ],
  "fatores": [
   "F51 - Utilização de procedimentos manuais para atualização do cadastro de redes ou sem o registro histórico de atualizações."
  ],
  "atributos": [
   {
    "numero": 1,
    "titulo": "Existência de cadastro de redes em sistema de informações georreferenciadas"
   }
  ],
  "criterios": {
   "NI": "O cadastro das redes de água é realizado em planilha eletrônica ou em sistema de informação no qual o valor da extensão de rede é atualizado manualmente, sem a possibilidade de consulta ao histórico de alterações.",
   "PI": "O cadastro das redes de água é realizado em sistema de informação no qual o valor da extensão de rede é atualizado manualmente, com a possibilidade de consulta ao histórico de alterações.",
   "IM": "As redes estão cadastradas em sistema de informações georreferenciadas, possibilitando a atualização automática da informação de extensão da rede de água."
  },
  "auditor_independente": false
 },
 {
  "ct": "CT086",
  "processo": "Manutenção do Cadastro de Redes",
  "subprocesso": "Manutenção do Cadastro de Redes",
  "objetivo": "Integridade / Precisão / Exatidão",
  "atividade": "Existência de cadastro de redes em sistema de informações georreferenciadas, possibilitando o cálculo automático da extensão de rede de esgoto.",
  "informacoes": [
   "ES004"
  ],
  "riscos": [
   "R13 - Atualizações do cadastro de redes realizadas indevidamente ou sem documentação suporte adequada."
  ],
  "fatores": [
   "F51 - Utilização de procedimentos manuais para atualização do cadastro de redes ou sem o registro histórico de atualizações."
  ],
  "atributos": [
   {
    "numero": 1,
    "titulo": "Existência de cadastro de redes em sistema de informações georreferenciadas"
   }
  ],
  "criterios": {
   "NI": "O cadastro das redes de esgoto é realizado em planilha eletrônica ou em sistema de informação no qual o valor da extensão de rede é atualizado manualmente, sem a possibilidade de consulta ao histórico de alterações.",
   "PI": "O cadastro das redes de esgoto é realizado em sistema de informação no qual o valor da extensão de rede é atualizado manualmente, com a possibilidade de consulta ao histórico de alterações.",
   "IM": "As redes estão cadastradas em sistema de informações georreferenciadas, possibilitando a atualização automática da informação de extensão da rede de esgoto."
  },
  "auditor_independente": false
 },
 {
  "ct": "CT087",
  "processo": "Manutenção do Cadastro de Redes",
  "subprocesso": "Manutenção do Cadastro de Redes",
  "objetivo": "Integridade / Precisão / Exatidão",
  "atividade": "Rotinas sistêmicas para crítica das informações de extensão de rede, avaliando e sinalizando distorções e valores incompatíveis com as obras realizadas, bem como variações não usuais em um curto período.",
  "informacoes": [
   "AG005",
   "ES004"
  ],
  "riscos": [
   "R13 - Atualizações do cadastro de redes realizadas indevidamente ou sem documentação suporte adequada."
  ],
  "fatores": [
   "F50 - Ausência de críticas dos valores atualizados no cadastro de redes."
  ],
  "atributos": [
   {
    "numero": 1,
    "titulo": "Sistema parametrizado para realizar críticas automáticas das informações de extensão de rede."
   }
  ],
  "criterios": {
   "NI": "O sistema não está parametrizado para realizar críticas automáticas das informações de extensão de rede.",
   "PI": "O sistema está parametrizado para realizar críticas automáticas das informações de extensão de rede apenas para alguns dos itens analisados nas simulações.",
   "IM": "O sistema está parametrizado para realizar críticas automáticas das informações de extensão de rede para a totalidade dos itens analisados nas simulações."
  },
  "auditor_independente": false
 },
 {
  "ct": "CT088",
  "processo": "Operacional",
  "subprocesso": "Operacional",
  "objetivo": "Governança",
  "atividade": "Políticas, normas e/ou procedimentos formalmente definidos, atualizados e divulgados a todos os colaboradores envolvidos, que contemplem, entre outros aspectos, os responsáveis, os prazos e a descrição das atividades críticas do processo operacional como: - Seleção e instalação de macromedidores. - Manutenção/ Calibração / Verificação de macromedidores dos sistemas de abastecimento de água e…",
  "informacoes": [
   "AG006",
   "AG012",
   "AG018",
   "AG019",
   "AG024",
   "ES006",
   "ES013",
   "ES014",
   "ES015"
  ],
  "riscos": [
   "R1 - Atividades executadas em desacordo com políticas, normas e expectativas dos prestadores de serviço."
  ],
  "fatores": [
   "F1 - Ausência de políticas, normas e/ou procedimentos para atividades críticas do processo.",
   "F2 - Políticas, normas e/ou procedimentos desatualizados, não divulgados e/ou aprovados por profissional não autorizado."
  ],
  "atributos": [
   {
    "numero": 1,
    "titulo": "Existência de normas, políticas e/ou procedimentos."
   },
   {
    "numero": 2,
    "titulo": "Vigência de normas, políticas e/ou procedimentos."
   },
   {
    "numero": 3,
    "titulo": "Divulgação de normas, políticas e/ou procedimentos."
   }
  ],
  "criterios": {
   "NI": "Não possui políticas, normas e/ou procedimentos para as atividades do processo operacional.",
   "PI": "Possui políticas, normas e/ou procedimentos para algumas das atividades do processo ou as diretrizes definidas não estão atualizadas ou formalmente divulgadas aos colaboradores envolvidos nas atividades do processo operacional.",
   "IM": "Possui políticas, normas e/ou procedimentos formalmente definidos, atualizados e divulgados a todos os colaboradores envolvidos nas atividades do process operacional."
  },
  "auditor_independente": false
 },
 {
  "ct": "CT089",
  "processo": "Operacional",
  "subprocesso": "Operacional",
  "objetivo": "Governança",
  "atividade": "Procedimentos definidos para concessão, revogação e revisão de acessos do sistema operacional, assegurando que somente usuários autorizados possuem acesso às transações críticas do processo de negócio.",
  "informacoes": [
   "AG006",
   "AG012",
   "AG018",
   "AG019",
   "AG024",
   "ES006",
   "ES013",
   "ES014",
   "ES015"
  ],
  "riscos": [
   "R1 - Atividades executadas em desacordo com políticas, normas e expectativas dos prestadores de serviço."
  ],
  "fatores": [
   "F3 - Acesso indevido e/ou não autorizado às transações críticas dos processos relacionados a geração das informações do prestador."
  ],
  "atributos": [
   {
    "numero": 1,
    "titulo": "Política de gestão de acessos definida."
   },
   {
    "numero": 2,
    "titulo": "Procedimentos de revisão executados no período de certificação, conforme diretrizes internas."
   }
  ],
  "criterios": {
   "NI": "Não possui política de gestão de acessos ou procedimentos definidos para concessão, revogação e revisão dos acessos ao sistema operacional.",
   "PI": "Possui uma política de gestão de acessos que não contempla todos os procedimentos citados na prática de controle (concessão, revogação e revisão) ou não há evidência da realização do procedimento de revisão para a amostra selecionada no atributo 2.",
   "IM": "Possui política de gestão de acessos que contempla todos os procedimentos citados na prática de controle e não foram identificados desvios no teste do Atributo 2."
  },
  "auditor_independente": false
 },
 {
  "ct": "CT090",
  "processo": "Operacional",
  "subprocesso": "Operacional",
  "objetivo": "Governança",
  "atividade": "Monitoramento das transações críticas do processo operacional através da revisão periódica do \"log\" do sistema aplicativo (trilha de auditoria).",
  "informacoes": [
   "AG006",
   "AG012",
   "AG018",
   "AG019",
   "AG024",
   "ES006",
   "ES013",
   "ES014",
   "ES015"
  ],
  "riscos": [
   "R1 - Atividades executadas em desacordo com políticas, normas e expectativas dos prestadores de serviço."
  ],
  "fatores": [
   "F6 - Ausência de rastreamento de transações realizadas no sistema aplicativo e/ou em informações críticas."
  ],
  "atributos": [
   {
    "numero": 1,
    "titulo": "Existência de trilha de auditoria habilitada para as transações críticas do processo operacional."
   },
   {
    "numero": 2,
    "titulo": "Procedimento de monitoramento periódico dos \"logs\" de eventos críticos do sistema operacional."
   }
  ],
  "criterios": {
   "NI": "Não há rastreamento das principais transações do processo operacional, seja através de relatórios extraídos do sistema ou de trilha de auditoria do banco de dados.",
   "PI": "Apesar do sistema ou banco de dados possibilitar o rastreamento das principais transações do processo operacional, não há procedimento ou ferramentas específicas para revisão periódica do \"log\" de eventos críticos do sistema.",
   "IM": "Há rastreamento das principais transações do processo comercial, sendo possível identificar a data, horário, transação e usuário responsável por inclusões, alterações ou exclusões de registros, bem como há procedimento estabelecido e/ou ferramentas específicas para revisão periódica do \"log\" de eventos críticos do sistema."
  },
  "auditor_independente": false
 },
 {
  "ct": "CT091",
  "processo": "Operacional",
  "subprocesso": "Operacional",
  "objetivo": "Precisão",
  "atividade": "Macromedição dos volumes de água produzidos.",
  "informacoes": [
   "AG006"
  ],
  "riscos": [
   "R14 - Medição incorreta ou estimada dos volumes operacionais."
  ],
  "fatores": [
   "F53 - Ausência de macromedição dos volumes dos sistemas de abastecimento de água e esgotamento saniário."
  ],
  "atributos": [
   {
    "numero": 1,
    "titulo": "Identificação dos pontos de macromedição e confirmação da instalação dos macromedidores."
   },
   {
    "numero": 2,
    "titulo": "Macromedição dos volumes de água produzidos."
   }
  ],
  "criterios": {
   "NI": "Não é possível calcular de forma confiável o índice de macromedição pois não há um cadastro que demonstre os pontos de medição ou houve desvios na amostra selecionada de macromedidores ou o índice de macromedição é inferior a 80%.",
   "PI": "O índice de macromedição dos volumes de água produzidos é de 80% a 95%.",
   "IM": "O índice de macromedição dos volumes de água produzidos é acima de 95%."
  },
  "auditor_independente": false
 },
 {
  "ct": "CT092",
  "processo": "Operacional",
  "subprocesso": "Operacional",
  "objetivo": "Precisão",
  "atividade": "Macromedição dos volumes de água tratada importados.",
  "informacoes": [
   "AG018"
  ],
  "riscos": [
   "R14 - Medição incorreta ou estimada dos volumes operacionais"
  ],
  "fatores": [
   "F53 - Ausência de macromedição dos volumes dos sistemas de abastecimento de água e esgotamento saniário."
  ],
  "atributos": [
   {
    "numero": 1,
    "titulo": "Identificação dos pontos de macromedição e confirmação da instalação dos macromedidores."
   },
   {
    "numero": 2,
    "titulo": "Macromedição dos volumes de água tratada importado."
   }
  ],
  "criterios": {
   "NI": "Não é possível calcular de forma confiável o índice de macromedição pois não há um cadastro que demonstre os pontos de medição ou houve desvios na amostra selecionada de macromedidores ou o índice de macromedição é inferior a 80%.",
   "PI": "O índice de macromedição dos volumes de água tratada importado é de 80% a 95%.",
   "IM": "O índice de macromedição dos volumes de água tratada importado é acima de 95%."
  },
  "auditor_independente": false
 },
 {
  "ct": "CT093",
  "processo": "Operacional",
  "subprocesso": "Operacional",
  "objetivo": "Precisão",
  "atividade": "Macromedição dos volumes de água tratada exportados.",
  "informacoes": [
   "AG019"
  ],
  "riscos": [
   "R14 - Medição incorreta ou estimada dos volumes operacionais"
  ],
  "fatores": [
   "F53 - Ausência de macromedição dos volumes dos sistemas de abastecimento de água e esgotamento saniário."
  ],
  "atributos": [
   {
    "numero": 1,
    "titulo": "Identificação dos pontos de macromedição e confirmação da instalação dos macromedidores."
   },
   {
    "numero": 2,
    "titulo": "Macromedição dos volumes de água tratada exportado."
   }
  ],
  "criterios": {
   "NI": "Não é possível calcular de forma confiável o índice de macromedição pois não há um cadastro que demonstre os pontos de medição ou houve desvios na amostra selecionada de macromedidores ou o índice de macromedição é inferior a 80%.",
   "PI": "O índice de macromedição dos volumes de água tratada exportado é de 80% a 95%.",
   "IM": "O índice de macromedição dos volumes de água tratada exportado é acima de 95%."
  },
  "auditor_independente": false
 },
 {
  "ct": "CT094",
  "processo": "Operacional",
  "subprocesso": "Operacional",
  "objetivo": "Precisão",
  "atividade": "Macromedição dos volumes de esgoto tratados.",
  "informacoes": [
   "ES006",
   "ES014"
  ],
  "riscos": [
   "R14 - Medição incorreta ou estimada dos volumes operacionais"
  ],
  "fatores": [
   "F53 - Ausência de macromedição dos volumes dos sistemas de abastecimento de água e esgotamento saniário."
  ],
  "atributos": [
   {
    "numero": 1,
    "titulo": "Identificação dos pontos de macromedição e confirmação da instalação dos macromedidores."
   },
   {
    "numero": 2,
    "titulo": "Macromedição dos volumes de esgoto tratado."
   }
  ],
  "criterios": {
   "NI": "Não é possível calcular de forma confiável o índice de macromedição pois não há um cadastro que demonstre os pontos de medição ou houve desvios na amostra selecionada de macromedidores ou o índice de macromedição é inferior a 80%.",
   "PI": "O índice de macromedição dos volumes de esgoto tratado é de 80% a 95%.",
   "IM": "O índice de macromedição dos volumes de esgoto tratado é acima de 95%."
  },
  "auditor_independente": false
 },
 {
  "ct": "CT095",
  "processo": "Operacional",
  "subprocesso": "Operacional",
  "objetivo": "Precisão",
  "atividade": "Macromedição dos volumes de esgoto importados.",
  "informacoes": [
   "ES013",
   "ES014"
  ],
  "riscos": [
   "R14 - Medição incorreta ou estimada dos volumes operacionais"
  ],
  "fatores": [
   "F53 - Ausência de macromedição dos volumes dos sistemas de abastecimento de água e esgotamento saniário."
  ],
  "atributos": [
   {
    "numero": 1,
    "titulo": "Identificação dos pontos de macromedição e confirmação da instalação dos macromedidores."
   },
   {
    "numero": 2,
    "titulo": "Macromedição dos volumes de esgoto importado."
   }
  ],
  "criterios": {
   "NI": "Não é possível calcular de forma confiável o índice de macromedição pois não há um cadastro que demonstre os pontos de medição ou houve desvios na amostra selecionada de macromedidores ou o índice de macromedição é inferior a 80%.",
   "PI": "O índice de macromedição dos volumes de esgoto importado é de 80% a 95%.",
   "IM": "O índice de macromedição dos volumes de esgoto improtado é acima de 95%."
  },
  "auditor_independente": false
 },
 {
  "ct": "CT096",
  "processo": "Operacional",
  "subprocesso": "Operacional",
  "objetivo": "Precisão",
  "atividade": "Macromedição dos volumes de esgoto exportados.",
  "informacoes": [
   "ES015"
  ],
  "riscos": [
   "R14 - Medição incorreta ou estimada dos volumes operacionais"
  ],
  "fatores": [
   "F53 - Ausência de macromedição dos volumes dos sistemas de abastecimento de água e esgotamento saniário."
  ],
  "atributos": [
   {
    "numero": 1,
    "titulo": "Identificação dos pontos de macromedição e confirmação da instalação dos macromedidores."
   },
   {
    "numero": 2,
    "titulo": "Macromedição dos volumes de esgoto exportado."
   }
  ],
  "criterios": {
   "NI": "Não é possível calcular de forma confiável o índice de macromedição pois não há um cadastro que demonstre os pontos de medição ou houve desvios na amostra selecionada de macromedidores ou o índice de macromedição é inferior a 80%.",
   "PI": "O índice de macromedição dos volumes de esgoto exportado é de 80% a 95%.",
   "IM": "O índice de macromedição dos volumes de esgoto exportado é acima de 95%."
  },
  "auditor_independente": false
 },
 {
  "ct": "CT097",
  "processo": "Operacional",
  "subprocesso": "Operacional",
  "objetivo": "Precisão",
  "atividade": "Procedimento definido para realização periódica de calibrações ou verificações nos macromedidores dos sistemas de abastecimento de água.",
  "informacoes": [
   "AG006",
   "AG012",
   "AG018",
   "AG019"
  ],
  "riscos": [
   "R14 - Medição incorreta ou estimada dos volumes operacionais"
  ],
  "fatores": [
   "F54 - Ausência de procedimento de calibração ou verificação periódica de macromedidores"
  ],
  "atributos": [
   {
    "numero": 1,
    "titulo": "Procedimento definido para calibração ou verificação periódica dos macromedidores dos sistemas de abastecimento de água."
   },
   {
    "numero": 2,
    "titulo": "Realização de calibrações ou verificações periódicas dos macromedidores, conforme frequência indicada no procedimento."
   }
  ],
  "criterios": {
   "NI": "Não foram verificadas evidências da existência de procedimentos definidos para a calibração ou verificação periódica dos macromedidores dos sistemas de abastecimento de água.",
   "PI": "Apesar de haver um procedimento definido para a calibração ou verificação periódica dos macromedidores dos sistemas de abastecimento de água, não há evidências do cumprimento do procedimento para um ou mais macromedidores selecionados na amostra do atributo 2.",
   "IM": "Há um procedimento definido para a calibração ou verificação periódica dos macromedidores dos sistemas de abastecimento de água e não houve desvios na amostra do atributo 2."
  },
  "auditor_independente": false
 },
 {
  "ct": "CT098",
  "processo": "Operacional",
  "subprocesso": "Operacional",
  "objetivo": "Precisão",
  "atividade": "Procedimento definido para realização periódica de calibrações ou verificações nos macromedidores dos sistemas de esgotamento sanitário.",
  "informacoes": [
   "ES006",
   "ES013",
   "ES014",
   "ES015"
  ],
  "riscos": [
   "R14 - Medição incorreta ou estimada dos volumes operacionais"
  ],
  "fatores": [
   "F54 - Ausência de procedimento de calibração ou verificação periódica de macromedidores"
  ],
  "atributos": [
   {
    "numero": 1,
    "titulo": "Procedimento definido para calibração ou verificação periódica dos macromedidores dos sistemas de esgotamento sanitário."
   },
   {
    "numero": 2,
    "titulo": "Realização de calibrações ou verificações periódicas dos macromedidores, conforme frequência indicada no procedimento."
   }
  ],
  "criterios": {
   "NI": "Não foram verificadas evidências da existência de procedimentos definidos para a calibração ou verificação periódica dos macromedidores dos sistemas de esgotamento sanitário.",
   "PI": "Apesar de haver um procedimento definido para a calibração ou verificação periódica dos macromedidores dos sistemas de esgotamento sanitário, não há evidências do cumprimento do procedimento para um ou mais macromedidores selecionados na amostra do atributo 2.",
   "IM": "Há um procedimento definido para a calibração ou verificação periódica dos macromedidores dos sistemas de esgotamento sanitário e não houve desvios na amostra do atributo 2."
  },
  "auditor_independente": false
 },
 {
  "ct": "CT099",
  "processo": "Operacional",
  "subprocesso": "Operacional",
  "objetivo": "Precisão",
  "atividade": "Acompanhamento dos volumes macromedidos/estimados do sistema de abastecimento de água.",
  "informacoes": [
   "AG006",
   "AG012",
   "AG018",
   "AG019"
  ],
  "riscos": [
   "R14 - Medição incorreta ou estimada dos volumes operacionais"
  ],
  "fatores": [
   "F55 - Ausência de acompanhamento adequado dos volumes operacionais."
  ],
  "atributos": [
   {
    "numero": 1,
    "titulo": "Acompanhamento dos volumes macromedidos/estimados."
   }
  ],
  "criterios": {
   "NI": "Acompanha os volumes macromedidos/estimados dos sistema de abastecimento de água através de registros manuais/ planilhas eletrônicas.",
   "PI": "Acompanha os volumes macromedidos/estimados dos sistemas de abastecimento de água através de sistemas de informação alimentados manualmente pelos operadores ou automaticamente através de integração com os macromedidores em parte do(s) município(s) atendido(s).",
   "IM": "Acompanha os volumes macromedidos de água em todo(s) o(s) município(s) atendido(s) através de sistema supervisório integrado com os macromedidores para alimentação automática da base de dados."
  },
  "auditor_independente": false
 },
 {
  "ct": "CT100",
  "processo": "Operacional",
  "subprocesso": "Operacional",
  "objetivo": "Precisão",
  "atividade": "Acompanhamento dos volumes macromedidos/estimados do sistema de esgotamento sanitário.",
  "informacoes": [
   "ES006",
   "ES013",
   "ES014",
   "ES015"
  ],
  "riscos": [
   "R14 - Medição incorreta ou estimada dos volumes operacionais"
  ],
  "fatores": [
   "F55 - Ausência de acompanhamento adequado dos volumes operacionais."
  ],
  "atributos": [
   {
    "numero": 1,
    "titulo": "Acompanhamento dos volumes macromedidos/estimados."
   }
  ],
  "criterios": {
   "NI": "Acompanha os volumes macromedidos/estimados dos sistema de abastecimento de água através de registros manuais/ planilhas eletrônicas.",
   "PI": "Acompanha os volumes macromedidos/estimados dos sistemas de abastecimento de água através de sistemas de informação alimentados manualmente pelos operadores ou automaticamente através de integração com os macromedidores em parte do(s) município(s) atendido(s).",
   "IM": "Acompanha os volumes macromedidos de água em todo(s) o(s) município(s) atendido(s) através de sistema supervisório integrado com os macromedidores para alimentação automática da base de dados."
  },
  "auditor_independente": false
 },
 {
  "ct": "CT101",
  "processo": "Operacional",
  "subprocesso": "Operacional",
  "objetivo": "Precisão",
  "atividade": "Acompanhamento dos volumes do consumo destinado a atividades especiais, envolvendo: - Consumo dos prédios próprios do operador; - Volume transportado por caminhões-pipa; - Consumo pelo corpo de bombeiros; - Abastecimentos realizados a título de suprimento social (favelas e chafarizes); - Lavagem de ruas e rega de espaços verdes públicos; - Fornecimento para obras públicas.",
  "informacoes": [
   "AG024"
  ],
  "riscos": [
   "R14 - Medição incorreta ou estimada dos volumes operacionais."
  ],
  "fatores": [
   "F56 - Ausência de instrumentos ou controles para monitoramento do volume de água de serviço."
  ],
  "atributos": [
   {
    "numero": 1,
    "titulo": "Acompanhamento dos volumes consumidos em atividades especiais."
   }
  ],
  "criterios": {
   "NI": "Não realiza o acompanhamento dos volumes consumidos em atividades especiais.",
   "PI": "Realiza acompanhamento dos volumes consumidos em parte das atividades especiais relacionadas ou nem todas as atividades são efetivamente medidas.",
   "IM": "Realiza acompanhamento dos volumes consumidos em todas as atividades especiais relacionadas."
  },
  "auditor_independente": false
 },
 {
  "ct": "CT102",
  "processo": "Operacional",
  "subprocesso": "Operacional",
  "objetivo": "Precisão",
  "atividade": "Acompanhamento dos volumes do consumo destinado a atividades operacionais, envolvendo: - Desinfecção de adutoras e redes. - Testes hidráulicos de estanqueidade. - Limpezas de reservatórios.",
  "informacoes": [
   "AG024"
  ],
  "riscos": [
   "R14 - Medição incorreta ou estimada dos volumes operacionais"
  ],
  "fatores": [
   "F56 - Ausência de instrumentos ou controles para monitoramento do volume de água de serviço."
  ],
  "atributos": [
   {
    "numero": 1,
    "titulo": "Acompanhamento dos volumes consumidos em atividades operacionais."
   }
  ],
  "criterios": {
   "NI": "Não realiza o acompanhamento dos volumes consumidos em atividades operacionais.",
   "PI": "Realiza acompanhamento dos volumes consumidos em parte das atividades operacionais relacionadas ou nem todas as atividades são efetivamente medidas.",
   "IM": "Realiza acompanhamento dos volumes consumidos em todas as atividades operacionais relacionadas."
  },
  "auditor_independente": false
 },
 {
  "ct": "CT103",
  "processo": "Operacional",
  "subprocesso": "Operacional",
  "objetivo": "Precisão",
  "atividade": "Existência de procedimento definido para estimativa e registro do volume de água recuperado.",
  "informacoes": [
   "AG024"
  ],
  "riscos": [
   "R14 - Medição incorreta ou estimada dos volumes operacionais"
  ],
  "fatores": [
   "F56 - Ausência de instrumentos ou controles para monitoramento do volume de água de serviço."
  ],
  "atributos": [
   {
    "numero": 1,
    "titulo": "Procedimento definido para estimativa do volume de água recuperado."
   },
   {
    "numero": 2,
    "titulo": "Registro dos volumes de água recuperados, possibilitando o rastreamento dos cálculos."
   }
  ],
  "criterios": {
   "NI": "O prestador não possui procedimento definido para estimativa do volume de água recuperado.",
   "PI": "O prestador possui procedimento definido para estimativa do volume de água recuperado, contudo, os critérios definidos para estimativa não estão bem fundamentados ou não há controle dos registros destes volumes.",
   "IM": "O prestador possui procedimento definido para estimativa do volume de água recuperado através de critérios e racional bem fundamento, bem como possui memória de cálculo/registro dos volumes estimados no ano de certificação."
  },
  "auditor_independente": false
 },
 {
  "ct": "CT104",
  "processo": "Monitoramento do Consumo de Energia",
  "subprocesso": "Monitoramento do Consumo de Energia Elétrica",
  "objetivo": "Governança",
  "atividade": "Políticas, normas e/ou procedimentos formalmente definidos, atualizados e divulgados a todos os colaboradores envolvidos, que contemplem, entre outros aspectos, os responsáveis, os prazos e a descrição das atividades críticas do processo de monitoramento do consumo de energia elétrica nos sistemas de água e esgoto, tais como: - Cadastro das unidades consumidoras; - Recebimento e registro das…",
  "informacoes": [
   "AG028",
   "ES028",
   "FN013"
  ],
  "riscos": [
   "R1 - Atividades executadas em desacordo com políticas, normas e expectativas dos prestadores de serviço."
  ],
  "fatores": [
   "F1 - Ausência de políticas, normas e/ou procedimentos para atividades críticas do processo.",
   "F2 - Políticas, normas e/ou procedimentos desatualizados, não divulgados e/ou aprovados por profissional não autorizado."
  ],
  "atributos": [
   {
    "numero": 1,
    "titulo": "Existência de normas, políticas e/ou procedimentos."
   },
   {
    "numero": 2,
    "titulo": "Vigência de normas, políticas e/ou procedimentos."
   },
   {
    "numero": 3,
    "titulo": "Divulgação de normas, políticas e/ou procedimentos."
   }
  ],
  "criterios": {
   "NI": "Não possui políticas, normas e/ou procedimentos para as atividades do processo de monitoramento do consumo de energia elétrica.",
   "PI": "Possui políticas, normas e/ou procedimentos para algumas das atividades do processo ou as diretrizes definidas não estão atualizadas ou formalmente divulgadas aos colaboradores envolvidos nas atividades do processo de monitoramento do consumo de energia elétrica.",
   "IM": "Possui políticas, normas e/ou procedimentos formalmente definidos, atualizados e divulgados a todos os colaboradores envolvidos nas atividades do process de monitoramento do consumo de energia elétrica."
  },
  "auditor_independente": false
 },
 {
  "ct": "CT105",
  "processo": "Monitoramento do Consumo de Energia",
  "subprocesso": "Monitoramento do Consumo de Energia Elétrica",
  "objetivo": "Competência / Integridade / Precisão",
  "atividade": "Registro e monitoramento do consumo energético nos sistemas de água e esgoto.",
  "informacoes": [
   "AG028",
   "ES028",
   "FN013"
  ],
  "riscos": [
   "R15 - Medição incorreta do consumo energético nos sistema de água e esgoto."
  ],
  "fatores": [
   "F57 - Ausência de monitoramento do consumo energético nos sistemas de água e esgoto."
  ],
  "atributos": [
   {
    "numero": 1,
    "titulo": "Registro e Monitoramento do consumo energético nos sistemas de água e esgoto."
   }
  ],
  "criterios": {
   "NI": "Não realiza monitoramento do consumo energético nos sistemas de água e esgoto.",
   "PI": "Realiza monitoramento do consumo energético dos sistemas de água e esgoto por meio de registros manuais ou através de planilhas eletrônicas.",
   "IM": "Realiza monitoramento do consumo energético dos sistemas de água e esgoto por meio de software de gestão de energia elétrica."
  },
  "auditor_independente": false
 },
 {
  "ct": "CT106",
  "processo": "Monitoramento do Consumo de Energia",
  "subprocesso": "Monitoramento do Consumo de Energia Elétrica",
  "objetivo": "Competência / Integridade / Precisão",
  "atividade": "Recebimento das faturas de energia elétrica por meio de arquivo eletrônico encaminhado pela concessionária de energia, possibilitando o registro automático no sistema de gestão energética do prestador.",
  "informacoes": [
   "AG028",
   "ES028",
   "FN013"
  ],
  "riscos": [
   "R15 - Medição incorreta do consumo energético nos sistema de água e esgoto."
  ],
  "fatores": [
   "F59 - Ausência de parametrização do sistema de gestão energética para leitura dos arquivos da concessionária de energia elétrica."
  ],
  "atributos": [
   {
    "numero": 1,
    "titulo": "Recebimento das faturas de energia elétrica por meio de arquivo eletrônico, possibilitando o registro automático das informações no sistema."
   }
  ],
  "criterios": {
   "NI": "As faturas de energia elétrica são recebidas em meio físico e cadastradas manualmente em planilhas eletrônicas ou no sistema de gestão energética do prestador.",
   "IM": "A concessionária de energia elétrica disponibiliza mensalmente as faturas eletrônicas e o sistema de gestão energética está parametrizado para leitura e registro do valores de consumo."
  },
  "auditor_independente": false
 },
 {
  "ct": "CT107",
  "processo": "Monitoramento do Consumo de Energia",
  "subprocesso": "Monitoramento do Consumo de Energia Elétrica",
  "objetivo": "Classificação",
  "atividade": "Registro das unidades consumidoras, permitindo o controle do consumo e da despesa incorrida e possibilitando o rateio automático do consumo de energia do(s) município(s) atendido(s) pelos sistemas compartilhados (caso aplicável).",
  "informacoes": [
   "AG028",
   "ES028",
   "FN013"
  ],
  "riscos": [
   "R15 - Medição incorreta do consumo energético nos sistema de água e esgoto."
  ],
  "fatores": [
   "F57 - Ausência de monitoramento do consumo energético nos sistemas de água e esgoto.",
   "F58 - Rateio manual do consumo de energia elétrica."
  ],
  "atributos": [
   {
    "numero": 1,
    "titulo": "Registro das unidades consumidoras."
   },
   {
    "numero": 2,
    "titulo": "Rateio do consumo de energia elétrica dos municípios atendidos pelos sistemas compartilhados (caso aplicável)."
   }
  ],
  "criterios": {
   "NI": "Não possui o registro das unidades consumidoras e não realiza o rateio do consumo de energia elétrica do(s) município(s) atendido(s).",
   "PI": "Possui o registro das unidades consumidoras, porém o rateio é realizado manualmente ou através de registros em planilhas eletrônicas.",
   "IM": "Possui registro das unidades consumidoras no software de gestão de energia elétrica com parametrização das regras de rateio para apropriação do consumo nos municípios atendidos."
  },
  "auditor_independente": false
 },
 {
  "ct": "CT108",
  "processo": "Monitoramento do Consumo de Energia",
  "subprocesso": "Monitoramento do Consumo de Energia Elétrica",
  "objetivo": "Precisão",
  "atividade": "Realização de análise crítica periódica de consistência das medições e cobranças realizadas pelas concessionárias de energia.",
  "informacoes": [
   "AG028",
   "ES028",
   "FN013"
  ],
  "riscos": [
   "R15 - Medição incorreta do consumo energético nos sistema de água e esgoto."
  ],
  "fatores": [
   "F60 - Ausência de crítica das medições e cobranças realizadas pelas concessionárias de energia."
  ],
  "atributos": [
   {
    "numero": 1,
    "titulo": "Procedimento de análise crítica periódica de consistência das medições e cobranças realizadas pelas concessionárias de energia."
   }
  ],
  "criterios": {
   "NI": "Não realiza análise crítica de consistência das medições e cobranças realizadas pelas concessionárias, nem possui rotina sistêmica para sinalização das distorções.",
   "PI": "Realiza análise crítica de consistência das medições e cobranças realizadas pelas concessionárias sob demanda ou pontualmente e não possui rotina sistêmica para sinalização das distorções.",
   "IM": "Realiza análise crítica periódica de consistência das medições e cobranças realizadas pelas concessionárias ou possui rotina sistêmica para sinalização das distorções."
  },
  "auditor_independente": false
 },
 {
  "ct": "CT109",
  "processo": "Manutenção da Rede de Esgoto",
  "subprocesso": "Manutenção da Rede de Esgoto",
  "objetivo": "Governança",
  "atividade": "Políticas, normas e/ou procedimentos formalmente definidos, atualizados e divulgados a todos os colaboradores envolvidos, que contemplem, entre outros aspectos, os responsáveis, os prazos e a descrição das atividades críticas do processo de manutenção da rede de esgoto, tais como: - Registro de ocorrências de extravasamentos de esgoto; - Realização de reparos na rede de esgoto; - Abertura e…",
  "informacoes": [
   "QD011"
  ],
  "riscos": [
   "R1 - Atividades executadas em desacordo com políticas, normas e expectativas dos prestadores de serviço."
  ],
  "fatores": [
   "F1 - Ausência de políticas, normas e/ou procedimentos para atividades críticas do processo.",
   "F2 - Políticas, normas e/ou procedimentos desatualizados, não divulgados e/ou aprovados por profissional não autorizado."
  ],
  "atributos": [
   {
    "numero": 1,
    "titulo": "Existência de normas, políticas e/ou procedimentos."
   },
   {
    "numero": 2,
    "titulo": "Vigência de normas, políticas e/ou procedimentos."
   },
   {
    "numero": 3,
    "titulo": "Divulgação de normas, políticas e/ou procedimentos."
   }
  ],
  "criterios": {
   "NI": "Não possui políticas, normas e/ou procedimentos para as atividades do processo de manutenção da rede de esgoto.",
   "PI": "Possui políticas, normas e/ou procedimentos para algumas das atividades do processo ou as diretrizes definidas não estão atualizadas ou formalmente divulgadas aos colaboradores envolvidos nas atividades do processo de manutenção da rede de esgoto.",
   "IM": "Possui políticas, normas e/ou procedimentos formalmente definidos, atualizados e divulgados a todos os colaboradores envolvidos nas atividades do process de manutenção da rede de esgoto."
  },
  "auditor_independente": false
 },
 {
  "ct": "CT110",
  "processo": "Manutenção da Rede de Esgoto",
  "subprocesso": "Manutenção da Rede de Esgoto",
  "objetivo": "Governança",
  "atividade": "Segregação de funções entre os responsáveis pela abertura e encerramento das ocorrências de extravasamentos de esgoto e os responsáveis pela execução dos serviços em campo",
  "informacoes": [
   "QD011"
  ],
  "riscos": [
   "R1 - Atividades executadas em desacordo com políticas, normas e expectativas dos prestadores de serviço."
  ],
  "fatores": [
   "F4 - Atividades conflitantes realizadas pelo mesmo colaborador, desrespeitando os princípios de segregação de funções."
  ],
  "atributos": [
   {
    "numero": 1,
    "titulo": "Existência de segregação de função entre as atividades listadas na atividade de controle, considerando as atribuições e responsabilidades descritas nas políticas, normas e/ou procedimentos internos ou outros meios que possam evidenciar tais atribuições."
   }
  ],
  "criterios": {
   "NI": "Não há segregação de função entre as atividades listadas na atividade de controle.",
   "IM": "Todas as atividades listadas na atividade de controle estão segregadas em áreas ou profissionais distintos.."
  },
  "auditor_independente": false
 },
 {
  "ct": "CT111",
  "processo": "Manutenção da Rede de Esgoto",
  "subprocesso": "Manutenção da Rede de Esgoto",
  "objetivo": "Integridade / Ocorrência",
  "atividade": "Acompanhamento da execução de serviços de manutenção da rede de esgoto por meio de software de gestão de chamados, possibilitando classificar de forma adequada os casos de extravasamentos de esgoto.",
  "informacoes": [
   "QD011"
  ],
  "riscos": [
   "R16 - Registro incorreto do total de extravasamentos realizados."
  ],
  "fatores": [
   "F61 - Controle das requisições e ordens de serviço em planilha eletrônica ou documentos físicos.",
   "F64 - Classificação inadequada das ordens de serviço."
  ],
  "atributos": [
   {
    "numero": 1,
    "titulo": "Controle da execução dos serviços realizados por meio de software ou ferramenta que permita o controle de chamados e ordens de serviço sistêmicas"
   },
   {
    "numero": 2,
    "titulo": "Definição dos tipos de ordens de serviço que caracterizam a ocorrência de extravasamentos de esgoto."
   },
   {
    "numero": 3,
    "titulo": "Integridade da base de ordens de serviço de reparos de extravasamentos de esgoto."
   }
  ],
  "criterios": {
   "NI": "O prestador controla as requisições e ordens de serviço por meio de planilhas eletrônicas ou documentos físicos, ou a classificação atual das ordens não permite identificar de forma inequívoca quais referem-se à reparo de extravasamento de esgoto.",
   "PI": "O prestador controla as requisições e ordens de serviços em software específico, porém a classificação atual das ordens não permite identificar de forma inequívoca quais referem-se à reparo de extravasamento de esgoto ou foram identificados desvios no teste do Atributo 3.",
   "IM": "O prestador controla as requisições e ordens de serviços em software específico e a classificação atual das ordens permite identificar de forma inequívoca quais referem-se à reparo de extravasamento de esgoto, não tendo sido identificados desvios no teste do Atributo 3."
  },
  "auditor_independente": false
 },
 {
  "ct": "CT112",
  "processo": "Manutenção da Rede de Esgoto",
  "subprocesso": "Manutenção da Rede de Esgoto",
  "objetivo": "Integridade",
  "atividade": "Parametrização do sistema para abertura automática de ordem de serviço de reparo na rede de esgoto, a partir do registro da reclamação/ solicitação de serviço de reparo no atendimento ao cliente.",
  "informacoes": [
   "QD011"
  ],
  "riscos": [
   "R16 - Registro incorreto do total de extravasamentos realizados."
  ],
  "fatores": [
   "F63 - Ausência de parametrização para abertura automática de ordem de serviço a partir do registro de uma reclamação ou solicitação de serviço."
  ],
  "atributos": [
   {
    "numero": 1,
    "titulo": "Abertura automática de ordem de serviço a partir do registro da solicitação de reparo do extravasamento no atendimento ao cliente."
   }
  ],
  "criterios": {
   "NI": "Não existe sistema de controle das ordens de serviço, ou o sistema não está parametrizado para abrir automaticamente a ordem de serviço de reparo da rede de esgoto a partir do registro da reclamação/ solicitação de serviço de reparo.",
   "IM": "O sistema está parametrizado para abrir automaticamente a ordem de serviço de reparo da rede de esgoto a partir do registro da reclamação/ solicitação de serviço de reparo."
  },
  "auditor_independente": false
 },
 {
  "ct": "CT113",
  "processo": "Manutenção da Rede de Esgoto",
  "subprocesso": "Manutenção da Rede de Esgoto",
  "objetivo": "Ocorrência / Precisão",
  "atividade": "Crítica para evitar a abertura de ordens de serviço de reparo de extravasamento de esgoto em duplicidade (ex: recebimento de ocorrências no mesmo local em um curto espaço de tempo), permitindo associar a solicitação de serviço / reclamação a uma OS já existente.",
  "informacoes": [
   "QD011"
  ],
  "riscos": [
   "R16 - Registro incorreto do total de extravasamentos realizados."
  ],
  "fatores": [
   "F62 - Ausência de críticas para emissão de ordens de serviço em duplicidade."
  ],
  "atributos": [
   {
    "numero": 1,
    "titulo": "Realização de crítica para evitar a abertura de ordens de serviço de reparo de extravasamento de esgoto em duplicidade."
   }
  ],
  "criterios": {
   "NI": "Não é realizada crítica automática para evitar a abertura de ordens de serviço de extravasamento de esgoto em duplicidade e o sistema não permite associar diferentes reclamações / solicitações de serviço à uma mesma ordem de serviço.",
   "PI": "O sistema de gestão permite associar várias reclamações / solicitações de serviço à uma ordem de serviço, porém não está parametrizado para emissão de alertas / críticas para ordens criadas em duplicidade.",
   "IM": "O sistema de gestão permite associar várias reclamações / solicitações de serviço à uma ordem de serviço e está parametrizado para emissão de alertas / críticas para ordens criadas em duplicidade."
  },
  "auditor_independente": false
 },
 {
  "ct": "CT114",
  "processo": "Controle da Qualidade da Água",
  "subprocesso": "Controle da Qualidade da Água",
  "objetivo": "Governança",
  "atividade": "Políticas, normas e/ou procedimentos formalmente definidos, atualizados e divulgados a todos os colaboradores envolvidos, que contemplem, entre outros aspectos, os responsáveis, os prazos e a descrição das atividades críticas do processo de controle da qualidade da água para coliformes totais, tais como: - Coleta e preservação de amostras; - Análises laboratoriais, segundo parâmetros e…",
  "informacoes": [
   "QD026",
   "QD027"
  ],
  "riscos": [
   "R1 - Atividades executadas em desacordo com políticas, normas e expectativas dos prestadores de serviço."
  ],
  "fatores": [
   "F1 - Ausência de políticas, normas e/ou procedimentos para atividades críticas do processo.",
   "F2 - Políticas, normas e/ou procedimentos desatualizados, não divulgados e/ou aprovados por profissional não autorizado."
  ],
  "atributos": [
   {
    "numero": 1,
    "titulo": "Existência de normas, políticas e/ou procedimentos."
   },
   {
    "numero": 2,
    "titulo": "Vigência de normas, políticas e/ou procedimentos."
   },
   {
    "numero": 3,
    "titulo": "Divulgação de normas, políticas e/ou procedimentos."
   }
  ],
  "criterios": {
   "NI": "Não possui políticas, normas e/ou procedimentos para as atividades do processo de controle da qualidade da água.",
   "PI": "Possui políticas, normas e/ou procedimentos para algumas das atividades do processo ou as diretrizes definidas não estão atualizadas ou formalmente divulgadas aos colaboradores envolvidos nas atividades do processo de controle da qualidade da água.",
   "IM": "Possui políticas, normas e/ou procedimentos formalmente definidos, atualizados e divulgados a todos os colaboradores envolvidos nas atividades do processo de controle da qualidade da água."
  },
  "auditor_independente": false
 },
 {
  "ct": "CT115",
  "processo": "Controle da Qualidade da Água",
  "subprocesso": "Controle da Qualidade da Água",
  "objetivo": "Integridade / Precisão",
  "atividade": "Plano de amostragem formalizado, definindo pontos de coleta, conforme padrão vigente de potabilidade estabelecido pelo Ministério da Saúde",
  "informacoes": [
   "QD026",
   "QD027"
  ],
  "riscos": [
   "R17 - Resultados incorretos das análises para aferição de coliformes totais ou apuração inadequada da quantidade analisada."
  ],
  "fatores": [
   "F65 - Ausência de plano de coleta formalizado."
  ],
  "atributos": [
   {
    "numero": 1,
    "titulo": "Existência de plano de amostragem formalizado para a realização de análise da qualidade da água para coliformes totais."
   }
  ],
  "criterios": {
   "NI": "Não há plano de amostragem formalizado com a definição dos pontos e periodicidade de coleta.",
   "PI": "Há plano de amostragem formalizado com a definição dos pontos e periodicidade de coleta, porém esse não atende em sua plenitude o padrão vigente estabelecido pelo Ministério da Saúde.",
   "IM": "Há plano de amostragem formalizado, com a definição dos pontos e periodicidade de coleta e esse está em consonância com o padrão vigente estabelecido pelo Ministério da Saúde."
  },
  "auditor_independente": false
 },
 {
  "ct": "CT116",
  "processo": "Controle da Qualidade da Água",
  "subprocesso": "Controle da Qualidade da Água",
  "objetivo": "Integridade / Precisão",
  "atividade": "Estrutura laboratorial, própria ou terceirizada, com equipamentos adequados, tendo como base os preceitos estabelecidos na NBR ISO/IEC 17025 (Requisitos gerais para competência de laboratórios de ensaio e calibração), tais como: - Utilização de equipamentos e insumos para o desempenho correto dos ensaios e/ou calibrações; - Instalações do laboratório (ex: fontes de energia, iluminação, condições…",
  "informacoes": [
   "QD026",
   "QD027"
  ],
  "riscos": [
   "R17 - Resultados incorretos das análises para aferição de coliformes totais ou apuração inadequada da quantidade analisada."
  ],
  "fatores": [
   "F66 - Estrutura laboratorial inadequada para a realização das análises de qualidade da água para coliformes totais."
  ],
  "atributos": [
   {
    "numero": 1,
    "titulo": "Utilização de equipamentos laboratoriais adequados."
   },
   {
    "numero": 2,
    "titulo": "Instalações adequadas para realização das análises laboratoriais."
   }
  ],
  "criterios": {
   "NI": "Possui estrutura laboratorial (equipamentos/ instalações) e rotinas de manutenção inadequadas, tendo como base os preceitos estabelecidos na NBR ISO/IEC 17025.",
   "PI": "Possui estrutura laboratorial (equipamentos/ instalações) e rotinas de manutenção preventiva e corretiva parcialmente adequadas, tendo como base os preceitos estabelecidos na NBR ISO/IEC 17025.",
   "IM": "Possui estrutura laboratorial (equipamentos/ instalações) e rotinas de manutenção preventiva e corretiva adequadas, tendo como base os preceitos estabelecidos na NBR ISO/IEC 17025."
  },
  "auditor_independente": false
 },
 {
  "ct": "CT117",
  "processo": "Controle da Qualidade da Água",
  "subprocesso": "Controle da Qualidade da Água",
  "objetivo": "Integridade / Precisão",
  "atividade": "Alocação de profissionais qualificados para atuarem de forma direta e indireta na realização de análises da qualidade da água para coliformes totais.",
  "informacoes": [
   "QD026",
   "QD027"
  ],
  "riscos": [
   "R17 - Resultados incorretos das análises para aferição de coliformes totais ou apuração inadequada da quantidade analisada."
  ],
  "fatores": [
   "F67 - Realização de análise de qualidade da água para coliformes totais por profissionais não capacitados."
  ],
  "atributos": [
   {
    "numero": 1,
    "titulo": "Qualificação dos profissionais que atuam de forma direta e indireta nas análises da qualidade da água para coliformes totais."
   }
  ],
  "criterios": {
   "NI": "Os profissionais que realizam as análises da qualidade da água para coliformes totais não possuem a devida qualificação para exercer essa função (documentação suporte apresentada não permite comprovar a qualificação).",
   "PI": "Apenas parte dos profissionais que realizam as análises da qualidade da água para coliformes totais possuem a devida qualificação para exercer essa função (documentação suporte apresentada permite comprovar apenas parcialmente a qualificação).",
   "IM": "Todos os profissionais que realizam as análises da qualidade da água para coliformes totais possuem a devida qualificação para exercer essa função (documentação suporte apresentada permite comprovar integralmente a qualificação)"
  },
  "auditor_independente": false
 },
 {
  "ct": "CT118",
  "processo": "Controle da Qualidade da Água",
  "subprocesso": "Controle da Qualidade da Água",
  "objetivo": "Integridade / Precisão",
  "atividade": "Registro e acompanhamento das coletas e resultados das análises para coliformes totais.",
  "informacoes": [
   "QD026",
   "QD027"
  ],
  "riscos": [
   "R17 - Resultados incorretos das análises para aferição de coliformes totais ou apuração inadequada da quantidade analisada."
  ],
  "fatores": [
   "F68 - Ausência de procedimento analítico periódico dos resultados de qualidade de água para coliformes totais."
  ],
  "atributos": [
   {
    "numero": 1,
    "titulo": "Registro das amostras coletadas e analisadas para coliformes totais."
   }
  ],
  "criterios": {
   "NI": "Não é realizado o registro e acompanhamento das coletas e resultados (não há documentação suporte alguma que permita evidenciar os registros das amostras para coliformes totais).",
   "PI": "São utilizadas planilhas eletrônicas para o registro e acompanhamento das coletas e resultados.",
   "IM": "É utilizado um software específico para o registro e acompanhamento das coletas e resultados."
  },
  "auditor_independente": false
 },
 {
  "ct": "CT119",
  "processo": "Controle da Qualidade da Água",
  "subprocesso": "Controle da Qualidade da Água",
  "objetivo": "Integridade / Precisão",
  "atividade": "Procedimento para análise periódica dos resultados de qualidade de água para coliformes totais, avaliando resultados discrepantes ou incompatíveis com o histórico",
  "informacoes": [
   "QD026",
   "QD027"
  ],
  "riscos": [
   "R17 - Resultados incorretos das análises para aferição de coliformes totais ou apuração inadequada da quantidade analisada."
  ],
  "fatores": [
   "F69 - Ausência de registro adequado das informações de controle da qualidade da água para coliformes totais."
  ],
  "atributos": [
   {
    "numero": 1,
    "titulo": "Procedimento para análise periódica dos resultados das análises de qualidade de água para coliformes totais."
   }
  ],
  "criterios": {
   "NI": "Não há procedimento para análise periódica dos resultados das análises de qualidade de água para coliformes totais.",
   "PI": "Há procedimento para análise periódica dos resultados das análises de qualidade de água para coliformes totais, porém não foi possível comprovar sua execução para todos os meses analisados.",
   "IM": "Há procedimento para análise periódica dos resultados das análises de qualidade de água para coliformes totais e foi possível comprovar sua execução para todos os meses analisados, seja através de documentação suporte ou da parametrização do sistema de gestão."
  },
  "auditor_independente": false
 }
]

/** Guia, Anexo IX: testes substantivos (140). */
export const TESTES_SUBSTANTIVOS_GUIA_2023: TesteSubstantivoGuia[] = [
 {
  "ts": "TS01",
  "informacoes": [
   "FN002"
  ],
  "grupo": "Informações de Receita e Arrecadação",
  "descricao": "a) Solicitar o parecer de auditoria independente, os balancetes de composição e gerencial (por município) para o ano de certificação e o de-para utilizado pelo prestador entre as contas do balancete e a informação do SNIS. b) Confrontar o saldo da conta no parecer com a informação agregada declarada ao SNIS. Caso o parecer apresente uma posição sintética que impossibilite confirmar a exatidão…",
  "confianca": null,
  "condicao": "somente se o prestador possuir DF auditadas (parecer de auditor independente)"
 },
 {
  "ts": "TS02",
  "informacoes": [
   "FN002"
  ],
  "grupo": "Informações de Receita e Arrecadação",
  "descricao": "a) Solicitar os balancetes de composição e gerencial (por município) para o ano de certificação e o de-para utilizado pelo prestador entre as contas do balancete e a informação do SNIS. b) Confrontar as contas analíticas do balancete de composição com o valor declarado ao SNIS. Caso o teste b) já indique um desvio acima de 5%, a informação deverá ser classificada com exatidão “baixa”, sem a…",
  "confianca": null,
  "condicao": "somente se o prestador NÃO possuir DF auditadas (sem parecer de auditor independente)"
 },
 {
  "ts": "TS03",
  "informacoes": [
   "FN002"
  ],
  "grupo": "Informações de Receita e Arrecadação",
  "descricao": "O certificador poderá adotar uma das duas opções de teste abaixo, dependendo da sua capacidade de tratamento e manipulação das bases de faturamento do prestador. Análise por histogramas: a) Calcular o volume médio faturado através da divisão do volume total faturado (m³) pela quantidade total de economias / ligações da faixa de consumo. b) Multiplicar a tarifa da respectiva categoria e faixa de…",
  "confianca": null,
  "condicao": "somente se o prestador NÃO possuir DF auditadas (sem parecer de auditor independente), o TS02 resultar em exatidão média ou alta e for possível executar o teste global de faturamento (TS03)"
 },
 {
  "ts": "TS04",
  "informacoes": [
   "FN002"
  ],
  "grupo": "Informações de Receita e Arrecadação",
  "descricao": "a) Selecionar uma amostra aleatória de contas faturadas no ano de certificação, utilizando a tabela seleção de amostras para testes substantivos. b) Solicitar a documentação suporte (ex: conta física, dossiê do consumidor, medições) e refaturar as contas, conforme estrutura tarifária vigente na época do faturamento. c) Confrontar o valor recalculado com o valor faturado e calcular o percentual de…",
  "confianca": null,
  "condicao": "somente se o prestador NÃO possuir DF auditadas (sem parecer de auditor independente), o TS02 resultar em exatidão média ou alta e NÃO for possível executar o teste global de faturamento (TS03)"
 },
 {
  "ts": "TS05",
  "informacoes": [
   "FN003"
  ],
  "grupo": "Informações de Receita e Arrecadação",
  "descricao": "a) Solicitar o parecer de auditoria independente, os balancetes de composição e gerencial (por município) para o ano de certificação e o de-para utilizado pelo prestador entre as contas do balancete e a informação do SNIS. b) Confrontar o saldo da conta no parecer com a informação agregada declarada ao SNIS. Caso o parecer apresente uma posição sintética que impossibilite confirmar a exatidão…",
  "confianca": null,
  "condicao": "somente se o prestador possuir DF auditadas (parecer de auditor independente)"
 },
 {
  "ts": "TS06",
  "informacoes": [
   "FN003"
  ],
  "grupo": "Informações de Receita e Arrecadação",
  "descricao": "a) Solicitar os balancetes de composição e gerencial (por município) para o ano de certificação e o de-para utilizado pelo prestador entre as contas do balancete e a informação do SNIS. b) Confrontar as contas analíticas do balancete de composição com o valor declarado ao SNIS. Caso o teste b) já indique um desvio acima de 5%, a informação deverá ser classificada com exatidão “baixa”, sem a…",
  "confianca": null,
  "condicao": "somente se o prestador NÃO possuir DF auditadas (sem parecer de auditor independente)"
 },
 {
  "ts": "TS07",
  "informacoes": [
   "FN003"
  ],
  "grupo": "Informações de Receita e Arrecadação",
  "descricao": "O certificador poderá adotar uma das duas opções de teste abaixo, dependendo da sua capacidade de tratamento e manipulação das bases de faturamento do prestador. Análise por histogramas: a) Calcular o volume médio faturado através da divisão do volume total faturado (m³) pela quantidade total de economias / ligações da faixa de consumo. b) Multiplicar a tarifa da respectiva categoria e faixa de…",
  "confianca": null,
  "condicao": "somente se o prestador NÃO possuir DF auditadas (sem parecer de auditor independente), o TS06 resultar em exatidão média ou alta e for possível executar o teste global de faturamento (TS07)"
 },
 {
  "ts": "TS08",
  "informacoes": [
   "FN003"
  ],
  "grupo": "Informações de Receita e Arrecadação",
  "descricao": "a) Selecionar uma amostra aleatória de contas faturadas no ano de certificação, utilizando a tabela seleção de amostras para testes substantivos. b) Solicitar a documentação suporte (ex: conta física, dossiê do consumidor, medições) e refaturar as contas, conforme estrutura tarifária vigente na época do faturamento. c) Confrontar o valor recalculado com o valor faturado e calcular o percentual de…",
  "confianca": null,
  "condicao": "somente se o prestador NÃO possuir DF auditadas (sem parecer de auditor independente), o TS06 resultar em exatidão média ou alta e NÃO for possível executar o teste global de faturamento (TS07)"
 },
 {
  "ts": "TS09",
  "informacoes": [
   "FN004"
  ],
  "grupo": "Informações de Receita e Arrecadação",
  "descricao": "a) Solicitar o parecer de auditoria independente, os balancetes de composição e gerencial (por município) para o ano de certificação e o de-para utilizado pelo prestador entre as contas do balancete e a informação do SNIS. b) Confrontar o saldo da conta no parecer com a informação agregada declarada ao SNIS. Caso o parecer apresente uma posição sintética que impossibilite confirmar a exatidão…",
  "confianca": null,
  "condicao": "somente se o prestador possuir DF auditadas (parecer de auditor independente)"
 },
 {
  "ts": "TS10",
  "informacoes": [
   "FN004"
  ],
  "grupo": "Informações de Receita e Arrecadação",
  "descricao": "a) Solicitar os balancetes de composição e gerencial (por município) para o ano de certificação e o de-para utilizado pelo prestador entre as contas do balancete e a informação do SNIS. b) Confrontar as contas analíticas do balancete de composição com o valor declarado ao SNIS. Caso o teste b) já indique um desvio acima de 5%, a informação deverá ser classificada com exatidão “baixa”, sem a…",
  "confianca": null,
  "condicao": "somente se o prestador NÃO possuir DF auditadas (sem parecer de auditor independente)"
 },
 {
  "ts": "TS11",
  "informacoes": [
   "FN004"
  ],
  "grupo": "Informações de Receita e Arrecadação",
  "descricao": "a) Refaturar todos os serviços adicionais cobrados no período, a partir da tabela de preços do prestador. b) Confrontar o valor calculado com o valor agregado e desagregado (todos os municípios) declarado ao SNIS.",
  "confianca": null,
  "condicao": "somente se o prestador NÃO possuir DF auditadas (sem parecer de auditor independente), o TS10 resultar em exatidão média ou alta e for possível executar o teste global de faturamento (TS11)"
 },
 {
  "ts": "TS12",
  "informacoes": [
   "FN004"
  ],
  "grupo": "Informações de Receita e Arrecadação",
  "descricao": "a) Selecionar uma amostra aleatória de contas faturadas no ano de certificação, utilizando a tabela seleção de amostras para testes substantivos. b) Solicitar a documentação suporte (ex: conta física, ordem de serviço) e refaturar as contas, conforme tabela de preços vigente no período de certificação. c) Confrontar o valor recalculado com o valor faturado e calcular o percentual de desvio da…",
  "confianca": null,
  "condicao": "somente se o prestador NÃO possuir DF auditadas (sem parecer de auditor independente), o TS10 resultar em exatidão média ou alta e NÃO for possível executar o teste global de faturamento (TS11)"
 },
 {
  "ts": "TS13",
  "informacoes": [
   "FN005"
  ],
  "grupo": "Informações de Receita e Arrecadação",
  "descricao": "a) A receita operacional total é o resultado da soma da receita operacional direta de água (FN002) + receita operacional direta de esgoto (FN003) + receita operacional indireta (FN004). Sendo assim, a soma das diferenças encontradas nos testes destas informações dividida pela receita operacional total declarada pelo prestador será o valor a ser confrontado com a informação agregada e desagregada…",
  "confianca": null,
  "condicao": null
 },
 {
  "ts": "TS14",
  "informacoes": [
   "FN006"
  ],
  "grupo": "Informações de Receita e Arrecadação",
  "descricao": "a) Solicitar o parecer de auditoria independente, os balancetes de composição e gerencial (por município) para o ano de certificação e o de-para utilizado pelo prestador entre as contas do balancete e a informação do SNIS. b) Confrontar o saldo da conta no parecer com a informação agregada declarada ao SNIS (Receita Operacional Bruta – Receita de Construção – Abatimentos/Descontos + Δ Variação do…",
  "confianca": null,
  "condicao": "somente se o prestador possuir DF auditadas (parecer de auditor independente)"
 },
 {
  "ts": "TS15",
  "informacoes": [
   "FN006"
  ],
  "grupo": "Informações de Receita e Arrecadação",
  "descricao": "a) Solicitar os balancetes de composição e gerencial (por município) para o ano de certificação e o de-para utilizado pelo prestador entre as contas do balancete e a informação do SNIS. b) Confrontar as contas analíticas do balancete de composição com o valor declarado ao SNIS (Receita Operacional Bruta – Receita de Construção – Abatimentos/Descontos + Δ Variação do contas a receber). Caso o…",
  "confianca": null,
  "condicao": "somente se o prestador NÃO possuir DF auditadas (sem parecer de auditor independente)"
 },
 {
  "ts": "TS16",
  "informacoes": [
   "FN006"
  ],
  "grupo": "Informações de Receita e Arrecadação",
  "descricao": "a) Solicitar o relatório de baixas do contas a receber e confrontar o total baixado contra as contas de entrada de banco, referente às receitas operacionais, com o valor declarado ao SNIS.",
  "confianca": "media e alta",
  "condicao": "somente se o prestador NÃO possuir DF auditadas (sem parecer de auditor independente) e o TS15 resultar em exatidão média ou alta (na confiança alta, a informação é classificada pelo resultado do TS16)"
 },
 {
  "ts": "TS17",
  "informacoes": [
   "FN006"
  ],
  "grupo": "Informações de Receita e Arrecadação",
  "descricao": "a) Solicitar o relatório de baixas do contas a receber es elecionar uma amostra aleatória de títulos baixados no período de certificação, conforme tabela de seleção de amostras para testes substantivos. b) Solicitar a documentação suporte que comprova a liquidação financeiro do título (ex: extrato bancário, arquivo remessa). c) Verificar se os títulos baixados foram efetivamente recebidos e se o…",
  "confianca": "media",
  "condicao": "somente se o prestador NÃO possuir DF auditadas (sem parecer de auditor independente), confiança da informação média e o TS16 resultar em exatidão média ou alta"
 },
 {
  "ts": "TS18",
  "informacoes": [
   "FN010"
  ],
  "grupo": "Informações de Despesas e Investimentos",
  "descricao": "a) Solicitar o parecer de auditoria independente, os balancetes de composição para o ano de certificação e o de - para utilizado pelo prestador entre as contas do balancete e a informação do SNIS. b) Confrontar o saldo da conta no parecer com a informação agregada declarada ao SNIS. Caso o parecer apresente uma posição sintética que impossibilite confirmar a exatidão agregada da informação, é…",
  "confianca": null,
  "condicao": "somente se o prestador possuir DF auditadas (parecer de auditor independente)"
 },
 {
  "ts": "TS19",
  "informacoes": [
   "FN010"
  ],
  "grupo": "Informações de Receita e Arrecadação",
  "descricao": "a) Solicitar os balancetes de composição para o ano de certificação e o de-para utilizado pelo prestador entre as contas do balancete e a informação do SNIS. b) Confrontar as contas analíticas do balancete de composição com o valor declarado ao SNIS. Caso o teste b) já indique um desvio acima de 5%, a informação deverá ser classificada com exatidão “baixa”, sem a necessidade de aplicação de…",
  "confianca": null,
  "condicao": "somente se o prestador NÃO possuir DF auditadas (sem parecer de auditor independente)"
 },
 {
  "ts": "TS20",
  "informacoes": [
   "FN010"
  ],
  "grupo": "Informações de Despesas e Investimentos",
  "descricao": "O teste de despesa com pessoal próprio deve contemplar as despesas processadas na folha de pagamento mais outras despesas incorridas fora da folha de pagamento (exemplo: alimentação, plano de saúde, fardamento, transporte coletivo). Sendo assim, o resultado deste teste para confronto com a informação agregada do SNIS deve ser a soma das Parcelas 1 e 2, sendo: Parcela 1 = Teste 1a ou 1b Parcela 2…",
  "confianca": null,
  "condicao": "somente se o prestador NÃO possuir DF auditadas (sem parecer de auditor independente) e o TS19 resultar em exatidão média ou alta"
 },
 {
  "ts": "TS21",
  "informacoes": [
   "FN010"
  ],
  "grupo": "Informações de Despesas e Investimentos",
  "descricao": "O teste de rateio é dividido se o prestador realiza o rateio de forma automática ou se o rateio é realizado de forma manual. A divisão é justificada pois entende-se que um processo automatizado tende a ser repetitivo em todos os meses do período de certificação, portanto, os procedimentos para teste diferem entre as duas situações. Teste 1a - Se o rateio for realizado de forma automática pelo…",
  "confianca": null,
  "condicao": "teste de rateio: somente se o prestador atender mais de um município e o TS18 (com DF auditadas) ou o TS20 (sem DF auditadas) resultar em exatidão média ou alta"
 },
 {
  "ts": "TS22",
  "informacoes": [
   "FN026"
  ],
  "grupo": "Informações de Despesas e Investimentos",
  "descricao": "Para prestadores com empregados sob o regime da Consolidação das Leis do Trabalho (CLT): a) Confrontar o total de empregados ativos declarado pelo prestador ao SNIS com as informações declaradas ao CAGED ou E-Social no último mês do ano de certificação. Caso não haja diferenças, classificar a informação agregada com exatidão alta. b) Caso haja diferença entre as posições, solicitar a memória de…",
  "confianca": null,
  "condicao": null
 },
 {
  "ts": "TS23",
  "informacoes": [
   "FN026"
  ],
  "grupo": "Informações de Despesas e Investimentos",
  "descricao": "Como a informação de quantidade de empregados não é uma informação contábil e não transita pelas demonstrações financeiras do prestador, bem como o seu valor declarado ao SNIS não é cumulativo e sim a posição no último mês do ano de certificação, deve-se aplicar um teste de rateio anual, conforme orientações abaixo: a) Solicitar a memória de cálculo do rateio para o último mês do ano de…",
  "confianca": null,
  "condicao": "somente se o prestador atender mais de um município e o TS22 resultar em exatidão média ou alta"
 },
 {
  "ts": "TS24",
  "informacoes": [
   "FN017"
  ],
  "grupo": "Informações de Despesas e Investimentos",
  "descricao": "A Despesa total com os serviços é o resultado da soma das Despesas de Exploração (FN015) + Despesas com juros e encargos do serviço da dívida (FN016) + Despesa com depreciação, amortização e PCLD (FN019) + Despesas fiscais ou tributárias não computadas na Dex (FN022) + Outras despesas com os serviços (FN028). Sendo assim, a soma das diferenças encontradas nos testes agregados destas informações…",
  "confianca": null,
  "condicao": null
 },
 {
  "ts": "TS25",
  "informacoes": [
   "FN017"
  ],
  "grupo": "Informações de Despesas e Investimentos",
  "descricao": "A Despesa total com os serviços é o resultado da soma das Despesas de Exploração (FN015) + Despesas com juros e encargos do serviço da dívida (FN016) + Despesa com depreciação, amortização e PCLD (FN019) + Despesas fiscais ou tributárias não computadas na Dex (FN022) + Outras despesas com os serviços (FN028). Sendo assim, a soma das diferenças encontradas nos testes de rateio (desagregado) destas…",
  "confianca": null,
  "condicao": "somente se o prestador atender mais de um município e o TS24 resultar em exatidão média ou alta"
 },
 {
  "ts": "TS26",
  "informacoes": [
   "FN015"
  ],
  "grupo": "Informações de Despesas e Investimentos",
  "descricao": "A Despesa de Exploração (DEX) é o resultado da soma das Despesas com pessoal próprio (FN010) + Despesas com Produtos químicos (FN011) + Despesas com energia elétrica (FN013) + Despesas com serviços de terceiros (FN014) + Despesas com água importada (FN020) + Despesa com esgoto exportado (FN039) + Despesas fiscais ou tributárias computadas na Dex (FN021) + Outras despesas de exploração (FN027).…",
  "confianca": null,
  "condicao": null
 },
 {
  "ts": "TS27",
  "informacoes": [
   "FN015"
  ],
  "grupo": "Informações de Despesas e Investimentos",
  "descricao": "A Despesa de Exploração (DEX) é o resultado da soma das Despesas com pessoal próprio (FN010) + Despesas com Produtos químicos (FN011) + Despesas com energia elétrica (FN013) + Despesas com serviços de terceiros (FN014) + Despesas com água importada (FN020) + Despesa com esgoto exportado (FN039) + Despesas fiscais ou tributárias computadas na Dex (FN021) + Outras despesas de exploração (FN027).…",
  "confianca": null,
  "condicao": "somente se o prestador atender mais de um município e o TS26 resultar em exatidão média ou alta"
 },
 {
  "ts": "TS28",
  "informacoes": [
   "FN013"
  ],
  "grupo": "Informações de Despesas e Investimentos",
  "descricao": "a) Solicitar o parecer de auditoria independente, os balancetes de composição para o ano de certificação e o de - para utilizado pelo prestador entre as contas do balancete e a informação do SNIS. b) Confrontar o saldo da conta no parecer com a informação agregada declarada ao SNIS. Caso o parecer apresente uma posição sintética que impossibilite confirmar a exatidão agregada da informação, é…",
  "confianca": null,
  "condicao": "somente se o prestador possuir DF auditadas (parecer de auditor independente)"
 },
 {
  "ts": "TS29",
  "informacoes": [
   "FN013"
  ],
  "grupo": "Informações de Receita e Arrecadação",
  "descricao": "a) Solicitar os balancetes de composição para o ano de certificação e o de-para utilizado pelo prestador entre as contas do balancete e a informação do SNIS. b) Confrontar as contas analíticas do balancete de composição com o valor declarado ao SNIS. Caso o teste b) já indique um desvio acima de 5%, a informação deverá ser classificada com exatidão “baixa”, sem a necessidade de aplicação de…",
  "confianca": null,
  "condicao": "somente se o prestador NÃO possuir DF auditadas (sem parecer de auditor independente)"
 },
 {
  "ts": "TS30",
  "informacoes": [
   "FN013"
  ],
  "grupo": "Informações de Despesas e Investimentos",
  "descricao": "a) Solicitar o razão das contas de despesa com energia elétrica e selecionar uma amostra aleatória, conforme tabela de seleção de amostras para testes substantivos. b) Solicitar a documentação suporte para cada lançamento selecionado na amostra (ex: fatura de energia, comprovante de pagamento, contrato de fornecimento). c) Verificar se os lançamentos estão em consonância com a respectiva…",
  "confianca": null,
  "condicao": "somente se o prestador NÃO possuir DF auditadas (sem parecer de auditor independente) e o TS29 resultar em exatidão média ou alta"
 },
 {
  "ts": "TS31",
  "informacoes": [
   "FN013"
  ],
  "grupo": "Informações de Despesas e Investimentos",
  "descricao": "O teste de rateio é dividido se o prestador realiza o rateio de forma automática ou se o rateio é realizado de forma manual. A divisão é justificada pois entende-se que um processo automatizado tende a ser repetitivo em todos os meses do período de certificação, portanto, os procedimentos para teste diferem entre as duas situações. Teste 1a - Se o rateio for realizado de forma automática pelo…",
  "confianca": null,
  "condicao": "teste de rateio: somente se o prestador atender mais de um município e o TS28 (com DF auditadas) ou o TS30 (sem DF auditadas) resultar em exatidão média ou alta"
 },
 {
  "ts": "TS32",
  "informacoes": [
   "FN011"
  ],
  "grupo": "Informações de Despesas e Investimentos",
  "descricao": "a) Solicitar o parecer de auditoria independente, os balancetes de composição para o ano de certificação e o de - para utilizado pelo prestador entre as contas do balancete e a informação do SNIS. b) Confrontar o saldo da conta no parecer com a informação agregada declarada ao SNIS. Caso o parecer apresente uma posição sintética que impossibilite confirmar a exatidão agregada da informação, é…",
  "confianca": null,
  "condicao": "somente se o prestador possuir DF auditadas (parecer de auditor independente)"
 },
 {
  "ts": "TS33",
  "informacoes": [
   "FN011"
  ],
  "grupo": "Informações de Receita e Arrecadação",
  "descricao": "a) Solicitar os balancetes de composição para o ano de certificação e o de-para utilizado pelo prestador entre as contas do balancete e a informação do SNIS. b) Confrontar as contas analíticas do balancete de composição com o valor declarado ao SNIS. Caso o teste b) já indique um desvio acima de 5%, a informação deverá ser classificada com exatidão “baixa”, sem a necessidade de aplicação de…",
  "confianca": null,
  "condicao": "somente se o prestador NÃO possuir DF auditadas (sem parecer de auditor independente)"
 },
 {
  "ts": "TS34",
  "informacoes": [
   "FN011"
  ],
  "grupo": "Informações de Despesas e Investimentos",
  "descricao": "a) Solicitar o razão das contas de despesa com produtos químicos es elecionar uma amostra aleatória, conforme tabela de seleção de amostras para testes substantivos. b) Solicitar a documentação suporte para cada lançamento selecionado na amostra (ex: requisição ao estoque, evidência do consumo extraída do sistema). c) Verificar se os lançamentos estão em consonância com a respectiva documentação…",
  "confianca": null,
  "condicao": "somente se o prestador NÃO possuir DF auditadas (sem parecer de auditor independente) e o TS33 resultar em exatidão média ou alta"
 },
 {
  "ts": "TS35",
  "informacoes": [
   "FN011"
  ],
  "grupo": "Informações de Despesas e Investimentos",
  "descricao": "O teste de rateio é dividido se o prestador realiza o rateio de forma automática ou se o rateio é realizado de forma manual. A divisão é justificada pois entende-se que um processo automatizado tende a ser repetitivo em todos os meses do período de certificação, portanto, os procedimentos para teste diferem entre as duas situações. Teste 1a - Se o rateio for realizado de forma automática pelo…",
  "confianca": null,
  "condicao": "teste de rateio: somente se o prestador atender mais de um município e o TS32 (com DF auditadas) ou o TS34 (sem DF auditadas) resultar em exatidão média ou alta"
 },
 {
  "ts": "TS36",
  "informacoes": [
   "FN014"
  ],
  "grupo": "Informações de Despesas e Investimentos",
  "descricao": "a) Solicitar o parecer de auditoria independente, os balancetes de composição para o ano de certificação e o de - para utilizado pelo prestador entre as contas do balancete e a informação do SNIS. b) Confrontar o saldo da conta no parecer com a informação agregada declarada ao SNIS. Caso o parecer apresente uma posição sintética que impossibilite confirmar a exatidão agregada da informação, é…",
  "confianca": null,
  "condicao": "somente se o prestador possuir DF auditadas (parecer de auditor independente)"
 },
 {
  "ts": "TS37",
  "informacoes": [
   "FN014"
  ],
  "grupo": "Informações de Receita e Arrecadação",
  "descricao": "a) Solicitar os balancetes de composição para o ano de certificação e o de-para utilizado pelo prestador entre as contas do balancete e a informação do SNIS. b) Confrontar as contas analíticas do balancete de composição com o valor declarado ao SNIS. Caso o teste b) já indique um desvio acima de 5%, a informação deverá ser classificada com exatidão “baixa”, sem a necessidade de aplicação de…",
  "confianca": null,
  "condicao": "somente se o prestador NÃO possuir DF auditadas (sem parecer de auditor independente)"
 },
 {
  "ts": "TS38",
  "informacoes": [
   "FN014"
  ],
  "grupo": "Informações de Despesas e Investimentos",
  "descricao": "a) Solicitar o razão das contas de despesa com serviços de terceiros e selecionar uma amostra aleatória, conforme tabela de seleção de amostras para testes substantivos. b) Solicitar a documentação suporte para cada lançamento selecionado na amostra (ex: contrato, pedido de compras, nota fiscal, boletim de medição, comprovante de pagamento). c) Verificar se os lançamentos estão em consonância com…",
  "confianca": null,
  "condicao": "somente se o prestador NÃO possuir DF auditadas (sem parecer de auditor independente) e o TS37 resultar em exatidão média ou alta"
 },
 {
  "ts": "TS39",
  "informacoes": [
   "FN014"
  ],
  "grupo": "Informações de Despesas e Investimentos",
  "descricao": "O teste de rateio é dividido se o prestador realiza o rateio de forma automática ou se o rateio é realizado de forma manual. A divisão é justificada pois entende-se que um processo automatizado tende a ser repetitivo em todos os meses do período de certificação, portanto, os procedimentos para teste diferem entre as duas situações. Teste 1a - Se o rateio for realizado de forma automática pelo…",
  "confianca": null,
  "condicao": "teste de rateio: somente se o prestador atender mais de um município e o TS36 (com DF auditadas) ou o TS38 (sem DF auditadas) resultar em exatidão média ou alta"
 },
 {
  "ts": "TS40",
  "informacoes": [
   "FN020"
  ],
  "grupo": "Informações de Despesas e Investimentos",
  "descricao": "a) Solicitar o parecer de auditoria independente, os balancetes de composição para o ano de certificação e o de - para utilizado pelo prestador entre as contas do balancete e a informação do SNIS. b) Confrontar o saldo da conta no parecer com a informação agregada declarada ao SNIS. Caso o parecer apresente uma posição sintética que impossibilite confirmar a exatidão agregada da informação, é…",
  "confianca": null,
  "condicao": "somente se o prestador possuir DF auditadas (parecer de auditor independente)"
 },
 {
  "ts": "TS41",
  "informacoes": [
   "FN020"
  ],
  "grupo": "Informações de Receita e Arrecadação",
  "descricao": "a) Solicitar os balancetes de composição para o ano de certificação e o de-para utilizado pelo prestador entre as contas do balancete e a informação do SNIS. b) Confrontar as contas analíticas do balancete de composição com o valor declarado ao SNIS. Caso o teste b) já indique um desvio acima de 5%, a informação deverá ser classificada com exatidão “baixa”, sem a necessidade de aplicação de…",
  "confianca": null,
  "condicao": "somente se o prestador NÃO possuir DF auditadas (sem parecer de auditor independente)"
 },
 {
  "ts": "TS42",
  "informacoes": [
   "FN020"
  ],
  "grupo": "Informações de Despesas e Investimentos",
  "descricao": "a) Solicitar o razão das contas de despesa com água importada e selecionar uma amostra aleatória, conforme tabela de seleção de amostras para testes substantivos. b) Solicitar a documentação suporte para cada lançamento selecionado na amostra (ex: fatura da concessionária, Contrato de fornecimento e comprovantes de pagamento). c) Verificar se os lançamentos estão em consonância com a respectiva…",
  "confianca": null,
  "condicao": "somente se o prestador NÃO possuir DF auditadas (sem parecer de auditor independente) e o TS41 resultar em exatidão média ou alta"
 },
 {
  "ts": "TS43",
  "informacoes": [
   "FN020"
  ],
  "grupo": "Informações de Despesas e Investimentos",
  "descricao": "O teste de rateio é dividido se o prestador realiza o rateio de forma automática ou se o rateio é realizado de forma manual. A divisão é justificada pois entende-se que um processo automatizado tende a ser repetitivo em todos os meses do período de certificação, portanto, os procedimentos para teste diferem entre as duas situações. Teste 1a - Se o rateio for realizado de forma automática pelo…",
  "confianca": null,
  "condicao": "teste de rateio: somente se o prestador atender mais de um município e o TS40 (com DF auditadas) ou o TS42 (sem DF auditadas) resultar em exatidão média ou alta"
 },
 {
  "ts": "TS44",
  "informacoes": [
   "FN039"
  ],
  "grupo": "Informações de Despesas e Investimentos",
  "descricao": "a) Solicitar o parecer de auditoria independente, os balancetes de composição para o ano de certificação e o de-para utilizado pelo prestador entre as contas do balancete e a informação do SNIS. b) Confrontar o saldo da conta no parecer com a informação agregada declarada ao SNIS. Caso o parecer apresente uma posição sintética que impossibilite confirmar a exatidão agregada da informação, é…",
  "confianca": null,
  "condicao": "somente se o prestador possuir DF auditadas (parecer de auditor independente)"
 },
 {
  "ts": "TS45",
  "informacoes": [
   "FN039"
  ],
  "grupo": "Informações de Receita e Arrecadação",
  "descricao": "a) Solicitar os balancetes de composição para o ano de certificação e o de-para utilizado pelo prestador entre as contas do balancete e a informação do SNIS. b) Confrontar as contas analíticas do balancete de composição com o valor declarado ao SNIS. Caso o teste b) já indique um desvio acima de 5%, a informação deverá ser classificada com exatidão “baixa”, sem a necessidade de aplicação de…",
  "confianca": null,
  "condicao": "somente se o prestador NÃO possuir DF auditadas (sem parecer de auditor independente)"
 },
 {
  "ts": "TS46",
  "informacoes": [
   "FN039"
  ],
  "grupo": "Informações de Despesas e Investimentos",
  "descricao": "a) Solicitar o razão das contas de despesa com esgoto exportado es elecionar uma amostra aleatória, conforme tabela de seleção de amostras para testes substantivos. b) Solicitar a documentação suporte para cada lançamento selecionado na amostra (ex: fatura da concessionária, Contrato de fornecimento e comprovantes de pagamento). c) Verificar se os lançamentos estão em consonância com a respectiva…",
  "confianca": null,
  "condicao": "somente se o prestador NÃO possuir DF auditadas (sem parecer de auditor independente) e o TS45 resultar em exatidão média ou alta"
 },
 {
  "ts": "TS47",
  "informacoes": [
   "FN039"
  ],
  "grupo": "Informações de Despesas e Investimentos",
  "descricao": "O teste de rateio é dividido se o prestador realiza o rateio de forma automática ou se o rateio é realizado de forma manual. A divisão é justificada pois entende-se que um processo automatizado tende a ser repetitivo em todos os meses do período de certificação, portanto, os procedimentos para teste diferem entre as duas situações. Teste 1a - Se o rateio for realizado de forma automática pelo…",
  "confianca": null,
  "condicao": "teste de rateio: somente se o prestador atender mais de um município e o TS44 (com DF auditadas) ou o TS46 (sem DF auditadas) resultar em exatidão média ou alta"
 },
 {
  "ts": "TS48",
  "informacoes": [
   "FN021"
  ],
  "grupo": "Informações de Despesas e Investimentos",
  "descricao": "a) Solicitar o parecer de auditoria independente, os balancetes de composição para o ano de certificação e o de - para utilizado pelo prestador entre as contas do balancete e a informação do SNIS. b) Confrontar o saldo da conta no parecer com a informação agregada declarada ao SNIS. Caso o parecer apresente uma posição sintética que impossibilite confirmar a exatidão agregada da informação, é…",
  "confianca": null,
  "condicao": "somente se o prestador possuir DF auditadas (parecer de auditor independente)"
 },
 {
  "ts": "TS49",
  "informacoes": [
   "FN021"
  ],
  "grupo": "Informações de Receita e Arrecadação",
  "descricao": "a) Solicitar os balancetes de composição para o ano de certificação e o de-para utilizado pelo prestador entre as contas do balancete e a informação do SNIS. b) Confrontar as contas analíticas do balancete de composição com o valor declarado ao SNIS. Caso o teste b) já indique um desvio acima de 5%, a informação deverá ser classificada com exatidão “baixa”, sem a necessidade de aplicação de…",
  "confianca": null,
  "condicao": "somente se o prestador NÃO possuir DF auditadas (sem parecer de auditor independente)"
 },
 {
  "ts": "TS50",
  "informacoes": [
   "FN021"
  ],
  "grupo": "Informações de Receita e Arrecadação",
  "descricao": "Parcela 1 - Impostos incidentes sobre a receita: a) Identificar as alíquotas incidentes de PIS/PASEP, COFINS e ISS (caso aplicável) sobre as receitas do prestador. b) Utilizando as bases de faturamento (receitas diretas e indiretas), aplicar as alíquotas vigentes e multiplicar pela receita bruta contabilizada pelo prestador. Considerar o resultado como a Parcela 1. Parcela 2 – Outros impostos que…",
  "confianca": null,
  "condicao": "somente se o prestador NÃO possuir DF auditadas (sem parecer de auditor independente) e o TS49 resultar em exatidão média ou alta"
 },
 {
  "ts": "TS51",
  "informacoes": [
   "FN021"
  ],
  "grupo": "Informações de Despesas e Investimentos",
  "descricao": "O teste de rateio é dividido se o prestador realiza o rateio de forma automática ou se o rateio é realizado de forma manual. A divisão é justificada pois entende-se que um processo automatizado tende a ser repetitivo em todos os meses do período de certificação, portanto, os procedimentos para teste diferem entre as duas situações. Como as despesas fiscais ou tributárias computadas na Dex são…",
  "confianca": null,
  "condicao": "teste de rateio: somente se o prestador atender mais de um município e o TS48 (com DF auditadas) ou o TS50 (sem DF auditadas) resultar em exatidão média ou alta"
 },
 {
  "ts": "TS52",
  "informacoes": [
   "FN027"
  ],
  "grupo": "Informações de Despesas e Investimentos",
  "descricao": "a) Solicitar o parecer de auditoria independente, os balancetes de composição para o ano de certificação e o de - para utilizado pelo prestador entre as contas do balancete e a informação do SNIS. b) Confrontar o saldo da conta no parecer com a informação agregada declarada ao SNIS. Caso o parecer apresente uma posição sintética que impossibilite confirmar a exatidão agregada da informação, é…",
  "confianca": null,
  "condicao": "somente se o prestador possuir DF auditadas (parecer de auditor independente)"
 },
 {
  "ts": "TS53",
  "informacoes": [
   "FN027"
  ],
  "grupo": "Informações de Receita e Arrecadação",
  "descricao": "a) Solicitar os balancetes de composição para o ano de certificação e o de-para utilizado pelo prestador entre as contas do balancete e a informação do SNIS. b) Confrontar as contas analíticas do balancete de composição com o valor declarado ao SNIS. Caso o teste b) já indique um desvio acima de 5%, a informação deverá ser classificada com exatidão “baixa”, sem a necessidade de aplicação de…",
  "confianca": null,
  "condicao": "somente se o prestador NÃO possuir DF auditadas (sem parecer de auditor independente)"
 },
 {
  "ts": "TS54",
  "informacoes": [
   "FN027"
  ],
  "grupo": "Informações de Despesas e Investimentos",
  "descricao": "a) Solicitar o razão das contas de outras despesas de exploração es elecionar uma amostra aleatória, conforme tabela de seleção de amostras para testes substantivos. b) Solicitar a documentação suporte para cada lançamento selecionado na amostra. c) Verificar se os lançamentos estão em consonância com a respectiva documentação suporte, atentando para o correto valor de registro e a competência, e…",
  "confianca": null,
  "condicao": "somente se o prestador NÃO possuir DF auditadas (sem parecer de auditor independente) e o TS53 resultar em exatidão média ou alta"
 },
 {
  "ts": "TS55",
  "informacoes": [
   "FN027"
  ],
  "grupo": "Informações de Despesas e Investimentos",
  "descricao": "O teste de rateio é dividido se o prestador realiza o rateio de forma automática ou se o rateio é realizado de forma manual. A divisão é justificada pois entende-se que um processo automatizado tende a ser repetitivo em todos os meses do período de certificação, portanto, os procedimentos para teste diferem entre as duas situações. Teste 1a - Se o rateio for realizado de forma automática pelo…",
  "confianca": null,
  "condicao": "teste de rateio: somente se o prestador atender mais de um município e o TS52 (com DF auditadas) ou o TS54 (sem DF auditadas) resultar em exatidão média ou alta"
 },
 {
  "ts": "TS56",
  "informacoes": [
   "FN016"
  ],
  "grupo": "Informações de Despesas e Investimentos",
  "descricao": "a) Solicitar o parecer de auditoria independente, os balancetes de composição para o ano de certificação e o de - para utilizado pelo prestador entre as contas do balancete e a informação do SNIS. b) Confrontar o saldo da conta no parecer com a informação agregada declarada ao SNIS. Caso o parecer apresente uma posição sintética que impossibilite confirmar a exatidão agregada da informação, é…",
  "confianca": null,
  "condicao": "somente se o prestador possuir DF auditadas (parecer de auditor independente)"
 },
 {
  "ts": "TS57",
  "informacoes": [
   "FN016"
  ],
  "grupo": "Informações de Receita e Arrecadação",
  "descricao": "a) Solicitar os balancetes de composição para o ano de certificação e o de-para utilizado pelo prestador entre as contas do balancete e a informação do SNIS. b) Confrontar as contas analíticas do balancete de composição com o valor declarado ao SNIS. Caso o teste b) já indique um desvio acima de 5%, a informação deverá ser classificada com exatidão “baixa”, sem a necessidade de aplicação de…",
  "confianca": null,
  "condicao": "somente se o prestador NÃO possuir DF auditadas (sem parecer de auditor independente)"
 },
 {
  "ts": "TS58",
  "informacoes": [
   "FN016"
  ],
  "grupo": "Informações de Despesas e Investimentos",
  "descricao": "a) Solicitar o razão das contas de empréstimos e financiamentos es elecionar uma amostra aleatória de parcelas amortizadas, conforme tabela de seleção de amostras para testes substantivos. b) Solicitar a documentação suporte para cada lançamento selecionado na amostra (ex: instrumento de contratação da operação financeira, memória de cálculo da amortização do contrato). c) Verificar se os…",
  "confianca": null,
  "condicao": "somente se o prestador NÃO possuir DF auditadas (sem parecer de auditor independente) e o TS57 resultar em exatidão média ou alta"
 },
 {
  "ts": "TS59",
  "informacoes": [
   "FN016"
  ],
  "grupo": "Informações de Despesas e Investimentos",
  "descricao": "O teste de rateio é dividido se o prestador realiza o rateio de forma automática ou se o rateio é realizado de forma manual. A divisão é justificada pois entende-se que um processo automatizado tende a ser repetitivo em todos os meses do período de certificação, portanto, os procedimentos para teste diferem entre as duas situações. Teste 1a - Se o rateio for realizado de forma automática pelo…",
  "confianca": null,
  "condicao": "teste de rateio: somente se o prestador atender mais de um município e o TS56 (com DF auditadas) ou o TS58 (sem DF auditadas) resultar em exatidão média ou alta"
 },
 {
  "ts": "TS60",
  "informacoes": [
   "FN037"
  ],
  "grupo": "Informações de Despesas e Investimentos",
  "descricao": "a) Solicitar o parecer de auditoria independente, os balancetes de composição para o ano de certificação e o de - para utilizado pelo prestador entre as contas do balancete e a informação do SNIS. b) Confrontar o saldo da conta no parecer com a informação agregada declarada ao SNIS. Caso o parecer apresente uma posição sintética que impossibilite confirmar a exatidão agregada da informação, é…",
  "confianca": null,
  "condicao": "somente se o prestador possuir DF auditadas (parecer de auditor independente)"
 },
 {
  "ts": "TS61",
  "informacoes": [
   "FN037"
  ],
  "grupo": "Informações de Receita e Arrecadação",
  "descricao": "a) Solicitar os balancetes de composição para o ano de certificação e o de-para utilizado pelo prestador entre as contas do balancete e a informação do SNIS. b) Confrontar as contas analíticas do balancete de composição com o valor declarado ao SNIS. Caso o teste b) já indique um desvio acima de 5%, a informação deverá ser classificada com exatidão “baixa”, sem a necessidade de aplicação de…",
  "confianca": null,
  "condicao": "somente se o prestador NÃO possuir DF auditadas (sem parecer de auditor independente)"
 },
 {
  "ts": "TS62",
  "informacoes": [
   "FN037"
  ],
  "grupo": "Informações de Despesas e Investimentos",
  "descricao": "a) Solicitar o razão das contas de empréstimos e financiamentos e selecionar uma amostra aleatória de parcelas amortizadas, conforme tabela de seleção de amostras para testes substantivos. b) Solicitar a documentação suporte para cada lançamento selecionado na amostra (ex: instrumento de contratação da operação financeira e comprovante de liquidação/amortização). c) Verificar se os lançamentos…",
  "confianca": null,
  "condicao": "somente se o prestador NÃO possuir DF auditadas (sem parecer de auditor independente) e o TS61 resultar em exatidão média ou alta"
 },
 {
  "ts": "TS63",
  "informacoes": [
   "FN037"
  ],
  "grupo": "Informações de Despesas e Investimentos",
  "descricao": "O teste de rateio é dividido se o prestador realiza o rateio de forma automática ou se o rateio é realizado de forma manual. A divisão é justificada pois entende-se que um processo automatizado tende a ser repetitivo em todos os meses do período de certificação, portanto, os procedimentos para teste diferem entre as duas situações. Teste 1a - Se o rateio for realizado de forma automática pelo…",
  "confianca": null,
  "condicao": "teste de rateio: somente se o prestador atender mais de um município e o TS60 (com DF auditadas) ou o TS62 (sem DF auditadas) resultar em exatidão média ou alta"
 },
 {
  "ts": "TS64",
  "informacoes": [
   "FN019"
  ],
  "grupo": "Informações de Despesas e Investimentos",
  "descricao": "a) Solicitar o parecer de auditoria independente, os balancetes de composição para o ano de certificação e o de-para utilizado pelo prestador entre as contas do balancete e a informação do SNIS. b) Confrontar o saldo da conta no parecer com a informação agregada declarada ao SNIS. Caso o parecer apresente uma posição sintética que impossibilite confirmar a exatidão agregada da informação, é…",
  "confianca": null,
  "condicao": "somente se o prestador possuir DF auditadas (parecer de auditor independente)"
 },
 {
  "ts": "TS65",
  "informacoes": [
   "FN019"
  ],
  "grupo": "Informações de Receita e Arrecadação",
  "descricao": "a) Solicitar os balancetes de composição para o ano de certificação e o de-para utilizado pelo prestador entre as contas do balancete e a informação do SNIS. b) Confrontar as contas analíticas do balancete de composição com o valor declarado ao SNIS. Caso o teste b) já indique um desvio acima de 5%, a informação deverá ser classificada com exatidão “baixa”, sem a necessidade de aplicação de…",
  "confianca": null,
  "condicao": "somente se o prestador NÃO possuir DF auditadas (sem parecer de auditor independente)"
 },
 {
  "ts": "TS66",
  "informacoes": [
   "FN019"
  ],
  "grupo": "Informações de Despesas e Investimentos",
  "descricao": "A informação FN019 é composta por duas parcelas. Parcela 1 Despesas com depreciação e amortização do ativo imobilizado e intangível Parcela 2: Despesas com provisão para devedores duvidosos Parcela 1 – Depreciação e Amortização: a) Solicitar o relatório sintético com a movimentação do imobilizado e intangível por classe de ativo e efetuar o cálculo da depreciação acumulada global utilizando as…",
  "confianca": null,
  "condicao": "somente se o prestador NÃO possuir DF auditadas (sem parecer de auditor independente) e o TS65 resultar em exatidão média ou alta"
 },
 {
  "ts": "TS67",
  "informacoes": [
   "FN019"
  ],
  "grupo": "Informações de Despesas e Investimentos",
  "descricao": "O teste de rateio é dividido se o prestador realiza o rateio de forma automática ou se o rateio é realizado de forma manual. A divisão é justificada pois entende-se que um processo automatizado tende a ser repetitivo em todos os meses do período de certificação, portanto, os procedimentos para teste diferem entre as duas situações. Teste 1a - Se o rateio for realizado de forma automática pelo…",
  "confianca": null,
  "condicao": "teste de rateio: somente se o prestador atender mais de um município e o TS64 (com DF auditadas) ou o TS66 (sem DF auditadas) resultar em exatidão média ou alta"
 },
 {
  "ts": "TS68",
  "informacoes": [
   "FN022"
  ],
  "grupo": "Informações de Despesas e Investimentos",
  "descricao": "a) Solicitar o parecer de auditoria independente, os balancetes de composição para o ano de certificação e o de - para utilizado pelo prestador entre as contas do balancete e a informação do SNIS. b) Confrontar o saldo da conta no parecer com a informação agregada declarada ao SNIS. Caso o parecer apresente uma posição sintética que impossibilite confirmar a exatidão agregada da informação, é…",
  "confianca": null,
  "condicao": "somente se o prestador possuir DF auditadas (parecer de auditor independente)"
 },
 {
  "ts": "TS69",
  "informacoes": [
   "FN022"
  ],
  "grupo": "Informações de Receita e Arrecadação",
  "descricao": "a) Solicitar os balancetes de composição para o ano de certificação e o de-para utilizado pelo prestador entre as contas do balancete e a informação do SNIS. b) Confrontar as contas analíticas do balancete de composição com o valor declarado ao SNIS. Caso o teste b) já indique um desvio acima de 5%, a informação deverá ser classificada com exatidão “baixa”, sem a necessidade de aplicação de…",
  "confianca": null,
  "condicao": "somente se o prestador NÃO possuir DF auditadas (sem parecer de auditor independente)"
 },
 {
  "ts": "TS70",
  "informacoes": [
   "FN022"
  ],
  "grupo": "Informações de Despesas e Investimentos",
  "descricao": "a) Confrontar os valores apurados de IRPJ e CSLL no ECF Contábil com os declarados pelo prestador ao SNIS.",
  "confianca": null,
  "condicao": "somente se o prestador NÃO possuir DF auditadas (sem parecer de auditor independente) e o TS69 resultar em exatidão média ou alta"
 },
 {
  "ts": "TS71",
  "informacoes": [
   "FN022"
  ],
  "grupo": "Informações de Despesas e Investimentos",
  "descricao": "O teste de rateio é dividido se o prestador realiza o rateio de forma automática ou se o rateio é realizado de forma manual. A divisão é justificada pois entende-se que um processo automatizado tende a ser repetitivo em todos os meses do período de certificação, portanto, os procedimentos para teste diferem entre as duas situações. Teste 1a - Se o rateio for realizado de forma automática pelo…",
  "confianca": null,
  "condicao": "teste de rateio: somente se o prestador atender mais de um município e o TS68 (com DF auditadas) ou o TS70 (sem DF auditadas) resultar em exatidão média ou alta"
 },
 {
  "ts": "TS72",
  "informacoes": [
   "FN028"
  ],
  "grupo": "Informações de Despesas e Investimentos",
  "descricao": "a) Solicitar o parecer de auditoria independente, os balancetes de composição para o ano de certificação e o de - para utilizado pelo prestador entre as contas do balancete e a informação do SNIS. b) Confrontar o saldo da conta no parecer com a informação agregada declarada ao SNIS. Caso o parecer apresente uma posição sintética que impossibilite confirmar a exatidão agregada da informação, é…",
  "confianca": null,
  "condicao": "somente se o prestador possuir DF auditadas (parecer de auditor independente)"
 },
 {
  "ts": "TS73",
  "informacoes": [
   "FN028"
  ],
  "grupo": "Informações de Receita e Arrecadação",
  "descricao": "a) Solicitar os balancetes de composição para o ano de certificação e o de-para utilizado pelo prestador entre as contas do balancete e a informação do SNIS. b) Confrontar as contas analíticas do balancete de composição com o valor declarado ao SNIS. Caso o teste b) já indique um desvio acima de 5%, a informação deverá ser classificada com exatidão “baixa”, sem a necessidade de aplicação de…",
  "confianca": null,
  "condicao": "somente se o prestador NÃO possuir DF auditadas (sem parecer de auditor independente)"
 },
 {
  "ts": "TS74",
  "informacoes": [
   "FN028"
  ],
  "grupo": "Informações de Despesas e Investimentos",
  "descricao": "a) Solicitar o razão das contas de outras despesas com os serviços es elecionar uma amostra aleatória, conforme tabela de seleção de amostras para testes substantivos. b) Solicitar a documentação suporte para cada lançamento selecionado na amostra. c) Verificar se os lançamentos estão em consonância com a respectiva documentação suporte, atentando para o correto valor de registro e a competência…",
  "confianca": null,
  "condicao": "somente se o prestador NÃO possuir DF auditadas (sem parecer de auditor independente) e o TS73 resultar em exatidão média ou alta"
 },
 {
  "ts": "TS75",
  "informacoes": [
   "FN028"
  ],
  "grupo": "Informações de Despesas e Investimentos",
  "descricao": "O teste de rateio é dividido se o prestador realiza o rateio de forma automática ou se o rateio é realizado de forma manual. A divisão é justificada pois entende-se que um processo automatizado tende a ser repetitivo em todos os meses do período de certificação, portanto, os procedimentos para teste diferem entre as duas situações. Teste 1a - Se o rateio for realizado de forma automática pelo…",
  "confianca": null,
  "condicao": "teste de rateio: somente se o prestador atender mais de um município e o TS72 (com DF auditadas) ou o TS74 (sem DF auditadas) resultar em exatidão média ou alta"
 },
 {
  "ts": "TS76",
  "informacoes": [
   "FN018",
   "FN023",
   "FN024",
   "FN025",
   "FN030",
   "FN031",
   "FN032"
  ],
  "grupo": "Informações de Despesas e Investimentos",
  "descricao": "O certificador poderá escolher entre aplicar o teste pelo parecer ou pela base de ativos certificada: Parecer do Auditor Independente: a) Solicitar o parecer de auditoria independente, os balancetes de composição para o ano de certificação e o de - para utilizado pelo prestador entre as contas do balancete e a informação do SNIS. b) Confrontar as adições ao imobilizado e intangível no parecer com…",
  "confianca": null,
  "condicao": "somente se o prestador possuir DF auditadas (parecer de auditor independente)"
 },
 {
  "ts": "TS77",
  "informacoes": [
   "FN018",
   "FN023",
   "FN024",
   "FN025",
   "FN030",
   "FN031",
   "FN032"
  ],
  "grupo": "Informações de Despesas e Investimentos",
  "descricao": "Balancete: a) Solicitar os balancetes de composição para o ano de certificação e o de-para utilizado pelo prestador entre as contas do balancete e a informação do SNIS. b) Confrontar as adições ao imobilizado e intangível no balancete com a informação agregada declarada ao SNIS. Caso o balancete não apresente uma posição que permita diferenciar a parcela do investimento pela origem (recursos…",
  "confianca": null,
  "condicao": "somente se o prestador NÃO possuir DF auditadas (sem parecer de auditor independente)"
 },
 {
  "ts": "TS78",
  "informacoes": [
   "FN023",
   "FN024",
   "FN025",
   "FN030",
   "FN031",
   "FN032"
  ],
  "grupo": "Informações de Despesas e Investimentos",
  "descricao": "a) Solicitar a base de adições analítica por origem e destino que suportou as informações declaradas ao SNIS. b) Selecionar uma amostra aleatória de adições, conforme tabela de seleção de amostras para testes substantivos. c) Solicitar a documentação suporte das adições (ex: contrato, documentação do projeto, fatura / nota fiscal, boletim de medição, comprovante de pagamento, estrutura de capital…",
  "confianca": null,
  "condicao": "somente se o TS76 (com DF auditadas) ou o TS77 (sem DF auditadas) resultar em exatidão média ou alta"
 },
 {
  "ts": "TS79",
  "informacoes": [
   "FN018"
  ],
  "grupo": "Informações de Despesas e Investimentos",
  "descricao": "a) Solicitar a base de adições analítica que suportou as informações declaradas ao SNIS. b) Selecionar uma amostra aleatória de adições referentes à capitalizações de áreas internas, conforme tabela de seleção de amostras para testes substantivos. c) Solicitar a documentação suporte das adições (ex: critério para capitalização, holerite). d)Verificar se as adições estão em consonância com o…",
  "confianca": null,
  "condicao": "somente se o TS76 (com DF auditadas) ou o TS77 (sem DF auditadas) resultar em exatidão média ou alta"
 },
 {
  "ts": "TS80",
  "informacoes": [
   "FN041",
   "FN042",
   "FN043",
   "FN044",
   "FN045",
   "FN046",
   "FN047"
  ],
  "grupo": "Informações de Despesas e Investimentos",
  "descricao": "Parcela 1 - Investimentos realizados diretamente pelo município sem incorporação ao imobilizado e intangível do prestador: a) Corroborar os valores declarados pelo prestador como investimentos realizados pelo município através de circularização, consulta à documentos suporte informados pelo próprio município ou prestação de contas públicas. Parcela 2 -Investimentos realizados diretamente pelo…",
  "confianca": null,
  "condicao": null
 },
 {
  "ts": "TS81",
  "informacoes": [
   "FN051",
   "FN052",
   "FN053",
   "FN054",
   "FN055",
   "FN056",
   "FN057"
  ],
  "grupo": "Informações de Despesas e Investimentos",
  "descricao": "Parcela 1 - Investimentos realizados diretamente pelo estado sem incorporação ao imobilizado e intangível do prestador: a) Corroborar os valores declarados pelo prestador como investimentos realizados pelo estado através de circularização, consulta à documentos suporte informados pelo próprio estado ou prestação de contas públicas. Parcela 2 -Investimentos realizados diretamente pelo estado com…",
  "confianca": null,
  "condicao": null
 },
 {
  "ts": "TS82",
  "informacoes": [
   "AG001"
  ],
  "grupo": "Informações de População Atendida",
  "descricao": "De acordo com o glossário do SNIS, o cálculo da população pode ser realizado por meio de estimativa utilizando a taxa média de habitantes por domicílio do último Censo ou contagem do IBGE ou através de um procedimento próprio do prestador. Portanto, dependendo da metodologia que o prestador utilizou para calcular a população, deve-se aplicar o teste 1a ou 1b, descritos abaixo: 1a - Recálculo…",
  "confianca": "media e alta",
  "condicao": "somente se a confiança da informação AG013 for média ou alta (a confiança considerada é a da AG013; se baixa, classificar com exatidão baixa)"
 },
 {
  "ts": "TS83",
  "informacoes": [
   "ES001"
  ],
  "grupo": "Informações de População Atendida",
  "descricao": "De acordo com o glossário do SNIS, o cálculo da população pode ser realizado por meio de estimativa utilizando a taxa média de habitantes por domicílio do último Censo ou contagem do IBGE ou através de um procedimento próprio do prestador. Portanto, dependendo da metodologia que o prestador utilizou para calcular a população, deve-se aplicar o teste 1a ou 1b, descritos abaixo: 1a - Recálculo…",
  "confianca": "media e alta",
  "condicao": "somente se a confiança da informação AG013 for média ou alta (a confiança considerada é a da AG013; se baixa, classificar com exatidão baixa)"
 },
 {
  "ts": "TS84",
  "informacoes": [
   "AG026"
  ],
  "grupo": "Informações de População Atendida",
  "descricao": "De acordo com o glossário do SNIS, o cálculo da população pode ser realizado por meio de estimativa utilizando a taxa média de habitantes por domicílio do último Censo ou contagem do IBGE ou através de um procedimento próprio do prestador. Portanto, dependendo da metodologia que o prestador utilizou para calcular a população, deve-se aplicar o teste 1a ou 1b, descritos abaixo: 1a - Recálculo…",
  "confianca": "media e alta",
  "condicao": "somente se a confiança da informação AG013 for média ou alta (a confiança considerada é a da AG013; se baixa, classificar com exatidão baixa)"
 },
 {
  "ts": "TS85",
  "informacoes": [
   "ES026"
  ],
  "grupo": "Informações de População Atendida",
  "descricao": "De acordo com o glossário do SNIS, o cálculo da população pode ser realizado por meio de estimativa utilizando a taxa média de habitantes por domicílio do último Censo ou contagem do IBGE ou através de um procedimento próprio do prestador. Portanto, dependendo da metodologia que o prestador utilizou para calcular a população, deve-se aplicar o teste 1a ou 1b, descritos abaixo: 1a - Recálculo…",
  "confianca": "media e alta",
  "condicao": "somente se a confiança da informação AG013 for média ou alta (a confiança considerada é a da AG013; se baixa, classificar com exatidão baixa)"
 },
 {
  "ts": "TS86",
  "informacoes": [
   "AG002"
  ],
  "grupo": "Informações de Quantidades de Ligações e Economias",
  "descricao": "a) Solicitar a base de dados cadastral dos clientes/usuários (ligações e economias) extraída do sistema comercial, retratando a posição do último dia do ano de certificação ou, caso não seja possível extrair a posição do último dia, a base de faturamento no último mês do ano de certificação. b) Selecionar as ligações ativas de água e calcular o quantitativo. c) Confrontar o resultado encontrado…",
  "confianca": "media e alta",
  "condicao": "na confiança alta, o resultado deste teste classifica a informação; na média, é executado antes do TS87"
 },
 {
  "ts": "TS87",
  "informacoes": [
   "AG002"
  ],
  "grupo": "Informações de Quantidades de Ligações e Economias",
  "descricao": "a) Solicitar a base de dados cadastral dos clientes/usuários (ligações e economias) extraída do sistema comercial, retratando a posição do último dia do ano de certificação ou, caso não seja possível extrair a posição do último dia, a base de faturamento no último mês do ano de certificação. b) Selecionar uma amostra aleatória de ligações ativas/ inativas de água, conforme tabela de seleção de…",
  "confianca": "media",
  "condicao": "somente se a confiança da informação for média e o TS86 resultar em exatidão média ou alta"
 },
 {
  "ts": "TS88",
  "informacoes": [
   "AG021"
  ],
  "grupo": "Informações de Quantidades de Ligações e Economias",
  "descricao": "a) Solicitar a base de dados cadastral dos clientes/usuários (ligações e economias) extraída do sistema comercial, retratando a posição do último dia do ano de certificação ou, caso não seja possível extrair a posição do último dia, a base de faturamento no último mês do ano de certificação. b) Selecionar as ligações de água e calcular o quantitativo. c) Confrontar o resultado encontrado com a…",
  "confianca": "media e alta",
  "condicao": "na confiança alta, o resultado deste teste classifica a informação; na média, é executado antes do TS89"
 },
 {
  "ts": "TS89",
  "informacoes": [
   "AG021"
  ],
  "grupo": "Informações de Quantidades de Ligações e Economias",
  "descricao": "a) Solicitar a base de dados cadastral dos clientes/usuários (ligações e economias) extraída do sistema comercial, retratando a posição do último dia do ano de certificação ou, caso não seja possível extrair a posição do último dia, a base de faturamento no último mês do ano de certificação. b) Selecionar uma amostra aleatória de ligações ativas/ inativas de água, conforme tabela de seleção de…",
  "confianca": "media",
  "condicao": "somente se a confiança da informação for média e o TS88 resultar em exatidão média ou alta"
 },
 {
  "ts": "TS90",
  "informacoes": [
   "AG003"
  ],
  "grupo": "Informações de Quantidades de Ligações e Economias",
  "descricao": "a) Solicitar a base de dados cadastral dos clientes/usuários (ligações e economias) extraída do sistema comercial, retratando a posição do último dia do ano de certificação ou, caso não seja possível extrair a posição do último dia, a base de faturamento no último mês do ano de certificação. b) Selecionar as economias ativas de água e calcular o quantitativo. c) Confrontar o resultado encontrado…",
  "confianca": "media e alta",
  "condicao": "na confiança alta, o resultado deste teste classifica a informação; na média, é executado antes do TS91"
 },
 {
  "ts": "TS91",
  "informacoes": [
   "AG003"
  ],
  "grupo": "Informações de Quantidades de Ligações e Economias",
  "descricao": "a) Solicitar a base de dados cadastral dos clientes/usuários (ligações e economias) extraída do sistema comercial, retratando a posição do último dia do ano de certificação ou, caso não seja possível extrair a posição do último dia, a base de faturamento no último mês do ano de certificação. b) Selecionar uma amostra aleatória de economias ativas/ inativas de água, conforme tabela de seleção de…",
  "confianca": "media",
  "condicao": "somente se a confiança da informação for média e o TS90 resultar em exatidão média ou alta"
 },
 {
  "ts": "TS92",
  "informacoes": [
   "AG004"
  ],
  "grupo": "Informações de Quantidades de Ligações e Economias",
  "descricao": "a) Solicitar a base de dados cadastral dos clientes/usuários (ligações e economias) extraída do sistema comercial, retratando a posição do último dia do ano de certificação ou, caso não seja possível extrair a posição do último dia, a base de faturamento no último mês do ano de certificação. b) Solicitar a base cadastral de hidrômetros extraída do sistema comercial na posição de 31/12 do ano de…",
  "confianca": "media e alta",
  "condicao": "na confiança alta, o resultado deste teste classifica a informação; na média, é executado antes do TS93"
 },
 {
  "ts": "TS93",
  "informacoes": [
   "AG004"
  ],
  "grupo": "Informações de Quantidades de Ligações e Economias",
  "descricao": "a) Solicitar a base de dados cadastral dos clientes/usuários (ligações e economias) extraída do sistema comercial, retratando a posição do último dia do ano de certificação ou, caso não seja possível extrair a posição do último dia, a base de faturamento no último mês do ano de certificação. b) Selecionar uma amostra aleatória de ligações micromedidas de água, conforme tabela de seleção de…",
  "confianca": "media",
  "condicao": "somente se a confiança da informação for média e o TS92 resultar em exatidão média ou alta"
 },
 {
  "ts": "TS94",
  "informacoes": [
   "AG013"
  ],
  "grupo": "Informações de Quantidades de Ligações e Economias",
  "descricao": "a) Solicitar a base de dados cadastral dos clientes/usuários (ligações e economias) extraída do sistema comercial, retratando a posição do último dia do ano de certificação ou, caso não seja possível extrair a posição do último dia, a base de faturamento no último mês do ano de certificação. b) Selecionar as economias ativas residenciais ativas de água e calcular o quantitativo. c) Confrontar o…",
  "confianca": "media e alta",
  "condicao": "na confiança alta, o resultado deste teste classifica a informação; na média, é executado antes do TS95"
 },
 {
  "ts": "TS95",
  "informacoes": [
   "AG013"
  ],
  "grupo": "Informações de Quantidades de Ligações e Economias",
  "descricao": "a) Solicitar a base de dados cadastral dos clientes/usuários (ligações e economias) extraída do sistema comercial, retratando a posição do último dia do ano de certificação ou, caso não seja possível extrair a posição do último dia, a base de faturamento no último mês do ano de certificação. b) Selecionar uma amostra aleatória de economias residenciais ativas/ inativas de água, conforme tabela de…",
  "confianca": "media",
  "condicao": "somente se a confiança da informação for média e o TS94 resultar em exatidão média ou alta"
 },
 {
  "ts": "TS96",
  "informacoes": [
   "ES002"
  ],
  "grupo": "Informações de Quantidades de Ligações e Economias",
  "descricao": "a) Solicitar a base de dados cadastral dos clientes/usuários (ligações e economias) extraída do sistema comercial, retratando a posição do último dia do ano de certificação ou, caso não seja possível extrair a posição do último dia, a base de faturamento no último mês do ano de certificação. b) Selecionar as ligações ativas de esgoto e calcular o quantitativo. c) Confrontar o resultado encontrado…",
  "confianca": "media e alta",
  "condicao": "na confiança alta, o resultado deste teste classifica a informação; na média, é executado antes do TS97"
 },
 {
  "ts": "TS97",
  "informacoes": [
   "ES002"
  ],
  "grupo": "Informações de Quantidades de Ligações e Economias",
  "descricao": "a) Solicitar a base de dados cadastral dos clientes/usuários (ligações e economias) extraída do sistema comercial, retratando a posição do último dia do ano de certificação ou, caso não seja possível extrair a posição do último dia, a base de faturamento no último mês do ano de certificação. b) Selecionar uma amostra aleatória de ligações ativas/ inativas de esgoto, conforme tabela de seleção de…",
  "confianca": "media",
  "condicao": "somente se a confiança da informação for média e o TS96 resultar em exatidão média ou alta"
 },
 {
  "ts": "TS98",
  "informacoes": [
   "ES003"
  ],
  "grupo": "Informações de Quantidades de Ligações e Economias",
  "descricao": "a) Solicitar a base de dados cadastral dos clientes/usuários (ligações e economias) extraída do sistema comercial, retratando a posição do último dia do ano de certificação ou, caso não seja possível extrair a posição do último dia, a base de faturamento no último mês do ano de certificação. b) Selecionar as economias ativas de esgoto e calcular o quantitativo. c) Confrontar o resultado…",
  "confianca": "media e alta",
  "condicao": "na confiança alta, o resultado deste teste classifica a informação; na média, é executado antes do TS99"
 },
 {
  "ts": "TS99",
  "informacoes": [
   "ES003"
  ],
  "grupo": "Informações de Quantidades de Ligações e Economias",
  "descricao": "a) Solicitar a base de dados cadastral dos clientes/usuários (ligações e economias) extraída do sistema comercial, retratando a posição do último dia do ano de certificação ou, caso não seja possível extrair a posição do último dia, a base de faturamento no último mês do ano de certificação. b) Selecionar uma amostra aleatória de economias ativas/ inativas de esgoto, conforme tabela de seleção de…",
  "confianca": "media",
  "condicao": "somente se a confiança da informação for média e o TS98 resultar em exatidão média ou alta"
 },
 {
  "ts": "TS100",
  "informacoes": [
   "AG005"
  ],
  "grupo": "Informações de Extensão de Rede",
  "descricao": "a) Solicitar os cadastros das redes de distribuição e recalcular o comprimento total da malha de distribuição de água, a partir da soma das extensões de rede nas adutoras, sub-adutoras e redes de distribuição, desconsiderando os ramais prediais no cálculo. O recalculo pode ser realizado em tempo real com o prestador, através da consulta ao cadastro de redes no sistema de gestão. b) Confrontar a…",
  "confianca": "media e alta",
  "condicao": "na confiança alta, o resultado deste teste classifica a informação; na média, é executado antes do TS101"
 },
 {
  "ts": "TS101",
  "informacoes": [
   "AG005"
  ],
  "grupo": "Informações de Extensão de Rede",
  "descricao": "a) Selecionar uma amostra de obras de recuperação e expansão da rede de água concluídas no ano de certificação e solicitar o respectivo “as built”. b) Confrontar a informação de extensão de rede do as built com a registrada no cadastro de redes, extrapolando o resultado para o nível agregado e desagregado. Ex: Amostra de 15 obras de expansão, totalizando uma ampliação de 100km de extensão de…",
  "confianca": "media",
  "condicao": "somente se a confiança da informação for média e o TS100 resultar em exatidão média ou alta"
 },
 {
  "ts": "TS102",
  "informacoes": [
   "ES004"
  ],
  "grupo": "Informações de Extensão de Rede",
  "descricao": "a) Solicitar os cadastros das redes de esgoto e recalcular o comprimento total da malha de esgotamento sanitário, a partir da soma das extensões da rede de coleta, coletores tronco e interceptores, desconsiderando os ramais prediais e emissários de recalque no cálculo. O recalculo pode ser realizado em tempo real com o prestador, através da consulta ao cadastro de redes no sistema de gestão. b)…",
  "confianca": "media e alta",
  "condicao": "na confiança alta, o resultado deste teste classifica a informação; na média, é executado antes do TS103"
 },
 {
  "ts": "TS103",
  "informacoes": [
   "ES004"
  ],
  "grupo": "Informações de Extensão de Rede",
  "descricao": "a) Selecionar uma amostra de obras de recuperação e expansão da rede de esgoto concluídas no ano de certificação e solicitar o respectivo “as built”. b) Confrontar a informação de extensão de rede do as built com a registrada no cadastro de redes, extrapolando o resultado para o nível agregado e desagregado. Ex: Amostra de 15 obras de expansão, totalizando uma ampliação de 100km de extensão de…",
  "confianca": "media",
  "condicao": "somente se a confiança da informação for média e o TS102 resultar em exatidão média ou alta"
 },
 {
  "ts": "TS104",
  "informacoes": [
   "AG006"
  ],
  "grupo": "Informações Operacionais",
  "descricao": "a) Solicitar relatório do sistema operacional indicando o volume de água produzido (volumes nas saídas das ETA’s ou UTS’s, bem como nas entradas do sistema de distribuição no caso de água bruta importada disponibilizada para consumo sem tratamento) dentro dos limites de cada município atendido pelo prestador. b) Confrontar os volumes encontrados no relatório com a informação agregada e…",
  "confianca": "media e alta",
  "condicao": "na confiança alta, o resultado deste teste classifica a informação; na média, é executado antes do TS105"
 },
 {
  "ts": "TS105",
  "informacoes": [
   "AG006"
  ],
  "grupo": "Informações Operacionais",
  "descricao": "a) Com base nos mapas / croquis dos sistemas de abastecimento de água, selecionar uma amostra de pontos de medição de volume produzido (saídas ETA’s ou UTS’s ou entradas no sistema de distribuição de água bruta importada disponibilizada para consumo sem tratamento). b) Solicitar as fichas de registro manual dos volumes ou evidências que comprovem o volume medido ou estimado (ex: tela do sistema…",
  "confianca": "media",
  "condicao": "somente se a confiança da informação for média e o TS104 resultar em exatidão média ou alta"
 },
 {
  "ts": "TS106",
  "informacoes": [
   "AG010"
  ],
  "grupo": "Informações Operacionais",
  "descricao": "a) Solicitar a base de faturamento por ligação / economia contendo os volumes consumidos. b) Recalcular o volume de água consumido a partir das informações contidas nas bases de faturamento. c) Confrontar a informação calculada com a declarada pelo prestador ao SNIS no nível agregado. e desagregado.",
  "confianca": "media e alta",
  "condicao": "na confiança alta, o resultado deste teste classifica a informação; na média, é executado antes do TS107"
 },
 {
  "ts": "TS107",
  "informacoes": [
   "AG010"
  ],
  "grupo": "Informações Operacionais",
  "descricao": "a) Selecionar uma amostra aleatória de contas faturadas no ano de certificação, utilizando a tabela seleção de amostras para testes substantivos. b) Solicitar a documentação suporte (ex: conta física, medição) e recalcular o volume consumido. c) Confrontar o valor recalculado com o volume consumido indicado na base de faturamento e calcular o percentual de desvio da amostra, extrapolando o desvio…",
  "confianca": "media",
  "condicao": "somente se a confiança da informação for média e o TS106 resultar em exatidão média ou alta"
 },
 {
  "ts": "TS108",
  "informacoes": [
   "AG011"
  ],
  "grupo": "Informações Operacionais",
  "descricao": "a) Solicitar a base de faturamento por ligação / economia contendo os volumes faturados. b) Recalcular o volume de água faturado a partir das informações contidas nas bases de faturamento. c) Confrontar a informação calculada com a declarada pelo prestador ao SNIS no nível agregado. e desagregado.",
  "confianca": "media e alta",
  "condicao": "na confiança alta, o resultado deste teste classifica a informação; na média, é executado antes do TS109"
 },
 {
  "ts": "TS109",
  "informacoes": [
   "AG011"
  ],
  "grupo": "Informações Operacionais",
  "descricao": "a) Selecionar uma amostra aleatória de contas faturadas no ano de certificação, utilizando a tabela seleção de amostras para testes substantivos. b) Solicitar a documentação suporte (ex: conta física, medição) e recalcular o volume faturado. c) Confrontar o valor recalculado com o volume faturado indicado na base de faturamento e calcular o percentual de desvio da amostra, extrapolando o desvio…",
  "confianca": "media",
  "condicao": "somente se a confiança da informação for média e o TS108 resultar em exatidão média ou alta"
 },
 {
  "ts": "TS110",
  "informacoes": [
   "AG012"
  ],
  "grupo": "Informações Operacionais",
  "descricao": "a) Solicitar relatório do sistema operacional indicando o volume de água macromedido (saídas das ETA’s, UTS’s, poços, bem como nos pontos de entrada de água tratada importada) dentro dos limites de cada município atendido pelo prestador b) Confrontar os volumes encontrados no relatório com a informação agregada e desagregada declarada pelo prestador ao SNIS.",
  "confianca": "media e alta",
  "condicao": "na confiança alta, o resultado deste teste classifica a informação; na média, é executado antes do TS111"
 },
 {
  "ts": "TS111",
  "informacoes": [
   "AG012"
  ],
  "grupo": "Informações Operacionais",
  "descricao": "a) Com base nos mapas / croquis dos sistemas de abastecimento de água, selecionar uma amostra de pontos de medição de volume macromedido (saídas ETA’s, UTS’s, poços ou entradas de água tratada importada). b) Solicitar as fichas de registro manual dos volumes ou evidências que comprovem o volume medido (ex: tela do sistema supervisório demonstrando o volume medido no período de certificação). c)…",
  "confianca": "media",
  "condicao": "somente se a confiança da informação for média e o TS110 resultar em exatidão média ou alta"
 },
 {
  "ts": "TS112",
  "informacoes": [
   "AG024"
  ],
  "grupo": "Informações Operacionais",
  "descricao": "a) Solicitar relatórios do sistema operacional indicando os volumes consumidos em atividades operacionais, especiais e volume de água recuperado. b) Realizar a soma dos volumes que compõem a informação de volume de água de serviço. c) Confrontar os volumes encontrados nos relatórios com a informação agregada e desagregada declarada pelo prestador ao SNIS.",
  "confianca": "media e alta",
  "condicao": "na confiança alta, o resultado deste teste classifica a informação; na média, é executado antes do TS113"
 },
 {
  "ts": "TS113",
  "informacoes": [
   "AG024"
  ],
  "grupo": "Informações Operacionais",
  "descricao": "a) Solicitar relatórios extraídos do sistema operacional contendo os volumes de água de serviço e selecionar uma amostra de volumes medidos ou estimados em atividades operacionais, especiais e volume de água recuperado. b) Solicitar a documentação que suporta os volumes medidos ou estimados nas atividades operacionais, especiais e água recuperado (ex: medição do hidrômetro, memória de cálculo do…",
  "confianca": "media",
  "condicao": "somente se a confiança da informação for média e o TS112 resultar em exatidão média ou alta"
 },
 {
  "ts": "TS114",
  "informacoes": [
   "AG018"
  ],
  "grupo": "Informações Operacionais",
  "descricao": "a) Solicitar relatório do sistema operacional indicando o volume de água tratada importado (volumes nos pontos de entrada de água importada) dentro dos limites de cada município atendido pelo prestador. b) Confrontar os volumes encontrados no relatório com a informação agregada e desagregada declarada pelo prestador ao SNIS.",
  "confianca": "media e alta",
  "condicao": "na confiança alta, o resultado deste teste classifica a informação; na média, é executado antes do TS115"
 },
 {
  "ts": "TS115",
  "informacoes": [
   "AG018"
  ],
  "grupo": "Informações Operacionais",
  "descricao": "a) Com base nos mapas / croquis dos sistemas de abastecimento de água, selecionar uma amostra de pontos de medição de volume tratado importado (ponto de entrada no sistema de distribuição). b) Solicitar as fichas de registro manual dos volumes ou evidências que comprovem o volume medido ou estimado (ex: tela do sistema supervisório demonstrando o volume medido no período de certificação, método…",
  "confianca": "media",
  "condicao": "somente se a confiança da informação for média e o TS114 resultar em exatidão média ou alta"
 },
 {
  "ts": "TS116",
  "informacoes": [
   "AG019"
  ],
  "grupo": "Informações Operacionais",
  "descricao": "a) Solicitar relatório do sistema operacional indicando o volume de água tratada exportado (volumes nos pontos de saída de água exportada) dentro dos limites de cada município atendido pelo prestador. b) Confrontar os volumes encontrados no relatório com a informação agregada e desagregada declarada pelo prestador ao SNIS.",
  "confianca": "media e alta",
  "condicao": "na confiança alta, o resultado deste teste classifica a informação; na média, é executado antes do TS117"
 },
 {
  "ts": "TS117",
  "informacoes": [
   "AG019"
  ],
  "grupo": "Informações Operacionais",
  "descricao": "a) Com base nos mapas / croquis dos sistemas de abastecimento de água, selecionar uma amostra de pontos de medição de volume tratado exportado. b) Solicitar as fichas de registro manual dos volumes ou evidências que comprovem o volume medido ou estimado (ex: tela do sistema supervisório demonstrando o volume medido no período de certificação, método de estimativa do volume exportado). c)…",
  "confianca": "media",
  "condicao": "somente se a confiança da informação for média e o TS116 resultar em exatidão média ou alta"
 },
 {
  "ts": "TS118",
  "informacoes": [
   "ES005"
  ],
  "grupo": "Informações Operacionais",
  "descricao": "a) Solicitar a base de faturamento do prestador e recalcular o volume de esgoto coletado, considerando que o volume coletado é aproximadamente 80% a 85% do volume de água consumido. a) Confrontar a informação recalculada com a declarada pelo prestador ao SNIS nos níveis agregado e desagregado.",
  "confianca": null,
  "condicao": "somente se a exatidão da informação AG010 for média ou alta (se baixa, classificar com exatidão baixa)"
 },
 {
  "ts": "TS119",
  "informacoes": [
   "ES006"
  ],
  "grupo": "Informações Operacionais",
  "descricao": "a) Solicitar relatório do sistema operacional indicando o volume de esgoto tratado (volumes nas entradas das ETE’s) dentro dos limites de cada município atendido pelo prestador. b) Confrontar os volumes encontrados no relatório com a informação agregada e desagregada declarada pelo prestador ao SNIS.",
  "confianca": "media e alta",
  "condicao": "na confiança alta, o resultado deste teste classifica a informação; na média, é executado antes do TS120"
 },
 {
  "ts": "TS120",
  "informacoes": [
   "ES006"
  ],
  "grupo": "Informações Operacionais",
  "descricao": "a) Com base nos mapas / croquis dos sistemas de abastecimento de esgoto, selecionar uma amostra de pontos de medição de volume tratado (entrada das ETE’s). b) Solicitar as fichas de registro manual dos volumes ou evidências que comprovem o volume medido ou estimado (ex: tela do sistema supervisório demonstrando o volume medido no período de certificação, método de estimativa do volume tratado).…",
  "confianca": "media",
  "condicao": "somente se a confiança da informação for média e o TS119 resultar em exatidão média ou alta"
 },
 {
  "ts": "TS121",
  "informacoes": [
   "ES007"
  ],
  "grupo": "Informações Operacionais",
  "descricao": "a) Solicitar a base de faturamento por ligação / economia contendo os volumes faturados. b) Recalcular o volume de esgoto faturado a partir das informações contidas nas bases de faturamento. c) Confrontar a informação calculada com a declarada pelo prestador ao SNIS no nível agregado. e desagregado.",
  "confianca": "media e alta",
  "condicao": "na confiança alta, o resultado deste teste classifica a informação; na média, é executado antes do TS122"
 },
 {
  "ts": "TS122",
  "informacoes": [
   "ES007"
  ],
  "grupo": "Informações Operacionais",
  "descricao": "a) Selecionar uma amostra aleatória de contas faturadas no ano de certificação, utilizando a tabela seleção de amostras para testes substantivos. b) Solicitar a documentação suporte (ex: conta física, medição) e recalcular o volume faturado. c) Confrontar o valor recalculado com o volume faturado indicado na base de faturamento e calcular o percentual de desvio da amostra, extrapolando o desvio…",
  "confianca": "media",
  "condicao": "somente se a confiança da informação for média e o TS121 resultar em exatidão média ou alta"
 },
 {
  "ts": "TS123",
  "informacoes": [
   "ES013"
  ],
  "grupo": "Informações Operacionais",
  "descricao": "a) Solicitar relatório do sistema operacional indicando o volume de esgoto bruto importado (volumes nos pontos de entrada de importação de esgoto) dentro dos limites de cada município atendido pelo prestador. b) Confrontar os volumes encontrados no relatório com a informação agregada e desagregada declarada pelo prestador ao SNIS.",
  "confianca": "media e alta",
  "condicao": "na confiança alta, o resultado deste teste classifica a informação; na média, é executado antes do TS124"
 },
 {
  "ts": "TS124",
  "informacoes": [
   "ES013"
  ],
  "grupo": "Informações Operacionais",
  "descricao": "a) Com base nos mapas / croquis dos sistemas de esgotamento sanitário, selecionar uma amostra de pontos de medição de volume de esgoto importado (ponto de entrada no sistema de coleta). b) Solicitar as fichas de registro manual dos volumes ou evidências que comprovem o volume medido ou estimado (ex: tela do sistema supervisório demonstrando o volume medido no período de certificação, método de…",
  "confianca": "media",
  "condicao": "somente se a confiança da informação for média e o TS123 resultar em exatidão média ou alta"
 },
 {
  "ts": "TS125",
  "informacoes": [
   "ES014"
  ],
  "grupo": "Informações Operacionais",
  "descricao": "a) Solicitar relatório do sistema operacional indicando o volume de esgoto importado que foi tratado nas instalações do importador (volumes nas entradas das ETE’s) dentro dos limites de cada município atendido pelo prestador. b) Confrontar os volumes encontrados no relatório com a informação agregada e desagregada declarada pelo prestador ao SNIS.",
  "confianca": "media e alta",
  "condicao": "na confiança alta, o resultado deste teste classifica a informação; na média, é executado antes do TS126"
 },
 {
  "ts": "TS126",
  "informacoes": [
   "ES014"
  ],
  "grupo": "Informações Operacionais",
  "descricao": "a) Com base nos mapas / croquis dos sistemas de esgotamento sanitário, selecionar uma amostra de pontos de medição de volume de esgoto importado que foi tratado nas instalações do importador (pontos de entradas nas ETE’s). b) Solicitar as fichas de registro manual dos volumes ou evidências que comprovem o volume medido ou estimado (ex: tela do sistema supervisório demonstrando o volume medido no…",
  "confianca": "media",
  "condicao": "somente se a confiança da informação for média e o TS125 resultar em exatidão média ou alta"
 },
 {
  "ts": "TS127",
  "informacoes": [
   "ES015"
  ],
  "grupo": "Informações Operacionais",
  "descricao": "a) Solicitar relatório do sistema operacional indicando o volume de esgoto exportado que foi tratado nas instalações do importador (volumes nas saídas da rede de coleta) dentro dos limites de cada município atendido pelo prestador. b) Confrontar os volumes encontrados no relatório com a informação agregada e desagregada declarada pelo prestador ao SNIS.",
  "confianca": "media e alta",
  "condicao": "na confiança alta, o resultado deste teste classifica a informação; na média, é executado antes do TS128"
 },
 {
  "ts": "TS128",
  "informacoes": [
   "ES015"
  ],
  "grupo": "Informações Operacionais",
  "descricao": "a) Com base nos mapas / croquis dos sistemas de esgotamento sanitário, selecionar uma amostra de pontos de medição de volume de esgoto exportado que foi tratado nas instalações do importador (pontos de saída da rede de coleta). b) Solicitar as fichas de registro manual dos volumes ou evidências que comprovem o volume medido ou estimado (ex: tela do sistema supervisório demonstrando o volume…",
  "confianca": "media",
  "condicao": "somente se a confiança da informação for média e o TS127 resultar em exatidão média ou alta"
 },
 {
  "ts": "TS129",
  "informacoes": [
   "AG028"
  ],
  "grupo": "Informações de Consumo de Energia Elétrica",
  "descricao": "a) Solicitar relatório do sistema de gestão de energia elétrica detalhando os consumos no(s) sistema(s) de abastecimento de água. b) Recalcular o valor consumido de energia pelo(s) sistema(s) de abastecimento de água e confrontar com a informação agregada declarada ao SNIS.",
  "confianca": "media e alta",
  "condicao": null
 },
 {
  "ts": "TS130",
  "informacoes": [
   "AG028"
  ],
  "grupo": "Informações de Consumo de Energia Elétrica",
  "descricao": "a) Solicitar relatório do sistema de gestão de energia elétrica detalhando os consumos no(s) sistema(s) de abastecimento de água e selecionar uma amostra de faturas de energia elétrica de unidades consumidoras. b) Confrontar o consumo indicado no documento da fatura com o consumo registrado no relatório extraído do sistema de gestão e utilizado para declaração ao SNIS. O desvio encontrado deve…",
  "confianca": "media",
  "condicao": "somente se o TS129 resultar em exatidão média ou alta e a confiança da informação for média"
 },
 {
  "ts": "TS131",
  "informacoes": [
   "AG028"
  ],
  "grupo": "Informações de Consumo de Energia Elétrica",
  "descricao": "O teste de rateio é dividido se o prestador realiza o rateio de forma automática ou se o rateio é realizado de forma manual. A divisão é justificada pois entende-se que um processo automatizado tende a ser repetitivo em todos os meses do período de certificação, portanto, os procedimentos para teste diferem entre as duas situações. Teste 1a - Se o rateio for realizado de forma automática pelo…",
  "confianca": "media e alta",
  "condicao": "teste de rateio: somente se o TS129 resultar em exatidão média ou alta e o prestador atender mais de um município"
 },
 {
  "ts": "TS132",
  "informacoes": [
   "ES028"
  ],
  "grupo": "Informações de Consumo de Energia Elétrica",
  "descricao": "a) Solicitar relatório do sistema de gestão de energia elétrica detalhando os consumos no(s) sistema(s) de esgotamento sanitário. b) Recalcular o valor consumido de energia pelo(s) sistema(s) de esgotamento sanitário e confrontar com a informação agregada declarada ao SNIS.",
  "confianca": "media e alta",
  "condicao": null
 },
 {
  "ts": "TS133",
  "informacoes": [
   "ES028"
  ],
  "grupo": "Informações de Consumo de Energia Elétrica",
  "descricao": "a) Solicitar relatório do sistema de gestão de energia elétrica detalhando os consumos no(s) sistema(s) de esgotamento sanitário e selecionar uma amostra de faturas de energia elétrica de unidades consumidoras. b) Confrontar o consumo indicado no documento da fatura com o consumo registrado no relatório extraído do sistema de gestão e utilizado para declaração ao SNIS. O desvio encontrado deve…",
  "confianca": "media",
  "condicao": "somente se o TS132 resultar em exatidão média ou alta e a confiança da informação for média"
 },
 {
  "ts": "TS134",
  "informacoes": [
   "ES028"
  ],
  "grupo": "Informações de Consumo de Energia Elétrica",
  "descricao": "O teste de rateio é dividido se o prestador realiza o rateio de forma automática ou se o rateio é realizado de forma manual. A divisão é justificada pois entende-se que um processo automatizado tende a ser repetitivo em todos os meses do período de certificação, portanto, os procedimentos para teste diferem entre as duas situações. Teste 1a - Se o rateio for realizado de forma automática pelo…",
  "confianca": "media e alta",
  "condicao": "teste de rateio: somente se o TS132 resultar em exatidão média ou alta e o prestador atender mais de um município"
 },
 {
  "ts": "TS135",
  "informacoes": [
   "QD011"
  ],
  "grupo": "Informações de Extravasamentos de Esgotos",
  "descricao": "a) Solicitar relação de ordens de serviço emitidas no período de certificação. b) Somar a quantidade de ordens de serviço que caracterizam a ocorrência de extravasamentos de esgoto. c) Confrontar a informação calculada com a declarada pelo prestador ao SNIS nos níveis agregado e desagregado..",
  "confianca": "media e alta",
  "condicao": "na confiança alta, o resultado deste teste classifica a informação; na média, é executado antes do TS136"
 },
 {
  "ts": "TS136",
  "informacoes": [
   "QD011"
  ],
  "grupo": "Informações de Extravasamentos de Esgotos",
  "descricao": "a) Solicitar a relação de ordens de serviço encerradas dos tipos que caracterizam a ocorrência de extravasamentos de esgoto e que foram contabilizadas para declaração ao SNIS. b) Selecionar uma amostra aleatória de ordens de serviço, conforme tabela de seleção de amostras para testes substantivos. c) Analisar as ordens de serviços e verificar se a classificação está coerente com o tipo do serviço…",
  "confianca": "media",
  "condicao": "somente se a confiança da informação for média e o TS135 resultar em exatidão média ou alta"
 },
 {
  "ts": "TS137",
  "informacoes": [
   "QD026"
  ],
  "grupo": "Informações de Análises da Qualidade da Água para Coliformes Totais",
  "descricao": "a) Solicitar os relatórios contendo o detalhamento de todas as análises da qualidade da água para coliformes totais realizadas no ano de certificação. b) Somar a quantidade de análises realizadas para coliformes totais. c) Confrontar a informação calculada com a declarada pelo prestador no SNIS nos níveis agregado e desagregado.",
  "confianca": "media e alta",
  "condicao": "na confiança alta, o resultado deste teste classifica a informação; na média, é executado antes do TS138"
 },
 {
  "ts": "TS138",
  "informacoes": [
   "QD026"
  ],
  "grupo": "Informações de Análises da Qualidade da Água para Coliformes Totais",
  "descricao": "a) Solicitar os relatórios contendo o detalhamento de todas as análises da qualidade da água para coliformes totais realizadas no ano de certificação e selecionar uma amostra de análises para aferição de coliformes totais, conforme tabela de seleção de amostras para testes substantivos. b) Solicitar os laudos ou documentação suporte comprobatória das análises selecionadas na amostra. c) Verificar…",
  "confianca": "media",
  "condicao": "somente se a confiança da informação for média e o TS137 resultar em exatidão média ou alta"
 },
 {
  "ts": "TS139",
  "informacoes": [
   "QD027"
  ],
  "grupo": "Informações de Análises da Qualidade da Água para Coliformes Totais",
  "descricao": "a) Solicitar os relatórios contendo o detalhamento de todas as análises da qualidade da água para coliformes totais realizadas no ano de certificação. b) Somar a quantidade de análises realizadas para coliformes totais com resultado fora do padrão. c) Confrontar a informação calculada com a declarada pelo prestador no SNIS nos níveis agregado e desagregado.",
  "confianca": "media e alta",
  "condicao": "na confiança alta, o resultado deste teste classifica a informação; na média, é executado antes do TS140"
 },
 {
  "ts": "TS140",
  "informacoes": [
   "QD027"
  ],
  "grupo": "Informações de Análises da Qualidade da Água para Coliformes Totais",
  "descricao": "a) Solicitar os relatórios contendo o detalhamento de todas as análises da qualidade da água para coliformes totais realizadas no ano de certificação e selecionar uma amostra de análises para aferição de coliformes totais, conforme tabela de seleção de amostras para testes substantivos. b) Solicitar os laudos ou documentação suporte comprobatória das análises selecionadas na amostra. c) Verificar…",
  "confianca": "media",
  "condicao": "somente se a confiança da informação for média e o TS139 resultar em exatidão média ou alta"
 }
]

/** De-Para oficial SNIS → SINISA (expressão e códigos SINISA de cada informação do SNIS). */
export const DE_PARA_SINISA: DeParaSinisa[] = [
 {
  "snis": "AG001",
  "expressao": "GTA0001 + GTA0002",
  "sinisa": [
   "GTA0001",
   "GTA0002"
  ],
  "comentario": null,
  "foraEscopo2025": false
 },
 {
  "snis": "AG002",
  "expressao": "GTA0003",
  "sinisa": [
   "GTA0003"
  ],
  "comentario": null,
  "foraEscopo2025": false
 },
 {
  "snis": "AG003",
  "expressao": "GTA0008 + GTA0015",
  "sinisa": [
   "GTA0008",
   "GTA0015"
  ],
  "comentario": null,
  "foraEscopo2025": false
 },
 {
  "snis": "AG004",
  "expressao": "GTA0004",
  "sinisa": [
   "GTA0004"
  ],
  "comentario": null,
  "foraEscopo2025": false
 },
 {
  "snis": "AG005",
  "expressao": "GTA1102",
  "sinisa": [
   "GTA1102"
  ],
  "comentario": null,
  "foraEscopo2025": false
 },
 {
  "snis": "AG006",
  "expressao": "GTA1001",
  "sinisa": [
   "GTA1001"
  ],
  "comentario": null,
  "foraEscopo2025": false
 },
 {
  "snis": "AG010",
  "expressao": "GTA1211 + GTA1203",
  "sinisa": [
   "GTA1211",
   "GTA1203"
  ],
  "comentario": "No SNIS o volume exportado refere-se àquele exportado para outro prestador de serviços. No SINISA inclui também exportado para municípios do próprio prestador de serviços. No SINISA inclui também o volume de água recuperado, que no SNIS aparece em volume de água de serviço (AG024). Assim, essa comparação de informações é válida apenas para a base municipal",
  "foraEscopo2025": false
 },
 {
  "snis": "AG011",
  "expressao": "GTA1221",
  "sinisa": [
   "GTA1221"
  ],
  "comentario": null,
  "foraEscopo2025": false
 },
 {
  "snis": "AG012",
  "expressao": "GTA1005",
  "sinisa": [
   "GTA1005"
  ],
  "comentario": null,
  "foraEscopo2025": false
 },
 {
  "snis": "AG013",
  "expressao": "GTA0009 + GTA0016",
  "sinisa": [
   "GTA0009",
   "GTA0016"
  ],
  "comentario": null,
  "foraEscopo2025": false
 },
 {
  "snis": "AG018",
  "expressao": "GTA1009",
  "sinisa": [
   "GTA1009"
  ],
  "comentario": "Não fará parte do escopo da aplicação do Acertar em 2025",
  "foraEscopo2025": true
 },
 {
  "snis": "AG019",
  "expressao": "GTA1203",
  "sinisa": [
   "GTA1203"
  ],
  "comentario": "Não fará parte do escopo da aplicação do Acertar em 2025",
  "foraEscopo2025": true
 },
 {
  "snis": "AG021",
  "expressao": "GTA0003 + GTA0005",
  "sinisa": [
   "GTA0003",
   "GTA0005"
  ],
  "comentario": null,
  "foraEscopo2025": false
 },
 {
  "snis": "AG024",
  "expressao": "GTA1207",
  "sinisa": [
   "GTA1207"
  ],
  "comentario": "GTA1207 = GTA1204 + GTA1205 + GTA1206",
  "foraEscopo2025": false
 },
 {
  "snis": "AG026",
  "expressao": "GTA0001",
  "sinisa": [
   "GTA0001"
  ],
  "comentario": null,
  "foraEscopo2025": false
 },
 {
  "snis": "AG028",
  "expressao": "GTA1301",
  "sinisa": [
   "GTA1301"
  ],
  "comentario": null,
  "foraEscopo2025": false
 },
 {
  "snis": "ES001",
  "expressao": "GTE0001 + GTE0002",
  "sinisa": [
   "GTE0001",
   "GTE0002"
  ],
  "comentario": null,
  "foraEscopo2025": false
 },
 {
  "snis": "ES002",
  "expressao": "GTE0003",
  "sinisa": [
   "GTE0003"
  ],
  "comentario": null,
  "foraEscopo2025": false
 },
 {
  "snis": "ES003",
  "expressao": "GTE0006 + GTE0016",
  "sinisa": [
   "GTE0006",
   "GTE0016"
  ],
  "comentario": null,
  "foraEscopo2025": false
 },
 {
  "snis": "ES004",
  "expressao": "GTE1001",
  "sinisa": [
   "GTE1001"
  ],
  "comentario": null,
  "foraEscopo2025": false
 },
 {
  "snis": "ES005",
  "expressao": "GTE1002",
  "sinisa": [
   "GTE1002"
  ],
  "comentario": "No SNIS o volume de esgoto sanitário coletado era considerado como sendo 80-85% do volume de água consumido, enquanto no SINISA é o volume medido na entrada da ETE (inclui infiltrações na rede de esgoto)",
  "foraEscopo2025": false
 },
 {
  "snis": "ES006",
  "expressao": "GTE1014",
  "sinisa": [
   "GTE1014"
  ],
  "comentario": null,
  "foraEscopo2025": false
 },
 {
  "snis": "ES007",
  "expressao": "GTE1006",
  "sinisa": [
   "GTE1006"
  ],
  "comentario": null,
  "foraEscopo2025": false
 },
 {
  "snis": "ES013",
  "expressao": "GTE1009",
  "sinisa": [
   "GTE1009"
  ],
  "comentario": "Não fará parte do escopo da aplicação do Acertar em 2025",
  "foraEscopo2025": true
 },
 {
  "snis": "ES014",
  "expressao": "GTE1015",
  "sinisa": [
   "GTE1015"
  ],
  "comentario": "Não fará parte do escopo da aplicação do Acertar em 2025",
  "foraEscopo2025": true
 },
 {
  "snis": "ES015",
  "expressao": "GTE1013",
  "sinisa": [
   "GTE1013"
  ],
  "comentario": "Não fará parte do escopo da aplicação do Acertar em 2025",
  "foraEscopo2025": true
 },
 {
  "snis": "ES026",
  "expressao": "GTE0001",
  "sinisa": [
   "GTE0001"
  ],
  "comentario": null,
  "foraEscopo2025": false
 },
 {
  "snis": "ES028",
  "expressao": "GTE1016",
  "sinisa": [
   "GTE1016"
  ],
  "comentario": null,
  "foraEscopo2025": false
 },
 {
  "snis": "FN001",
  "expressao": "GFI1003 +GFI1103",
  "sinisa": [
   "GFI1003",
   "GFI1103"
  ],
  "comentario": "GFI1003 = GFI1001 + GFI1002 GFI1103 = GFI1001 + GFI1002 + GFI1101 + GFI1102",
  "foraEscopo2025": false
 },
 {
  "snis": "FN002",
  "expressao": "GFI1001",
  "sinisa": [
   "GFI1001"
  ],
  "comentario": null,
  "foraEscopo2025": false
 },
 {
  "snis": "FN003",
  "expressao": "GFI1101",
  "sinisa": [
   "GFI1101"
  ],
  "comentario": null,
  "foraEscopo2025": false
 },
 {
  "snis": "FN004",
  "expressao": "GFI1004 + GFI1104",
  "sinisa": [
   "GFI1004",
   "GFI1104"
  ],
  "comentario": null,
  "foraEscopo2025": false
 },
 {
  "snis": "FN005",
  "expressao": "GFI1005 + GFI1105",
  "sinisa": [
   "GFI1005",
   "GFI1105"
  ],
  "comentario": "GFI1005 = GFI1001 + GFI1004 + GFI1002 GFI1105 = GFI1101 GFI1104 GFI1102",
  "foraEscopo2025": false
 },
 {
  "snis": "FN006",
  "expressao": "GFI1006 + GFI1106",
  "sinisa": [
   "GFI1006",
   "GFI1106"
  ],
  "comentario": null,
  "foraEscopo2025": false
 },
 {
  "snis": "FN010",
  "expressao": "GFI2001 + GFI2101",
  "sinisa": [
   "GFI2001",
   "GFI2101"
  ],
  "comentario": null,
  "foraEscopo2025": false
 },
 {
  "snis": "FN011",
  "expressao": "GFI2003 + GFI2103",
  "sinisa": [
   "GFI2003",
   "GFI2103"
  ],
  "comentario": null,
  "foraEscopo2025": false
 },
 {
  "snis": "FN013",
  "expressao": "GFI2004 + GFI2104",
  "sinisa": [
   "GFI2004",
   "GFI2104"
  ],
  "comentario": null,
  "foraEscopo2025": false
 },
 {
  "snis": "FN014",
  "expressao": "GFI2002 + GFI2102",
  "sinisa": [
   "GFI2002",
   "GFI2102"
  ],
  "comentario": null,
  "foraEscopo2025": false
 },
 {
  "snis": "FN015",
  "expressao": "GFI2008 + GFI2108",
  "sinisa": [
   "GFI2008",
   "GFI2108"
  ],
  "comentario": "GFI2008 = GFI2001 + GFI2002 + GFI2003 + GFI2004 + GFI2005 + GFI2006 + GFI2007 GFI2108 = GFI2101 + GFI2102 + GFI2103 + GFI2104 + GFI2105 + GFI2106 + GFI2107",
  "foraEscopo2025": false
 },
 {
  "snis": "FN016",
  "expressao": "GFI2009 + GFI2109 + GFI2010 + GFI2110",
  "sinisa": [
   "GFI2009",
   "GFI2109",
   "GFI2010",
   "GFI2110"
  ],
  "comentario": null,
  "foraEscopo2025": false
 },
 {
  "snis": "FN017",
  "expressao": "GFI2020 + GFI2120",
  "sinisa": [
   "GFI2020",
   "GFI2120"
  ],
  "comentario": "GFI2020 = GFI2008 + GFI2009 + GFI2010 + GFI2016 + GFI2017 +GFI2019 GFI2120 = GFI2108 + GFI2109 + GFI2110 + GFI2116 + GFI2117 +GFI2119",
  "foraEscopo2025": false
 },
 {
  "snis": "FN018",
  "expressao": "GFI2032 + GFI2132",
  "sinisa": [
   "GFI2032",
   "GFI2132"
  ],
  "comentario": null,
  "foraEscopo2025": false
 },
 {
  "snis": "FN019",
  "expressao": "GFI2016 + GFI2116",
  "sinisa": [
   "GFI2016",
   "GFI2116"
  ],
  "comentario": null,
  "foraEscopo2025": false
 },
 {
  "snis": "FN020",
  "expressao": "GFI2005",
  "sinisa": [
   "GFI2005"
  ],
  "comentario": null,
  "foraEscopo2025": false
 },
 {
  "snis": "FN021",
  "expressao": "GFI2006 + GFI2106",
  "sinisa": [
   "GFI2006",
   "GFI2106"
  ],
  "comentario": null,
  "foraEscopo2025": false
 },
 {
  "snis": "FN022",
  "expressao": "GFI2017 + GFI2117",
  "sinisa": [
   "GFI2017",
   "GFI2117"
  ],
  "comentario": null,
  "foraEscopo2025": false
 },
 {
  "snis": "FN023",
  "expressao": "GFI2024 - GFI2031 - GFI2032",
  "sinisa": [
   "GFI2024",
   "GFI2031",
   "GFI2032"
  ],
  "comentario": "GFI2024 = GFI2021 + GFI2022 + GFI2023 GFI2024 = GFI2027+ GFI2030 + GFI2031 + GFI2032",
  "foraEscopo2025": false
 },
 {
  "snis": "FN024",
  "expressao": "GFI2124 - GFI2131 - GFI2132",
  "sinisa": [
   "GFI2124",
   "GFI2131",
   "GFI2132"
  ],
  "comentario": "GFI2124 = GFI2121 + GFI2122 + GFI2123 GFI2124 = GFI2127 + GFI2130 + GFI2131 + GFI2132",
  "foraEscopo2025": false
 },
 {
  "snis": "FN025",
  "expressao": "GFI2031 + GFI2131",
  "sinisa": [
   "GFI2031",
   "GFI2131"
  ],
  "comentario": null,
  "foraEscopo2025": false
 },
 {
  "snis": "FN026",
  "expressao": "GFI2045 + GFI2145",
  "sinisa": [
   "GFI2045",
   "GFI2145"
  ],
  "comentario": null,
  "foraEscopo2025": false
 },
 {
  "snis": "FN027",
  "expressao": "GFI2007 + GFI2107",
  "sinisa": [
   "GFI2007",
   "GFI2107"
  ],
  "comentario": null,
  "foraEscopo2025": false
 },
 {
  "snis": "FN028",
  "expressao": "GFI2019 + GFI2119",
  "sinisa": [
   "GFI2019",
   "GFI2119"
  ],
  "comentario": null,
  "foraEscopo2025": false
 },
 {
  "snis": "FN030",
  "expressao": "GFI2021 + GFI2121",
  "sinisa": [
   "GFI2021",
   "GFI2121"
  ],
  "comentario": null,
  "foraEscopo2025": false
 },
 {
  "snis": "FN031",
  "expressao": "GFI2022 + GFI2122",
  "sinisa": [
   "GFI2022",
   "GFI2122"
  ],
  "comentario": null,
  "foraEscopo2025": false
 },
 {
  "snis": "FN032",
  "expressao": "GFI2023 + GFI2123",
  "sinisa": [
   "GFI2023",
   "GFI2123"
  ],
  "comentario": null,
  "foraEscopo2025": false
 },
 {
  "snis": "FN037",
  "expressao": "GFI2012 + GFI2112",
  "sinisa": [
   "GFI2012",
   "GFI2112"
  ],
  "comentario": "GFI2012 = GFI2009 + GFI2010 + GFI2011 GFI2112 = GFI2109 + GFI2110 + GFI2111",
  "foraEscopo2025": false
 },
 {
  "snis": "FN039",
  "expressao": "GFI2105",
  "sinisa": [
   "GFI2105"
  ],
  "comentario": null,
  "foraEscopo2025": false
 },
 {
  "snis": "FN041",
  "expressao": "OGM4212 +OGM4312",
  "sinisa": [
   "OGM4212",
   "OGM4312"
  ],
  "comentario": "Não fará parte do escopo da aplicação do Acertar em 2025",
  "foraEscopo2025": true
 },
 {
  "snis": "FN042",
  "expressao": "OGM4204 - OGM4212",
  "sinisa": [
   "OGM4204",
   "OGM4212"
  ],
  "comentario": "Não fará parte do escopo da aplicação do Acertar em 2025",
  "foraEscopo2025": true
 },
 {
  "snis": "FN043",
  "expressao": "OGM4304 - OGM4312",
  "sinisa": [
   "OGM4304",
   "OGM4312"
  ],
  "comentario": "Não fará parte do escopo da aplicação do Acertar em 2025",
  "foraEscopo2025": true
 },
 {
  "snis": "FN044",
  "expressao": "OGM4211 + OGM4311",
  "sinisa": [
   "OGM4211",
   "OGM4311"
  ],
  "comentario": "Não fará parte do escopo da aplicação do Acertar em 2025",
  "foraEscopo2025": true
 },
 {
  "snis": "FN045",
  "expressao": "OGM4201 + OGM4301",
  "sinisa": [
   "OGM4201",
   "OGM4301"
  ],
  "comentario": "Não fará parte do escopo da aplicação do Acertar em 2025",
  "foraEscopo2025": true
 },
 {
  "snis": "FN046",
  "expressao": "OGM4202 + OGM4302",
  "sinisa": [
   "OGM4202",
   "OGM4302"
  ],
  "comentario": "Não fará parte do escopo da aplicação do Acertar em 2025",
  "foraEscopo2025": true
 },
 {
  "snis": "FN047",
  "expressao": "OGM4203 + OGM4303",
  "sinisa": [
   "OGM4203",
   "OGM4303"
  ],
  "comentario": "Não fará parte do escopo da aplicação do Acertar em 2025",
  "foraEscopo2025": true
 },
 {
  "snis": "FN051",
  "expressao": "GFI2044 + GFI2144",
  "sinisa": [
   "GFI2044",
   "GFI2144"
  ],
  "comentario": null,
  "foraEscopo2025": false
 },
 {
  "snis": "FN052",
  "expressao": "GFI2036 - GFI2043 - GFI2044",
  "sinisa": [
   "GFI2036",
   "GFI2043",
   "GFI2044"
  ],
  "comentario": "GFI2036 = GFI2033 + GFI2034 + GFI2035 GFI2036 = GFI2039 + GFI2042 + GFI2043 + GFI2044",
  "foraEscopo2025": false
 },
 {
  "snis": "FN053",
  "expressao": "GFI2136 - GFI2143 - GFI2144",
  "sinisa": [
   "GFI2136",
   "GFI2143",
   "GFI2144"
  ],
  "comentario": "GFI2136 = GFI2133 + GFI2134 + GFI2135 GFI2136 = GFI2139 + GFI2142 + GFI2143 + GFI2144",
  "foraEscopo2025": false
 },
 {
  "snis": "FN054",
  "expressao": "GFI2043 + GFI2143",
  "sinisa": [
   "GFI2043",
   "GFI2143"
  ],
  "comentario": null,
  "foraEscopo2025": false
 },
 {
  "snis": "FN055",
  "expressao": "GFI2033 + GFI2133",
  "sinisa": [
   "GFI2033",
   "GFI2133"
  ],
  "comentario": null,
  "foraEscopo2025": false
 },
 {
  "snis": "FN056",
  "expressao": "GFI2034 + GFI2134",
  "sinisa": [
   "GFI2034",
   "GFI2134"
  ],
  "comentario": null,
  "foraEscopo2025": false
 },
 {
  "snis": "FN057",
  "expressao": "GFI2035 + GFI2135",
  "sinisa": [
   "GFI2035",
   "GFI2135"
  ],
  "comentario": null,
  "foraEscopo2025": false
 },
 {
  "snis": "QD011",
  "expressao": "GTE3001",
  "sinisa": [
   "GTE3001"
  ],
  "comentario": null,
  "foraEscopo2025": false
 },
 {
  "snis": "QD026",
  "expressao": "Não identificado",
  "sinisa": [],
  "comentario": "Não fará parte do escopo da aplicação do Acertar em 2025",
  "foraEscopo2025": true
 },
 {
  "snis": "QD027",
  "expressao": "Não identificado",
  "sinisa": [],
  "comentario": "Não fará parte do escopo da aplicação do Acertar em 2025",
  "foraEscopo2025": true
 }
]

/** Descrição das informações do SINISA citadas no De-Para. */
export const INFORMACOES_SINISA: Record<string, string> = {
 "GFI1001": "Receita operacional direta de usuários de água",
 "GFI1003": "Receita operacional direta total de água",
 "GFI1004": "Receita operacional indireta de água",
 "GFI1005": "Receita operacional total (direta + indireta) de água",
 "GFI1006": "Arrecadação de receitas total de água",
 "GFI1101": "Receita operacional direta de usuários de esgoto",
 "GFI1103": "Receita operacional direta total de esgoto",
 "GFI1104": "Receita operacional indireta de esgoto",
 "GFI1105": "Receita operacional total (direta + indireta) de esgoto",
 "GFI1106": "Arrecadação de receitas total de esgoto",
 "GFI2001": "Despesa com pessoal próprio do serviço de abastecimento de água",
 "GFI2002": "Despesa com pessoal terceirizado do serviço de abastecimento de água",
 "GFI2003": "Despesa com produtos químicos do serviço de abastecimento de água",
 "GFI2004": "Despesa com energia elétrica do serviço de abastecimento de água",
 "GFI2005": "Despesa com água importada do serviço de abastecimento de água",
 "GFI2006": "Despesas fiscais ou tributárias computadas na DEX do serviço de abastecimento de água",
 "GFI2007": "Outras despesas de exploração do serviço de abastecimento de água",
 "GFI2008": "Total de despesas de exploração (DEX) do serviço de abastecimento de água",
 "GFI2009": "Despesas com juros e encargos do serviço da dívida, exceto variações monetária e cambial do serviço de abastecimento de água",
 "GFI2010": "Despesa com variações monetárias e cambiais das dívidas do serviço de abastecimento de água",
 "GFI2012": "Despesas totais com o serviço da dívida de abastecimento de água",
 "GFI2016": "Despesas com depreciação, amortização do ativo intangível e provisão para devedores duvidosos do serviço de abastecimento de água",
 "GFI2017": "Despesas fiscais ou tributárias não computadas na DEX do serviço de abastecimento de água",
 "GFI2019": "Outras despesas do serviço de abastecimento de água",
 "GFI2020": "Despesas totais com o serviço (DTS) de abastecimento de água",
 "GFI2021": "Investimento com recursos próprios realizado pelo prestador para o serviço de abastecimento de água",
 "GFI2022": "Investimento com recursos onerosos realizado pelo prestador para o serviço de abastecimento de água",
 "GFI2023": "Investimento com recursos não onerosos realizado pelo prestador para o serviço de abastecimento de água",
 "GFI2024": "Investimento total realizado pelo prestador para o serviço de abastecimento de água",
 "GFI2031": "Investimento realizado pelo prestador destinado a outras aplicações no sistema de abastecimento de água",
 "GFI2032": "Despesas capitalizáveis realizadas pelo prestador para o serviço de abastecimento de água",
 "GFI2033": "Investimento com recursos próprios realizado pelo Estado para o serviço de abastecimento de água",
 "GFI2034": "Investimento com recursos onerosos realizado pelo Estado para o serviço de abastecimento de água",
 "GFI2035": "Investimento com recursos não onerosos realizado pelo Estado para o serviço de abastecimento de água",
 "GFI2036": "Investimento total realizado pelo Estado para o serviço de abastecimento de água",
 "GFI2043": "Investimento realizado pelo Estado destinado a outras aplicações no sistema de abastecimento de água",
 "GFI2044": "Despesas capitalizáveis realizadas pelo Estado para o serviço de abastecimento de água",
 "GFI2045": "Quantidade de pessoal próprio do serviço de abastecimento de água",
 "GFI2101": "Despesa com pessoal próprio do serviço de esgotamento sanitário",
 "GFI2102": "Despesa com pessoal terceirizado do serviço de esgotamento sanitário",
 "GFI2103": "Despesa com produtos químicos do serviço de esgotamento sanitário",
 "GFI2104": "Despesa com energia elétrica do serviço de esgotamento sanitário",
 "GFI2105": "Despesa com esgoto exportado do serviço de esgotamento sanitário",
 "GFI2106": "Despesas fiscais ou tributárias computadas na DEX do serviço de esgotamento sanitário",
 "GFI2107": "Outras despesas de exploração do serviço de esgotamento sanitário",
 "GFI2108": "Total de despesas de exploração (DEX) do serviço de esgotamento sanitário",
 "GFI2109": "Despesas com juros e encargos do serviço da dívida, exceto variações monetária e cambial do serviço de esgotamento sanitário",
 "GFI2110": "Despesa com variações monetárias e cambiais das dívidas do serviço de esgotamento sanitário",
 "GFI2112": "Despesas totais com o serviço da dívida de esgotamento sanitário",
 "GFI2116": "Despesas com depreciação, amortização do ativo intangível e provisão para devedores duvidosos do serviço de esgotamento sanitário",
 "GFI2117": "Despesas fiscais ou tributárias não computadas na DEX do serviço de esgotamento sanitário",
 "GFI2119": "Outras despesas do serviço de esgotamento sanitário",
 "GFI2120": "Despesas totais com o serviço (DTS) de esgotamento sanitário",
 "GFI2121": "Investimento com recursos próprios realizado pelo prestador para o serviço de esgotamento sanitário",
 "GFI2122": "Investimento com recursos onerosos realizado pelo prestador para o serviço de esgotamento sanitário",
 "GFI2123": "Investimento com recursos não onerosos realizado pelo prestador para o serviço de esgotamento sanitário",
 "GFI2124": "Investimento total realizado pelo prestador para o serviço de esgotamento sanitário",
 "GFI2131": "Investimento realizado pelo prestador destinado a outras aplicações no sistema de esgotamento sanitário",
 "GFI2132": "Despesas capitalizáveis realizadas pelo prestador para o serviço de esgotamento sanitário",
 "GFI2133": "Investimento com recursos próprios realizado pelo Estado para o serviço de esgotamento sanitário",
 "GFI2134": "Investimento com recursos onerosos realizado pelo Estado para o serviço de esgotamento sanitário",
 "GFI2135": "Investimento com recursos não onerosos realizado pelo Estado para o serviço de esgotamento sanitário",
 "GFI2136": "Investimento total realizado pelo Estado para o serviço de esgotamento sanitário",
 "GFI2143": "Investimento realizado pelo Estado destinado a outras aplicações no sistema de esgotamento sanitário",
 "GFI2144": "Despesas capitalizáveis realizadas pelo Estado para o serviço de esgotamento sanitário",
 "GFI2145": "Quantidade de pessoal próprio do serviço de esgotamento sanitário",
 "GTA0001": "População urbana atendida com rede de abastecimento de água",
 "GTA0002": "População rural atendida com rede de abastecimento de água",
 "GTA0003": "Quantidade de ligações ativas de água",
 "GTA0004": "Quantidade de ligações ativas de água micromedidas",
 "GTA0005": "Quantidade de ligações inativas de água",
 "GTA0008": "Quantidade de economias urbanas ativas de água",
 "GTA0009": "Quantidade de economias urbanas residenciais ativas de água",
 "GTA0015": "Quantidade de economias rurais ativas de água",
 "GTA0016": "Quantidade de economias rurais residenciais ativas de água",
 "GTA1001": "Volume de água produzido",
 "GTA1005": "Volume de água macromedido",
 "GTA1009": "Volume de água tratada importado",
 "GTA1102": "Extensão de rede de distribuição de água",
 "GTA1203": "Volume de água tratada exportado",
 "GTA1207": "Volume de água autorizado não faturado",
 "GTA1211": "Volume de água consumido",
 "GTA1221": "Volume total de água faturado",
 "GTA1301": "Consumo total de energia elétrica nos sistemas de abastecimento água",
 "GTE0001": "População urbana atendida com rede de esgotamento sanitário",
 "GTE0002": "População rural atendida com rede de esgotamento sanitário",
 "GTE0003": "Quantidade de ligações ativas de esgoto",
 "GTE0006": "Quantidade de economias urbanas ativas de esgoto",
 "GTE0016": "Quantidade de economias rurais ativas de esgoto",
 "GTE1001": "Extensão da rede pública de esgotamento sanitário",
 "GTE1002": "Volume total de esgoto coletado",
 "GTE1006": "Volume total de esgoto faturado",
 "GTE1009": "Volume total de esgoto bruto importado",
 "GTE1013": "Volume total de esgoto bruto exportado para tratamento",
 "GTE1014": "Volume total de esgoto tratado",
 "GTE1015": "Volume total de esgoto bruto importado para tratamento",
 "GTE1016": "Consumo total de energia elétrica no sistema de esgotamento sanitário",
 "GTE3001": "Quantidade de reclamações de extravasamentos de esgoto",
 "OGM4201": "Investimento com recursos próprios realizado pelo Município para o serviço de abastecimento de água",
 "OGM4202": "Investimento com recursos onerosos realizado pelo Município para o serviço de abastecimento de água",
 "OGM4203": "Investimento com recursos não onerosos realizado pelo Município para o serviço de abastecimento de água",
 "OGM4204": "Investimento total realizado pelo Município para o serviço de abastecimento de água",
 "OGM4211": "Investimento realizado pelo Município destinado à outras aplicações no sistema de abastecimento de água",
 "OGM4212": "Despesas capitalizáveis realizadas pelo Município para o serviço de abastecimento de água",
 "OGM4301": "Investimento com recursos próprios realizado pelo Município para o serviço de esgotamento sanitário",
 "OGM4302": "Investimento com recursos onerosos realizado pelo Município para o serviço de esgotamento sanitário",
 "OGM4303": "Investimento com recursos não onerosos realizado pelo Município para o serviço de esgotamento sanitário",
 "OGM4304": "Investimento total realizado pelo Município para o serviço de esgotamento sanitário",
 "OGM4311": "Investimento realizado pelo Município destinado à outras aplicações no sistema de esgotamento sanitário",
 "OGM4312": "Despesas capitalizáveis realizadas pelo Município para o serviço de esgotamento sanitário"
}
