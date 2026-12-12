import type { Pool, PoolClient } from "pg";

const SEED_KEY = "revista_pdi_adasa_caesb_2026_v1";
const SEED_KEY_CICLO2_VALUES = "revista_pdi_adasa_caesb_2026_v2_ciclo2";
const SEED_KEY_MANAGEMENT_RESOURCES = "revista_pdi_adasa_caesb_2026_v3_management_resources";

interface SeedTeamMember {
  name: string;
  role:
    | "Coordenador Adasa"
    | "Regulador Adasa"
    | "Coordenador-Geral"
    | "Responsável Técnico"
    | "Pesquisador Responsável";
  curriculum: string;
}

interface SeedPdiProject {
  cycle: string;
  project_name: string;
  justification: string;
  objectives: string;
  results: string;
  status: "Em Aprovação" | "Não Iniciado" | "Em Andamento" | "Concluído";
  partner: string;
  start_year: number | null;
  end_year: number | null;
  duration_years: number;
  horizon: string;
  physical_execution: number;
  pdi_investment: number;
  partner_investment: number;
  total_investment: number;
  team_names: string[];
}

const SEED_CYCLES = ["1° Ciclo", "2° Ciclo"];
const SEED_PARTNERS = ["UnB/Finatec", "Lactec"];

const SEED_TEAM_MEMBERS: SeedTeamMember[] = [
  {
    name: "Giancarlo Covolo Heck",
    role: "Pesquisador Responsável",
    curriculum:
      "Atua como gerente da unidade de Sistemas Embarcados e Conectividade no Instituto de Tecnologia para o Desenvolvimento (LACTEC), tendo atuado previamente como pesquisador por mais de 18 anos. É doutor em Ciência da Computação pela Universidade Federal do Paraná (UFPR), mestre em Informática e bacharel em Ciência da Computação também pela UFPR. Possui experiência na liderança de equipes multidisciplinares, na coordenação e na execução de projetos de pesquisa, desenvolvimento e inovação, com foco em redes de comunicação sem fio, protocolos de comunicação, sistemas eletrônicos embarcados, computação de alto desempenho, monitoramento em tempo real, mineração de dados, fontes de energia renováveis, redes inteligentes, cidades inteligentes e internet das coisas.",
  },
  {
    name: "Diogo Fidelis",
    role: "Responsável Técnico",
    curriculum:
      "Engenheiro civil e mestre em Tecnologia Ambiental e Recursos Hídricos, atuando na Companhia de Saneamento Ambiental do Distrito Federal (Caesb) com foco em gestão operacional, redução de perdas e micromedição.",
  },
  {
    name: "Cristiano Gouveia",
    role: "Coordenador-Geral",
    curriculum:
      "Superintendente de Gestão Operacional da Companhia de Saneamento Ambiental do Distrito Federal (Caesb), atuando na liderança de iniciativas de inovação em micromedição, controle de perdas técnicas e comerciais e infraestrutura operacional.",
  },
  {
    name: "Sergio Koide",
    role: "Pesquisador Responsável",
    curriculum:
      "Professor do Departamento de Engenharia Civil e Ambiental da Universidade de Brasília (UnB) desde 1981 e professor do Programa de Pós-Graduação em Tecnologia Ambiental e Recursos Hídricos (PTARH) desde sua criação, em 1995. Engenheiro Civil formado pela UnB, especialista em Terminais e Oleodutos pela Petrobras, mestre pela COPPE-UFRJ e PhD pelo Imperial College London.",
  },
  {
    name: "Ligia Silva Viveiros Gurgel",
    role: "Responsável Técnico",
    curriculum:
      "Graduada em Engenharia Ambiental pela Universidade Federal de Mato Grosso do Sul (2005) e mestre em Tecnologia Ambiental e Recursos Hídricos pela UFMS (2008). Analista de Sistemas de Saneamento da Caesb (admitida por concurso público em 2010), exerce a função de Supervisora na Gerência de Recursos Hídricos da Superintendência de Meio Ambiente e Recursos Hídricos, com mais de 15 anos de experiência no setor de saneamento.",
  },
  {
    name: "Glênio da Luz Lima Júnior",
    role: "Coordenador-Geral",
    curriculum:
      "Superintendente de Meio Ambiente e Recursos Hídricos da Companhia de Saneamento Ambiental do Distrito Federal (Caesb).",
  },
  {
    name: "Ricardo Tezini Minoti",
    role: "Pesquisador Responsável",
    curriculum:
      "Professor da Universidade de Brasília (UnB) e coordenador do Programa de Pós-Graduação em Tecnologia Ambiental e Recursos Hídricos (PTARH-UnB), com atuação em monitoramento e modelagem da qualidade de água e gestão integrada de recursos hídricos.",
  },
  {
    name: "Cristina Celia Silveira Brandão",
    role: "Pesquisador Responsável",
    curriculum:
      "Professora do Departamento de Engenharia Civil e Ambiental da Universidade de Brasília (UnB) desde 1993 e professora do Programa de Pós-Graduação em Tecnologia Ambiental e Recursos Hídricos (PTARH) desde sua criação, em 1995. Engenheira química formada pela UFBA, mestre em Engenharia Química pela COPPE-UFRJ e PhD pelo Imperial College London.",
  },
  {
    name: "Claudia Patrícia P. Simões",
    role: "Responsável Técnico",
    curriculum:
      "Graduada em Engenharia Química pela Universidade Federal de Uberlândia, com especialização em Saneamento Ambiental e mestrado em Tecnologia Ambiental e Recursos Hídricos pela Universidade de Brasília (UnB). Gerente de Planejamento e Gestão do Desempenho Operacional na Caesb, onde trabalha há mais de 19 anos, com experiência em pesquisa e desenvolvimento de produtos, análises laboratoriais, ensaios em alimentos, meio ambiente e indústria de bebidas.",
  },
  {
    name: "Diogo Gebrim",
    role: "Coordenador-Geral",
    curriculum:
      "Superintendente de Produção de Água da Companhia de Saneamento Ambiental do Distrito Federal (Caesb).",
  },
  {
    name: "Henrique Llacer Roig",
    role: "Pesquisador Responsável",
    curriculum:
      "Professor titular da Universidade de Brasília (UnB) e pesquisador na área de recursos hídricos e meio ambiente. Formado em Geologia, com mestrado, doutorado e pós-doutorado, atua há mais de 20 anos em estudos sobre água, especialmente no uso de imagens de satélite e sensoriamento remoto para monitorar rios e reservatórios.",
  },
  {
    name: "Henrique Cruvinel Borges Filho",
    role: "Responsável Técnico",
    curriculum:
      "Engenheiro Florestal e Mestre em Conservação da Natureza pela Universidade de Brasília (UnB), com pós-graduação em Sensoriamento Remoto e Geoprocessamento pelo Instituto de Geologia da UnB. Trabalha na Caesb há 14 anos e é gerente da Gerência de Bacias de Mananciais (RMAM), vinculada à Superintendência de Meio Ambiente e Recursos Hídricos.",
  },
  {
    name: "Fuad Moura Guimarães Braga",
    role: "Responsável Técnico",
    curriculum:
      "Graduado em Engenharia Civil pela Universidade Federal do Ceará (2002) e Mestre em Tecnologia Ambiental e Recursos Hídricos pela UnB (2005). Analista de Sistemas de Saneamento da Caesb desde 2006 e Superintendente de Captação de Recursos, Cooperação e Inovação (CCI), com mais de 20 anos de experiência no setor de saneamento. Coordenador da Câmara Técnica de Inovação da AESBE e membro da Diretoria da ABES/DF (Presidente da Seção 2023-2025).",
  },
  {
    name: "Rafael Mello",
    role: "Coordenador Adasa",
    curriculum:
      "Superintendente de Água e Esgoto da Agência Reguladora de Águas, Energia e Saneamento Básico do Distrito Federal (Adasa), responsável pela regulação e articulação do Programa de PDI Adasa/Caesb (Resolução Adasa nº 13/2021).",
  },
];

const SEED_PDI_PROJECTS: SeedPdiProject[] = [
  {
    cycle: "1° Ciclo",
    project_name:
      "Pesquisa e desenvolvimento de sistema de comunicação em malha (mesh) baseado nos padrões globais Wi-SUN 1.x para micromedição de consumo de água e identificação de perdas técnicas ou comerciais",
    justification:
      "Convênio nº 1/2024. Desafio: desenvolver solução para monitorar e disponibilizar remotamente, de forma confiável e de baixo custo, dados de micromedição. Como a leitura ainda é majoritariamente manual e não há rede elétrica nem viabilidade de painéis fotovoltaicos nas caixas subterrâneas dos hidrômetros, tornou-se necessário validar a especificação Wi-SUN FAN 1.1 com módulos alimentados por bateria de longa autonomia.",
    objectives:
      "Desenvolver solução automatizada e de baixo custo para o processo de medição do consumo de água nos pontos de entrega aos consumidores, projetando e validando uma rede de comunicação em malha (mesh) padrão Wi-SUN FAN 1.1 (gateways, roteadores e end-devices) integrada a um software WEB de gerenciamento de medições para controle de perdas técnicas e comerciais da Caesb.",
    results:
      "Projeto concluído em fevereiro/2026 (24 meses): desenvolvidos e validados protótipos de gateway, roteadores (incluindo roteador com amplificador de potência de alcance até 500 m em padrão NEMA 3 pinos) e end-devices com bateria de lítio (3,6 V / 19000 mAh, autonomia estimada superior a 5 anos e alcance de até 188 m em caixas subterrâneas). Implantada rede piloto Wi-SUN FAN 1.1 na sede da Caesb em Águas Claras e áreas adjacentes (1 gateway, 3 roteadores e 5 end-devices) e entregue software de gestão de medições integrado à infraestrutura de TI da Caesb (Thingsboard, Keycloak e VPN Zero Tier).",
    status: "Concluído",
    partner: "Lactec",
    start_year: 2024,
    end_year: 2026,
    duration_years: 2,
    horizon: "2024-2026",
    physical_execution: 100,
    pdi_investment: 1900683.25,
    partner_investment: 0,
    total_investment: 1900683.25,
    team_names: ["Giancarlo Covolo Heck", "Diogo Fidelis", "Cristiano Gouveia", "Rafael Mello"],
  },
  {
    cycle: "1° Ciclo",
    project_name:
      "Monitoramento e modelagem avançados como suporte à gestão integrada de recursos hídricos e ao desenvolvimento de sistema de apoio à decisão para o gerenciamento do Lago Paranoá (Sistema Bacia-Lago)",
    justification:
      "Convênio nº 2/2024. Desafio: desenvolver metodologia preditiva da qualidade do Lago Paranoá frente à intensificação dos seus usos múltiplos e como manancial de abastecimento para um cenário de 30 anos. A expansão urbana aumentou o aporte de nutrientes (fósforo acima do limite de 186 kg/dia), exigindo integração entre monitoramento intensivo, sensoriamento remoto e modelagem matemática para subsidiar decisões de curto, médio e longo prazos.",
    objectives:
      "Desenvolver Sistema de Apoio à Decisão (SAD) para o Lago Paranoá com enfoque no acoplamento Bacia-Lago, integrando monitoramento e modelagem das bacias afluentes (SWAT), monitoramento limnológico in situ e por sensoriamento remoto (satélites e drones/RPAs) e modelagem hidrodinâmica e ecológica 1D (GLM), 2D e 3D (Delft3D), com avaliação dos balanços hídricos quantitativos e qualitativos no curto, médio e longo prazos.",
    results:
      "Avanços alcançados (54,17% de execução): (1) compilação e organização de base de dados integrada do Lago Paranoá e bacias afluentes; (2) consolidação do monitoramento mensal em campo (temperatura, condutividade, turbidez, OD, Secchi, clorofila-a e fluorescência in vivo com fluorímetro Bbe-Moldaenke nos pontos A4, A5, C, D e E), além de anemômetros e termistores; (3) desenvolvimento e publicação internacional de modelo de estimativa de temperatura superficial da água por sensoriamento remoto (DOI 10.3390/rs17213603, out/2025); (4) atualização da base do modelo SWAT (2017–2024) na bacia do Riacho Fundo e 1º ciclo de treinamento da equipe da Caesb; (5) modelagem hidrodinâmica inicial 1D (GLM) e 3D (Delft3D FM) com grade Z de 20 camadas verticais e campo de vento variável.",
    status: "Em Andamento",
    partner: "UnB/Finatec",
    start_year: 2024,
    end_year: 2028,
    duration_years: 4,
    horizon: "2024-2028",
    physical_execution: 54.17,
    pdi_investment: 761974.4,
    partner_investment: 235238.5,
    total_investment: 997212.9,
    team_names: [
      "Sergio Koide",
      "Ligia Silva Viveiros Gurgel",
      "Glênio da Luz Lima Júnior",
      "Ricardo Tezini Minoti",
      "Henrique Llacer Roig",
      "Rafael Mello",
    ],
  },
  {
    cycle: "1° Ciclo",
    project_name:
      "Remoção de microcontaminantes e vírus em ETAs e ETEs, com ênfase no uso de carvão ativado e membranas",
    justification:
      "Convênio nº 3/2024. Desafio: desenvolver métodos avançados para remoção de microcontaminantes emergentes e vírus em ETAs e ETEs com avaliação de eficiência e viabilidade técnica e econômica. Estudos apontam a presença de PFAS (PFOA e PFOS), Bisfenol A e hormônios no Lago Paranoá e indícios na água ultrafiltrada da ETA Lago Norte, frente à eficiência limitada dos processos convencionais e ao avanço de propostas regulatórias como o PL 2726/2023.",
    objectives:
      "Avaliar a aplicabilidade da adsorção em carvão ativado ou da separação em membranas de ultrafiltração (MBR) e nanofiltração como etapas integradas na ETA Lago Norte e nas ETEs Brasília Norte e Sul para aperfeiçoar a remoção de vírus e microcontaminantes emergentes (PFAS, BPA e estradiol), além de avaliar preliminarmente a remoção de microplásticos nas ETEs e realizar análise operacional e de custos.",
    results:
      "Avanços nos primeiros 24 meses (54,17% de execução): (1) implementação e validação de rotinas analíticas por LC-MS/MS para BPA, estradiol e seis PFAS (PFOA, PFOS, PFBA, PFBS, PFHxA e PFHxS) com extração em fase sólida (cartucho ENVI-WAX); (2) validação do método de quantificação de microplásticos e aplicação na ETE Brasília Norte (150 MPs/L no efluente final, tamanho médio 0,089 mm); (3) ensaios em batelada com 4 carvões ativados (2 CAP e 2 CAG) evidenciando superioridade do carvão mineral betuminoso; (4) ensaios de bancada em nanofiltração com eficiência >90% para BPA/E2 (membrana M1) e ≥90% a >95% para PFAS; (5) montagem e testes hidráulicos da instalação piloto de membranas (IPM), aquisição de módulos comerciais (2,6 m²), ensaios POA Fenton/Fenton-Like no concentrado, início da rotina PCR em tempo real para Poliomavírus e Adenovírus, além de artigos científicos e 1 dissertação de mestrado.",
    status: "Em Andamento",
    partner: "UnB/Finatec",
    start_year: 2024,
    end_year: 2028,
    duration_years: 4,
    horizon: "2024-2028",
    physical_execution: 54.17,
    pdi_investment: 730126.68,
    partner_investment: 1345001.6,
    total_investment: 2075128.28,
    team_names: [
      "Cristina Celia Silveira Brandão",
      "Claudia Patrícia P. Simões",
      "Diogo Gebrim",
      "Rafael Mello",
    ],
  },
  {
    cycle: "2° Ciclo",
    project_name:
      "Desenvolvimento e validação de metodologias de vigilância epidemiológica baseada em esgotos para monitoramento de arboviroses no Distrito Federal",
    justification:
      "Projeto aprovado no 2º Ciclo do PDI (2026; valor global consolidado dos 2 projetos do 2º Ciclo: R$ 4.987.982,62, sendo R$ 2.405.342,62 Caesb e R$ 2.582.640,00 contrapartida das executoras). O combate às arboviroses (dengue, Zika e Chikungunya) enfrenta desafios para detecção precoce de surtos, agravados por mudanças climáticas e urbanização. A partir da experiência bem-sucedida da UnB e Caesb no monitoramento de SARS-CoV-2 e da ampla cobertura de esgoto do DF, a Epidemiologia Baseada em Esgotos (EBE) surge como ferramenta complementar estratégica para vigilância comunitária.",
    objectives:
      "Desenvolver e otimizar métodos de concentração e recuperação de material genético viral, com emprego de técnicas moleculares, para detecção e quantificação de biomarcadores de arboviroses (dengue, Zika e Chikungunya) em esgotos brutos, estruturando uma ferramenta de Epidemiologia Baseada em Esgotos (EBE) capaz de fornecer sistema de alerta precoce no Distrito Federal.",
    results: "Projeto aprovado no 2º Ciclo (2026), em fase inicial de implantação.",
    status: "Não Iniciado",
    partner: "UnB/Finatec",
    start_year: 2026,
    end_year: 2029,
    duration_years: 3,
    horizon: "2026-2029",
    physical_execution: 0,
    pdi_investment: 884102.62,
    partner_investment: 0,
    total_investment: 884102.62,
    team_names: ["Cristina Celia Silveira Brandão", "Fuad Moura Guimarães Braga", "Rafael Mello"],
  },
  {
    cycle: "2° Ciclo",
    project_name:
      "Visão GeoEspacial Limnológica dos Reservatórios de Água do Distrito Federal (Vigie Águas)",
    justification:
      "Projeto aprovado no 2º Ciclo do PDI (2026; valor global consolidado dos 2 projetos do 2º Ciclo: R$ 4.987.982,62, sendo R$ 2.405.342,62 Caesb e R$ 2.582.640,00 contrapartida das executoras). Os métodos tradicionais de monitoramento de mananciais dependem de coletas pontuais em campo que não captam simultaneamente todo o reservatório. O uso de imagens de satélite e drones com sensores multiespectrais, calibrados com dados de campo e correções atmosféricas, permite vigilância contínua e antecipação de florações de algas ou aumento de sedimentos.",
    objectives:
      "Desenvolver e entregar aplicativo com interface interativa (Vigie Águas) baseado em sensoriamento remoto (imagens de satélite e drones multiespectrais) e modelos calibrados em campo para monitoramento limnológico contínuo dos reservatórios de água do DF, integrável aos sistemas da Caesb, Adasa e usuários externos, culminando no registro de patente junto ao INPI.",
    results:
      "Projeto aprovado no 2º Ciclo (2026), em fase inicial de implantação. A Caesb já adquiriu drones com sensores multiespectrais para ampliar a capacidade de validação e refinamento da pesquisa.",
    status: "Não Iniciado",
    partner: "UnB/Finatec",
    start_year: 2026,
    end_year: 2028,
    duration_years: 2,
    horizon: "2026-2028",
    physical_execution: 0,
    pdi_investment: 1521240,
    partner_investment: 0,
    total_investment: 1521240,
    team_names: ["Henrique Llacer Roig", "Henrique Cruvinel Borges Filho", "Rafael Mello"],
  },
];

export interface PdiSeedResult {
  skipped: boolean;
  teamInserted: number;
  projectsInserted: number;
  linksInserted: number;
}

export async function seedPdiRevista2026(poolOrClient: Pool | PoolClient): Promise<PdiSeedResult> {
  const isPool = "connect" in poolOrClient && typeof (poolOrClient as Pool).connect === "function";
  const client: PoolClient = isPool ? await (poolOrClient as Pool).connect() : (poolOrClient as PoolClient);

  try {
    await client.query(`
      CREATE TABLE IF NOT EXISTS re_pdi_seed_runs (
        seed_key VARCHAR(150) PRIMARY KEY,
        applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
    `);

    const existingMarker = await client.query(
      "SELECT seed_key FROM re_pdi_seed_runs WHERE seed_key = $1",
      [SEED_KEY]
    );
    if (existingMarker.rows.length > 0) {
      await applyCiclo2ValuesBackfill(client);
      await applyManagementResourcesBackfill(client);
      return { skipped: true, teamInserted: 0, projectsInserted: 0, linksInserted: 0 };
    }

    await client.query("BEGIN");

    const claimed = await client.query(
      `INSERT INTO re_pdi_seed_runs (seed_key)
       VALUES ($1)
       ON CONFLICT (seed_key) DO NOTHING
       RETURNING seed_key`,
      [SEED_KEY]
    );
    if (claimed.rows.length === 0) {
      await client.query("ROLLBACK");
      return { skipped: true, teamInserted: 0, projectsInserted: 0, linksInserted: 0 };
    }

    for (const cycle of SEED_CYCLES) {
      await client.query(
        "INSERT INTO re_pdi_cycles (name) VALUES ($1) ON CONFLICT (name) DO NOTHING",
        [cycle]
      );
    }

    for (const partner of SEED_PARTNERS) {
      await client.query(
        "INSERT INTO re_pdi_partners (name) VALUES ($1) ON CONFLICT (name) DO NOTHING",
        [partner]
      );
    }

    const teamIdByName = new Map<string, number>();
    let teamInserted = 0;

    for (const member of SEED_TEAM_MEMBERS) {
      const existing = await client.query(
        "SELECT id FROM re_pdi_team WHERE LOWER(TRIM(name)) = LOWER(TRIM($1)) LIMIT 1",
        [member.name]
      );
      if (existing.rows.length > 0) {
        teamIdByName.set(member.name, Number(existing.rows[0].id));
      } else {
        const ins = await client.query(
          `INSERT INTO re_pdi_team (name, role, curriculum)
           VALUES ($1, $2, $3)
           RETURNING id`,
          [member.name, member.role, member.curriculum]
        );
        teamIdByName.set(member.name, Number(ins.rows[0].id));
        teamInserted += 1;
      }
    }

    let projectsInserted = 0;
    let linksInserted = 0;

    for (const project of SEED_PDI_PROJECTS) {
      let projectId: number;
      const existingProj = await client.query(
        "SELECT id FROM re_pdi_projects WHERE LOWER(TRIM(project_name)) = LOWER(TRIM($1)) LIMIT 1",
        [project.project_name]
      );
      if (existingProj.rows.length > 0) {
        projectId = Number(existingProj.rows[0].id);
      } else {
        const insProj = await client.query(
          `INSERT INTO re_pdi_projects (
            cycle, project_name, justification, objectives, results, status, partner,
            start_year, end_year, duration_years, horizon,
            physical_execution, pdi_investment, partner_investment, total_investment
          ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15)
          RETURNING id`,
          [
            project.cycle,
            project.project_name,
            project.justification,
            project.objectives,
            project.results,
            project.status,
            project.partner,
            project.start_year,
            project.end_year,
            project.duration_years,
            project.horizon,
            project.physical_execution,
            project.pdi_investment,
            project.partner_investment,
            project.total_investment,
          ]
        );
        projectId = Number(insProj.rows[0].id);
        projectsInserted += 1;
      }

      for (const memberName of project.team_names) {
        const memberId = teamIdByName.get(memberName);
        if (!memberId) continue;
        const linkRes = await client.query(
          `INSERT INTO re_pdi_project_team (project_id, team_member_id)
           VALUES ($1, $2)
           ON CONFLICT (project_id, team_member_id) DO NOTHING
           RETURNING project_id`,
          [projectId, memberId]
        );
        if (linkRes.rows.length > 0) {
          linksInserted += 1;
        }
      }
    }

    await client.query("COMMIT");
    await applyCiclo2ValuesBackfill(client);
    await applyManagementResourcesBackfill(client);
    console.log(
      `Seed PDI Revista 2026 aplicado com sucesso: ${projectsInserted} projeto(s), ${teamInserted} membro(s) da equipe e ${linksInserted} vínculo(s) inseridos.`
    );
    return { skipped: false, teamInserted, projectsInserted, linksInserted };
  } catch (error) {
    try {
      await client.query("ROLLBACK");
    } catch {
      // ignore rollback errors
    }
    throw error;
  } finally {
    if (isPool) {
      client.release();
    }
  }
}

async function applyCiclo2ValuesBackfill(client: PoolClient): Promise<void> {
  const existing = await client.query(
    "SELECT seed_key FROM re_pdi_seed_runs WHERE seed_key = $1",
    [SEED_KEY_CICLO2_VALUES]
  );
  if (existing.rows.length > 0) return;

  await client.query("BEGIN");
  try {
    const claimed = await client.query(
      `INSERT INTO re_pdi_seed_runs (seed_key)
       VALUES ($1)
       ON CONFLICT (seed_key) DO NOTHING
       RETURNING seed_key`,
      [SEED_KEY_CICLO2_VALUES]
    );
    if (claimed.rows.length === 0) {
      await client.query("ROLLBACK");
      return;
    }

    const updates = [
      {
        name: "Desenvolvimento e validação de metodologias de vigilância epidemiológica baseada em esgotos para monitoramento de arboviroses no Distrito Federal",
        pdiInvestment: 884102.62,
        startYear: 2026,
        endYear: 2029,
        durationYears: 3,
        horizon: "2026-2029",
      },
      {
        name: "Visão GeoEspacial Limnológica dos Reservatórios de Água do Distrito Federal (Vigie Águas)",
        pdiInvestment: 1521240,
        startYear: 2026,
        endYear: 2028,
        durationYears: 2,
        horizon: "2026-2028",
      },
    ];

    for (const item of updates) {
      await client.query(
        `UPDATE re_pdi_projects
         SET pdi_investment = CASE WHEN COALESCE(pdi_investment, 0) = 0 THEN $1 ELSE pdi_investment END,
             total_investment = CASE WHEN COALESCE(pdi_investment, 0) = 0 THEN $1 + COALESCE(partner_investment, 0) ELSE total_investment END,
             start_year = COALESCE(start_year, $2),
             end_year = COALESCE(end_year, $3),
             duration_years = CASE WHEN COALESCE(duration_years, 0) = 0 THEN $4 ELSE duration_years END,
             horizon = CASE WHEN end_year IS NULL THEN $5 ELSE horizon END,
             updated_at = NOW()
         WHERE LOWER(TRIM(project_name)) = LOWER(TRIM($6))`,
        [item.pdiInvestment, item.startYear, item.endYear, item.durationYears, item.horizon, item.name]
      );
    }

    await client.query("COMMIT");
  } catch (err) {
    try {
      await client.query("ROLLBACK");
    } catch {
      // ignore rollback errors
    }
    throw err;
  }
}

async function applyManagementResourcesBackfill(client: PoolClient): Promise<void> {
  const existing = await client.query(
    "SELECT seed_key FROM re_pdi_seed_runs WHERE seed_key = $1",
    [SEED_KEY_MANAGEMENT_RESOURCES]
  );
  if (existing.rows.length > 0) return;

  await client.query("BEGIN");
  try {
    const claimed = await client.query(
      `INSERT INTO re_pdi_seed_runs (seed_key)
       VALUES ($1)
       ON CONFLICT (seed_key) DO NOTHING
       RETURNING seed_key`,
      [SEED_KEY_MANAGEMENT_RESOURCES]
    );
    if (claimed.rows.length === 0) {
      await client.query("ROLLBACK");
      return;
    }

    const cycleResources = [
      {
        name: "1° Ciclo",
        amount: 101783.53,
        notes: "Recurso de gerenciamento associado ao 1° Ciclo do Programa PDI Adasa/Caesb (Resolução nº 23/2023).",
      },
      {
        name: "2° Ciclo",
        amount: 126789.08,
        notes: "Recurso de gerenciamento associado ao 2° Ciclo do Programa PDI Adasa/Caesb (Resolução nº 57/2025).",
      },
    ];

    for (const item of cycleResources) {
      await client.query(
        `INSERT INTO re_pdi_cycles (name, management_resource, notes)
         VALUES ($1, $2, $3)
         ON CONFLICT (name) DO UPDATE SET
           management_resource = CASE WHEN COALESCE(re_pdi_cycles.management_resource, 0) = 0 THEN EXCLUDED.management_resource ELSE re_pdi_cycles.management_resource END,
           notes = CASE WHEN COALESCE(TRIM(re_pdi_cycles.notes), '') = '' THEN EXCLUDED.notes ELSE re_pdi_cycles.notes END,
           updated_at = NOW()`,
        [item.name, item.amount, item.notes]
      );
    }

    await client.query("COMMIT");
  } catch (err) {
    try {
      await client.query("ROLLBACK");
    } catch {
      // ignore rollback errors
    }
    throw err;
  }
}
