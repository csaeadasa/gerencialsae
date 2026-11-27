# Arquitetura Modular - ADASA/Balanço Hídrico

Esta aplicação está passando por uma refatoração em direção à **Clean Architecture** e **Modularização por Domínios**.

## 1. Estrutura de Diretórios Recomendada

Para manter as responsabilidades separadas (SRP), cada fluxo de negócio deve virar um Módulo:

```text
src/
 ├─ core/                     # Peças globais e compartilhadas
 │   ├─ ui/                   # Botões, Cards, Modais reutilizáveis
 │   ├─ services/             # Chamada de API e Persistência
 │   ├─ store/                # Estados globais (tema, auth)
 │   └─ utils/                # Helpers e formatadores
 ├─ modules/                  # Funcionalidades Isoladas de Negócio
 │   ├─ planning/             # "Planejamento"
 │   ├─ water-balance/        # "Balanço Hídrico"
 │   └─ nome-do-novo-modulo/  # Template para Módulos Futuros
 │       ├─ index.ts          # Arquivo de barreira (exports públicos)
 │       ├─ ModuloRoot.tsx    # Wrapper principal com o Contexto local
 │       ├─ ModuloContext.tsx # Contexto para injetar dependências (estado local)
 │       ├─ components/       # Componentes burros (recebem props, disparam eventos via props)
 │       └─ hooks/            # Regras de Negócio e custom hooks
```

## 2. Padrão para "Módulo X"

Para criar novos módulos **sem gerar acoplamento** com `App.tsx` (para que ele continue funcionando apenas como roteador / esqueleto visual), siga estes passos:

1. **Crie a pasta:** `/src/modules/MeuModulo`
2. **Defina Domínios (Types):** Crie as interfaces.
3. **Crie `MeuModuloContext.tsx`:** Extraia o estado (`useState`) ou reducer que pertence exclusivamente a esse fluxo (ex: a aba analisada, filtros específicos).
4. **Crie `MeuModulo.tsx` (Root):** Envolva suas abas com o seu Provider.
5. **Comunique-se por Eventos / Abstração:** Não passe a referência exata de estados irmãos de um módulo para outro. Se um módulo precisa ler dados do outro, eleja um `GlobalStore` ou extraia do IndexedDB/Storage de forma isolada através de uma abstração em `core/services`.

## 3. O Que foi feito até agora
- Iniciada a infraestrutura criando `providers` isolados de `Planejamento` (`PlanningContext`) e `Balanço Hídrico` (`WaterBalanceContext`).  
- Adicionados os *Entry Points* modulares (`PlanningModule.tsx`, `WaterBalanceModule.tsx`).  
- O arquivo utilitário principal (`utils.ts`) ganhou documentação em docstrings detalhando complexidade e finalidade de algoritmos O(1).

## 4. Módulo Acertar (Fiscalização › Metodologia Acertar)

Auditoria e certificação das informações do SNIS (projeto Acertar), incorporado como módulo completo.

```text
src/modules/acertar/        # telas (React) — carregadas sob demanda pela aba "fisc_acertar" do App.tsx
 ├─ AcertarModule.tsx       # raiz: provedores + rotas internas (roteador em memória)
 ├─ acertar.css             # tema e estilos do módulo (restritos a .acertar-scope)
 ├─ pages/ components/ lib/ # páginas, kit de UI e cliente da API (lib/api.ts)
 └─ tsconfig.json           # checagem de tipos própria (com os tipos do React)
server/acertar/             # API em /api/acertar (Express), atrás da sessão do sistema
 ├─ migrations.ts           # schema "acertar" e suas tabelas — aplicadas ao subir o servidor
 ├─ routes/ lib/            # rotas e utilitários (validação, importação em lote, anexos)
 └─ seed/                   # dados iniciais (auditoria 2020 em CSV)
scripts/acertar/            # linha de comando: npm run acertar:* (migrate, seed, importar…)
```

- **Acesso:** permissão `fisc_acertar` (Usuários e Permissões › Fiscalização e Recursos). Não há login próprio.
- **Banco:** `DATABASE_URL` do sistema ou, se definida, `ACERTAR_DATABASE_URL` (ver `.env.example`).
- **Dados:** `npm run acertar:seed` (referências + auditoria 2020), `npm run acertar:importar -- "<pasta>"`
  (acervo de documentos) e `npm run acertar:importar:auditoria -- <pasta>` (exportações CSV).
- **Tipos:** `npm run lint` checa o sistema e, em seguida, o módulo (`tsc -p src/modules/acertar`).

### 4.1 Metodologia (Guia de Auditoria e Certificação das Informações do SNIS, out/2023)

Todas as regras de cálculo ficam num único módulo puro, `src/modules/acertar/lib/metodologia.ts`, usado pela API
e pelas telas (cada regra cita a figura/tabela do Guia). `npm run acertar:testar` confere o módulo contra os
exemplos do Guia.

| Etapa | Regra | Onde |
|---|---|---|
| 3 · Confiança | Controle IM 100%, PI 50%, NI 0%, N/A fora; % = média ponderada dos CTs vinculados à informação. AC: > 75% → 3; 50–75% → 2; < 50% → 1 | Tela "Confiança (CT)" (`pages/Controles.tsx`) |
| 3 · Amostra CT | Tabela 10 (periodicidade → amostra); segunda amostra = o dobro | Papel de trabalho do CT |
| 4 · Exatidão | Desvio declarado × apurado: 0–2% → 3; > 2–5% → 2; > 5% → 1 (faixas da agência até 10%). Último teste executado da sequência; desvio > limite em qualquer teste → 1; nenhum executado → 1; confiança 1 → não avaliada | Memória de cálculo da informação (`AvaliacaoDrawer`) |
| 4 · Amostra TS | Materialidade = benchmark (Tabela 12) × redução (AC3 4%, AC2 3%); múltiplo → Figura 14 | Modal do teste de exatidão |
| 5 · Certificação | Matriz da Figura 16 (1 a 7; NC = não certificada). Transição SNIS → SINISA (anos 2023–2025): exatidão não avaliada, nota = confiança (1 a 3) | Coluna "Certificação" |

- **Valores calculados × informados:** em `acertar.avaliacao`, `percentual_confianca`, `ac`, `ae` e `nota_final` são
  sempre recalculados (`server/acertar/lib/recalculo.ts`) depois de qualquer alteração. O que é digitado ou importado
  fica em `percentual_informado`, `ac_informado` e `ae_informado` e só vale quando não há controles classificados /
  testes de exatidão registrados.
- **Classificação dos CTs:** `acertar.controle_classificacao` (nível, fonte — teste da agência, parecer do auditor
  independente, auditoria interna ou resultado congelado — e papel de trabalho). Sem classificação, vale o resultado
  dos atributos (todos atendidos → IM, nenhum → NI, misto → PI).
- **Catálogo versionado:** `controle_teste.versao` = `2023` (Guia revisado, 119 CTs, com critérios NI/PI/IM e
  atributos — `server/acertar/catalogo/guia-2023.ts`, gerado dos PDFs) ou `ANTERIOR` (numeração da plataforma
  Acertar, 120 CTs: o CT032 antigo saiu do Guia e o CTn da plataforma = CTn−1 do Guia). Cada auditoria escolhe a sua
  (`auditoria.versao_guia`); as importadas da plataforma ficam em `ANTERIOR`.
- **SINISA:** as informações do SINISA (GTA/GTE/GFI…) foram cadastradas com `indicador.equivalentes` = códigos do SNIS
  do De-Para oficial (planilha "De-Para SINISA x SNIS – Acertar", versão de 12/11/2025); elas usam os CTs das
  informações do SNIS equivalentes.
- **Relatório:** "Relatório de certificação" gera o documento (prévia, impressão/PDF e Word) com escopo, equipe,
  procedimentos (auditor independente, auditoria interna, congelamento, faixas próprias) e as tabelas de confiança,
  exatidão e certificação final.
