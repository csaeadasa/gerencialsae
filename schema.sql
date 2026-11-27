-- Script de criação do banco de dados (Apenas estrutura, sem dados)

CREATE TABLE IF NOT EXISTS wb_water_balances (
  id SERIAL PRIMARY KEY,
  description TEXT NOT NULL,
  responsible VARCHAR(255) NOT NULL,
  delivery_date TIMESTAMP,
  received_by VARCHAR(255),
  receipt_date TIMESTAMP,
  status VARCHAR(50) NOT NULL
);

CREATE TABLE IF NOT EXISTS wb_systems (
  id SERIAL PRIMARY KEY,
  code VARCHAR(50),
  name VARCHAR(255) NOT NULL,
  water_balance_id INTEGER REFERENCES wb_water_balances(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS wb_regions (
  id SERIAL PRIMARY KEY,
  code VARCHAR(255),
  name VARCHAR(255) NOT NULL,
  system_id INTEGER REFERENCES wb_systems(id) ON DELETE CASCADE,
  description TEXT,
  water_balance_id INTEGER REFERENCES wb_water_balances(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS wb_demands (
  id SERIAL PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  description TEXT,
  modifiers_population NUMERIC,
  modifiers_coverage NUMERIC,
  modifiers_per_capita NUMERIC,
  modifiers_losses NUMERIC,
  water_balance_id INTEGER REFERENCES wb_water_balances(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS wb_demand_entries (
  id SERIAL PRIMARY KEY,
  demand_id INTEGER REFERENCES wb_demands(id) ON DELETE CASCADE,
  region_id INTEGER REFERENCES wb_regions(id) ON DELETE CASCADE,
  year INTEGER NOT NULL,
  population NUMERIC NOT NULL,
  coverage NUMERIC NOT NULL,
  per_capita_consumption NUMERIC NOT NULL,
  losses NUMERIC NOT NULL
);

CREATE TABLE IF NOT EXISTS wb_supply_sources (
  id SERIAL PRIMARY KEY,
  code VARCHAR(255),
  system_id INTEGER REFERENCES wb_systems(id) ON DELETE CASCADE,
  name VARCHAR(255) NOT NULL,
  type VARCHAR(255) NOT NULL,
  granted_flow NUMERIC NOT NULL,
  operational_flow NUMERIC NOT NULL,
  unavailable_flow NUMERIC NOT NULL,
  unavailability_reason TEXT,
  water_balance_id INTEGER REFERENCES wb_water_balances(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS wb_operational_adjustments (
  id SERIAL PRIMARY KEY,
  system_id INTEGER REFERENCES wb_systems(id) ON DELETE CASCADE,
  type VARCHAR(100) NOT NULL,
  description TEXT NOT NULL,
  start_year INTEGER NOT NULL,
  end_year INTEGER NOT NULL,
  flow_value NUMERIC NOT NULL,
  water_balance_id INTEGER REFERENCES wb_water_balances(id) ON DELETE CASCADE,
  linked_adjustment_id INTEGER REFERENCES wb_operational_adjustments(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS wb_template_files (
  id SERIAL PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  description TEXT,
  url TEXT
);

CREATE TABLE IF NOT EXISTS wb_water_balance_maps (
  id SERIAL PRIMARY KEY,
  water_balance_id INTEGER REFERENCES wb_water_balances(id) ON DELETE CASCADE UNIQUE,
  geojson_data JSONB
);

CREATE TABLE IF NOT EXISTS wb_risk_references (
  id SERIAL PRIMARY KEY,
  iad VARCHAR(100) NOT NULL,
  risk_classification VARCHAR(255) NOT NULL,
  justification TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS pl_plans (
  id SERIAL PRIMARY KEY,
  name VARCHAR(255),
  title VARCHAR(255),
  description TEXT,
  created_at TIMESTAMP,
  created_by VARCHAR(255),
  updated_at TIMESTAMP,
  updated_by VARCHAR(255),
  is_active BOOLEAN DEFAULT FALSE
);

CREATE TABLE IF NOT EXISTS pl_tasks (
  id SERIAL PRIMARY KEY,
  title TEXT NOT NULL,
  description TEXT,
  start_date TIMESTAMP,
  end_date TIMESTAMP,
  status VARCHAR(50) NOT NULL DEFAULT 'pending',
  parent_id INTEGER REFERENCES pl_tasks(id) ON DELETE CASCADE,
  progress INTEGER DEFAULT 0,
  priority VARCHAR(50),
  category VARCHAR(100),
  assigned_to VARCHAR(255),
  created_by VARCHAR(255),
  notes TEXT,
  sei_process TEXT,
  plan_id INTEGER REFERENCES pl_plans(id) ON DELETE SET NULL,
  depends_on_task_id INTEGER REFERENCES pl_tasks(id) ON DELETE SET NULL,
  updated_at TIMESTAMP,
  updated_by VARCHAR(255),
  weight REAL DEFAULT 1.0
);

CREATE INDEX IF NOT EXISTS idx_tasks_parent_id ON pl_tasks(parent_id);
CREATE INDEX IF NOT EXISTS idx_tasks_plan_id ON pl_tasks(plan_id);
CREATE INDEX IF NOT EXISTS idx_tasks_depends_on ON pl_tasks(depends_on_task_id);


CREATE INDEX IF NOT EXISTS idx_wb_systems_wb_id ON wb_systems(water_balance_id);
CREATE INDEX IF NOT EXISTS idx_wb_regions_system_id ON wb_regions(system_id);
CREATE INDEX IF NOT EXISTS idx_wb_regions_wb_id ON wb_regions(water_balance_id);
CREATE INDEX IF NOT EXISTS idx_wb_demands_wb_id ON wb_demands(water_balance_id);
CREATE INDEX IF NOT EXISTS idx_wb_demand_entries_demand_id ON wb_demand_entries(demand_id);
CREATE INDEX IF NOT EXISTS idx_wb_demand_entries_region_id ON wb_demand_entries(region_id);
CREATE INDEX IF NOT EXISTS idx_wb_supply_sources_system_id ON wb_supply_sources(system_id);
CREATE INDEX IF NOT EXISTS idx_wb_supply_sources_wb_id ON wb_supply_sources(water_balance_id);
CREATE INDEX IF NOT EXISTS idx_wb_op_adjustments_system_id ON wb_operational_adjustments(system_id);
CREATE INDEX IF NOT EXISTS idx_wb_op_adjustments_wb_id ON wb_operational_adjustments(water_balance_id);

CREATE TABLE IF NOT EXISTS pl_areas (
  id SERIAL PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  abbreviation VARCHAR(4),
  created_at TIMESTAMP,
  created_by VARCHAR(255),
  updated_at TIMESTAMP,
  updated_by VARCHAR(255)
);

CREATE TABLE IF NOT EXISTS pl_categories (
  id SERIAL PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  created_at TIMESTAMP,
  created_by VARCHAR(255),
  updated_at TIMESTAMP,
  updated_by VARCHAR(255)
);

CREATE TABLE IF NOT EXISTS pl_category_areas (
  category_id INTEGER REFERENCES pl_categories(id) ON DELETE CASCADE,
  area_id INTEGER REFERENCES pl_areas(id) ON DELETE CASCADE,
  PRIMARY KEY (category_id, area_id)
);

CREATE TABLE IF NOT EXISTS pl_task_categories (
  task_id INTEGER REFERENCES pl_tasks(id) ON DELETE CASCADE,
  category_id INTEGER REFERENCES pl_categories(id) ON DELETE CASCADE,
  PRIMARY KEY (task_id, category_id)
);

CREATE TABLE IF NOT EXISTS au_departments (
  id SERIAL PRIMARY KEY,
  sigla VARCHAR(50) NOT NULL,
  nome VARCHAR(255) NOT NULL
);

CREATE TABLE IF NOT EXISTS au_roles (
  id VARCHAR(100) PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  description TEXT,
  permissions JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS au_users (
  id SERIAL PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  email VARCHAR(255) UNIQUE NOT NULL,
  password VARCHAR(255) NOT NULL,
  role_id VARCHAR(100) DEFAULT 'provider',
  status VARCHAR(50) DEFAULT 'active',
  
  department_id INTEGER REFERENCES au_departments(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS au_sessions (
  token_hash VARCHAR(64) PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES au_users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ NOT NULL,
  last_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_au_sessions_user_id ON au_sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_au_sessions_expires_at ON au_sessions(expires_at);

CREATE TABLE IF NOT EXISTS pl_responsibles (
  id SERIAL PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  email VARCHAR(255),
  role VARCHAR(100),
  user_id INTEGER REFERENCES au_users(id) ON DELETE SET NULL,
  created_at TIMESTAMP,
  created_by VARCHAR(255),
  updated_at TIMESTAMP,
  updated_by VARCHAR(255)
);

CREATE TABLE IF NOT EXISTS pl_responsible_areas (
  responsible_id INTEGER REFERENCES pl_responsibles(id) ON DELETE CASCADE,
  area_id INTEGER REFERENCES pl_areas(id) ON DELETE CASCADE,
  PRIMARY KEY (responsible_id, area_id)
);

CREATE TABLE IF NOT EXISTS pl_task_areas (
  task_id INTEGER REFERENCES pl_tasks(id) ON DELETE CASCADE,
  area_id INTEGER REFERENCES pl_areas(id) ON DELETE CASCADE,
  PRIMARY KEY (task_id, area_id)
);

CREATE TABLE IF NOT EXISTS pl_task_responsibles (
  task_id INTEGER REFERENCES pl_tasks(id) ON DELETE CASCADE,
  responsible_id INTEGER REFERENCES pl_responsibles(id) ON DELETE CASCADE,
  PRIMARY KEY (task_id, responsible_id)
);

CREATE TABLE IF NOT EXISTS pl_task_models (
  id SERIAL PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  created_at TIMESTAMP DEFAULT NOW(),
  created_by VARCHAR(255)
);

CREATE TABLE IF NOT EXISTS pl_model_tasks (
  id SERIAL PRIMARY KEY,
  model_id INTEGER REFERENCES pl_task_models(id) ON DELETE CASCADE,
  name VARCHAR(255) NOT NULL,
  duration_days INTEGER DEFAULT 0,
  weight REAL DEFAULT 1.0,
  sequence_order INTEGER DEFAULT 0,
  created_at TIMESTAMP DEFAULT NOW(),
  created_by VARCHAR(255)
);

CREATE TABLE IF NOT EXISTS re_resolutions (
  id SERIAL PRIMARY KEY,
  especie VARCHAR(100),
  numero INTEGER,
  ano INTEGER,
  data VARCHAR(20),
  ementa TEXT,
  situacao VARCHAR(100),
  area VARCHAR(255),
  segmento VARCHAR(255),
  tipo VARCHAR(100),
  link TEXT,
  imagem_capa TEXT
);

CREATE TABLE IF NOT EXISTS re_agendas (
  id SERIAL PRIMARY KEY,
  nome TEXT NOT NULL,
  tema VARCHAR(255) NOT NULL
);

CREATE TABLE IF NOT EXISTS re_agenda_tasks (
  id SERIAL PRIMARY KEY,
  agenda_id INTEGER REFERENCES re_agendas(id) ON DELETE CASCADE,
  task_id INTEGER REFERENCES pl_tasks(id) ON DELETE CASCADE,
  status VARCHAR(100) DEFAULT 'Não Concluída',
  entrega TEXT,
  entrega_link TEXT
);

CREATE TABLE IF NOT EXISTS pu_publications (
  id SERIAL PRIMARY KEY,
  titulo_assunto TEXT,
  descricao TEXT,
  tipo_documento VARCHAR(255),
  responsavel_autor VARCHAR(255),
  data_publicacao VARCHAR(50),
  link_acesso TEXT,
  observacoes TEXT,
  imagem_capa TEXT
);

CREATE INDEX IF NOT EXISTS idx_task_areas_area_id ON pl_task_areas(area_id);
CREATE INDEX IF NOT EXISTS idx_task_categories_category_id ON pl_task_categories(category_id);
CREATE INDEX IF NOT EXISTS idx_task_responsibles_responsible_id ON pl_task_responsibles(responsible_id);
CREATE INDEX IF NOT EXISTS idx_model_tasks_model_id ON pl_model_tasks(model_id);

-- Tomada de Subsídios (Module: regulação - Prefix: reg_)
CREATE TABLE IF NOT EXISTS reg_tomadas (
  id VARCHAR(255) PRIMARY KEY,
  numero VARCHAR(255) NOT NULL,
  title TEXT NOT NULL,
  objeto TEXT NOT NULL,
  dataInicio TIMESTAMP NOT NULL,
  dataFim TIMESTAMP NOT NULL,
  createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS reg_tomada_anexos (
  id VARCHAR(255) PRIMARY KEY,
  tomada_id VARCHAR(255) REFERENCES reg_tomadas(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  url TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS reg_tomada_articles (
  id VARCHAR(255) PRIMARY KEY,
  tomada_id VARCHAR(255) REFERENCES reg_tomadas(id) ON DELETE CASCADE,
  order_index INTEGER NOT NULL,
  original_text TEXT NOT NULL,
  proposed_text TEXT
);

CREATE TABLE IF NOT EXISTS reg_tomada_contributions (
  id VARCHAR(255) PRIMARY KEY,
  article_id VARCHAR(255) REFERENCES reg_tomada_articles(id) ON DELETE CASCADE,
  author_name VARCHAR(255) NOT NULL,
  proposed_text TEXT NOT NULL,
  justification TEXT NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Entidades persistentes do módulo Mapas.
CREATE TABLE IF NOT EXISTS fisc_map_fiscalizacoes (
  id BIGSERIAL PRIMARY KEY,
  task_id INTEGER REFERENCES pl_tasks(id) ON DELETE CASCADE,
  external_id TEXT,
  processo_sei TEXT,
  ano INTEGER,
  objetivo TEXT,
  regiao TEXT,
  situacao TEXT,
  tipo_documento TEXT,
  destinatario TEXT,
  modalidade TEXT,
  programada TEXT,
  sei_documento TEXT,
  data_documento DATE,
  constatacoes NUMERIC,
  nao_conformes NUMERIC,
  recomendacoes NUMERIC,
  determinacoes NUMERIC,
  tn NUMERIC,
  ai NUMERIC,
  tac NUMERIC,
  conformidade NUMERIC,
  latitude NUMERIC,
  longitude NUMERIC,
  coordenada_origem TEXT,
  data JSONB NOT NULL DEFAULT '{}'::jsonb,
  imported_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_fisc_map_fiscalizacoes_external_id ON fisc_map_fiscalizacoes(external_id);
CREATE INDEX IF NOT EXISTS idx_fisc_map_fiscalizacoes_task_id ON fisc_map_fiscalizacoes(task_id);

CREATE TABLE IF NOT EXISTS fisc_map_obras (
  id BIGSERIAL PRIMARY KEY,
  external_id TEXT,
  item TEXT,
  sistema TEXT,
  tipo TEXT,
  programa TEXT,
  acao TEXT,
  local TEXT,
  numero_contrato TEXT,
  objeto_contrato TEXT,
  valor_total NUMERIC,
  situacao TEXT,
  fornecedor TEXT,
  processo_sei TEXT,
  tipo_recurso TEXT,
  fonte_recurso TEXT,
  execucao_inicio DATE,
  execucao_termino DATE,
  executado_2025 NUMERIC,
  execucao_financeira NUMERIC,
  execucao_fisica NUMERIC,
  latitude NUMERIC,
  longitude NUMERIC,
  data JSONB NOT NULL DEFAULT '{}'::jsonb,
  imported_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_fisc_map_obras_external_id ON fisc_map_obras(external_id);

CREATE TABLE IF NOT EXISTS fisc_map_acoes_importadas (
  id BIGSERIAL PRIMARY KEY,
  external_id TEXT,
  processo_sei TEXT,
  ano INTEGER,
  objetivo TEXT,
  regiao TEXT,
  situacao TEXT,
  tipo_documento TEXT,
  destinatario TEXT,
  modalidade TEXT,
  programada TEXT,
  sei_documento TEXT,
  data_documento DATE,
  constatacoes NUMERIC,
  nao_conformes NUMERIC,
  recomendacoes_solicitacoes NUMERIC,
  tn NUMERIC,
  ai NUMERIC,
  tac NUMERIC,
  latitude NUMERIC,
  longitude NUMERIC,
  local_ra TEXT,
  local_tipo TEXT,
  local_motivo TEXT,
  data JSONB NOT NULL DEFAULT '{}'::jsonb,
  imported_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS fisc_map_locais_importados (
  id BIGSERIAL PRIMARY KEY,
  external_id TEXT,
  data JSONB NOT NULL DEFAULT '{}'::jsonb,
  imported_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_fisc_map_acoes_external_id ON fisc_map_acoes_importadas(external_id);
CREATE INDEX IF NOT EXISTS idx_fisc_map_locais_external_id ON fisc_map_locais_importados(external_id);

ALTER TABLE fisc_map_obras
  ADD COLUMN IF NOT EXISTS item TEXT, ADD COLUMN IF NOT EXISTS sistema TEXT, ADD COLUMN IF NOT EXISTS tipo TEXT, ADD COLUMN IF NOT EXISTS programa TEXT, ADD COLUMN IF NOT EXISTS acao TEXT, ADD COLUMN IF NOT EXISTS local TEXT, ADD COLUMN IF NOT EXISTS numero_contrato TEXT, ADD COLUMN IF NOT EXISTS objeto_contrato TEXT, ADD COLUMN IF NOT EXISTS valor_total NUMERIC, ADD COLUMN IF NOT EXISTS situacao TEXT, ADD COLUMN IF NOT EXISTS fornecedor TEXT, ADD COLUMN IF NOT EXISTS processo_sei TEXT, ADD COLUMN IF NOT EXISTS tipo_recurso TEXT, ADD COLUMN IF NOT EXISTS fonte_recurso TEXT, ADD COLUMN IF NOT EXISTS execucao_inicio DATE, ADD COLUMN IF NOT EXISTS execucao_termino DATE, ADD COLUMN IF NOT EXISTS executado_2025 NUMERIC, ADD COLUMN IF NOT EXISTS execucao_financeira NUMERIC, ADD COLUMN IF NOT EXISTS execucao_fisica NUMERIC, ADD COLUMN IF NOT EXISTS latitude NUMERIC, ADD COLUMN IF NOT EXISTS longitude NUMERIC;
ALTER TABLE fisc_map_acoes_importadas
  ADD COLUMN IF NOT EXISTS processo_sei TEXT, ADD COLUMN IF NOT EXISTS ano INTEGER, ADD COLUMN IF NOT EXISTS objetivo TEXT, ADD COLUMN IF NOT EXISTS regiao TEXT, ADD COLUMN IF NOT EXISTS situacao TEXT, ADD COLUMN IF NOT EXISTS tipo_documento TEXT, ADD COLUMN IF NOT EXISTS destinatario TEXT, ADD COLUMN IF NOT EXISTS modalidade TEXT, ADD COLUMN IF NOT EXISTS programada TEXT, ADD COLUMN IF NOT EXISTS sei_documento TEXT, ADD COLUMN IF NOT EXISTS data_documento DATE, ADD COLUMN IF NOT EXISTS constatacoes NUMERIC, ADD COLUMN IF NOT EXISTS nao_conformes NUMERIC, ADD COLUMN IF NOT EXISTS recomendacoes_solicitacoes NUMERIC, ADD COLUMN IF NOT EXISTS tn NUMERIC, ADD COLUMN IF NOT EXISTS ai NUMERIC, ADD COLUMN IF NOT EXISTS tac NUMERIC, ADD COLUMN IF NOT EXISTS latitude NUMERIC, ADD COLUMN IF NOT EXISTS longitude NUMERIC, ADD COLUMN IF NOT EXISTS local_ra TEXT, ADD COLUMN IF NOT EXISTS local_tipo TEXT, ADD COLUMN IF NOT EXISTS local_motivo TEXT;

CREATE TABLE IF NOT EXISTS fisc_map_rvf_relatorios (
  id BIGSERIAL PRIMARY KEY,
  titulo TEXT NOT NULL,
  ano INTEGER,
  mes TEXT,
  url_original TEXT NOT NULL,
  url_final TEXT,
  dominio TEXT,
  status TEXT NOT NULL DEFAULT 'pendente',
  erro_verificacao TEXT,
  imported_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (ano, titulo, url_original)
);
ALTER TABLE fisc_map_rvf_relatorios ALTER COLUMN mes TYPE TEXT USING mes::text;

CREATE TABLE IF NOT EXISTS fisc_map_camadas (
  id BIGSERIAL PRIMARY KEY,
  nome TEXT NOT NULL UNIQUE,
  geojson JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS fisc_map_auditoria (
  id BIGSERIAL PRIMARY KEY,
  acao TEXT NOT NULL,
  entidade TEXT NOT NULL,
  entidade_id TEXT,
  origem TEXT NOT NULL DEFAULT 'mapas',
  antes JSONB,
  depois JSONB,
  autor TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_fisc_map_auditoria_created_at ON fisc_map_auditoria(created_at DESC);


-- ===========================================================================
-- Módulo Acertar (Fiscalização > Metodologia Acertar) — schema dedicado "acertar"
-- Referência: as instruções abaixo são aplicadas automaticamente por server/acertar/migrations.ts
-- quando o servidor sobe (ou com `npm run acertar:migrate`) e registradas em acertar._migrations.
-- ===========================================================================
CREATE SCHEMA IF NOT EXISTS acertar;

CREATE TABLE IF NOT EXISTS acertar._migrations (
  name TEXT PRIMARY KEY,
  applied_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ----- 001_init.sql -----
-- ---------- Usuários (espelho dos usuários do Gerencial SAE que usam o módulo) ----------
CREATE TABLE IF NOT EXISTS acertar.usuario (
  id          SERIAL PRIMARY KEY,
  login       TEXT NOT NULL UNIQUE,
  nome        TEXT NOT NULL,
  senha_hash  TEXT NOT NULL,
  perfil      TEXT NOT NULL DEFAULT 'AUDITOR'
                CHECK (perfil IN ('ADMIN','AUDITOR','PRESTADORA','VISUALIZADOR')),
  ativo       BOOLEAN NOT NULL DEFAULT TRUE,
  criado_em   TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ---------- Domínios de referência ----------
CREATE TABLE IF NOT EXISTS acertar.agencia_reguladora (
  id     SERIAL PRIMARY KEY,
  sigla  TEXT NOT NULL,
  nome   TEXT NOT NULL,
  uf     CHAR(2) NOT NULL,
  UNIQUE (sigla, uf)
);

CREATE TABLE IF NOT EXISTS acertar.municipio (
  id    SERIAL PRIMARY KEY,
  nome  TEXT NOT NULL,
  uf    CHAR(2) NOT NULL,
  UNIQUE (nome, uf)
);

CREATE TABLE IF NOT EXISTS acertar.prestadora (
  id     SERIAL PRIMARY KEY,
  sigla  TEXT NOT NULL UNIQUE,
  nome   TEXT NOT NULL
);

-- Indicadores (AG001, FN002, ...)
CREATE TABLE IF NOT EXISTS acertar.indicador (
  id         SERIAL PRIMARY KEY,
  sigla      TEXT NOT NULL UNIQUE,
  descricao  TEXT NOT NULL,
  grupo      TEXT  -- ex.: 'Água', 'Financeiro'
);

-- Processos (usados no radar e no autodiagnóstico)
CREATE TABLE IF NOT EXISTS acertar.processo (
  id    SERIAL PRIMARY KEY,
  nome  TEXT NOT NULL UNIQUE
);

-- ---------- Auditoria ----------
CREATE TABLE IF NOT EXISTS acertar.auditoria (
  id            SERIAL PRIMARY KEY,
  agencia_id    INTEGER NOT NULL REFERENCES acertar.agencia_reguladora(id),
  municipio_id  INTEGER NOT NULL REFERENCES acertar.municipio(id),
  prestadora_id INTEGER NOT NULL REFERENCES acertar.prestadora(id),
  ano           INTEGER NOT NULL,
  status        TEXT NOT NULL DEFAULT 'Em execução'
                  CHECK (status IN ('Em execução','Concluída','Cancelada')),
  iniciada_em   DATE NOT NULL DEFAULT CURRENT_DATE,
  criado_em     TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (agencia_id, municipio_id, prestadora_id, ano)
);

-- Avaliação de Confiança e Exatidão (AC + AE) por indicador
CREATE TABLE IF NOT EXISTS acertar.avaliacao (
  id                  SERIAL PRIMARY KEY,
  auditoria_id        INTEGER NOT NULL REFERENCES acertar.auditoria(id) ON DELETE CASCADE,
  indicador_id        INTEGER NOT NULL REFERENCES acertar.indicador(id),
  percentual_confianca NUMERIC(5,2),
  ac                  SMALLINT,   -- avaliação de confiança (0-3)
  ae                  SMALLINT,   -- avaliação de exatidão (0-3)
  nota_final          SMALLINT,   -- nota de certificação (ex.: 0-7)
  UNIQUE (auditoria_id, indicador_id)
);

-- Solicitação de Informações (Atributos - CT's)
CREATE TABLE IF NOT EXISTS acertar.solicitacao_informacao (
  id           SERIAL PRIMARY KEY,
  auditoria_id INTEGER NOT NULL REFERENCES acertar.auditoria(id) ON DELETE CASCADE,
  processo_id  INTEGER REFERENCES acertar.processo(id),
  ct           TEXT NOT NULL,
  solicitacao  TEXT NOT NULL,
  inexistente  BOOLEAN NOT NULL DEFAULT FALSE,
  observacao   TEXT,
  status       TEXT NOT NULL DEFAULT 'Pendente'
                 CHECK (status IN ('Dados entregues','Pendente','Não entregue')),
  atualizado_em TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (auditoria_id, ct)
);

-- Evidências Substantivas (Testes Substantivos - TS)
CREATE TABLE IF NOT EXISTS acertar.evidencia_substantiva (
  id           SERIAL PRIMARY KEY,
  auditoria_id INTEGER NOT NULL REFERENCES acertar.auditoria(id) ON DELETE CASCADE,
  indicador_id INTEGER REFERENCES acertar.indicador(id),
  ts           TEXT NOT NULL,
  evidencia    TEXT NOT NULL,
  observacao   TEXT,
  inexistente  BOOLEAN NOT NULL DEFAULT FALSE,
  status       TEXT NOT NULL DEFAULT 'Pendente'
                 CHECK (status IN ('Dados entregues','Pendente','Não entregue')),
  atualizado_em TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (auditoria_id, ts)
);

-- Autodiagnóstico (quantidade por processo)
CREATE TABLE IF NOT EXISTS acertar.autodiagnostico (
  id           SERIAL PRIMARY KEY,
  auditoria_id INTEGER NOT NULL REFERENCES acertar.auditoria(id) ON DELETE CASCADE,
  processo_id  INTEGER NOT NULL REFERENCES acertar.processo(id),
  quantidade   INTEGER NOT NULL DEFAULT 0,
  UNIQUE (auditoria_id, processo_id)
);

-- ---------- Anexos (upload manual de arquivos) ----------
-- Polimórfico: liga um arquivo a uma solicitação, evidência ou auditoria.
CREATE TABLE IF NOT EXISTS acertar.anexo (
  id            SERIAL PRIMARY KEY,
  entidade_tipo TEXT NOT NULL
                  CHECK (entidade_tipo IN ('solicitacao','evidencia','auditoria')),
  entidade_id   INTEGER NOT NULL,
  nome_original TEXT NOT NULL,
  nome_arquivo  TEXT NOT NULL,        -- identificador do arquivo na URL de download
  mime_type     TEXT,
  tamanho_bytes BIGINT,
  enviado_por   INTEGER REFERENCES acertar.usuario(id),
  enviado_em    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_anexo_entidade
  ON acertar.anexo (entidade_tipo, entidade_id);
CREATE INDEX IF NOT EXISTS idx_avaliacao_auditoria
  ON acertar.avaliacao (auditoria_id);
CREATE INDEX IF NOT EXISTS idx_solicitacao_auditoria
  ON acertar.solicitacao_informacao (auditoria_id);
CREATE INDEX IF NOT EXISTS idx_evidencia_auditoria
  ON acertar.evidencia_substantiva (auditoria_id);

-- ----- 002_anexo_conteudo.sql -----
ALTER TABLE acertar.anexo ADD COLUMN IF NOT EXISTS conteudo BYTEA;

-- ----- 003_acervo.sql -----
-- Um registro por CONTEÚDO único: cópias do mesmo arquivo (mesmos bytes, ou mesma planilha/texto
-- salvos de novo) viram origens do mesmo documento — nunca um documento duplicado.
CREATE TABLE IF NOT EXISTS acertar.documento (
  id             SERIAL PRIMARY KEY,
  hash_conteudo  TEXT NOT NULL UNIQUE,   -- sha256 do conteúdo lógico (células / texto / bytes)
  sha256         TEXT NOT NULL,          -- sha256 dos bytes do arquivo guardado
  nome           TEXT NOT NULL,
  extensao       TEXT NOT NULL,
  mime_type      TEXT NOT NULL,
  categoria      TEXT NOT NULL,
  processo_id    INTEGER REFERENCES acertar.processo(id) ON DELETE SET NULL,
  anos           INTEGER[] NOT NULL DEFAULT '{}',
  mes            SMALLINT CHECK (mes BETWEEN 1 AND 12),
  indicadores    TEXT[] NOT NULL DEFAULT '{}',
  paginas        INTEGER,                -- PDFs
  tamanho_bytes  BIGINT NOT NULL,        -- tamanho original
  compressao     TEXT CHECK (compressao IN ('gzip')),
  conteudo       BYTEA NOT NULL,         -- bytes (gzip quando compensa)
  texto          TEXT,                   -- texto extraído (PDFs), para busca
  importado_em   TIMESTAMPTZ NOT NULL DEFAULT now()
);
-- já comprimido no import: sem recompressão do TOAST e leitura parcial (substring) eficiente
ALTER TABLE acertar.documento ALTER COLUMN conteudo SET STORAGE EXTERNAL;

-- Onde cada cópia foi encontrada (um registro por arquivo das pastas, inclusive dentro de .zip).
CREATE TABLE IF NOT EXISTS acertar.documento_origem (
  id            SERIAL PRIMARY KEY,
  documento_id  INTEGER NOT NULL REFERENCES acertar.documento(id) ON DELETE CASCADE,
  pasta         TEXT NOT NULL,            -- Pagina01 … Pagina06
  caminho       TEXT NOT NULL UNIQUE,     -- relativo à pasta importada; dentro de zip: "x.zip/arquivo"
  zip           TEXT,                     -- nome do .zip quando a cópia veio de dentro de um
  sha256        TEXT NOT NULL,
  tamanho_bytes BIGINT NOT NULL
);

CREATE TABLE IF NOT EXISTS acertar.planilha_aba (
  id            SERIAL PRIMARY KEY,
  documento_id  INTEGER NOT NULL REFERENCES acertar.documento(id) ON DELETE CASCADE,
  ordem         SMALLINT NOT NULL,
  nome          TEXT NOT NULL,
  linhas        INTEGER NOT NULL,         -- linhas não vazias
  colunas       INTEGER NOT NULL,
  UNIQUE (documento_id, ordem)
);

-- Linhas em blocos de 200 (TOAST comprime o bloco; a tela pagina por bloco).
-- linhas = [[n, [células…]], …] com n = nº da linha na planilha (1 = primeira); linhas vazias omitidas.
CREATE TABLE IF NOT EXISTS acertar.planilha_bloco (
  aba_id  INTEGER NOT NULL REFERENCES acertar.planilha_aba(id) ON DELETE CASCADE,
  bloco   INTEGER NOT NULL,
  linhas  JSONB NOT NULL,
  PRIMARY KEY (aba_id, bloco)
);

-- Séries (metadados) e valores extraídos das planilhas.
CREATE TABLE IF NOT EXISTS acertar.serie (
  codigo     TEXT PRIMARY KEY,           -- ex.: AG002, FAT_AGUA_VALOR
  nome       TEXT NOT NULL,
  grupo      TEXT NOT NULL,              -- Água, Esgoto, Faturamento, Financeiro, População
  unidade    TEXT NOT NULL,
  agregacao  TEXT NOT NULL CHECK (agregacao IN ('soma','ultimo')), -- como os meses viram o ano
  ordem      SMALLINT NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS acertar.serie_valor (
  id            SERIAL PRIMARY KEY,
  codigo        TEXT NOT NULL REFERENCES acertar.serie(codigo) ON DELETE CASCADE,
  dimensao      TEXT NOT NULL DEFAULT '', -- '' = total; senão ETE, categoria, RA…
  ano           SMALLINT NOT NULL,
  mes           SMALLINT NOT NULL DEFAULT 0 CHECK (mes BETWEEN 0 AND 12), -- 0 = valor anual
  valor         NUMERIC NOT NULL,
  documento_id  INTEGER REFERENCES acertar.documento(id) ON DELETE SET NULL,
  UNIQUE (codigo, dimensao, ano, mes)
);

CREATE INDEX IF NOT EXISTS idx_documento_origem_doc ON acertar.documento_origem (documento_id);
CREATE INDEX IF NOT EXISTS idx_planilha_aba_doc ON acertar.planilha_aba (documento_id);
CREATE INDEX IF NOT EXISTS idx_serie_valor_ano ON acertar.serie_valor (ano);

-- ----- 004_controles.sql -----
-- ---------- status "Não se aplica" (além do "Inexistente?") ----------
ALTER TABLE acertar.solicitacao_informacao
  DROP CONSTRAINT IF EXISTS solicitacao_informacao_status_check,
  ADD CONSTRAINT solicitacao_informacao_status_check
    CHECK (status IN ('Dados entregues','Pendente','Não entregue','Não se aplica'));
ALTER TABLE acertar.evidencia_substantiva
  DROP CONSTRAINT IF EXISTS evidencia_substantiva_status_check,
  ADD CONSTRAINT evidencia_substantiva_status_check
    CHECK (status IN ('Dados entregues','Pendente','Não entregue','Não se aplica'));

-- ---------- um CT pode ter várias solicitações ----------
-- ordem = posição da solicitação dentro do CT (1, 2, 3…), na ordem em que o auditor as fez.
ALTER TABLE acertar.solicitacao_informacao ADD COLUMN IF NOT EXISTS ordem SMALLINT NOT NULL DEFAULT 1;
ALTER TABLE acertar.solicitacao_informacao
  DROP CONSTRAINT IF EXISTS solicitacao_informacao_auditoria_id_ct_key,
  DROP CONSTRAINT IF EXISTS solicitacao_informacao_ct_ordem_key,
  ADD CONSTRAINT solicitacao_informacao_ct_ordem_key UNIQUE (auditoria_id, ct, ordem);

-- ---------- catálogo dos testes de controle (metodologia, igual em todas as auditorias) ----------
CREATE TABLE IF NOT EXISTS acertar.controle_teste (
  id               SERIAL PRIMARY KEY,
  ct               TEXT NOT NULL UNIQUE,
  tipo             TEXT CHECK (tipo IN ('TOTAL','PARCIAL')),
  objetivo         TEXT,                          -- ex.: 'Ocorrência / Integridade'
  processo_id      INTEGER REFERENCES acertar.processo(id) ON DELETE SET NULL,
  dados_vinculados TEXT[] NOT NULL DEFAULT '{}',  -- siglas dos indicadores (AG002, FN001…)
  fatores_risco    TEXT[] NOT NULL DEFAULT '{}'   -- ex.: 'F1 - Ausência de políticas…'
);

-- ---------- atributos avaliados em cada CT (por auditoria) ----------
CREATE TABLE IF NOT EXISTS acertar.atributo_ct (
  id            SERIAL PRIMARY KEY,
  auditoria_id  INTEGER NOT NULL REFERENCES acertar.auditoria(id) ON DELETE CASCADE,
  processo_id   INTEGER REFERENCES acertar.processo(id) ON DELETE SET NULL,
  ct            TEXT NOT NULL,
  numero        SMALLINT NOT NULL,               -- "Atributo 1", "Atributo 2"…
  descricao     TEXT NOT NULL,
  status        TEXT NOT NULL
                  CHECK (status IN ('Atendido','Parcialmente Atendido','Não Atendido','Não se aplica')),
  atualizado_em TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (auditoria_id, ct, numero)
);

CREATE INDEX IF NOT EXISTS idx_atributo_ct_auditoria ON acertar.atributo_ct (auditoria_id);

-- ----- 005_metodologia.sql -----
-- ---------- parâmetros da metodologia em cada auditoria ----------
ALTER TABLE acertar.auditoria
  ADD COLUMN IF NOT EXISTS metodologia           TEXT NOT NULL DEFAULT 'SNIS',
  ADD COLUMN IF NOT EXISTS exatidao_alto_max     NUMERIC(5,2) NOT NULL DEFAULT 2,
  ADD COLUMN IF NOT EXISTS exatidao_medio_max    NUMERIC(5,2) NOT NULL DEFAULT 5,
  ADD COLUMN IF NOT EXISTS df_auditadas          BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS parecer_com_ressalvas BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS usa_auditoria_interna BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS equipe                JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS relatorio_em          DATE,
  ADD COLUMN IF NOT EXISTS observacoes           TEXT;
ALTER TABLE acertar.auditoria
  DROP CONSTRAINT IF EXISTS auditoria_metodologia_check,
  ADD CONSTRAINT auditoria_metodologia_check CHECK (metodologia IN ('SNIS', 'TRANSICAO_SINISA')),
  DROP CONSTRAINT IF EXISTS auditoria_faixas_exatidao_check,
  ADD CONSTRAINT auditoria_faixas_exatidao_check
    CHECK (exatidao_alto_max > 0 AND exatidao_medio_max > exatidao_alto_max AND exatidao_medio_max <= 10);
-- anos de referência 2023 a 2025: metodologia de transição SNIS → SINISA (Nota Informativa SNSA nº 1/2025)
UPDATE acertar.auditoria SET metodologia = 'TRANSICAO_SINISA' WHERE ano BETWEEN 2023 AND 2025;

-- ---------- catálogo dos CTs: elegibilidade ao parecer do auditor independente ----------
ALTER TABLE acertar.controle_teste
  ADD COLUMN IF NOT EXISTS auditor_independente BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS atividade            TEXT,
  ADD COLUMN IF NOT EXISTS criterios            JSONB,
  ADD COLUMN IF NOT EXISTS atributos            JSONB;
UPDATE acertar.controle_teste SET auditor_independente = ct IN ('CT001', 'CT002', 'CT003', 'CT004', 'CT005', 'CT006', 'CT007', 'CT008', 'CT011', 'CT012', 'CT013', 'CT014', 'CT015', 'CT016', 'CT017', 'CT018', 'CT019', 'CT020', 'CT021', 'CT022', 'CT023', 'CT024', 'CT025', 'CT026', 'CT027', 'CT028', 'CT029', 'CT030', 'CT031', 'CT032', 'CT033', 'CT034', 'CT036', 'CT037', 'CT038', 'CT039', 'CT040', 'CT041', 'CT042', 'CT043', 'CT044', 'CT045', 'CT046', 'CT047', 'CT048', 'CT049', 'CT050', 'CT051', 'CT052', 'CT053', 'CT054', 'CT055', 'CT056', 'CT057', 'CT058', 'CT059', 'CT060', 'CT061', 'CT062', 'CT063', 'CT064', 'CT065', 'CT066', 'CT067', 'CT068', 'CT069', 'CT070', 'CT071', 'CT075', 'CT076');

-- ---------- Etapa 3: classificação de cada controle na auditoria (papel de trabalho) ----------
-- nivel NULL = vale o resultado dos atributos (todos atendidos → IM, nenhum → NI, misto → PI).
CREATE TABLE IF NOT EXISTS acertar.controle_classificacao (
  id                  SERIAL PRIMARY KEY,
  auditoria_id        INTEGER NOT NULL REFERENCES acertar.auditoria(id) ON DELETE CASCADE,
  ct                  TEXT NOT NULL,
  nivel               TEXT CHECK (nivel IN ('IM', 'PI', 'NI', 'NA')),
  fonte               TEXT NOT NULL DEFAULT 'TESTE'
                        CHECK (fonte IN ('TESTE', 'AUDITOR_INDEPENDENTE', 'AUDITORIA_INTERNA', 'CONGELADO')),
  origem_auditoria_id INTEGER REFERENCES acertar.auditoria(id) ON DELETE SET NULL,
  periodicidade       TEXT,
  populacao           INTEGER CHECK (populacao >= 0),
  amostra             INTEGER CHECK (amostra >= 0),
  segunda_amostra     BOOLEAN NOT NULL DEFAULT FALSE,
  desvios             INTEGER CHECK (desvios >= 0),
  procedimentos       TEXT,
  conclusao           TEXT,
  atualizado_em       TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (auditoria_id, ct)
);

-- ---------- Etapa 4: testes substantivos de exatidão (na ordem do fluxo de execução) ----------
CREATE TABLE IF NOT EXISTS acertar.teste_exatidao (
  id               SERIAL PRIMARY KEY,
  auditoria_id     INTEGER NOT NULL REFERENCES acertar.auditoria(id) ON DELETE CASCADE,
  indicador_id     INTEGER NOT NULL REFERENCES acertar.indicador(id),
  ordem            SMALLINT NOT NULL DEFAULT 1,
  ts               TEXT,
  procedimento     TEXT,
  executado        BOOLEAN NOT NULL DEFAULT TRUE,  -- FALSE = não foi possível executar (falta de dados)
  valor_declarado  NUMERIC,
  valor_apurado    NUMERIC,
  desvio_informado NUMERIC(9,4) CHECK (desvio_informado >= 0),  -- % apurado direto (ex.: amostra)
  benchmark        TEXT,
  benchmark_valor  NUMERIC CHECK (benchmark_valor > 0),
  populacao        NUMERIC CHECK (populacao >= 0),
  amostra          INTEGER CHECK (amostra >= 0),
  segunda_amostra  BOOLEAN NOT NULL DEFAULT FALSE,
  observacao       TEXT,
  atualizado_em    TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_teste_exatidao_auditoria ON acertar.teste_exatidao (auditoria_id, indicador_id, ordem);

-- ---------- Etapa 5: valores informados x calculados ----------
ALTER TABLE acertar.avaliacao
  ADD COLUMN IF NOT EXISTS percentual_informado NUMERIC(5,2) CHECK (percentual_informado BETWEEN 0 AND 100),
  ADD COLUMN IF NOT EXISTS ac_informado         SMALLINT CHECK (ac_informado BETWEEN 1 AND 3),
  ADD COLUMN IF NOT EXISTS ae_informado         SMALLINT CHECK (ae_informado BETWEEN 1 AND 3),
  ADD COLUMN IF NOT EXISTS desvio               NUMERIC(9,4),
  ADD COLUMN IF NOT EXISTS situacao_confianca   TEXT,
  ADD COLUMN IF NOT EXISTS situacao_exatidao    TEXT,
  ADD COLUMN IF NOT EXISTS controles_total      SMALLINT,
  ADD COLUMN IF NOT EXISTS controles_avaliados  SMALLINT,
  ADD COLUMN IF NOT EXISTS controles_pendentes  SMALLINT,
  ADD COLUMN IF NOT EXISTS controles_na         SMALLINT,
  ADD COLUMN IF NOT EXISTS recalculado_em       TIMESTAMPTZ;
UPDATE acertar.avaliacao
   SET percentual_informado = percentual_confianca,
       ac_informado = CASE WHEN ac BETWEEN 1 AND 3 THEN ac END,
       ae_informado = CASE WHEN ae BETWEEN 1 AND 3 THEN ae END
 WHERE recalculado_em IS NULL;

-- ----- 006_catalogo_guia_2023.sql -----
ALTER TABLE acertar.controle_teste
  ADD COLUMN IF NOT EXISTS versao      TEXT NOT NULL DEFAULT 'ANTERIOR',
  ADD COLUMN IF NOT EXISTS subprocesso TEXT;
ALTER TABLE acertar.controle_teste
  DROP CONSTRAINT IF EXISTS controle_teste_ct_key,
  DROP CONSTRAINT IF EXISTS controle_teste_versao_ct_key,
  ADD CONSTRAINT controle_teste_versao_ct_key UNIQUE (versao, ct),
  DROP CONSTRAINT IF EXISTS controle_teste_versao_check,
  ADD CONSTRAINT controle_teste_versao_check CHECK (versao IN ('ANTERIOR', '2023'));

ALTER TABLE acertar.auditoria ADD COLUMN IF NOT EXISTS versao_guia TEXT NOT NULL DEFAULT '2023';
ALTER TABLE acertar.auditoria
  DROP CONSTRAINT IF EXISTS auditoria_versao_guia_check,
  ADD CONSTRAINT auditoria_versao_guia_check CHECK (versao_guia IN ('ANTERIOR', '2023'));
-- atributos só entram por importação da plataforma Acertar, que usa a numeração anterior
UPDATE acertar.auditoria a SET versao_guia = 'ANTERIOR'
 WHERE EXISTS (SELECT 1 FROM acertar.atributo_ct x WHERE x.auditoria_id = a.id);

-- informações do SINISA: códigos do SNIS equivalentes (De-Para oficial), cujos controles valem para elas
ALTER TABLE acertar.indicador
  ADD COLUMN IF NOT EXISTS equivalentes TEXT[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS observacao   TEXT;

-- testes substantivos do Guia (Anexo IX), sugeridos ao registrar a exatidão
CREATE TABLE IF NOT EXISTS acertar.teste_substantivo (
  id          SERIAL PRIMARY KEY,
  versao      TEXT NOT NULL,
  ts          TEXT NOT NULL,
  informacoes TEXT[] NOT NULL DEFAULT '{}',
  grupo       TEXT,
  descricao   TEXT,
  confianca   TEXT,
  condicao    TEXT,
  UNIQUE (versao, ts)
);
-- Em seguida a migration carrega (upsert) o catálogo do Guia de out/2023 — 119 CTs, 140 testes substantivos,
-- informações da Tabela 1 e informações do SINISA com os equivalentes do De-Para oficial — de
-- server/acertar/catalogo/guia-2023.ts, e recalcula a certificação de todas as auditorias.
