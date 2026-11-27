// Migrations do módulo Acertar — criam o schema dedicado e todas as tabelas.
//
// São aplicadas automaticamente na subida do servidor (runAcertarMigrations) e também por
// `npm run acertar:migrate`. Idempotentes e registradas em <schema>._migrations: um banco que já
// tenha o schema do projeto Acertar original (mesmos nomes de migration) não sofre nenhuma alteração.
import type { PoolClient } from "pg";
import { ACERTAR_SCHEMA, acertarDbConfigured, getAcertarPool } from "./db.js";
import { recalcularTodas } from "./lib/recalculo.js";
import { CTS_AUDITOR_INDEPENDENTE, ctsAuditorIndependente } from "../../src/modules/acertar/lib/metodologia.js";
import {
  CONTROLES_GUIA_2023, DE_PARA_SINISA, INFORMACOES_SINISA, INFORMACOES_SNIS, TESTES_SUBSTANTIVOS_GUIA_2023,
} from "./catalogo/guia-2023.js";

interface Migration {
  /** Mesmo nome dos arquivos .sql do projeto Acertar original (chave em _migrations). */
  name: string;
  sql: (s: string) => string;
  /** Passo em código executado logo após o SQL, na mesma transação (ex.: recalcular as avaliações). */
  depois?: (client: PoolClient) => Promise<void>;
}

const listaSql = (itens: readonly string[]) => itens.map((x) => `'${x.replace(/'/g, "''")}'`).join(", ");

export const MIGRATIONS: Migration[] = [
  {
    // estrutura base da plataforma Acertar
    name: "001_init.sql",
    sql: (s) => `
      -- ---------- Usuários (espelho dos usuários do Gerencial SAE que usam o módulo) ----------
      CREATE TABLE IF NOT EXISTS ${s}.usuario (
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
      CREATE TABLE IF NOT EXISTS ${s}.agencia_reguladora (
        id     SERIAL PRIMARY KEY,
        sigla  TEXT NOT NULL,
        nome   TEXT NOT NULL,
        uf     CHAR(2) NOT NULL,
        UNIQUE (sigla, uf)
      );

      CREATE TABLE IF NOT EXISTS ${s}.municipio (
        id    SERIAL PRIMARY KEY,
        nome  TEXT NOT NULL,
        uf    CHAR(2) NOT NULL,
        UNIQUE (nome, uf)
      );

      CREATE TABLE IF NOT EXISTS ${s}.prestadora (
        id     SERIAL PRIMARY KEY,
        sigla  TEXT NOT NULL UNIQUE,
        nome   TEXT NOT NULL
      );

      -- Indicadores (AG001, FN002, ...)
      CREATE TABLE IF NOT EXISTS ${s}.indicador (
        id         SERIAL PRIMARY KEY,
        sigla      TEXT NOT NULL UNIQUE,
        descricao  TEXT NOT NULL,
        grupo      TEXT  -- ex.: 'Água', 'Financeiro'
      );

      -- Processos (usados no radar e no autodiagnóstico)
      CREATE TABLE IF NOT EXISTS ${s}.processo (
        id    SERIAL PRIMARY KEY,
        nome  TEXT NOT NULL UNIQUE
      );

      -- ---------- Auditoria ----------
      CREATE TABLE IF NOT EXISTS ${s}.auditoria (
        id            SERIAL PRIMARY KEY,
        agencia_id    INTEGER NOT NULL REFERENCES ${s}.agencia_reguladora(id),
        municipio_id  INTEGER NOT NULL REFERENCES ${s}.municipio(id),
        prestadora_id INTEGER NOT NULL REFERENCES ${s}.prestadora(id),
        ano           INTEGER NOT NULL,
        status        TEXT NOT NULL DEFAULT 'Em execução'
                        CHECK (status IN ('Em execução','Concluída','Cancelada')),
        iniciada_em   DATE NOT NULL DEFAULT CURRENT_DATE,
        criado_em     TIMESTAMPTZ NOT NULL DEFAULT now(),
        UNIQUE (agencia_id, municipio_id, prestadora_id, ano)
      );

      -- Avaliação de Confiança e Exatidão (AC + AE) por indicador
      CREATE TABLE IF NOT EXISTS ${s}.avaliacao (
        id                  SERIAL PRIMARY KEY,
        auditoria_id        INTEGER NOT NULL REFERENCES ${s}.auditoria(id) ON DELETE CASCADE,
        indicador_id        INTEGER NOT NULL REFERENCES ${s}.indicador(id),
        percentual_confianca NUMERIC(5,2),
        ac                  SMALLINT,   -- avaliação de confiança (0-3)
        ae                  SMALLINT,   -- avaliação de exatidão (0-3)
        nota_final          SMALLINT,   -- nota de certificação (ex.: 0-7)
        UNIQUE (auditoria_id, indicador_id)
      );

      -- Solicitação de Informações (Atributos - CT's)
      CREATE TABLE IF NOT EXISTS ${s}.solicitacao_informacao (
        id           SERIAL PRIMARY KEY,
        auditoria_id INTEGER NOT NULL REFERENCES ${s}.auditoria(id) ON DELETE CASCADE,
        processo_id  INTEGER REFERENCES ${s}.processo(id),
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
      CREATE TABLE IF NOT EXISTS ${s}.evidencia_substantiva (
        id           SERIAL PRIMARY KEY,
        auditoria_id INTEGER NOT NULL REFERENCES ${s}.auditoria(id) ON DELETE CASCADE,
        indicador_id INTEGER REFERENCES ${s}.indicador(id),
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
      CREATE TABLE IF NOT EXISTS ${s}.autodiagnostico (
        id           SERIAL PRIMARY KEY,
        auditoria_id INTEGER NOT NULL REFERENCES ${s}.auditoria(id) ON DELETE CASCADE,
        processo_id  INTEGER NOT NULL REFERENCES ${s}.processo(id),
        quantidade   INTEGER NOT NULL DEFAULT 0,
        UNIQUE (auditoria_id, processo_id)
      );

      -- ---------- Anexos (upload manual de arquivos) ----------
      -- Polimórfico: liga um arquivo a uma solicitação, evidência ou auditoria.
      CREATE TABLE IF NOT EXISTS ${s}.anexo (
        id            SERIAL PRIMARY KEY,
        entidade_tipo TEXT NOT NULL
                        CHECK (entidade_tipo IN ('solicitacao','evidencia','auditoria')),
        entidade_id   INTEGER NOT NULL,
        nome_original TEXT NOT NULL,
        nome_arquivo  TEXT NOT NULL,        -- identificador do arquivo na URL de download
        mime_type     TEXT,
        tamanho_bytes BIGINT,
        enviado_por   INTEGER REFERENCES ${s}.usuario(id),
        enviado_em    TIMESTAMPTZ NOT NULL DEFAULT now()
      );

      CREATE INDEX IF NOT EXISTS idx_anexo_entidade
        ON ${s}.anexo (entidade_tipo, entidade_id);
      CREATE INDEX IF NOT EXISTS idx_avaliacao_auditoria
        ON ${s}.avaliacao (auditoria_id);
      CREATE INDEX IF NOT EXISTS idx_solicitacao_auditoria
        ON ${s}.solicitacao_informacao (auditoria_id);
      CREATE INDEX IF NOT EXISTS idx_evidencia_auditoria
        ON ${s}.evidencia_substantiva (auditoria_id);
    `,
  },
  {
    // conteúdo dos anexos guardado no próprio banco (a Vercel não tem disco persistente)
    name: "002_anexo_conteudo.sql",
    sql: (s) => `
      ALTER TABLE ${s}.anexo ADD COLUMN IF NOT EXISTS conteudo BYTEA;
    `,
  },
  {
    // acervo de documentos importados das pastas (Pagina01..Pagina06), abas das planilhas e
    // séries de dados extraídas para os dashboards
    name: "003_acervo.sql",
    sql: (s) => `
      -- Um registro por CONTEÚDO único: cópias do mesmo arquivo (mesmos bytes, ou mesma planilha/texto
      -- salvos de novo) viram origens do mesmo documento — nunca um documento duplicado.
      CREATE TABLE IF NOT EXISTS ${s}.documento (
        id             SERIAL PRIMARY KEY,
        hash_conteudo  TEXT NOT NULL UNIQUE,   -- sha256 do conteúdo lógico (células / texto / bytes)
        sha256         TEXT NOT NULL,          -- sha256 dos bytes do arquivo guardado
        nome           TEXT NOT NULL,
        extensao       TEXT NOT NULL,
        mime_type      TEXT NOT NULL,
        categoria      TEXT NOT NULL,
        processo_id    INTEGER REFERENCES ${s}.processo(id) ON DELETE SET NULL,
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
      ALTER TABLE ${s}.documento ALTER COLUMN conteudo SET STORAGE EXTERNAL;

      -- Onde cada cópia foi encontrada (um registro por arquivo das pastas, inclusive dentro de .zip).
      CREATE TABLE IF NOT EXISTS ${s}.documento_origem (
        id            SERIAL PRIMARY KEY,
        documento_id  INTEGER NOT NULL REFERENCES ${s}.documento(id) ON DELETE CASCADE,
        pasta         TEXT NOT NULL,            -- Pagina01 … Pagina06
        caminho       TEXT NOT NULL UNIQUE,     -- relativo à pasta importada; dentro de zip: "x.zip/arquivo"
        zip           TEXT,                     -- nome do .zip quando a cópia veio de dentro de um
        sha256        TEXT NOT NULL,
        tamanho_bytes BIGINT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS ${s}.planilha_aba (
        id            SERIAL PRIMARY KEY,
        documento_id  INTEGER NOT NULL REFERENCES ${s}.documento(id) ON DELETE CASCADE,
        ordem         SMALLINT NOT NULL,
        nome          TEXT NOT NULL,
        linhas        INTEGER NOT NULL,         -- linhas não vazias
        colunas       INTEGER NOT NULL,
        UNIQUE (documento_id, ordem)
      );

      -- Linhas em blocos de 200 (TOAST comprime o bloco; a tela pagina por bloco).
      -- linhas = [[n, [células…]], …] com n = nº da linha na planilha (1 = primeira); linhas vazias omitidas.
      CREATE TABLE IF NOT EXISTS ${s}.planilha_bloco (
        aba_id  INTEGER NOT NULL REFERENCES ${s}.planilha_aba(id) ON DELETE CASCADE,
        bloco   INTEGER NOT NULL,
        linhas  JSONB NOT NULL,
        PRIMARY KEY (aba_id, bloco)
      );

      -- Séries (metadados) e valores extraídos das planilhas.
      CREATE TABLE IF NOT EXISTS ${s}.serie (
        codigo     TEXT PRIMARY KEY,           -- ex.: AG002, FAT_AGUA_VALOR
        nome       TEXT NOT NULL,
        grupo      TEXT NOT NULL,              -- Água, Esgoto, Faturamento, Financeiro, População
        unidade    TEXT NOT NULL,
        agregacao  TEXT NOT NULL CHECK (agregacao IN ('soma','ultimo')), -- como os meses viram o ano
        ordem      SMALLINT NOT NULL DEFAULT 0
      );

      CREATE TABLE IF NOT EXISTS ${s}.serie_valor (
        id            SERIAL PRIMARY KEY,
        codigo        TEXT NOT NULL REFERENCES ${s}.serie(codigo) ON DELETE CASCADE,
        dimensao      TEXT NOT NULL DEFAULT '', -- '' = total; senão ETE, categoria, RA…
        ano           SMALLINT NOT NULL,
        mes           SMALLINT NOT NULL DEFAULT 0 CHECK (mes BETWEEN 0 AND 12), -- 0 = valor anual
        valor         NUMERIC NOT NULL,
        documento_id  INTEGER REFERENCES ${s}.documento(id) ON DELETE SET NULL,
        UNIQUE (codigo, dimensao, ano, mes)
      );

      CREATE INDEX IF NOT EXISTS idx_documento_origem_doc ON ${s}.documento_origem (documento_id);
      CREATE INDEX IF NOT EXISTS idx_planilha_aba_doc ON ${s}.planilha_aba (documento_id);
      CREATE INDEX IF NOT EXISTS idx_serie_valor_ano ON ${s}.serie_valor (ano);
    `,
  },
  {
    // dados completos das exportações da plataforma original (CSV): várias solicitações por CT,
    // status "Não se aplica", catálogo dos testes de controle (CT) e atributos de cada CT por auditoria
    name: "004_controles.sql",
    sql: (s) => `
      -- ---------- status "Não se aplica" (além do "Inexistente?") ----------
      ALTER TABLE ${s}.solicitacao_informacao
        DROP CONSTRAINT IF EXISTS solicitacao_informacao_status_check,
        ADD CONSTRAINT solicitacao_informacao_status_check
          CHECK (status IN ('Dados entregues','Pendente','Não entregue','Não se aplica'));
      ALTER TABLE ${s}.evidencia_substantiva
        DROP CONSTRAINT IF EXISTS evidencia_substantiva_status_check,
        ADD CONSTRAINT evidencia_substantiva_status_check
          CHECK (status IN ('Dados entregues','Pendente','Não entregue','Não se aplica'));

      -- ---------- um CT pode ter várias solicitações ----------
      -- ordem = posição da solicitação dentro do CT (1, 2, 3…), na ordem em que o auditor as fez.
      ALTER TABLE ${s}.solicitacao_informacao ADD COLUMN IF NOT EXISTS ordem SMALLINT NOT NULL DEFAULT 1;
      ALTER TABLE ${s}.solicitacao_informacao
        DROP CONSTRAINT IF EXISTS solicitacao_informacao_auditoria_id_ct_key,
        DROP CONSTRAINT IF EXISTS solicitacao_informacao_ct_ordem_key,
        ADD CONSTRAINT solicitacao_informacao_ct_ordem_key UNIQUE (auditoria_id, ct, ordem);

      -- ---------- catálogo dos testes de controle (metodologia, igual em todas as auditorias) ----------
      CREATE TABLE IF NOT EXISTS ${s}.controle_teste (
        id               SERIAL PRIMARY KEY,
        ct               TEXT NOT NULL UNIQUE,
        tipo             TEXT CHECK (tipo IN ('TOTAL','PARCIAL')),
        objetivo         TEXT,                          -- ex.: 'Ocorrência / Integridade'
        processo_id      INTEGER REFERENCES ${s}.processo(id) ON DELETE SET NULL,
        dados_vinculados TEXT[] NOT NULL DEFAULT '{}',  -- siglas dos indicadores (AG002, FN001…)
        fatores_risco    TEXT[] NOT NULL DEFAULT '{}'   -- ex.: 'F1 - Ausência de políticas…'
      );

      -- ---------- atributos avaliados em cada CT (por auditoria) ----------
      CREATE TABLE IF NOT EXISTS ${s}.atributo_ct (
        id            SERIAL PRIMARY KEY,
        auditoria_id  INTEGER NOT NULL REFERENCES ${s}.auditoria(id) ON DELETE CASCADE,
        processo_id   INTEGER REFERENCES ${s}.processo(id) ON DELETE SET NULL,
        ct            TEXT NOT NULL,
        numero        SMALLINT NOT NULL,               -- "Atributo 1", "Atributo 2"…
        descricao     TEXT NOT NULL,
        status        TEXT NOT NULL
                        CHECK (status IN ('Atendido','Parcialmente Atendido','Não Atendido','Não se aplica')),
        atualizado_em TIMESTAMPTZ NOT NULL DEFAULT now(),
        UNIQUE (auditoria_id, ct, numero)
      );

      CREATE INDEX IF NOT EXISTS idx_atributo_ct_auditoria ON ${s}.atributo_ct (auditoria_id);
    `,
  },
  {
    // Metodologia do "Guia de Auditoria e Certificação das Informações do SNIS" (out/2023): parâmetros da
    // auditoria, classificação dos controles (Etapa 3), testes de exatidão (Etapa 4) e certificação
    // calculada (Etapa 5). Os valores digitados/importados passam a ficar em colunas "_informado"; as
    // colunas percentual_confianca, ac, ae e nota_final são sempre recalculadas pelo sistema.
    name: "005_metodologia.sql",
    sql: (s) => `
      -- ---------- parâmetros da metodologia em cada auditoria ----------
      ALTER TABLE ${s}.auditoria
        ADD COLUMN IF NOT EXISTS metodologia           TEXT NOT NULL DEFAULT 'SNIS',
        ADD COLUMN IF NOT EXISTS exatidao_alto_max     NUMERIC(5,2) NOT NULL DEFAULT 2,
        ADD COLUMN IF NOT EXISTS exatidao_medio_max    NUMERIC(5,2) NOT NULL DEFAULT 5,
        ADD COLUMN IF NOT EXISTS df_auditadas          BOOLEAN NOT NULL DEFAULT FALSE,
        ADD COLUMN IF NOT EXISTS parecer_com_ressalvas BOOLEAN NOT NULL DEFAULT FALSE,
        ADD COLUMN IF NOT EXISTS usa_auditoria_interna BOOLEAN NOT NULL DEFAULT FALSE,
        ADD COLUMN IF NOT EXISTS equipe                JSONB NOT NULL DEFAULT '[]'::jsonb,
        ADD COLUMN IF NOT EXISTS relatorio_em          DATE,
        ADD COLUMN IF NOT EXISTS observacoes           TEXT;
      ALTER TABLE ${s}.auditoria
        DROP CONSTRAINT IF EXISTS auditoria_metodologia_check,
        ADD CONSTRAINT auditoria_metodologia_check CHECK (metodologia IN ('SNIS', 'TRANSICAO_SINISA')),
        DROP CONSTRAINT IF EXISTS auditoria_faixas_exatidao_check,
        ADD CONSTRAINT auditoria_faixas_exatidao_check
          CHECK (exatidao_alto_max > 0 AND exatidao_medio_max > exatidao_alto_max AND exatidao_medio_max <= 10);
      -- anos de referência 2023 a 2025: metodologia de transição SNIS → SINISA (Nota Informativa SNSA nº 1/2025)
      UPDATE ${s}.auditoria SET metodologia = 'TRANSICAO_SINISA' WHERE ano BETWEEN 2023 AND 2025;

      -- ---------- catálogo dos CTs: elegibilidade ao parecer do auditor independente ----------
      ALTER TABLE ${s}.controle_teste
        ADD COLUMN IF NOT EXISTS auditor_independente BOOLEAN NOT NULL DEFAULT FALSE,
        ADD COLUMN IF NOT EXISTS atividade            TEXT,
        ADD COLUMN IF NOT EXISTS criterios            JSONB,
        ADD COLUMN IF NOT EXISTS atributos            JSONB;
      UPDATE ${s}.controle_teste SET auditor_independente = ct IN (${listaSql(CTS_AUDITOR_INDEPENDENTE)});

      -- ---------- Etapa 3: classificação de cada controle na auditoria (papel de trabalho) ----------
      -- nivel NULL = vale o resultado dos atributos (todos atendidos → IM, nenhum → NI, misto → PI).
      CREATE TABLE IF NOT EXISTS ${s}.controle_classificacao (
        id                  SERIAL PRIMARY KEY,
        auditoria_id        INTEGER NOT NULL REFERENCES ${s}.auditoria(id) ON DELETE CASCADE,
        ct                  TEXT NOT NULL,
        nivel               TEXT CHECK (nivel IN ('IM', 'PI', 'NI', 'NA')),
        fonte               TEXT NOT NULL DEFAULT 'TESTE'
                              CHECK (fonte IN ('TESTE', 'AUDITOR_INDEPENDENTE', 'AUDITORIA_INTERNA', 'CONGELADO')),
        origem_auditoria_id INTEGER REFERENCES ${s}.auditoria(id) ON DELETE SET NULL,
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
      CREATE TABLE IF NOT EXISTS ${s}.teste_exatidao (
        id               SERIAL PRIMARY KEY,
        auditoria_id     INTEGER NOT NULL REFERENCES ${s}.auditoria(id) ON DELETE CASCADE,
        indicador_id     INTEGER NOT NULL REFERENCES ${s}.indicador(id),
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
      CREATE INDEX IF NOT EXISTS idx_teste_exatidao_auditoria ON ${s}.teste_exatidao (auditoria_id, indicador_id, ordem);

      -- ---------- Etapa 5: valores informados x calculados ----------
      ALTER TABLE ${s}.avaliacao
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
      UPDATE ${s}.avaliacao
         SET percentual_informado = percentual_confianca,
             ac_informado = CASE WHEN ac BETWEEN 1 AND 3 THEN ac END,
             ae_informado = CASE WHEN ae BETWEEN 1 AND 3 THEN ae END
       WHERE recalculado_em IS NULL;
    `,
    // o recálculo de todas as auditorias acontece no fim da 006 (que completa o catálogo usado no cálculo)
  },
  {
    // Catálogo do Guia revisado (out/2023): 119 CTs (Anexo VIII), 140 testes substantivos (Anexo IX), informações
    // da Tabela 1 e equivalência SINISA → SNIS do De-Para oficial (transição SNIS → SINISA). O catálogo passa a
    // ser versionado: auditorias importadas da plataforma Acertar seguem a numeração anterior (120 CTs).
    name: "006_catalogo_guia_2023.sql",
    sql: (s) => `
      ALTER TABLE ${s}.controle_teste
        ADD COLUMN IF NOT EXISTS versao      TEXT NOT NULL DEFAULT 'ANTERIOR',
        ADD COLUMN IF NOT EXISTS subprocesso TEXT;
      ALTER TABLE ${s}.controle_teste
        DROP CONSTRAINT IF EXISTS controle_teste_ct_key,
        DROP CONSTRAINT IF EXISTS controle_teste_versao_ct_key,
        ADD CONSTRAINT controle_teste_versao_ct_key UNIQUE (versao, ct),
        DROP CONSTRAINT IF EXISTS controle_teste_versao_check,
        ADD CONSTRAINT controle_teste_versao_check CHECK (versao IN ('ANTERIOR', '2023'));

      ALTER TABLE ${s}.auditoria ADD COLUMN IF NOT EXISTS versao_guia TEXT NOT NULL DEFAULT '2023';
      ALTER TABLE ${s}.auditoria
        DROP CONSTRAINT IF EXISTS auditoria_versao_guia_check,
        ADD CONSTRAINT auditoria_versao_guia_check CHECK (versao_guia IN ('ANTERIOR', '2023'));
      -- atributos só entram por importação da plataforma Acertar, que usa a numeração anterior
      UPDATE ${s}.auditoria a SET versao_guia = 'ANTERIOR'
       WHERE EXISTS (SELECT 1 FROM ${s}.atributo_ct x WHERE x.auditoria_id = a.id);

      -- informações do SINISA: códigos do SNIS equivalentes (De-Para oficial), cujos controles valem para elas
      ALTER TABLE ${s}.indicador
        ADD COLUMN IF NOT EXISTS equivalentes TEXT[] NOT NULL DEFAULT '{}',
        ADD COLUMN IF NOT EXISTS observacao   TEXT;

      -- testes substantivos do Guia (Anexo IX), sugeridos ao registrar a exatidão
      CREATE TABLE IF NOT EXISTS ${s}.teste_substantivo (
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
    `,
    depois: async (client) => {
      await carregarCatalogoGuia2023(client);
      await recalcularTodas(client);
    },
  },
];

/** Carrega (upsert) o catálogo do Guia 2023, as informações do SNIS/SINISA e a equivalência do De-Para. */
export async function carregarCatalogoGuia2023(client: PoolClient): Promise<void> {
  const S = ACERTAR_SCHEMA;
  const processos = [...new Set(CONTROLES_GUIA_2023.map((c) => c.processo))];
  await client.query(
    `INSERT INTO ${S}.processo (nome) SELECT unnest($1::text[]) ON CONFLICT (nome) DO NOTHING`,
    [processos],
  );
  const c = CONTROLES_GUIA_2023;
  await client.query(
    `INSERT INTO ${S}.controle_teste
            (versao, ct, objetivo, processo_id, subprocesso, dados_vinculados, fatores_risco, auditor_independente,
             atividade, criterios, atributos)
     SELECT '2023', v.ct, v.objetivo, p.id, v.subprocesso,
            ARRAY(SELECT jsonb_array_elements_text(v.dados)), ARRAY(SELECT jsonb_array_elements_text(v.riscos)),
            v.ai, v.atividade, v.criterios, v.atributos
       FROM unnest($1::text[], $2::text[], $3::text[], $4::text[], $5::jsonb[], $6::jsonb[], $7::boolean[],
                   $8::text[], $9::jsonb[], $10::jsonb[])
            AS v(ct, objetivo, processo, subprocesso, dados, riscos, ai, atividade, criterios, atributos)
       LEFT JOIN ${S}.processo p ON p.nome = v.processo
     ON CONFLICT (versao, ct) DO UPDATE SET
       objetivo = EXCLUDED.objetivo, processo_id = EXCLUDED.processo_id, subprocesso = EXCLUDED.subprocesso,
       dados_vinculados = EXCLUDED.dados_vinculados, fatores_risco = EXCLUDED.fatores_risco,
       auditor_independente = EXCLUDED.auditor_independente, atividade = EXCLUDED.atividade,
       criterios = EXCLUDED.criterios, atributos = EXCLUDED.atributos`,
    [
      c.map((x) => x.ct),
      c.map((x) => x.objetivo),
      c.map((x) => x.processo),
      c.map((x) => x.subprocesso),
      c.map((x) => JSON.stringify(x.informacoes)),
      c.map((x) => JSON.stringify([...x.riscos, ...x.fatores])),
      c.map((x) => x.auditor_independente),
      c.map((x) => x.atividade),
      c.map((x) => JSON.stringify(x.criterios)),
      c.map((x) => JSON.stringify(x.atributos)),
    ],
  );
  // numeração anterior (plataforma): a lista do auditor independente traduzida para os números antigos
  await client.query(
    `UPDATE ${S}.controle_teste SET auditor_independente = ct = ANY($1::text[]) WHERE versao = 'ANTERIOR'`,
    [ctsAuditorIndependente("ANTERIOR")],
  );

  const t = TESTES_SUBSTANTIVOS_GUIA_2023;
  await client.query(
    `INSERT INTO ${S}.teste_substantivo (versao, ts, informacoes, grupo, descricao, confianca, condicao)
     SELECT '2023', v.ts, ARRAY(SELECT jsonb_array_elements_text(v.infos)), v.grupo, v.descricao, v.confianca, v.condicao
       FROM unnest($1::text[], $2::jsonb[], $3::text[], $4::text[], $5::text[], $6::text[])
            AS v(ts, infos, grupo, descricao, confianca, condicao)
     ON CONFLICT (versao, ts) DO UPDATE SET
       informacoes = EXCLUDED.informacoes, grupo = EXCLUDED.grupo, descricao = EXCLUDED.descricao,
       confianca = EXCLUDED.confianca, condicao = EXCLUDED.condicao`,
    [
      t.map((x) => x.ts),
      t.map((x) => JSON.stringify(x.informacoes)),
      t.map((x) => x.grupo),
      t.map((x) => x.descricao),
      t.map((x) => x.confianca),
      t.map((x) => x.condicao),
    ],
  );

  // informações do SNIS (Tabela 1): cadastra as que faltam; não troca nomes já cadastrados
  await client.query(
    `INSERT INTO ${S}.indicador (sigla, descricao, grupo)
     SELECT * FROM unnest($1::text[], $2::text[], $3::text[])
     ON CONFLICT (sigla) DO UPDATE SET grupo = coalesce(${S}.indicador.grupo, EXCLUDED.grupo)`,
    [INFORMACOES_SNIS.map((i) => i.codigo), INFORMACOES_SNIS.map((i) => i.descricao), INFORMACOES_SNIS.map((i) => i.grupo)],
  );

  // informações do SINISA com os códigos do SNIS equivalentes (De-Para oficial)
  const equivalentes = new Map<string, Set<string>>();
  const obs = new Map<string, string[]>();
  for (const d of DE_PARA_SINISA) {
    for (const cod of d.sinisa) {
      if (!equivalentes.has(cod)) equivalentes.set(cod, new Set());
      equivalentes.get(cod)!.add(d.snis);
      const nota = `${d.snis} = ${d.expressao}${d.foraEscopo2025 ? " (fora do escopo do Acertar 2025)" : ""}`;
      obs.set(cod, [...(obs.get(cod) ?? []), nota]);
    }
  }
  const grupoSinisa = (cod: string) =>
    cod.startsWith("GFI") ? "Financeiro" : cod.startsWith("GTA") ? "Água" : cod.startsWith("GTE") ? "Esgoto" : "Gestão";
  const cods = [...equivalentes.keys()].sort();
  await client.query(
    `INSERT INTO ${S}.indicador (sigla, descricao, grupo, equivalentes, observacao)
     SELECT v.sigla, v.descricao, v.grupo, ARRAY(SELECT jsonb_array_elements_text(v.eq)), v.obs
       FROM unnest($1::text[], $2::text[], $3::text[], $4::jsonb[], $5::text[]) AS v(sigla, descricao, grupo, eq, obs)
     ON CONFLICT (sigla) DO UPDATE SET equivalentes = EXCLUDED.equivalentes, observacao = EXCLUDED.observacao,
                                       grupo = coalesce(${S}.indicador.grupo, EXCLUDED.grupo)`,
    [
      cods,
      cods.map((x) => INFORMACOES_SINISA[x] ?? x),
      cods.map(grupoSinisa),
      cods.map((x) => JSON.stringify([...equivalentes.get(x)!].sort())),
      cods.map((x) => `De-Para SINISA x SNIS (Acertar): ${obs.get(x)!.join("; ")}`),
    ],
  );
}

export interface MigrationResult {
  /** Migrations aplicadas nesta execução. */
  aplicadas: string[];
  /** Migrations que já constavam em _migrations. */
  jaAplicadas: string[];
}

/** Aplica as migrations pendentes numa única transação (tudo ou nada), serializada por advisory lock. */
export async function applyAcertarMigrations(): Promise<MigrationResult> {
  const S = ACERTAR_SCHEMA;
  const pool = getAcertarPool();

  // caminho rápido (somente leitura): tudo já aplicado → nenhuma instrução DDL é enviada ao banco
  const existe = await pool.query("SELECT to_regclass($1) IS NOT NULL AS ok", [`${S}._migrations`]);
  if (existe.rows[0].ok) {
    const atuais = new Set((await pool.query(`SELECT name FROM ${S}._migrations`)).rows.map((r) => r.name as string));
    if (MIGRATIONS.every((m) => atuais.has(m.name))) {
      return { aplicadas: [], jaAplicadas: MIGRATIONS.map((m) => m.name) };
    }
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    // duas instâncias subindo ao mesmo tempo (ex.: cold start na Vercel) não criam as tabelas em paralelo
    await client.query("SELECT pg_advisory_xact_lock(hashtext($1))", [`acertar_migrations:${S}`]);
    await client.query(`CREATE SCHEMA IF NOT EXISTS ${S}`);
    await client.query(
      `CREATE TABLE IF NOT EXISTS ${S}._migrations (
         name TEXT PRIMARY KEY,
         applied_at TIMESTAMPTZ NOT NULL DEFAULT now()
       )`,
    );
    const aplicadasAntes = new Set(
      (await client.query(`SELECT name FROM ${S}._migrations`)).rows.map((r) => r.name as string),
    );
    const result: MigrationResult = { aplicadas: [], jaAplicadas: [] };
    for (const m of MIGRATIONS) {
      if (aplicadasAntes.has(m.name)) {
        result.jaAplicadas.push(m.name);
        continue;
      }
      try {
        await client.query(m.sql(S));
        if (m.depois) await m.depois(client);
      } catch (e: any) {
        throw new Error(`Falha na migration ${m.name} do Acertar: ${e.message}`);
      }
      await client.query(`INSERT INTO ${S}._migrations(name) VALUES ($1)`, [m.name]);
      result.aplicadas.push(m.name);
    }
    await client.query("COMMIT");
    return result;
  } catch (e) {
    await client.query("ROLLBACK").catch(() => undefined);
    throw e;
  } finally {
    client.release();
  }
}

/**
 * Chamado na subida do servidor. Não derruba o sistema se falhar: o restante do Gerencial SAE
 * continua disponível e o erro fica registrado no log.
 */
export async function runAcertarMigrations(): Promise<void> {
  if (!acertarDbConfigured()) {
    console.warn("Acertar: banco não configurado (DATABASE_URL / ACERTAR_DATABASE_URL); tabelas não verificadas.");
    return;
  }
  try {
    const r = await applyAcertarMigrations();
    if (r.aplicadas.length) {
      console.log(`Acertar: ${r.aplicadas.length} migration(s) aplicada(s) no schema "${ACERTAR_SCHEMA}": ${r.aplicadas.join(", ")}`);
    } else {
      console.log(`Acertar: tabelas do schema "${ACERTAR_SCHEMA}" verificadas (nada pendente).`);
    }
  } catch (err) {
    console.error("Acertar: erro ao criar/verificar as tabelas do módulo:", err);
  }
}
