import * as React from "react";
import { useState, useEffect, useMemo, useRef } from "react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Cell,
  LabelList,
} from "recharts";
import {
  Award,
  Droplets,
  Share2,
  ArrowRight,
  ChevronRight,
  ChevronLeft,
  Building2,
  Home,
  Store,
  Factory,
  Layers,
  Image as ImageIcon,
  ExternalLink,
  Phone,
  Mail,
  User,
  Globe,
  ShieldCheck,
  CheckCircle2,
  SlidersHorizontal,
  Search,
  Wrench,
  Calendar,
  X,
  FolderKanban,
  FileCheck2,
  BookOpen,
  Lock,
  Users,
  Sparkles,
} from "lucide-react";
import type { GuardiaoAward, GuardiaoCompany } from "./GuardiaoAguaTab";

interface GuardiaoDashboardTabProps {
  showToast?: (title: string, message: string, type: "success" | "error" | "warning" | "info") => void;
  onOpenManageGuardiao?: () => void;
  canManageGuardiao?: boolean;
}

type ChartDimension = "uses" | "sources";

const CATEGORY_COLORS: Record<string, string> = {
  Pública: "#1A3E8A",
  Residencial: "#008A3F",
  Comercial: "#0284C7",
  Industrial: "#475569",
};

const SOURCE_COLORS: Record<string, string> = {
  "Água de chuva": "#0284C7",
  "Água cinza": "#1A3E8A",
  "Água clara": "#0EA5E9",
  "Água residuária": "#008A3F",
};

const CAESB_RA_HISTORY = [
  { ra: "Plano Piloto", projetos: 257 },
  { ra: "Jardim Botânico", projetos: 80 },
  { ra: "Park Way", projetos: 66 },
  { ra: "Lago Sul", projetos: 37 },
  { ra: "Lago Norte", projetos: 34 },
  { ra: "Guará", projetos: 25 },
  { ra: "Águas Claras", projetos: 21 },
];

const CAESB_SYSTEM_TYPES = [
  { label: "Aproveitamento de Águas Pluviais", count: 471, pct: 71.1, color: "#0284C7" },
  { label: "Reúso de Águas Cinzas", count: 166, pct: 25.1, color: "#1A3E8A" },
  { label: "Reúso + Águas Pluviais (Combinado)", count: 25, pct: 3.8, color: "#008A3F" },
];

const AWARD_CRITERIA = [
  {
    step: "01",
    title: "Projeto Habilitado",
    desc: "Sistema predial projetado por profissional legalmente habilitado.",
    icon: FileCheck2,
  },
  {
    step: "02",
    title: "Monitoramento da Qualidade",
    desc: "Controle periódico dos parâmetros de qualidade da água não potável.",
    icon: Droplets,
  },
  {
    step: "03",
    title: "Restrição de Acesso",
    desc: "Sinalização, identificação de tubulações e proteção contra uso indevido.",
    icon: Lock,
  },
  {
    step: "04",
    title: "Manual Técnico",
    desc: "Existência de manual técnico de operação e manutenção dos sistemas.",
    icon: BookOpen,
  },
  {
    step: "05",
    title: "Engajamento Predial",
    desc: "Comprometimento do gestor predial e dos demais usuários com o projeto.",
    icon: Users,
  },
];

function isSafeExternalUrl(url: string | null | undefined): boolean {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

function formatImplementationDate(isoDate: string | null | undefined): string {
  if (!isoDate) return "—";
  const match = String(isoDate).match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (match) {
    const [, year, month, day] = match;
    if (month === "01" && day === "01") return year;
    const months = [
      "Jan",
      "Fev",
      "Mar",
      "Abr",
      "Mai",
      "Jun",
      "Jul",
      "Ago",
      "Set",
      "Out",
      "Nov",
      "Dez",
    ];
    const mIdx = Number.parseInt(month, 10) - 1;
    if (day === "01" && mIdx >= 0 && mIdx < 12) return `${months[mIdx]}/${year}`;
    return `${day}/${month}/${year}`;
  }
  return String(isoDate);
}

function shortenUseLabel(label: string): string {
  const clean = (label || "").trim();
  if (/descarga de bacias/i.test(clean)) return "Descarga sanitária e mictórios";
  if (/lavagem de logradouros/i.test(clean)) return "Lavagem de pátios e áreas externas";
  if (/irriga[çc][ãa]o/i.test(clean)) return "Irrigação paisagística";
  if (/resfriamento/i.test(clean)) return "Torres de ar-condicionado";
  if (/ornamental/i.test(clean)) return "Uso ornamental (fontes/lagos)";
  if (/reserva t[ée]cnica/i.test(clean)) return "Reserva técnica de incêndio";
  return clean.length > 34 ? `${clean.slice(0, 32)}…` : clean;
}

function getCategoryVisual(category: string): {
  badgeClass: string;
  color: string;
  icon: typeof Building2;
} {
  switch (category) {
    case "Pública":
      return {
        badgeClass: "bg-blue-50 text-adasa-dark border-blue-200",
        color: CATEGORY_COLORS.Pública,
        icon: Building2,
      };
    case "Residencial":
      return {
        badgeClass: "bg-emerald-50 text-emerald-700 border-emerald-200",
        color: CATEGORY_COLORS.Residencial,
        icon: Home,
      };
    case "Comercial":
      return {
        badgeClass: "bg-sky-50 text-sky-700 border-sky-200",
        color: CATEGORY_COLORS.Comercial,
        icon: Store,
      };
    case "Industrial":
      return {
        badgeClass: "bg-slate-100 text-slate-700 border-slate-300",
        color: CATEGORY_COLORS.Industrial,
        icon: Factory,
      };
    default:
      return {
        badgeClass: "bg-slate-50 text-slate-700 border-slate-200",
        color: "#64748B",
        icon: Building2,
      };
  }
}

export function GuardiaoDashboardTab({
  showToast,
  onOpenManageGuardiao,
  canManageGuardiao = false,
}: GuardiaoDashboardTabProps) {
  const [awards, setAwards] = useState<GuardiaoAward[]>([]);
  const [companies, setCompanies] = useState<GuardiaoCompany[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [selectedYear, setSelectedYear] = useState<string>("TODOS");
  const [selectedCategory, setSelectedCategory] = useState<string>("TODOS");
  const [selectedSource, setSelectedSource] = useState<string>("TODOS");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [chartDimension, setChartDimension] = useState<ChartDimension>("uses");

  const [activeAwardId, setActiveAwardId] = useState<number | null>(null);
  const [selectedCompanyModal, setSelectedCompanyModal] = useState<GuardiaoCompany | null>(null);
  const [lightboxState, setLightboxState] = useState<{
    images: { url: string; caption: string; fileName: string }[];
    index: number;
  } | null>(null);

  const detailSectionRef = useRef<HTMLDivElement | null>(null);

  const loadDashboardData = async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const [awardsRes, compRes] = await Promise.all([
        fetch("/api/reg/guardiao/awards", { credentials: "same-origin" }),
        fetch("/api/reg/guardiao/companies", { credentials: "same-origin" }),
      ]);
      if (!awardsRes.ok) {
        throw new Error(`Erro ao carregar dados do Prêmio Guardião da Água (${awardsRes.status}).`);
      }
      const awardsJson = await awardsRes.json();
      const compJson = compRes.ok ? await compRes.json() : { success: true, data: [] };

      const list: GuardiaoAward[] = Array.isArray(awardsJson?.data)
        ? [...awardsJson.data].sort((a, b) => {
            const yrDiff = Number(b.award_year || 0) - Number(a.award_year || 0);
            return yrDiff !== 0 ? yrDiff : a.id - b.id;
          })
        : [];
      setAwards(list);
      setCompanies(Array.isArray(compJson?.data) ? compJson.data : []);
      if (list.length > 0) {
        setActiveAwardId((prev) => (prev && list.some((a) => a.id === prev) ? prev : list[0].id));
      }
    } catch (err: any) {
      const message =
        err?.message || "Não foi possível carregar os dados do Painel Prêmio Guardião da Água.";
      setLoadError(message);
      showToast?.("Erro no Painel Guardião da Água", message, "error");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadDashboardData();
  }, []);

  const yearOptions = useMemo(() => {
    const years = new Set<number>();
    awards.forEach((a) => {
      if (a.award_year) years.add(a.award_year);
    });
    return Array.from(years).sort((a, b) => b - a);
  }, [awards]);

  const sourceOptions = useMemo(() => {
    const sources = new Set<string>();
    awards.forEach((a) => {
      (a.alternative_sources || []).forEach((s) => {
        if (s) sources.add(s);
      });
    });
    return Array.from(sources).sort((a, b) => a.localeCompare(b, "pt-BR"));
  }, [awards]);

  const filteredAwards = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return awards.filter((a) => {
      const matchYear = selectedYear === "TODOS" || String(a.award_year || "") === selectedYear;
      const matchCategory = selectedCategory === "TODOS" || a.category === selectedCategory;
      const matchSource =
        selectedSource === "TODOS" ||
        (a.alternative_sources || []).some(
          (s) => s.toLowerCase() === selectedSource.toLowerCase()
        );
      const matchQuery =
        !q ||
        a.awardee_name.toLowerCase().includes(q) ||
        a.system_description.toLowerCase().includes(q) ||
        a.treatment_technology.toLowerCase().includes(q) ||
        (a.company?.name || "").toLowerCase().includes(q) ||
        (a.non_potable_uses || []).some((u) => u.toLowerCase().includes(q));
      return matchYear && matchCategory && matchSource && matchQuery;
    });
  }, [awards, selectedYear, selectedCategory, selectedSource, searchQuery]);

  useEffect(() => {
    if (filteredAwards.length === 0) {
      setActiveAwardId(null);
      return;
    }
    if (!activeAwardId || !filteredAwards.some((a) => a.id === activeAwardId)) {
      setActiveAwardId(filteredAwards[0].id);
    }
  }, [filteredAwards, activeAwardId]);

  const summary = useMemo(() => {
    const publicCount = filteredAwards.filter((a) => a.category === "Pública").length;
    const residentialCount = filteredAwards.filter((a) => a.category === "Residencial").length;
    const commercialCount = filteredAwards.filter((a) => a.category === "Comercial").length;
    const industrialCount = filteredAwards.filter((a) => a.category === "Industrial").length;
    const combinedSystemsCount = filteredAwards.filter(
      (a) => (a.alternative_sources || []).length >= 2
    ).length;

    const totalImages = filteredAwards.reduce((acc, a) => acc + (a.images?.length || 0), 0);
    const linkedCompanyIds = new Set<number>();
    filteredAwards.forEach((a) => {
      if (a.company_id) linkedCompanyIds.add(a.company_id);
    });

    const editionBreakdown = yearOptions.map((year) => {
      const items = filteredAwards.filter((a) => a.award_year === year);
      return {
        year: String(year),
        edition: `Edição ${year}`,
        total: items.length,
        Pública: items.filter((a) => a.category === "Pública").length,
        Residencial: items.filter((a) => a.category === "Residencial").length,
        Comercial: items.filter((a) => a.category === "Comercial").length,
        Industrial: items.filter((a) => a.category === "Industrial").length,
      };
    });

    const sourceCounts = new Map<string, number>();
    filteredAwards.forEach((a) => {
      (a.alternative_sources || []).forEach((src) => {
        sourceCounts.set(src, (sourceCounts.get(src) || 0) + 1);
      });
    });
    const sourceChart = Array.from(sourceCounts.entries())
      .map(([name, count]) => ({
        name,
        shortName: name,
        count,
        pct: filteredAwards.length > 0 ? Math.round((count / filteredAwards.length) * 100) : 0,
        color: SOURCE_COLORS[name] || "#1A3E8A",
      }))
      .sort((a, b) => b.count - a.count);

    const useCounts = new Map<string, number>();
    filteredAwards.forEach((a) => {
      (a.non_potable_uses || []).forEach((u) => {
        useCounts.set(u, (useCounts.get(u) || 0) + 1);
      });
    });
    const useChart = Array.from(useCounts.entries())
      .map(([name, count], idx) => ({
        name,
        shortName: shortenUseLabel(name),
        count,
        pct: filteredAwards.length > 0 ? Math.round((count / filteredAwards.length) * 100) : 0,
        color: idx === 0 ? "#1A3E8A" : idx === 1 ? "#0284C7" : idx === 2 ? "#008A3F" : "#475569",
      }))
      .sort((a, b) => b.count - a.count);

    const categoryBreakdown = [
      { name: "Pública", count: publicCount, color: CATEGORY_COLORS.Pública },
      { name: "Residencial", count: residentialCount, color: CATEGORY_COLORS.Residencial },
      { name: "Comercial", count: commercialCount, color: CATEGORY_COLORS.Comercial },
      { name: "Industrial", count: industrialCount, color: CATEGORY_COLORS.Industrial },
    ].filter((c) => c.count > 0);

    return {
      publicCount,
      residentialCount,
      commercialCount,
      industrialCount,
      combinedSystemsCount,
      totalImages,
      linkedCompaniesCount: linkedCompanyIds.size,
      editionBreakdown,
      sourceChart,
      useChart,
      categoryBreakdown,
    };
  }, [filteredAwards, yearOptions]);

  const activeAward = useMemo(() => {
    if (!activeAwardId) return null;
    return filteredAwards.find((a) => a.id === activeAwardId) || null;
  }, [filteredAwards, activeAwardId]);

  const handleSelectAward = (awardId: number, scrollToDetail = false) => {
    setActiveAwardId(awardId);
    if (scrollToDetail && detailSectionRef.current) {
      detailSectionRef.current.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  const handleSharePanel = () => {
    const shareUrl = `${window.location.origin}${window.location.pathname}?public=reg_guardiao_painel`;
    if (navigator.clipboard?.writeText) {
      navigator.clipboard
        .writeText(shareUrl)
        .then(() => {
          showToast?.(
            "Link Copiado",
            "O link público do Painel Prêmio Guardião da Água foi copiado para a área de transferência.",
            "success"
          );
        })
        .catch(() => {
          showToast?.("Link do Painel", shareUrl, "info");
        });
    } else {
      showToast?.("Link do Painel", shareUrl, "info");
    }
  };

  const openLightbox = (award: GuardiaoAward, startIndex: number) => {
    if (!award.images || award.images.length === 0) return;
    setLightboxState({
      images: award.images.map((img) => ({
        url: img.url,
        caption: img.caption || img.file_name,
        fileName: img.file_name,
      })),
      index: startIndex,
    });
  };

  if (isLoading) {
    return (
      <div className="w-full bg-slate-50 rounded-3xl p-6 md:p-8 border border-slate-200 flex flex-col gap-6">
        <div className="bg-adasa-dark rounded-3xl p-8 h-40 animate-pulse" />
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="bg-white rounded-2xl border border-slate-200 p-6 h-36 animate-pulse" />
          ))}
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-6 h-80 animate-pulse" />
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="w-full bg-slate-50 rounded-3xl p-8 border border-slate-200 text-center flex flex-col items-center justify-center gap-4 min-h-[340px]">
        <div className="p-3.5 rounded-2xl bg-rose-50 text-rose-600 border border-rose-200">
          <Award size={28} />
        </div>
        <div className="space-y-1 max-w-md">
          <h3 className="text-base font-bold text-slate-900">
            Não foi possível carregar o Painel Prêmio Guardião da Água
          </h3>
          <p className="text-sm text-slate-500">{loadError}</p>
        </div>
        <button
          onClick={loadDashboardData}
          className="px-4 py-2 rounded-xl bg-adasa-dark hover:bg-adasa-hover text-white text-xs font-semibold transition-colors cursor-pointer"
        >
          Tentar novamente
        </button>
      </div>
    );
  }

  if (awards.length === 0) {
    return (
      <div className="w-full bg-slate-50 rounded-3xl p-10 border border-slate-200 text-center flex flex-col items-center justify-center gap-4 min-h-[380px]">
        <div className="p-4 rounded-2xl bg-white border border-slate-200 text-adasa-dark">
          <Award size={30} />
        </div>
        <div className="space-y-1.5 max-w-lg">
          <h3 className="text-lg font-bold text-slate-900">
            Nenhuma instituição premiada cadastrada
          </h3>
          <p className="text-sm text-slate-500">
            Cadastre os premiados do Prêmio Guardião da Água para acompanhar indicadores,
            fontes alternativas, usos não potáveis e acervo fotográfico neste painel.
          </p>
        </div>
        {canManageGuardiao && onOpenManageGuardiao && (
          <button
            onClick={onOpenManageGuardiao}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-adasa-dark hover:bg-adasa-hover text-white text-xs font-semibold transition-colors cursor-pointer"
          >
            <span>Abrir Gerenciar Prêmio Guardião da Água</span>
            <ArrowRight size={14} />
          </button>
        )}
      </div>
    );
  }

  const activeBarData = chartDimension === "uses" ? summary.useChart : summary.sourceChart;

  return (
    <div className="w-full bg-slate-50 rounded-3xl p-5 md:p-8 border border-slate-200 text-left flex flex-col gap-6">
      {/* 1. HERO EXECUTIVO — IDENTIDADE VISUAL ADASA */}
      <section className="bg-adasa-dark rounded-3xl p-6 md:p-8 text-white relative overflow-hidden shadow-lg border border-slate-800">
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-5">
          <div className="space-y-2.5 max-w-3xl">
            <p className="text-xs font-medium text-adasa-light">
              Sistemas Prediais de Água Não Potável · Saneamento no Distrito Federal
            </p>
            <h2 className="text-2xl md:text-3xl font-bold tracking-tight leading-tight text-balance">
              Prêmio Guardião da Água
            </h2>
            <p className="text-sm text-white/80 leading-relaxed max-w-2xl">
              Panorama das edificações premiadas pela Adasa pelo aproveitamento de águas pluviais,
              reúso de águas cinzas, águas claras e águas residuárias no Distrito Federal.
            </p>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-1 text-xs text-white/75">
              <span>Resolução ADASA nº 005/2022</span>
              <span aria-hidden="true" className="text-white/40">·</span>
              <span>
                Edições {yearOptions.length > 0 ? `${yearOptions[yearOptions.length - 1]} a ${yearOptions[0]}` : "2023 a 2026"}
              </span>
              <span aria-hidden="true" className="text-white/40">·</span>
              <span>704 projetos não potáveis aprovados pela Caesb (2013–2025)</span>
              <span aria-hidden="true" className="text-white/40">·</span>
              <span>Superintendência de Abastecimento de Água e Esgoto (SAE)</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {canManageGuardiao && onOpenManageGuardiao && (
              <button
                onClick={onOpenManageGuardiao}
                className="inline-flex items-center gap-2 px-4 py-2 bg-white text-adasa-dark hover:bg-slate-100 transition-colors rounded-xl text-xs font-semibold shadow-sm cursor-pointer whitespace-nowrap shrink-0"
              >
                <FolderKanban size={14} />
                <span>Gerenciar Prêmio</span>
              </button>
            )}
            <button
              onClick={handleSharePanel}
              className="inline-flex items-center gap-2 px-4 py-2 bg-white/10 hover:bg-white/20 transition-colors text-white border border-white/20 rounded-xl text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
            >
              <Share2 size={14} className="text-adasa-light" />
              <span>Compartilhar Painel</span>
            </button>
          </div>
        </div>
      </section>

      {/* DESTAQUES PRINCIPAIS EM 3 BOXES INDEPENDENTES (SEPARADOS DO CABEÇALHO AZUL) */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm flex flex-col justify-between gap-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-semibold text-slate-500">Instituições Premiadas</p>
              <div className="flex items-baseline gap-2 mt-2">
                <p className="text-3xl md:text-4xl font-extrabold tracking-tight text-adasa-dark tabular-nums leading-none">
                  {filteredAwards.length}
                </p>
                <span className="text-base font-bold text-slate-700">
                  {filteredAwards.length === 1 ? "edificação" : "edificações"}
                </span>
              </div>
            </div>
            <div className="p-3 rounded-xl bg-slate-100 text-adasa-dark shrink-0">
              <Award size={22} />
            </div>
          </div>
          <p className="text-xs text-slate-500 tabular-nums pt-3 border-t border-slate-100 leading-relaxed">
            {summary.editionBreakdown
              .filter((e) => e.total > 0)
              .map((e) => `${e.total} em ${e.year}`)
              .join(" · ") || "Nenhuma premiação no filtro atual"}
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm flex flex-col justify-between gap-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-semibold text-slate-500">
                Fontes Alternativas & Sistemas Combinados
              </p>
              <div className="flex items-baseline gap-2 mt-2">
                <p className="text-3xl md:text-4xl font-extrabold tracking-tight text-sky-700 tabular-nums leading-none">
                  {summary.sourceChart.length}
                </p>
                <span className="text-sm font-semibold text-slate-600">
                  {summary.sourceChart.length === 1 ? "tipo de fonte" : "tipos de fonte"}
                </span>
              </div>
            </div>
            <div className="p-3 rounded-xl bg-slate-100 text-sky-700 shrink-0">
              <Droplets size={22} />
            </div>
          </div>
          <p className="text-xs text-slate-500 tabular-nums pt-3 border-t border-slate-100 leading-relaxed">
            {summary.combinedSystemsCount}{" "}
            {summary.combinedSystemsCount === 1
              ? "sistema integrado (2+ fontes)"
              : "sistemas integrados (2+ fontes)"}{" "}
            ·{" "}
            {summary.sourceChart
              .slice(0, 2)
              .map((s) => `${s.name} (${s.count})`)
              .join(" · ") || "—"}
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm flex flex-col justify-between gap-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-semibold text-slate-500">
                Categorias & Empresas Responsáveis
              </p>
              <div className="flex items-baseline flex-wrap gap-x-2 gap-y-1 mt-2">
                <p className="text-3xl md:text-4xl font-extrabold tracking-tight text-emerald-700 tabular-nums leading-none">
                  {companies.length}
                </p>
                <span className="text-sm font-semibold text-slate-600">
                  {companies.length === 1 ? "empresa cadastrada" : "empresas cadastradas"}
                </span>
              </div>
            </div>
            <div className="p-3 rounded-xl bg-slate-100 text-emerald-700 shrink-0">
              <Building2 size={22} />
            </div>
          </div>
          <p className="text-xs text-slate-500 tabular-nums pt-3 border-t border-slate-100 leading-relaxed">
            {summary.publicCount} pública{summary.publicCount === 1 ? "" : "s"} ·{" "}
            {summary.residentialCount} residencia{summary.residentialCount === 1 ? "l" : "is"} ·{" "}
            {summary.commercialCount} comercia{summary.commercialCount === 1 ? "l" : "is"}
            {summary.industrialCount > 0 ? ` · ${summary.industrialCount} industrial` : ""}
          </p>
        </div>
      </section>

      {/* BARRA DE CONTROLES INTERATIVOS */}
      <div className="bg-white rounded-2xl border border-slate-200 px-4 py-3 shadow-sm flex flex-col xl:flex-row xl:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 pr-1">
            <SlidersHorizontal size={14} className="text-adasa-dark" />
            Edição:
          </span>
          <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-xl flex-wrap">
            <button
              onClick={() => setSelectedYear("TODOS")}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                selectedYear === "TODOS"
                  ? "bg-white text-adasa-dark shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Todas ({awards.length})
            </button>
            {yearOptions.map((year) => {
              const count = awards.filter((a) => a.award_year === year).length;
              return (
                <button
                  key={year}
                  onClick={() => setSelectedYear(String(year))}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    selectedYear === String(year)
                      ? "bg-white text-adasa-dark shadow-sm"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {year} ({count})
                </button>
              );
            })}
          </div>

          <select
            aria-label="Filtrar por categoria"
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-adasa-mid/20 cursor-pointer"
          >
            <option value="TODOS">Todas as categorias</option>
            <option value="Pública">Pública</option>
            <option value="Residencial">Residencial</option>
            <option value="Comercial">Comercial</option>
            <option value="Industrial">Industrial</option>
          </select>

          <select
            aria-label="Filtrar por fonte alternativa"
            value={selectedSource}
            onChange={(e) => setSelectedSource(e.target.value)}
            className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-adasa-mid/20 cursor-pointer"
          >
            <option value="TODOS">Todas as fontes</option>
            {sourceOptions.map((src) => (
              <option key={src} value={src}>
                {src}
              </option>
            ))}
          </select>
        </div>

        <div className="relative min-w-[230px] xl:w-72">
          <Search
            size={14}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
          />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Buscar premiado, tecnologia, uso..."
            className="w-full pl-9 pr-8 py-1.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white text-xs font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-adasa-mid/20"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery("")}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
              aria-label="Limpar busca"
            >
              <X size={13} />
            </button>
          )}
        </div>
      </div>

      {/* 2. PANORAMA EXECUTIVO — 6 INDICADORES CONSOLIDADOS */}
      <section className="flex flex-col gap-3">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 px-1">
          <div>
            <p className="text-xs font-semibold text-adasa-dark">Panorama Executivo</p>
            <h3 className="text-lg md:text-xl font-bold text-slate-900 tracking-tight">
              Indicadores consolidados do Prêmio Guardião da Água no DF
            </h3>
          </div>
          <p className="text-xs text-slate-500">
            Dados sincronizados em tempo real com o cadastro de premiados e empresas ({summary.totalImages} fotos no acervo)
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex flex-col justify-between gap-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-slate-500">Categoria Pública</p>
                <p className="text-2xl font-bold text-adasa-dark tabular-nums mt-1">
                  {summary.publicCount}{" "}
                  <span className="text-sm font-semibold text-slate-500">
                    {summary.publicCount === 1 ? "edificação" : "edificações"}
                  </span>
                </p>
              </div>
              <div className="p-2.5 rounded-xl bg-slate-100 text-adasa-dark shrink-0">
                <Building2 size={20} />
              </div>
            </div>
            <p className="text-xs text-slate-500 leading-relaxed">
              {filteredAwards
                .filter((a) => a.category === "Pública")
                .slice(0, 3)
                .map((a) => a.awardee_name)
                .join(" · ") || "Nenhum registro público no filtro atual."}
            </p>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex flex-col justify-between gap-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-slate-500">Categoria Residencial</p>
                <p className="text-2xl font-bold text-emerald-700 tabular-nums mt-1">
                  {summary.residentialCount}{" "}
                  <span className="text-sm font-semibold text-slate-500">
                    {summary.residentialCount === 1 ? "edificação" : "edificações"}
                  </span>
                </p>
              </div>
              <div className="p-2.5 rounded-xl bg-slate-100 text-emerald-700 shrink-0">
                <Home size={20} />
              </div>
            </div>
            <p className="text-xs text-slate-500 leading-relaxed">
              {filteredAwards
                .filter((a) => a.category === "Residencial")
                .slice(0, 3)
                .map((a) => a.awardee_name)
                .join(" · ") || "Nenhum registro residencial no filtro atual."}
            </p>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex flex-col justify-between gap-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-slate-500">
                  Categoria Comercial & Industrial
                </p>
                <p className="text-2xl font-bold text-sky-700 tabular-nums mt-1">
                  {summary.commercialCount + summary.industrialCount}{" "}
                  <span className="text-sm font-semibold text-slate-500">
                    {summary.commercialCount + summary.industrialCount === 1
                      ? "empreendimento"
                      : "empreendimentos"}
                  </span>
                </p>
              </div>
              <div className="p-2.5 rounded-xl bg-slate-100 text-sky-700 shrink-0">
                <Store size={20} />
              </div>
            </div>
            <p className="text-xs text-slate-500 leading-relaxed">
              {filteredAwards
                .filter((a) => a.category === "Comercial" || a.category === "Industrial")
                .slice(0, 3)
                .map((a) => a.awardee_name)
                .join(" · ") || "Nenhum registro comercial/industrial no filtro atual."}
            </p>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex flex-col justify-between gap-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-slate-500">Sistemas Híbridos (2+ Fontes)</p>
                <p className="text-2xl font-bold text-slate-900 tabular-nums mt-1">
                  {summary.combinedSystemsCount} de {filteredAwards.length}
                </p>
              </div>
              <div className="p-2.5 rounded-xl bg-slate-100 text-adasa-dark shrink-0">
                <Layers size={20} />
              </div>
            </div>
            <p className="text-xs text-slate-500 leading-relaxed tabular-nums">
              {filteredAwards.length > 0
                ? `${Math.round((summary.combinedSystemsCount / filteredAwards.length) * 100)}% dos sistemas premiados combinam duas fontes alternativas de água.`
                : "Sem dados no filtro atual."}
            </p>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex flex-col justify-between gap-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-slate-500">Empresas Responsáveis</p>
                <p className="text-2xl font-bold text-slate-900 tabular-nums mt-1">
                  {summary.linkedCompaniesCount}{" "}
                  <span className="text-sm font-semibold text-slate-500">
                    vinculadas ({companies.length} total)
                  </span>
                </p>
              </div>
              <div className="p-2.5 rounded-xl bg-slate-100 text-adasa-dark shrink-0">
                <Wrench size={20} />
              </div>
            </div>
            <p className="text-xs text-slate-500 leading-relaxed truncate">
              {companies
                .slice(0, 4)
                .map((c) => c.name)
                .join(" · ") || "Sem empresas responsáveis cadastradas."}
            </p>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex flex-col justify-between gap-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-slate-500">Acervo Técnico Fotográfico</p>
                <p className="text-2xl font-bold text-slate-900 tabular-nums mt-1">
                  {summary.totalImages}{" "}
                  <span className="text-sm font-semibold text-slate-500">registros</span>
                </p>
              </div>
              <div className="p-2.5 rounded-xl bg-slate-100 text-emerald-700 shrink-0">
                <ImageIcon size={20} />
              </div>
            </div>
            <p className="text-xs text-slate-500 leading-relaxed">
              Componentes de captação, tratamento, reservação, hidrometração e pontos de uso final.
            </p>
          </div>
        </div>
      </section>

      {/* 3. PERFIL TÉCNICO DOS SISTEMAS PREMIADOS (GRÁFICOS INTERATIVOS) */}
      <section className="flex flex-col gap-3">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 px-1">
          <div>
            <p className="text-xs font-semibold text-adasa-dark">Perfil Técnico dos Sistemas</p>
            <h3 className="text-lg md:text-xl font-bold text-slate-900 tracking-tight">
              Finalidades não potáveis, fontes alternativas e evolução por edição
            </h3>
          </div>
          <div className="inline-flex items-center gap-1 p-1 bg-white border border-slate-200 rounded-xl shadow-xs self-start">
            <button
              onClick={() => setChartDimension("uses")}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                chartDimension === "uses"
                  ? "bg-adasa-dark text-white shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Usos Não Potáveis
            </button>
            <button
              onClick={() => setChartDimension("sources")}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                chartDimension === "sources"
                  ? "bg-adasa-dark text-white shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Fontes Alternativas
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
          {/* Esquerda: Barras Horizontais (Usos Não Potáveis ou Fontes Alternativas) */}
          <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-6 shadow-sm flex flex-col justify-between gap-4">
            <div>
              <h4 className="text-sm font-bold text-slate-900">
                {chartDimension === "uses"
                  ? "Frequência de usos não potáveis nos sistemas premiados"
                  : "Frequência de fontes alternativas adotadas"}
              </h4>
              <p className="text-xs text-slate-500 mt-0.5">
                Um mesmo sistema pode combinar múltiplas fontes alternativas e diferentes usos finais
              </p>
            </div>

            {activeBarData.length === 0 ? (
              <div className="h-64 flex items-center justify-center text-sm text-slate-400">
                Nenhum registro corresponde aos filtros selecionados.
              </div>
            ) : (
              <div className="w-full" style={{ height: Math.max(250, activeBarData.length * 56) }}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={activeBarData}
                    layout="vertical"
                    margin={{ top: 8, right: 86, left: 8, bottom: 8 }}
                    barCategoryGap="24%"
                  >
                    <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#E2E8F0" />
                    <XAxis
                      type="number"
                      allowDecimals={false}
                      tick={{ fontSize: 11, fill: "#64748B" }}
                      axisLine={{ stroke: "#CBD5E1" }}
                      tickLine={false}
                    />
                    <YAxis
                      type="category"
                      dataKey="shortName"
                      width={205}
                      tick={{ fontSize: 12, fill: "#1E293B", fontWeight: 600 }}
                      axisLine={{ stroke: "#CBD5E1" }}
                      tickLine={false}
                    />
                    <Tooltip
                      cursor={{ fill: "rgba(26, 62, 138, 0.05)" }}
                      content={({ active, payload }) => {
                        if (!active || !payload || payload.length === 0) return null;
                        const row = payload[0].payload;
                        return (
                          <div className="bg-white border border-slate-200 rounded-xl p-3 shadow-lg max-w-xs text-xs space-y-1">
                            <p className="font-bold text-slate-900">{row.name}</p>
                            <p className="text-slate-600 tabular-nums">
                              Presente em <span className="font-bold text-adasa-dark">{row.count}</span>{" "}
                              {row.count === 1 ? "sistema premiado" : "sistemas premiados"} ({row.pct}%)
                            </p>
                          </div>
                        );
                      }}
                    />
                    <Bar dataKey="count" radius={[0, 8, 8, 0]} barSize={28}>
                      {activeBarData.map((entry) => (
                        <Cell key={entry.name} fill={entry.color} />
                      ))}
                      <LabelList
                        dataKey="count"
                        position="right"
                        formatter={(val: any) => {
                          const n = Number(val || 0);
                          const pct =
                            filteredAwards.length > 0
                              ? Math.round((n / filteredAwards.length) * 100)
                              : 0;
                          return `${n} (${pct}%)`;
                        }}
                        style={{ fill: "#0F172A", fontSize: 11, fontWeight: 700 }}
                      />
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>

          {/* Direita: Evolução por Edição (Barras Empilhadas por Categoria) */}
          <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-6 shadow-sm flex flex-col justify-between gap-4">
            <div className="space-y-1">
              <h4 className="text-sm font-bold text-slate-900">
                Premiados por edição e categoria
              </h4>
              <p className="text-xs text-slate-500">
                Distribuição histórica das edificações reconhecidas pela Adasa
              </p>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-2 text-xs text-slate-600">
                {["Pública", "Residencial", "Comercial", "Industrial"].map((cat) => (
                  <span key={cat} className="inline-flex items-center gap-1.5 font-medium">
                    <span
                      className="w-2.5 h-2.5 rounded-sm shrink-0"
                      style={{ backgroundColor: CATEGORY_COLORS[cat] }}
                    />
                    {cat}
                  </span>
                ))}
              </div>
            </div>

            <div className="w-full h-56">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={[...summary.editionBreakdown].reverse()}
                  margin={{ top: 10, right: 12, left: -16, bottom: 4 }}
                  barSize={38}
                >
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                  <XAxis
                    dataKey="year"
                    tick={{ fontSize: 12, fill: "#1E293B", fontWeight: 700 }}
                    axisLine={{ stroke: "#CBD5E1" }}
                    tickLine={false}
                  />
                  <YAxis
                    allowDecimals={false}
                    tick={{ fontSize: 11, fill: "#64748B" }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    cursor={{ fill: "rgba(26, 62, 138, 0.05)" }}
                    content={({ active, payload, label }) => {
                      if (!active || !payload || payload.length === 0) return null;
                      const total = payload.reduce((acc, p) => acc + Number(p.value || 0), 0);
                      return (
                        <div className="bg-white border border-slate-200 rounded-xl p-3 shadow-lg text-xs space-y-1 tabular-nums">
                          <p className="font-bold text-slate-900">
                            Edição {label} · {total} {total === 1 ? "premiado" : "premiados"}
                          </p>
                          {payload
                            .filter((p) => Number(p.value || 0) > 0)
                            .map((p) => (
                              <div key={String(p.dataKey)} className="flex justify-between gap-4">
                                <span className="text-slate-600">{p.name}:</span>
                                <span className="font-bold text-slate-900">{p.value}</span>
                              </div>
                            ))}
                        </div>
                      );
                    }}
                  />
                  <Bar dataKey="Pública" stackId="cat" fill={CATEGORY_COLORS.Pública} radius={[0, 0, 0, 0]} />
                  <Bar dataKey="Residencial" stackId="cat" fill={CATEGORY_COLORS.Residencial} radius={[0, 0, 0, 0]} />
                  <Bar dataKey="Comercial" stackId="cat" fill={CATEGORY_COLORS.Comercial} radius={[6, 6, 0, 0]} />
                  <Bar dataKey="Industrial" stackId="cat" fill={CATEGORY_COLORS.Industrial} radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>

            <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
              <span>Foco em sistemas não potáveis desde 2023</span>
              <span className="font-semibold text-adasa-dark tabular-nums">
                {yearOptions.length} {yearOptions.length === 1 ? "edição" : "edições"} registradas
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* 4. PORTFÓLIO DE INSTITUIÇÕES PREMIADAS (TABELA INTERATIVA) */}
      <section className="flex flex-col gap-3">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 px-1">
          <div>
            <p className="text-xs font-semibold text-adasa-dark">Portfólio de Premiados</p>
            <h3 className="text-lg md:text-xl font-bold text-slate-900 tracking-tight">
              Instituições reconhecidas e características dos sistemas
            </h3>
          </div>
          <p className="text-xs text-slate-500">
            Clique em qualquer linha para abrir a ficha técnica completa e a galeria de fotos abaixo
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-500">
                  <th className="py-3.5 px-5">Instituição Premiada & Edição</th>
                  <th className="py-3.5 px-4 whitespace-nowrap">Categoria / Implantação</th>
                  <th className="py-3.5 px-4">Fontes Alternativas</th>
                  <th className="py-3.5 px-4">Tecnologia & Usos Principais</th>
                  <th className="py-3.5 px-5 text-right whitespace-nowrap">Ficha</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredAwards.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-10 text-center text-sm text-slate-400">
                      Nenhuma instituição premiada encontrada para os filtros aplicados.
                    </td>
                  </tr>
                ) : (
                  filteredAwards.map((award) => {
                    const isSelected = activeAwardId === award.id;
                    const catVis = getCategoryVisual(award.category);
                    const coverImg = award.images?.[0];

                    return (
                      <tr
                        key={award.id}
                        onClick={() => handleSelectAward(award.id, true)}
                        className={`transition-colors cursor-pointer ${
                          isSelected ? "bg-indigo-50/40" : "hover:bg-slate-50/80"
                        }`}
                      >
                        <td className="py-4 px-5 align-top max-w-md">
                          <div className="flex items-start gap-3">
                            {coverImg ? (
                              <img
                                src={coverImg.url}
                                alt={award.awardee_name}
                                className="w-12 h-12 rounded-xl object-cover border border-slate-200 shrink-0 bg-slate-100"
                              />
                            ) : (
                              <span className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-adasa-dark text-white text-xs font-bold tabular-nums shrink-0">
                                {award.award_year || "—"}
                              </span>
                            )}
                            <div className="min-w-0">
                              <p className="text-sm font-semibold text-slate-900 leading-snug">
                                {award.awardee_name}
                              </p>
                              <p className="text-xs text-slate-500 mt-1">
                                {award.award_edition}
                                {award.images && award.images.length > 0
                                  ? ` · ${award.images.length} fotos`
                                  : ""}
                              </p>
                            </div>
                          </div>
                        </td>

                        <td className="py-4 px-4 align-top whitespace-nowrap">
                          <span
                            className={`inline-flex items-center px-2.5 py-0.5 rounded-md text-xs font-semibold border ${catVis.badgeClass}`}
                          >
                            {award.category}
                          </span>
                          <p className="text-xs text-slate-500 tabular-nums mt-1.5">
                            Implantação: {formatImplementationDate(award.implementation_date)}
                          </p>
                        </td>

                        <td className="py-4 px-4 align-top">
                          <div className="flex flex-wrap gap-1.5">
                            {(award.alternative_sources || []).map((src) => (
                              <span
                                key={src}
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-medium bg-slate-100 text-slate-700"
                              >
                                <span
                                  className="w-1.5 h-1.5 rounded-full shrink-0"
                                  style={{ backgroundColor: SOURCE_COLORS[src] || "#1A3E8A" }}
                                />
                                {src}
                              </span>
                            ))}
                          </div>
                        </td>

                        <td className="py-4 px-4 align-top max-w-sm">
                          <p className="text-xs font-semibold text-slate-800 line-clamp-1">
                            {award.treatment_technology || "Tecnologia não especificada"}
                          </p>
                          <p className="text-xs text-slate-500 leading-relaxed mt-0.5 line-clamp-2">
                            {(award.non_potable_uses || []).map(shortenUseLabel).join(" · ") ||
                              "Sem usos especificados"}
                          </p>
                        </td>

                        <td className="py-4 px-5 align-top text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleSelectAward(award.id, true);
                            }}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold text-adasa-dark hover:bg-slate-100 transition-colors cursor-pointer"
                          >
                            <span>Detalhar</span>
                            <ChevronRight size={14} />
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* 5. FICHA TÉCNICA INDIVIDUAL DO SISTEMA PREMIADO */}
      {activeAward && (
        <section ref={detailSectionRef} className="flex flex-col gap-3 scroll-mt-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 px-1">
            <div>
              <p className="text-xs font-semibold text-adasa-dark">Fichas Técnicas dos Sistemas</p>
              <h3 className="text-lg md:text-xl font-bold text-slate-900 tracking-tight">
                Detalhamento operacional, usos não potáveis e acervo fotográfico
              </h3>
            </div>
            <p className="text-xs text-slate-500">
              Selecione uma instituição abaixo para inspecionar seu sistema predial
            </p>
          </div>

          {/* Seletor horizontal das instituições */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 custom-scrollbar">
            {filteredAwards.map((item) => {
              const isSelected = item.id === activeAward.id;
              return (
                <button
                  key={item.id}
                  onClick={() => handleSelectAward(item.id, false)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 border ${
                    isSelected
                      ? "bg-adasa-dark text-white border-adasa-dark shadow-sm"
                      : "bg-white text-slate-700 border-slate-200 hover:bg-slate-100"
                  }`}
                >
                  {item.award_year ? `${item.award_year} · ` : ""}
                  {item.awardee_name}
                </button>
              );
            })}
          </div>

          {/* Ficha Técnica Completa */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            {/* Cabeçalho da Ficha */}
            <div className="p-6 border-b border-slate-100 flex flex-col lg:flex-row lg:items-start justify-between gap-4">
              <div className="space-y-1.5 max-w-4xl">
                <p className="text-xs font-semibold text-adasa-dark">
                  {activeAward.award_edition} · Categoria {activeAward.category} · Resolução ADASA nº 005/2022
                </p>
                <h4 className="text-lg md:text-xl font-bold text-slate-900 leading-snug">
                  {activeAward.awardee_name}
                </h4>
              </div>
              {canManageGuardiao && onOpenManageGuardiao && (
                <button
                  onClick={onOpenManageGuardiao}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap shrink-0 self-start"
                >
                  <span>Editar no cadastro</span>
                  <ArrowRight size={13} />
                </button>
              )}
            </div>

            {/* Faixa de Métricas da Ficha */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 divide-y sm:divide-y-0 sm:divide-x divide-slate-100 bg-slate-50/60 border-b border-slate-100">
              <div className="p-4">
                <p className="text-xs text-slate-500">Ano da Premiação</p>
                <p className="text-sm font-bold text-adasa-dark tabular-nums mt-1">
                  {activeAward.award_year || "—"}
                </p>
              </div>
              <div className="p-4">
                <p className="text-xs text-slate-500">Categoria</p>
                <p className="text-sm font-bold text-slate-900 mt-1">{activeAward.category}</p>
              </div>
              <div className="p-4">
                <p className="text-xs text-slate-500">Data de Implantação</p>
                <p className="text-sm font-bold text-slate-900 tabular-nums mt-1">
                  {formatImplementationDate(activeAward.implementation_date)}
                </p>
              </div>
              <div className="p-4">
                <p className="text-xs text-slate-500">Fontes Alternativas</p>
                <p className="text-sm font-bold text-sky-700 mt-1">
                  {(activeAward.alternative_sources || []).join(" + ") || "—"}
                </p>
              </div>
              <div className="p-4 col-span-2 sm:col-span-1">
                <p className="text-xs text-slate-500">Empresa Responsável</p>
                {activeAward.company ? (
                  <button
                    type="button"
                    onClick={() => setSelectedCompanyModal(activeAward.company)}
                    className="text-sm font-bold text-adasa-dark hover:underline text-left mt-1 cursor-pointer"
                  >
                    {activeAward.company.name}
                  </button>
                ) : (
                  <p className="text-sm font-semibold text-slate-500 mt-1">
                    Gestão / Equipe própria
                  </p>
                )}
              </div>
            </div>

            {/* Corpo da Ficha em 2 Colunas Balanceadas */}
            <div className="grid grid-cols-1 lg:grid-cols-2 divide-y lg:divide-y-0 lg:divide-x divide-slate-100">
              {/* Coluna Esquerda: Resumo + Tecnologia + Usos + Empresa */}
              <div className="p-6 space-y-6">
                <div className="space-y-2">
                  <h5 className="text-sm font-bold text-slate-900">Resumo do Sistema</h5>
                  <p className="text-sm text-slate-600 leading-relaxed whitespace-pre-line">
                    {activeAward.system_description || "Descrição técnica ainda não registrada."}
                  </p>
                </div>

                <div className="pt-5 border-t border-slate-100 space-y-2">
                  <h5 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                    <Wrench size={15} className="text-adasa-dark" />
                    Tecnologia de Tratamento
                  </h5>
                  <p className="text-sm text-slate-700 font-medium leading-relaxed">
                    {activeAward.treatment_technology || "Não especificada."}
                  </p>
                </div>

                <div className="pt-5 border-t border-slate-100 space-y-2.5">
                  <h5 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                    <Droplets size={15} className="text-sky-700" />
                    Usos Não Potáveis ({activeAward.non_potable_uses?.length || 0})
                  </h5>
                  <ul className="space-y-2">
                    {(activeAward.non_potable_uses || []).map((useItem) => (
                      <li
                        key={useItem}
                        className="flex items-start gap-2.5 text-sm text-slate-700"
                      >
                        <CheckCircle2
                          size={15}
                          className="text-emerald-600 shrink-0 mt-0.5"
                        />
                        <span>{useItem}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {activeAward.company && (
                  <div className="pt-5 border-t border-slate-100 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <h5 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                        <Building2 size={15} className="text-adasa-dark" />
                        Empresa Responsável
                      </h5>
                      <button
                        type="button"
                        onClick={() => setSelectedCompanyModal(activeAward.company)}
                        className="text-xs font-semibold text-adasa-dark hover:underline cursor-pointer"
                      >
                        Ver detalhes
                      </button>
                    </div>
                    <p className="text-sm font-semibold text-slate-900">
                      {activeAward.company.name}
                    </p>
                    {activeAward.company.description && (
                      <p className="text-xs text-slate-600 leading-relaxed">
                        {activeAward.company.description}
                      </p>
                    )}
                  </div>
                )}
              </div>

              {/* Coluna Direita: Principais Componentes do Sistema (Galeria Fotográfica) */}
              <div className="p-6 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <h5 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                    <ImageIcon size={15} className="text-adasa-dark" />
                    Principais Componentes do Sistema ({activeAward.images?.length || 0})
                  </h5>
                  <span className="text-xs text-slate-400">Clique na foto para ampliar</span>
                </div>

                {!activeAward.images || activeAward.images.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-10 text-center text-xs text-slate-400">
                    Nenhuma imagem cadastrada para este sistema.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {activeAward.images.map((img, idx) => (
                      <button
                        key={img.id}
                        type="button"
                        onClick={() => openLightbox(activeAward, idx)}
                        className="group text-left rounded-xl overflow-hidden border border-slate-200 bg-slate-50 hover:border-adasa-mid transition-all cursor-pointer flex flex-col"
                      >
                        <div className="aspect-[4/3] w-full overflow-hidden bg-slate-100">
                          <img
                            src={img.url}
                            alt={img.caption || img.file_name}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                          />
                        </div>
                        <div className="px-3 py-2 bg-white border-t border-slate-100">
                          <p className="text-xs font-semibold text-slate-700 line-clamp-1">
                            {img.caption || img.file_name}
                          </p>
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>
      )}

      {/* 6. CRITÉRIOS DA PREMIAÇÃO & PANORAMA HISTÓRICO DF (CAESB 2013–2025) */}
      <section className="flex flex-col gap-3">
        <div className="px-1">
          <p className="text-xs font-semibold text-adasa-dark">
            Contexto Regulatório · Informativo Guardião da Água 2026
          </p>
          <h3 className="text-lg md:text-xl font-bold text-slate-900 tracking-tight">
            Critérios de avaliação e panorama de sistemas não potáveis no Distrito Federal
          </h3>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-6">
          {/* 5 Critérios da Premiação */}
          <div>
            <p className="text-sm font-bold text-slate-900 mb-5 flex items-center gap-2">
              <Sparkles size={15} className="text-adasa-dark" />
              5 Critérios do Prêmio Guardião da Água (Resolução ADASA nº 005/2022)
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-5">
              {AWARD_CRITERIA.map((item, idx) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.step}
                    className={`flex flex-col gap-2 ${
                      idx > 0 ? "lg:border-l lg:border-slate-100 lg:pl-5" : ""
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-adasa-dark tabular-nums">
                        Critério {item.step}
                      </span>
                      <Icon size={15} className="text-sky-700" />
                    </div>
                    <h4 className="text-sm font-bold text-slate-900">{item.title}</h4>
                    <p className="text-xs text-slate-500 leading-relaxed">{item.desc}</p>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Panorama Histórico Caesb (2013–2025) */}
          <div className="pt-6 border-t border-slate-100 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
            <div className="lg:col-span-5 space-y-4">
              <div>
                <p className="text-xs font-semibold text-sky-700">
                  Histórico de Projetos Aprovados pela Caesb (2013–2025)
                </p>
                <p className="text-3xl font-extrabold text-adasa-dark tabular-nums mt-1">
                  704 projetos aprovados
                </p>
                <p className="text-xs text-slate-500 leading-relaxed mt-1">
                  Sistemas prediais de água não potável distribuídos pelas Regiões Administrativas
                  do Distrito Federal, com predominância de aproveitamento de águas pluviais para
                  jardinagem, limpeza de áreas comuns e descargas sanitárias.
                </p>
              </div>

              <div className="space-y-3 pt-2">
                {CAESB_SYSTEM_TYPES.map((t) => (
                  <div key={t.label} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-slate-700">{t.label}</span>
                      <span className="font-bold text-slate-900 tabular-nums">
                        {t.count} ({t.pct.toLocaleString("pt-BR")}%)
                      </span>
                    </div>
                    <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className="h-full rounded-full"
                        style={{ width: `${t.pct}%`, backgroundColor: t.color }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="lg:col-span-7">
              <p className="text-xs font-bold text-slate-700 mb-2">
                Regiões Administrativas (RAs) com maior número de projetos aprovados
              </p>
              <div className="w-full h-60">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={CAESB_RA_HISTORY}
                    layout="vertical"
                    margin={{ top: 4, right: 48, left: 8, bottom: 4 }}
                    barCategoryGap="22%"
                  >
                    <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#E2E8F0" />
                    <XAxis
                      type="number"
                      tick={{ fontSize: 11, fill: "#64748B" }}
                      axisLine={{ stroke: "#CBD5E1" }}
                      tickLine={false}
                    />
                    <YAxis
                      type="category"
                      dataKey="ra"
                      width={118}
                      tick={{ fontSize: 12, fill: "#1E293B", fontWeight: 600 }}
                      axisLine={{ stroke: "#CBD5E1" }}
                      tickLine={false}
                    />
                    <Tooltip
                      cursor={{ fill: "rgba(26, 62, 138, 0.05)" }}
                      formatter={(val: any) => [`${val} projetos`, "Aprovados (Caesb)"]}
                      contentStyle={{
                        borderRadius: "12px",
                        border: "1px solid #E2E8F0",
                        fontSize: "12px",
                      }}
                    />
                    <Bar dataKey="projetos" fill="#1A3E8A" radius={[0, 6, 6, 0]} barSize={20}>
                      <LabelList
                        dataKey="projetos"
                        position="right"
                        style={{ fill: "#0F172A", fontSize: 11, fontWeight: 700 }}
                      />
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 7. CONTATO E REFERÊNCIA OFICIAL */}
      <section className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="space-y-2 max-w-2xl">
          <p className="text-xs font-semibold text-adasa-dark">Contato e Referência Oficial</p>
          <h4 className="text-base font-bold text-slate-900">
            Agência Reguladora de Águas, Energia e Saneamento Básico do Distrito Federal (Adasa)
          </h4>
          <p className="text-xs text-slate-600">
            Superintendência de Abastecimento de Água e Esgoto — SAE · Prêmio Guardião da Água
          </p>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-1 text-xs text-slate-500">
            <span className="inline-flex items-center gap-1.5 font-medium text-slate-700">
              <ShieldCheck size={13} className="text-adasa-dark" />
              Resolução ADASA nº 005/2022
            </span>
            <span aria-hidden="true">·</span>
            <span>Informativo Prêmio Guardião da Água 2026</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <a
            href="https://www.adasa.df.gov.br"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-adasa-dark hover:bg-adasa-hover text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
          >
            <span>Portal Oficial da Adasa</span>
            <ExternalLink size={14} />
          </a>
        </div>
      </section>

      {/* MODAL: DETALHES DA EMPRESA RESPONSÁVEL */}
      {selectedCompanyModal && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setSelectedCompanyModal(null)}
        >
          <div
            className="bg-white rounded-2xl border border-slate-200 shadow-xl max-w-lg w-full p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-semibold text-adasa-dark">
                  Empresa Responsável · Sistema Não Potável
                </p>
                <h4 className="text-lg font-bold text-slate-900 mt-0.5">
                  {selectedCompanyModal.name}
                </h4>
              </div>
              <button
                type="button"
                onClick={() => setSelectedCompanyModal(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
                aria-label="Fechar detalhes da empresa"
              >
                <X size={18} />
              </button>
            </div>

            {selectedCompanyModal.description && (
              <div className="pt-3 border-t border-slate-100">
                <p className="text-xs font-semibold text-slate-500 mb-1">Descrição</p>
                <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-line">
                  {selectedCompanyModal.description}
                </p>
              </div>
            )}

            <div className="pt-3 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              {selectedCompanyModal.contact_name && (
                <div className="flex items-center gap-2 text-slate-700">
                  <User size={14} className="text-adasa-dark shrink-0" />
                  <span>{selectedCompanyModal.contact_name}</span>
                </div>
              )}
              {selectedCompanyModal.phone && (
                <div className="flex items-center gap-2 text-slate-700">
                  <Phone size={14} className="text-adasa-dark shrink-0" />
                  <span>{selectedCompanyModal.phone}</span>
                </div>
              )}
              {selectedCompanyModal.email && (
                <div className="flex items-center gap-2 text-slate-700">
                  <Mail size={14} className="text-adasa-dark shrink-0" />
                  <span className="truncate">{selectedCompanyModal.email}</span>
                </div>
              )}
              {selectedCompanyModal.website && isSafeExternalUrl(selectedCompanyModal.website) && (
                <div className="flex items-center gap-2">
                  <Globe size={14} className="text-adasa-dark shrink-0" />
                  <a
                    href={selectedCompanyModal.website}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-semibold text-adasa-dark hover:underline inline-flex items-center gap-1 truncate"
                  >
                    <span>Visitar site</span>
                    <ExternalLink size={12} />
                  </a>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* LIGHTBOX DA GALERIA DE COMPONENTES */}
      {lightboxState && lightboxState.images[lightboxState.index] && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setLightboxState(null)}
        >
          <div
            className="bg-white rounded-2xl overflow-hidden max-w-4xl w-full shadow-2xl border border-slate-200"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between gap-4">
              <span className="text-sm font-semibold text-slate-900 inline-flex items-center gap-2 truncate">
                <ImageIcon size={16} className="text-adasa-dark shrink-0" />
                {lightboxState.images[lightboxState.index].caption}
                <span className="text-xs font-normal text-slate-400 tabular-nums">
                  ({lightboxState.index + 1} / {lightboxState.images.length})
                </span>
              </span>
              <button
                type="button"
                onClick={() => setLightboxState(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
                aria-label="Fechar galeria"
              >
                <X size={18} />
              </button>
            </div>

            <div className="relative bg-slate-950 flex items-center justify-center min-h-[320px] max-h-[75vh]">
              <img
                src={lightboxState.images[lightboxState.index].url}
                alt={lightboxState.images[lightboxState.index].caption}
                className="max-h-[75vh] w-auto object-contain"
              />
              {lightboxState.images.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={() =>
                      setLightboxState((prev) =>
                        prev
                          ? {
                              ...prev,
                              index:
                                (prev.index - 1 + prev.images.length) % prev.images.length,
                            }
                          : null
                      )
                    }
                    className="absolute left-3 top-1/2 -translate-y-1/2 p-2.5 rounded-full bg-white/90 hover:bg-white text-slate-900 shadow-lg cursor-pointer"
                    aria-label="Imagem anterior"
                  >
                    <ChevronLeft size={20} />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setLightboxState((prev) =>
                        prev
                          ? { ...prev, index: (prev.index + 1) % prev.images.length }
                          : null
                      )
                    }
                    className="absolute right-3 top-1/2 -translate-y-1/2 p-2.5 rounded-full bg-white/90 hover:bg-white text-slate-900 shadow-lg cursor-pointer"
                    aria-label="Próxima imagem"
                  >
                    <ChevronRight size={20} />
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
