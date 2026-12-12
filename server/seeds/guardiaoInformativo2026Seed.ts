import fs from "fs";
import path from "path";
import type { PoolClient } from "pg";

const SEED_KEY = "informativo_premio_guardiao_agua_2026_v1";

interface SeedCompany {
  name: string;
  description: string;
  website: string;
  contact_name: string;
  phone: string;
  email: string;
}

interface SeedAwardImage {
  file: string;
  caption: string;
}

interface SeedAward {
  award_edition: string;
  award_year: number;
  awardee_name: string;
  category: "Pública" | "Residencial" | "Comercial" | "Industrial";
  system_description: string;
  alternative_sources: string[];
  non_potable_uses: string[];
  treatment_technology: string;
  implementation_date: string;
  company_name: string | null;
  images: SeedAwardImage[];
}

const SEED_COMPANIES: SeedCompany[] = [
  {
    name: "SKK Engenharia de Sistemas Prediais",
    description:
      "Empresa especializada em engenharia, automação e tratamento de sistemas prediais de aproveitamento de água pluvial e água clara (condensado de ar-condicionado). Responsável técnica pelo sistema implantado na Sede I do Banco do Brasil.",
    website: "",
    contact_name: "",
    phone: "",
    email: "",
  },
  {
    name: "EKO Sistema",
    description:
      "Empresa especializada em sistemas integrados de aproveitamento de água pluvial e reúso de águas cinzas com tratamento físico-químico para condomínios residenciais. Responsável técnica pelo sistema do Condomínio Residencial Evolution (Noroeste).",
    website: "",
    contact_name: "",
    phone: "",
    email: "",
  },
  {
    name: "General Waters",
    description:
      "Empresa especializada em estações de tratamento e reúso avançado de água residuária com reator biológico, membranas MBR, ultrafiltração e osmose reversa para empreendimentos comerciais e industriais. Responsável técnica pelo sistema do Park Shopping.",
    website: "",
    contact_name: "",
    phone: "",
    email: "",
  },
  {
    name: "Tecnicall Engenharia",
    description:
      "Empresa de engenharia especializada na implantação de sistemas prediais de reúso de águas cinzas e aproveitamento de água da chuva com tratamento físico-químico. Responsável técnica pelo sistema do SESI Lab.",
    website: "",
    contact_name: "",
    phone: "",
    email: "",
  },
  {
    name: "Água Cinza",
    description:
      "Empresa especializada em projetos e instalação de sistemas prediais de reúso de águas cinzas com tratamento físico-químico para edificações residenciais. Responsável técnica pelo sistema do Edifício Lucena Roriz (Águas Claras).",
    website: "",
    contact_name: "",
    phone: "",
    email: "",
  },
];

const SEED_AWARDS: SeedAward[] = [
  // ======================== 2026 (5 premiados) ========================
  {
    award_edition: "Prêmio Guardião da Água 2026",
    award_year: 2026,
    awardee_name: "Ministério da Saúde",
    category: "Pública",
    system_description:
      "O Ministério da Saúde possui um sistema de reúso de água implantado em junho de 2024, em empreendimento público de grande porte. O sistema conta com múltiplos reservatórios distribuídos entre térreo, garagem e cobertura, totalizando 204.000 litros de armazenamento, atendendo aproximadamente 1.800 pessoas. O tratamento é do tipo físico-químico, com uso da água destinada a descargas sanitárias, mictórios e irrigação. O controle é realizado por meio de hidrômetro.",
    alternative_sources: ["Água cinza", "Água de chuva"],
    non_potable_uses: [
      "Descarga de bacias sanitárias e mictórios",
      "Irrigação para fins paisagísticos",
    ],
    treatment_technology: "Tratamento físico-químico",
    implementation_date: "2024-06-01",
    company_name: null,
    images: [
      { file: "p6_img1.jpg", caption: "Reservatórios de armazenamento" },
      { file: "p6_img2.jpg", caption: "Tanques de dosagem" },
      { file: "p6_img3.jpg", caption: "Tanque de coleta" },
      { file: "p6_img4.jpg", caption: "Medidor (hidrômetro)" },
      { file: "p6_img5.jpg", caption: "Painel de controle" },
    ],
  },
  {
    award_edition: "Prêmio Guardião da Água 2026",
    award_year: 2026,
    awardee_name: "Ministério Público (MPDFT) - Brazlândia",
    category: "Pública",
    system_description:
      "O Ministério Público de Brazlândia conta com um sistema de aproveitamento de água pluvial implantado em maio de 2024. O sistema é composto por quatro reservatórios — incluindo água bruta, tratada e reservatórios superiores de distribuição — totalizando 62.000 litros de armazenamento, e atende cerca de 60 pessoas, entre público interno e externo. O tratamento envolve etapas de filtração e desinfecção, com uso de filtro primário, filtro de areia, cloro e radiação ultravioleta. A água reaproveitada é destinada ao uso em vasos sanitários, mictórios, torneiras de lavagem e irrigação de jardins, com controle por hidrômetros ultrassônicos e monitoramento automatizado do sistema.",
    alternative_sources: ["Água de chuva"],
    non_potable_uses: [
      "Descarga de bacias sanitárias e mictórios",
      "Lavagem de logradouros, pátios, garagens e áreas externas",
      "Irrigação para fins paisagísticos",
    ],
    treatment_technology:
      "Filtro primário, filtro de areia, cloro e radiação ultravioleta",
    implementation_date: "2024-05-01",
    company_name: null,
    images: [
      { file: "p7_img1.jpg", caption: "Sistema de tratamento" },
      { file: "p7_img2.jpg", caption: "Reservatório de armazenamento" },
      { file: "p7_img3.jpg", caption: "Hidrômetro ultrassônico" },
      { file: "p7_img4.jpg", caption: "Sinalização de segurança" },
      { file: "p7_img5.jpg", caption: "Identificação do sistema não potável" },
    ],
  },
  {
    award_edition: "Prêmio Guardião da Água 2026",
    award_year: 2026,
    awardee_name: "Casa 04, Condomínio Santa Mônica",
    category: "Residencial",
    system_description:
      "O Condomínio Santa Mônica (Casa 04) é um empreendimento residencial unifamiliar que conta com um sistema de reaproveitamento de água cinza implantado em 2023. Com um reservatório de 1.000 litros e tratamento químico, o sistema atende cerca de 3 pessoas, sendo utilizado para descargas sanitárias e irrigação. A operação exige manutenção periódica a cada 15 dias, especialmente no filtro e na aplicação de cloro.",
    alternative_sources: ["Água cinza"],
    non_potable_uses: [
      "Descarga de bacias sanitárias e mictórios",
      "Irrigação para fins paisagísticos",
    ],
    treatment_technology: "Tratamento químico",
    implementation_date: "2023-01-01",
    company_name: null,
    images: [
      { file: "p8_img1.jpg", caption: "Residência beneficiada" },
      { file: "p8_img2.jpg", caption: "Reservatório e tratamento" },
      { file: "p8_img3.jpg", caption: "Tubulação de distribuição" },
      { file: "p8_img4.jpg", caption: "Vaso sanitário com água de reúso" },
      { file: "p8_img5.jpg", caption: "Pressurização e bombeamento" },
    ],
  },
  {
    award_edition: "Prêmio Guardião da Água 2026",
    award_year: 2026,
    awardee_name: "Condomínio Urban 306",
    category: "Residencial",
    system_description:
      "O Condomínio Urban 306 é um empreendimento residencial multifamiliar que conta com sistema de reaproveitamento de água implantado desde a entrega do prédio, em 2023. Com quatro reservatórios que totalizam 6.000 litros e tratamento químico à base de cloro e sulfato de alumínio, o sistema atende aproximadamente 234 pessoas, podendo alcançar até 294 considerando a ocupação total das unidades. A água reaproveitada é destinada à irrigação e à lavagem de áreas comuns. A manutenção do sistema é realizada mensalmente, com retirada de resíduos a cada 15 dias.",
    alternative_sources: ["Água cinza"],
    non_potable_uses: [
      "Irrigação para fins paisagísticos",
      "Lavagem de logradouros, pátios, garagens e áreas externas",
    ],
    treatment_technology: "Tratamento químico à base de cloro e sulfato de alumínio",
    implementation_date: "2023-01-01",
    company_name: null,
    images: [
      { file: "p9_img1.jpg", caption: "Reservatórios de água de reúso" },
      { file: "p9_img2.jpg", caption: "Estação de tratamento" },
      { file: "p9_img3.jpg", caption: "Tubulação e filtro" },
      { file: "p9_img4.jpg", caption: "Informativo de segurança" },
    ],
  },
  {
    award_edition: "Prêmio Guardião da Água 2026",
    award_year: 2026,
    awardee_name: "Aeroporto Internacional de Brasília",
    category: "Comercial",
    system_description:
      "O Aeroporto Internacional de Brasília possui um sistema de reúso de água cinza e água residuária (água negra) implantado em novembro de 2024. O sistema conta com um reservatório dividido em três células de 300.000 litros cada (900.000 litros no total), atendendo entre 1 milhão e 1,2 milhão de usuários. O tratamento é composto por processo biológico aeróbio com lodos ativados, seguido de ultrafiltração por membranas e desinfecção com cloro. A água de reúso é destinada ao abastecimento de vasos sanitários e mictórios, com controle por hidrômetro e macromedidor digital.",
    alternative_sources: ["Água cinza", "Água residuária"],
    non_potable_uses: ["Descarga de bacias sanitárias e mictórios"],
    treatment_technology:
      "Tratamento biológico aeróbio com lodos ativados, ultrafiltração por membranas e desinfecção",
    implementation_date: "2024-11-01",
    company_name: null,
    images: [
      { file: "p10_img1.jpg", caption: "Ponto de captação e tanque de tratamento" },
      { file: "p10_img2.jpg", caption: "Reatores biológicos e módulos de ultrafiltração" },
      { file: "p10_img3.jpg", caption: "Sala de controle" },
      { file: "p10_img4.jpg", caption: "Sistema de desinfecção" },
    ],
  },

  // ======================== 2025 (3 premiados) ========================
  {
    award_edition: "Prêmio Guardião da Água 2025",
    award_year: 2025,
    awardee_name: "Centro Cultural TCU",
    category: "Pública",
    system_description:
      "O Centro Cultural do Tribunal de Contas da União (TCU) recebe, em média, 200 pessoas por dia e até 600 em eventos. O sistema de captação de água pluvial armazena 165 m³ (165.000 litros), utilizados para irrigação das áreas externas, descargas sanitárias e limpeza geral do espaço. O tratamento é realizado por filtro tela e cloração. Apesar do reaproveitamento, há cobrança de taxa de esgoto devido à geração de efluentes.",
    alternative_sources: ["Água de chuva"],
    non_potable_uses: [
      "Irrigação para fins paisagísticos",
      "Descarga de bacias sanitárias e mictórios",
      "Lavagem de logradouros, pátios, garagens e áreas externas",
    ],
    treatment_technology: "Filtro tela e cloração",
    implementation_date: "2017-01-01",
    company_name: null,
    images: [
      { file: "p12_img1.jpg", caption: "Reservatório da água pluvial" },
      { file: "p12_img2.jpg", caption: "Vista interna do reservatório" },
      { file: "p12_img3.jpg", caption: "Torneira de uso final" },
      { file: "p12_img4.jpg", caption: "Aspersor de irrigação" },
    ],
  },
  {
    award_edition: "Prêmio Guardião da Água 2025",
    award_year: 2025,
    awardee_name: "Banco do Brasil - Sede I",
    category: "Comercial",
    system_description:
      "Na Sede I do Banco do Brasil, são recebidas diariamente cerca de 4.500 pessoas fixas e aproximadamente 400 visitantes. O sistema de aproveitamento de água conta com dois reservatórios de 82 m³ cada (164.000 litros no total). Totalmente automatizado, ele também realiza o tratamento da água de forma automática, reaproveitando tanto a água pluvial quanto a água condensada proveniente do sistema de ar-condicionado (água clara), com hidrômetro dedicado para aferição do consumo.",
    alternative_sources: ["Água de chuva", "Água clara"],
    non_potable_uses: [
      "Irrigação para fins paisagísticos",
      "Descarga de bacias sanitárias e mictórios",
    ],
    treatment_technology:
      "Filtragem por gravidade, cloração, carvão ativado e ultravioleta (UV)",
    implementation_date: "2018-01-01",
    company_name: "SKK Engenharia de Sistemas Prediais",
    images: [
      { file: "p13_img1.jpg", caption: "Reservatórios de água pluvial" },
      { file: "p13_img2.jpg", caption: "Sistema de tratamento com automação" },
      { file: "p13_img3.jpg", caption: "Hidrômetro para aferição do consumo" },
      { file: "p13_img4.jpg", caption: "Tubulação de água de reúso identificada" },
    ],
  },
  {
    award_edition: "Prêmio Guardião da Água 2025",
    award_year: 2025,
    awardee_name: "Condomínio Residencial Evolution",
    category: "Residencial",
    system_description:
      "O Condomínio Residencial Evolution, situado no Noroeste, conta com 132 unidades e um sistema integrado de aproveitamento de água pluvial e reúso de águas cinzas. O tratamento, baseado no processo físico-químico, utiliza cloração e sulfato de alumínio como coagulante. Com capacidade total de 40 m³ (40.000 litros), o armazenamento é dividido entre dois reservatórios de 20 m³ cada. A água tratada é destinada exclusivamente à irrigação das áreas externas.",
    alternative_sources: ["Água de chuva", "Água cinza"],
    non_potable_uses: ["Irrigação para fins paisagísticos"],
    treatment_technology: "Físico-químico (cloração e sulfato de alumínio)",
    implementation_date: "2022-01-01",
    company_name: "EKO Sistema",
    images: [
      { file: "p14_img1.jpg", caption: "Reservatório de água de reúso" },
      { file: "p14_img2.jpg", caption: "Sistema de tratamento" },
      { file: "p14_img3.jpg", caption: "Detalhe do sistema de bombeamento" },
      { file: "p14_img4.jpg", caption: "Área externa de uso final (irrigação)" },
    ],
  },

  // ======================== 2024 (4 premiados) ========================
  {
    award_edition: "Prêmio Guardião da Água 2024",
    award_year: 2024,
    awardee_name: "Park Shopping",
    category: "Comercial",
    system_description:
      "O Park Shopping é um empreendimento comercial do tipo shopping center que consome aproximadamente 12.000 m³ de água por mês. A reutilização é realizada por meio de estação de tratamento de esgoto (ETE) própria, reaproveitando de 20% a 25% do efluente tratado. O esgoto bruto passa por tratamento biológico, ultrafiltração por membranas MBR e osmose reversa, removendo cerca de 99% da matéria orgânica e 80% de nitrogênio e fósforo, para reúso nas torres de resfriamento do ar-condicionado e na jardinagem. Com o sistema, o consumo de água da Caesb reduziu de 12.000 m³/mês para 10.500 m³/mês — economia de 12,5% (1.500 m³/mês).",
    alternative_sources: ["Água residuária"],
    non_potable_uses: [
      "Irrigação para fins paisagísticos",
      "Resfriamento de torres de ar-condicionado",
    ],
    treatment_technology: "Membranas MBR, osmose reversa, físico-químico e biológico",
    implementation_date: "2020-01-01",
    company_name: "General Waters",
    images: [
      { file: "p16_img1.jpg", caption: "Estação de tratamento de esgoto (ETE)" },
      { file: "p16_img2.jpg", caption: "Membranas de osmose reversa" },
      { file: "p16_img3.jpg", caption: "Componentes do sistema de tratamento" },
      { file: "p16_img4.jpg", caption: "Reator biológico e membranas MBR" },
    ],
  },
  {
    award_edition: "Prêmio Guardião da Água 2024",
    award_year: 2024,
    awardee_name: "Dataprev",
    category: "Pública",
    system_description:
      "A água da chuva coletada na cobertura do edifício-sede da Dataprev em Brasília é direcionada para um tanque subterrâneo de alumínio com capacidade para aproximadamente 8.000 litros e bombeada para quatro reservatórios superiores, sendo distribuída para as descargas sanitárias da edificação. Em períodos de seca, os reservatórios podem ser alimentados com água da Caesb mediante dispositivo que impede contaminação da rede potável. A limpeza é feita trimestralmente por equipe própria, complementada por válvulas de duplo acionamento, mictórios ecológicos e torneiras com sensor.",
    alternative_sources: ["Água de chuva"],
    non_potable_uses: ["Descarga de bacias sanitárias e mictórios"],
    treatment_technology: "Decantação",
    implementation_date: "2016-01-01",
    company_name: null,
    images: [
      { file: "p17_img1.jpg", caption: "Reservatórios superiores de água da chuva" },
      { file: "p17_img2.jpg", caption: "Calha coletora de água da chuva" },
      { file: "p17_img3.jpg", caption: "Reservatório de água da chuva" },
      { file: "p17_img4.jpg", caption: "Tubulação de água da chuva" },
      { file: "p17_img5.jpg", caption: "Detalhe do sistema predial" },
    ],
  },
  {
    award_edition: "Prêmio Guardião da Água 2024",
    award_year: 2024,
    awardee_name: "Condomínio Península Lazer e Urbanismo",
    category: "Residencial",
    system_description:
      "O complexo residencial Península Lazer e Urbanismo, localizado em Águas Claras, possui 17 torres com 112 unidades em cada uma delas. A edificação dispõe de sistema de captação e aproveitamento de água da chuva direcionado à irrigação paisagística (sem uso de torneiras externas) e lavagem de pisos da garagem. O sistema conta com capacidade de armazenamento de 42.000 litros, munido de separadores atmosféricos que impedem a contaminação das redes hidrossanitárias, além de reservatório adicional de controle do escoamento pluvial.",
    alternative_sources: ["Água de chuva"],
    non_potable_uses: [
      "Irrigação para fins paisagísticos",
      "Lavagem de logradouros, pátios, garagens e áreas externas",
    ],
    treatment_technology: "Físico-químico",
    implementation_date: "2018-01-01",
    company_name: null,
    images: [
      { file: "p18_img1.jpg", caption: "Reservatórios de água da chuva" },
      { file: "p18_img2.jpg", caption: "Tubulação de água da chuva" },
      { file: "p18_img3.jpg", caption: "Reservatório com separador atmosférico" },
      { file: "p18_img4.jpg", caption: "Uso de água da chuva para irrigação" },
    ],
  },
  {
    award_edition: "Prêmio Guardião da Água 2024",
    award_year: 2024,
    awardee_name: "Atacadão Sobradinho",
    category: "Comercial",
    system_description:
      "O sistema de coleta e aproveitamento de água da chuva do Atacadão de Sobradinho armazena a água pluvial em dois tanques inferiores com capacidade para 20.000 litros cada (40.000 litros no total), transferindo-a em seguida ao reservatório principal superior que abastece o sistema de descarga sanitária dos banheiros da edificação, com aferição por hidrômetro dedicado.",
    alternative_sources: ["Água de chuva"],
    non_potable_uses: ["Descarga de bacias sanitárias e mictórios"],
    treatment_technology: "Sem tratamento",
    implementation_date: "2023-01-01",
    company_name: null,
    images: [
      { file: "p19_img1.jpg", caption: "Reservatórios inferiores de água da chuva" },
      { file: "p19_img2.jpg", caption: "Reservatório superior de água da chuva" },
      { file: "p19_img3.jpg", caption: "Hidrômetro de água da chuva" },
      { file: "p19_img4.jpg", caption: "Tubulações do reservatório superior" },
    ],
  },

  // ======================== 2023 (2 premiados) ========================
  {
    award_edition: "Prêmio Guardião da Água 2023",
    award_year: 2023,
    awardee_name: "SESI Lab",
    category: "Pública",
    system_description:
      "O SESI Lab é um museu interativo localizado no revitalizado edifício Touring, no Setor Cultural Sul em Brasília. O sistema não potável utiliza água cinza coletada das pias dos banheiros e água da chuva captada na cobertura, direcionadas à unidade de tratamento físico-químico e reservação no subsolo para reutilização em jardinagem, lavagem de pisos e descargas sanitárias. Com o sistema, o consumo médio da Caesb reduziu de 174 m³/mês (R$ 4.956) para 146 m³/mês (R$ 4.072) — economia de 16% (28 m³/mês e R$ 884/mês).",
    alternative_sources: ["Água cinza", "Água de chuva"],
    non_potable_uses: [
      "Irrigação para fins paisagísticos",
      "Lavagem de logradouros, pátios, garagens e áreas externas",
      "Descarga de bacias sanitárias e mictórios",
    ],
    treatment_technology: "Físico-químico",
    implementation_date: "2022-01-01",
    company_name: "Tecnicall Engenharia",
    images: [
      { file: "p21_img1.jpg", caption: "Reservatórios do sistema" },
      { file: "p21_img2.jpg", caption: "Unidade de tratamento" },
      { file: "p21_img3.jpg", caption: "Reservatório de reúso de águas cinzas" },
      { file: "p21_img4.jpg", caption: "Uso em bacia sanitária" },
    ],
  },
  {
    award_edition: "Prêmio Guardião da Água 2023",
    award_year: 2023,
    awardee_name: "Edifício Lucena Roriz",
    category: "Residencial",
    system_description:
      "Localizado em Águas Claras, o Edifício Lucena Roriz possui 158 apartamentos. Implantado em 2017 com investimento de R$ 25 mil, o sistema de reúso de águas cinzas coleta o efluente das máquinas de lavar de uma prumada com 74 apartamentos, realiza tratamento físico-químico e armazena em reservatório de 5.000 litros para lavagem de pisos e jardinagem. O consumo médio da Caesb passou de 2.087 m³/mês (R$ 17.356) para 1.967 m³/mês (R$ 16.418) — economia média de 6% (120 m³/mês e R$ 938/mês).",
    alternative_sources: ["Água cinza"],
    non_potable_uses: [
      "Lavagem de logradouros, pátios, garagens e áreas externas",
      "Irrigação para fins paisagísticos",
    ],
    treatment_technology: "Físico-químico",
    implementation_date: "2017-01-01",
    company_name: "Água Cinza",
    images: [
      { file: "p22_img1.jpg", caption: "Painel de controle" },
      { file: "p22_img2.jpg", caption: "Reservatório de água não potável" },
      { file: "p22_img3.jpg", caption: "Unidade de tratamento" },
      { file: "p22_img4.jpg", caption: "Torneira de uso final sinalizada e com cadeado" },
    ],
  },
];

function resolveGuardiaoAssetsDir(): string {
  const candidates = [
    path.resolve(process.cwd(), "public/assets/guardiao"),
    path.resolve(process.cwd(), "dist/assets/guardiao"),
  ];
  for (const dir of candidates) {
    if (fs.existsSync(dir)) return dir;
  }
  return candidates[0];
}

export async function seedGuardiaoInformativo2026(client: PoolClient): Promise<void> {
  await client.query(`
    CREATE TABLE IF NOT EXISTS re_guardiao_seed_log (
      seed_key VARCHAR(120) PRIMARY KEY,
      applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);

  const alreadyApplied = await client.query(
    "SELECT 1 FROM re_guardiao_seed_log WHERE seed_key = $1",
    [SEED_KEY]
  );
  if (alreadyApplied.rows.length > 0) {
    return;
  }

  // 1. Ensure companies (case-insensitive idempotency)
  const companyIdByName = new Map<string, number>();
  const existingCompanies = await client.query(
    "SELECT id, name FROM re_guardiao_companies"
  );
  for (const row of existingCompanies.rows) {
    companyIdByName.set(String(row.name || "").trim().toLowerCase(), Number(row.id));
  }

  for (const comp of SEED_COMPANIES) {
    const key = comp.name.trim().toLowerCase();
    if (companyIdByName.has(key)) continue;
    const ins = await client.query(
      `INSERT INTO re_guardiao_companies (name, description, website, contact_name, phone, email)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING id`,
      [
        comp.name,
        comp.description,
        comp.website,
        comp.contact_name,
        comp.phone,
        comp.email,
      ]
    );
    companyIdByName.set(key, Number(ins.rows[0].id));
  }

  // 2. Ensure awards + images
  const existingAwards = await client.query(
    "SELECT id, awardee_name, award_year FROM re_guardiao_awards"
  );
  const awardIdByKey = new Map<string, number>();
  for (const row of existingAwards.rows) {
    const k = `${String(row.awardee_name || "").trim().toLowerCase()}::${Number(row.award_year || 0)}`;
    awardIdByKey.set(k, Number(row.id));
  }

  const assetsDir = resolveGuardiaoAssetsDir();

  for (const award of SEED_AWARDS) {
    const awardKey = `${award.awardee_name.trim().toLowerCase()}::${award.award_year}`;
    let awardId = awardIdByKey.get(awardKey);

    if (!awardId) {
      const companyId = award.company_name
        ? companyIdByName.get(award.company_name.trim().toLowerCase()) ?? null
        : null;

      const ins = await client.query(
        `INSERT INTO re_guardiao_awards (
          award_edition, award_year, awardee_name, category, system_description,
          alternative_sources, non_potable_uses, treatment_technology,
          implementation_date, company_id
        ) VALUES ($1,$2,$3,$4,$5,$6::jsonb,$7::jsonb,$8,$9,$10)
        RETURNING id`,
        [
          award.award_edition,
          award.award_year,
          award.awardee_name,
          award.category,
          award.system_description,
          JSON.stringify(award.alternative_sources),
          JSON.stringify(award.non_potable_uses),
          award.treatment_technology,
          award.implementation_date,
          companyId,
        ]
      );
      awardId = Number(ins.rows[0].id);
      awardIdByKey.set(awardKey, awardId);
    }

    // Seed system images if this award currently has 0 images
    if (awardId && award.images.length > 0) {
      const countRes = await client.query(
        "SELECT COUNT(*)::int AS cnt FROM re_guardiao_media WHERE award_id = $1",
        [awardId]
      );
      const existingImgCount = Number(countRes.rows[0]?.cnt || 0);
      if (existingImgCount === 0) {
        for (const img of award.images) {
          const fullPath = path.join(assetsDir, img.file);
          if (!fs.existsSync(fullPath)) continue;
          const fileBuffer = fs.readFileSync(fullPath);
          await client.query(
            `INSERT INTO re_guardiao_media (award_id, file_name, mime_type, file_size, caption, file_data)
             VALUES ($1, $2, $3, $4, $5, $6)`,
            [
              awardId,
              img.file,
              "image/jpeg",
              fileBuffer.length,
              img.caption,
              fileBuffer,
            ]
          );
        }
      }
    }
  }

  await client.query(
    "INSERT INTO re_guardiao_seed_log (seed_key) VALUES ($1) ON CONFLICT (seed_key) DO NOTHING",
    [SEED_KEY]
  );

  console.log(
    `[Guardião Seed] Importação concluída: ${SEED_COMPANIES.length} empresas responsáveis e ${SEED_AWARDS.length} instituições premiadas (2023–2026) com acervo fotográfico.`
  );
}
