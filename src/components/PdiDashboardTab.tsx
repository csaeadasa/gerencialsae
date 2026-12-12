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
  FlaskConical,
  Share2,
  ArrowRight,
  ChevronRight,
  CheckCircle2,
  Clock,
  Building2,
  Wallet,
  Layers,
  Award,
  Users,
  FileText,
  Image as ImageIcon,
  ExternalLink,
  Phone,
  Scale,
  ShieldCheck,
  Leaf,
  Eye,
  X,
  FolderKanban,
  SlidersHorizontal,
} from "lucide-react";
import type { PdiCycle, PdiProject, PdiTeamMember } from "./PdiProjectsTab";

interface PdiDashboardTabProps {
  showToast?: (title: string, message: string, type: "success" | "error" | "warning" | "info") => void;
  onOpenManagePdi?: () => void;
  canManagePdi?: boolean;
}

type InvestmentMode = "pdi" | "total";

const CYCLE_CHART_COLORS = ["#1A3E8A", "#0284C7", "#4F46E5", "#008A3F", "#334155"];

function formatCurrencyBRL(value: number | null | undefined): string {
  const num = Number(value || 0);
  return num.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function formatCompactBRL(value: number): string {
  if (!Number.isFinite(value) || value === 0) return "R$ 0";
  if (Math.abs(value) >= 1_000_000) {
    return `R$ ${(value / 1_000_000).toLocaleString("pt-BR", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })} mi`;
  }
  if (Math.abs(value) >= 1_000) {
    return `R$ ${(value / 1_000).toLocaleString("pt-BR", {
      minimumFractionDigits: 1,
      maximumFractionDigits: 1,
    })} mil`;
  }
  return formatCurrencyBRL(value);
}

function buildShortProjectTitle(name: string): string {
  const clean = (name || "").trim();
  if (/wi-sun|micromedi/i.test(clean)) return "Micromedição Wi-SUN";
  if (/lago parano/i.test(clean)) return "Lago Paranoá (Bacia-Lago)";
  if (/microcontaminantes/i.test(clean)) return "Microcontaminantes e Vírus";
  if (/arboviroses|vigilância epidemiológica/i.test(clean)) return "Arboviroses em Esgotos";
  if (/vigie águas|geoespacial/i.test(clean)) return "Vigie Águas (Reservatórios)";
  return clean.length > 34 ? `${clean.slice(0, 32)}…` : clean;
}

function getNormaForCycle(cycle: string): string {
  if (/1[°º]?\s*ciclo/i.test(cycle)) return "Res. nº 23/2023";
  if (/2[°º]?\s*ciclo/i.test(cycle)) return "Res. nº 57/2025";
  return "Res. ADASA nº 13/2021";
}

function getStatusVisual(status: string): {
  label: string;
  barColor: string;
  textClass: string;
  dotColor: string;
} {
  switch (status) {
    case "Concluído":
      return {
        label: "Concluído",
        barColor: "#008A3F",
        textClass: "text-emerald-700",
        dotColor: "bg-emerald-600",
      };
    case "Em Andamento":
      return {
        label: "Em Andamento",
        barColor: "#1A3E8A",
        textClass: "text-adasa-dark",
        dotColor: "bg-adasa-dark",
      };
    case "Em Aprovação":
      return {
        label: "Em Aprovação",
        barColor: "#D97706",
        textClass: "text-amber-700",
        dotColor: "bg-amber-600",
      };
    case "Não Iniciado":
    default:
      return {
        label: status || "Não Iniciado",
        barColor: "#94A3B8",
        textClass: "text-slate-600",
        dotColor: "bg-slate-400",
      };
  }
}

function isSafeUrl(url: string | null | undefined): boolean {
  if (!url) return false;
  if (url.startsWith("/api/reg/pdi/media/")) return true;
  try {
    const parsed = new URL(url);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

export function PdiDashboardTab({
  showToast,
  onOpenManagePdi,
  canManagePdi = false,
}: PdiDashboardTabProps) {
  const [projects, setProjects] = useState<PdiProject[]>([]);
  const [team, setTeam] = useState<PdiTeamMember[]>([]);
  const [cycles, setCycles] = useState<PdiCycle[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [selectedCycle, setSelectedCycle] = useState<string>("TODOS");
  const [selectedStatus, setSelectedStatus] = useState<string>("TODOS");
  const [investmentMode, setInvestmentMode] = useState<InvestmentMode>("pdi");
  const [activeProjectId, setActiveProjectId] = useState<number | null>(null);
  const [selectedMember, setSelectedMember] = useState<PdiTeamMember | null>(null);
  const [lightboxImage, setLightboxImage] = useState<{ url: string; title: string } | null>(null);

  const detailSectionRef = useRef<HTMLDivElement | null>(null);

  const loadDashboardData = async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const [projRes, teamRes, optRes] = await Promise.all([
        fetch("/api/reg/pdi/projects"),
        fetch("/api/reg/pdi/team"),
        fetch("/api/reg/pdi/options"),
      ]);
      if (!projRes.ok) {
        throw new Error(`Erro ao carregar projetos PDI (${projRes.status}).`);
      }
      const projJson = await projRes.json();
      const teamJson = teamRes.ok ? await teamRes.json() : { success: true, data: [] };
      const optJson = optRes.ok ? await optRes.json() : { success: true, data: { cycles: [] } };

      const list: PdiProject[] = Array.isArray(projJson?.data)
        ? [...projJson.data].sort((a, b) => a.id - b.id)
        : [];
      setProjects(list);
      setTeam(Array.isArray(teamJson?.data) ? teamJson.data : []);
      const cycleRows: PdiCycle[] = Array.isArray(optJson?.data?.cycles)
        ? optJson.data.cycles.map((c: any) => ({
            id: c.id,
            name: c.name,
            management_resource: Number(c.management_resource || 0),
            notes: c.notes || "",
          }))
        : [];
      setCycles(cycleRows);
      if (list.length > 0) {
        setActiveProjectId((prev) => (prev && list.some((p) => p.id === prev) ? prev : list[0].id));
      }
    } catch (err: any) {
      const message = err?.message || "Não foi possível carregar os dados do Painel PDI.";
      setLoadError(message);
      if (showToast) {
        showToast("Erro no Painel PDI", message, "error");
      }
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadDashboardData();
  }, []);

  const cycleOptions = useMemo(() => {
    const set = new Set<string>();
    cycles.forEach((c) => {
      if (c.name) set.add(c.name);
    });
    projects.forEach((p) => {
      if (p.cycle) set.add(p.cycle);
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b, "pt-BR"));
  }, [cycles, projects]);

  const managementByCycle = useMemo(() => {
    const map = new Map<string, number>();
    cycles.forEach((c) => {
      map.set(c.name, Number(c.management_resource || 0));
    });
    return map;
  }, [cycles]);

  const cycleColorMap = useMemo(() => {
    const map: Record<string, string> = {};
    cycleOptions.forEach((c, idx) => {
      map[c] = CYCLE_CHART_COLORS[idx % CYCLE_CHART_COLORS.length];
    });
    return map;
  }, [cycleOptions]);

  const filteredProjects = useMemo(() => {
    return projects.filter((p) => {
      const matchCycle = selectedCycle === "TODOS" || p.cycle === selectedCycle;
      const matchStatus = selectedStatus === "TODOS" || p.status === selectedStatus;
      return matchCycle && matchStatus;
    });
  }, [projects, selectedCycle, selectedStatus]);

  useEffect(() => {
    if (filteredProjects.length === 0) {
      setActiveProjectId(null);
      return;
    }
    if (!activeProjectId || !filteredProjects.some((p) => p.id === activeProjectId)) {
      setActiveProjectId(filteredProjects[0].id);
    }
  }, [filteredProjects, activeProjectId]);

  const projectCodeMap = useMemo(() => {
    const map = new Map<number, string>();
    projects.forEach((p, idx) => {
      map.set(p.id, `P${idx + 1}`);
    });
    return map;
  }, [projects]);

  const getMetricValue = (p: PdiProject): number =>
    investmentMode === "total" ? Number(p.total_investment || 0) : Number(p.pdi_investment || 0);

  const summary = useMemo(() => {
    const totalPdiProjects = filteredProjects.reduce((acc, p) => acc + Number(p.pdi_investment || 0), 0);
    const totalPartner = filteredProjects.reduce((acc, p) => acc + Number(p.partner_investment || 0), 0);
    const totalGlobalProjects = filteredProjects.reduce((acc, p) => acc + Number(p.total_investment || 0), 0);

    const activeCyclesList =
      selectedCycle === "TODOS" ? cycleOptions : cycleOptions.filter((c) => c === selectedCycle);
    const totalManagementResource = activeCyclesList.reduce(
      (acc, c) => acc + Number(managementByCycle.get(c) || 0),
      0
    );

    const totalPdi = totalPdiProjects + totalManagementResource;
    const totalGlobal = totalGlobalProjects + totalManagementResource;
    const activeTotal = investmentMode === "total" ? totalGlobal : totalPdi;

    const completed = filteredProjects.filter((p) => p.status === "Concluído");
    const inProgress = filteredProjects.filter((p) => p.status === "Em Andamento");
    const planned = filteredProjects.filter(
      (p) => p.status === "Não Iniciado" || p.status === "Em Aprovação"
    );

    const avgExecutionAll =
      filteredProjects.length > 0
        ? filteredProjects.reduce((acc, p) => acc + Number(p.physical_execution || 0), 0) /
          filteredProjects.length
        : 0;

    const avgExecutionRunning =
      inProgress.length > 0
        ? inProgress.reduce((acc, p) => acc + Number(p.physical_execution || 0), 0) /
          inProgress.length
        : 0;

    const cycleBreakdown = cycleOptions.map((cycle) => {
      const items = filteredProjects.filter((p) => p.cycle === cycle);
      const pdiProjectsSum = items.reduce((acc, p) => acc + Number(p.pdi_investment || 0), 0);
      const partnerSum = items.reduce((acc, p) => acc + Number(p.partner_investment || 0), 0);
      const managementResource =
        selectedCycle === "TODOS" || selectedCycle === cycle
          ? Number(managementByCycle.get(cycle) || 0)
          : 0;
      const pdiSum = pdiProjectsSum + managementResource;
      const globalSum = pdiProjectsSum + managementResource + partnerSum;
      return {
        cycle,
        norma: getNormaForCycle(cycle),
        count: items.length,
        pdiProjectsSum,
        managementResource,
        pdiSum,
        partnerSum,
        globalSum,
        selectedSum: investmentMode === "total" ? globalSum : pdiSum,
        color: cycleColorMap[cycle] || "#1A3E8A",
      };
    });

    const partnerCounts = new Map<string, number>();
    filteredProjects.forEach((p) => {
      const partner = (p.partner || "Não informado").trim();
      partnerCounts.set(partner, (partnerCounts.get(partner) || 0) + 1);
    });
    const partnersList = Array.from(partnerCounts.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count);

    const topProject =
      filteredProjects.length > 0
        ? [...filteredProjects].sort((a, b) => getMetricValue(b) - getMetricValue(a))[0]
        : null;

    return {
      totalPdiProjects,
      totalManagementResource,
      totalPdi,
      totalPartner,
      totalGlobal,
      activeTotal,
      completed,
      inProgress,
      planned,
      avgExecutionAll,
      avgExecutionRunning,
      cycleBreakdown,
      partnersList,
      topProject,
    };
  }, [filteredProjects, cycleOptions, cycleColorMap, managementByCycle, selectedCycle, investmentMode]);

  const chartData = useMemo(() => {
    return [...filteredProjects]
      .sort((a, b) => getMetricValue(b) - getMetricValue(a))
      .map((p) => {
        const code = projectCodeMap.get(p.id) || "P";
        const val = getMetricValue(p);
        return {
          id: p.id,
          code,
          label: `${code} · ${buildShortProjectTitle(p.project_name)}`,
          sublabel: `${p.partner || "—"} · ${p.duration_years ? `${p.duration_years} anos` : p.horizon || "—"}`,
          fullName: p.project_name,
          cycle: p.cycle,
          partner: p.partner || "—",
          horizon: p.horizon || "—",
          value: val,
          valueMillions: Number((val / 1_000_000).toFixed(4)),
          pdiInvestment: Number(p.pdi_investment || 0),
          partnerInvestment: Number(p.partner_investment || 0),
          totalInvestment: Number(p.total_investment || 0),
          color: cycleColorMap[p.cycle] || "#1A3E8A",
        };
      });
  }, [filteredProjects, projectCodeMap, cycleColorMap, investmentMode]);

  const activeProject = useMemo(() => {
    if (!activeProjectId) return null;
    return filteredProjects.find((p) => p.id === activeProjectId) || null;
  }, [filteredProjects, activeProjectId]);

  const handleSelectProject = (projectId: number, scrollToDetail = false) => {
    setActiveProjectId(projectId);
    if (scrollToDetail && detailSectionRef.current) {
      detailSectionRef.current.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  const handleSharePanel = () => {
    const shareUrl = `${window.location.origin}${window.location.pathname}?public=reg_pdi_painel`;
    if (navigator.clipboard?.writeText) {
      navigator.clipboard
        .writeText(shareUrl)
        .then(() => {
          showToast?.(
            "Link Copiado",
            "O link público do Painel PDI Adasa/Caesb foi copiado para a área de transferência.",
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

  if (isLoading) {
    return (
      <div className="w-full bg-slate-50 rounded-3xl p-6 md:p-8 border border-slate-200 flex flex-col gap-6">
        <div className="bg-adasa-dark rounded-3xl p-8 h-40 animate-pulse" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="bg-white rounded-2xl border border-slate-200 p-6 h-32 animate-pulse" />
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
          <FlaskConical size={28} />
        </div>
        <div className="space-y-1 max-w-md">
          <h3 className="text-base font-bold text-slate-900">Não foi possível carregar o Painel PDI</h3>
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

  if (projects.length === 0) {
    return (
      <div className="w-full bg-slate-50 rounded-3xl p-10 border border-slate-200 text-center flex flex-col items-center justify-center gap-4 min-h-[380px]">
        <div className="p-4 rounded-2xl bg-white border border-slate-200 text-adasa-dark">
          <FlaskConical size={30} />
        </div>
        <div className="space-y-1.5 max-w-lg">
          <h3 className="text-lg font-bold text-slate-900">Nenhum projeto PDI cadastrado</h3>
          <p className="text-sm text-slate-500">
            Cadastre projetos do Programa PDI Adasa/Caesb para visualizar indicadores consolidados,
            alocação de recursos e acompanhamento físico neste painel.
          </p>
        </div>
        {canManagePdi && onOpenManagePdi && (
          <button
            onClick={onOpenManagePdi}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-adasa-dark hover:bg-adasa-hover text-white text-xs font-semibold transition-colors cursor-pointer"
          >
            <span>Abrir Gerenciar PDI Adasa/Caesb</span>
            <ArrowRight size={14} />
          </button>
        )}
      </div>
    );
  }

  const cycle1 = summary.cycleBreakdown.find((c) => /1[°º]?\s*ciclo/i.test(c.cycle));
  const cycle2 = summary.cycleBreakdown.find((c) => /2[°º]?\s*ciclo/i.test(c.cycle));

  return (
    <div className="w-full bg-slate-50 rounded-3xl p-5 md:p-8 border border-slate-200 text-left flex flex-col gap-6">
      {/* 1. HERO EXECUTIVO (Inspirado no Slide 1 — Identidade Visual ADASA) */}
      <section className="bg-adasa-dark rounded-3xl p-6 md:p-8 text-white relative overflow-hidden shadow-lg border border-slate-800">
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-5">
          <div className="space-y-2.5 max-w-3xl">
            <p className="text-xs font-medium text-adasa-light">
              Pesquisa, Desenvolvimento e Inovação · Saneamento no Distrito Federal
            </p>
            <h2 className="text-2xl md:text-3xl font-bold tracking-tight leading-tight text-balance">
              Programa PDI Adasa/Caesb
            </h2>
            <p className="text-sm text-white/80 leading-relaxed max-w-2xl">
              Panorama regulatório, alocação de recursos e situação de execução dos projetos de
              Pesquisa, Desenvolvimento e Inovação em saneamento básico no Distrito Federal.
            </p>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-1 text-xs text-white/75">
              <span>Resolução ADASA nº 13/2021</span>
              <span aria-hidden="true" className="text-white/40">·</span>
              <span>1° Ciclo · Res. nº 23/2023</span>
              <span aria-hidden="true" className="text-white/40">·</span>
              <span>2° Ciclo · Res. nº 57/2025</span>
              <span aria-hidden="true" className="text-white/40">·</span>
              <span>Superintendência de Abastecimento de Água e Esgoto (SAE)</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {canManagePdi && onOpenManagePdi && (
              <button
                onClick={onOpenManagePdi}
                className="inline-flex items-center gap-2 px-4 py-2 bg-white text-adasa-dark hover:bg-slate-100 transition-colors rounded-xl text-xs font-semibold shadow-sm cursor-pointer whitespace-nowrap shrink-0"
              >
                <FolderKanban size={14} />
                <span>Gerenciar Projetos</span>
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

      {/* DESTAQUES PRINCIPAIS EM BOXES INDEPENDENTES */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm flex flex-col justify-between gap-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-semibold text-slate-500">
                {investmentMode === "total"
                  ? "Investimento Global (PDI + Parceiros)"
                  : "Investimento PDI Aprovado (Tarifa)"}
              </p>
              <p className="text-3xl md:text-4xl font-extrabold tracking-tight text-adasa-dark tabular-nums mt-2 leading-none">
                {formatCompactBRL(summary.activeTotal)}
              </p>
            </div>
            <div className="p-3 rounded-xl bg-slate-100 text-adasa-dark shrink-0">
              <Wallet size={22} />
            </div>
          </div>
          <p className="text-xs text-slate-500 tabular-nums pt-3 border-t border-slate-100 leading-relaxed">
            {formatCurrencyBRL(summary.activeTotal)}
            {summary.totalManagementResource > 0
              ? ` · Inclui ${formatCurrencyBRL(summary.totalManagementResource)} em gerenciamento`
              : ""}
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm flex flex-col justify-between gap-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-semibold text-slate-500">Portfólio de Projetos</p>
              <div className="flex items-baseline gap-2 mt-2">
                <p className="text-3xl md:text-4xl font-extrabold tracking-tight text-slate-900 tabular-nums leading-none">
                  {filteredProjects.length}
                </p>
                <span className="text-base font-bold text-slate-700">
                  {filteredProjects.length === 1 ? "projeto" : "projetos"}
                </span>
              </div>
            </div>
            <div className="p-3 rounded-xl bg-slate-100 text-sky-700 shrink-0">
              <FlaskConical size={22} />
            </div>
          </div>
          <p className="text-xs text-slate-500 pt-3 border-t border-slate-100 leading-relaxed">
            {summary.cycleBreakdown
              .filter((c) => c.count > 0)
              .map((c) => `${c.count} no ${c.cycle}`)
              .join(" · ") || "Sem projetos no filtro atual"}
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm flex flex-col justify-between gap-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-semibold text-slate-500">Situação do Portfólio</p>
              <div className="flex items-baseline flex-wrap gap-x-2 gap-y-1 mt-2">
                <p className="text-3xl md:text-4xl font-extrabold tracking-tight text-emerald-700 tabular-nums leading-none">
                  {summary.avgExecutionAll.toLocaleString("pt-BR", {
                    minimumFractionDigits: 1,
                    maximumFractionDigits: 1,
                  })}
                  %
                </p>
                <span className="text-sm font-semibold text-slate-500">execução média</span>
              </div>
            </div>
            <div className="p-3 rounded-xl bg-slate-100 text-emerald-700 shrink-0">
              <CheckCircle2 size={22} />
            </div>
          </div>
          <p className="text-xs text-slate-500 tabular-nums pt-3 border-t border-slate-100 leading-relaxed">
            {summary.completed.length} concluído{summary.completed.length === 1 ? "" : "s"} ·{" "}
            {summary.inProgress.length} em andamento · {summary.planned.length} previsto
            {summary.planned.length === 1 ? "" : "s"}
          </p>
        </div>
      </section>

      {/* BARRA DE CONTROLES INTERATIVOS (Filtros funcionais de Ciclo, Situação e Base Financeira) */}
      <div className="bg-white rounded-2xl border border-slate-200 px-4 py-3 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 pr-1">
            <SlidersHorizontal size={14} className="text-adasa-dark" />
            Ciclo:
          </span>
          <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-xl">
            <button
              onClick={() => setSelectedCycle("TODOS")}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                selectedCycle === "TODOS"
                  ? "bg-white text-adasa-dark shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Todos ({projects.length})
            </button>
            {cycleOptions.map((cycle) => {
              const count = projects.filter((p) => p.cycle === cycle).length;
              return (
                <button
                  key={cycle}
                  onClick={() => setSelectedCycle(cycle)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    selectedCycle === cycle
                      ? "bg-white text-adasa-dark shadow-sm"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {cycle} ({count})
                </button>
              );
            })}
          </div>

          <select
            aria-label="Filtrar por situação"
            value={selectedStatus}
            onChange={(e) => setSelectedStatus(e.target.value)}
            className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-adasa-mid/20 cursor-pointer"
          >
            <option value="TODOS">Todas as situações</option>
            <option value="Concluído">Concluído</option>
            <option value="Em Andamento">Em Andamento</option>
            <option value="Não Iniciado">Não Iniciado</option>
            <option value="Em Aprovação">Em Aprovação</option>
          </select>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs font-medium text-slate-500 whitespace-nowrap">Base de valores:</span>
          <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-xl">
            <button
              onClick={() => setInvestmentMode("pdi")}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                investmentMode === "pdi"
                  ? "bg-white text-adasa-dark shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              PDI (Tarifa)
            </button>
            <button
              onClick={() => setInvestmentMode("total")}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                investmentMode === "total"
                  ? "bg-white text-adasa-dark shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Total (PDI + Parceiro)
            </button>
          </div>
        </div>
      </div>

      {/* 2. PANORAMA EXECUTIVO — 6 INDICADORES CONSOLIDADOS (Inspirado no Slide 2) */}
      <section className="flex flex-col gap-3">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 px-1">
          <div>
            <p className="text-xs font-semibold text-adasa-dark">Panorama Executivo</p>
            <h3 className="text-lg md:text-xl font-bold text-slate-900 tracking-tight">
              Indicadores consolidados do Programa PDI no Distrito Federal
            </h3>
          </div>
          <p className="text-xs text-slate-500">
            Dados sincronizados em tempo real com o cadastro PDI ({team.length} membros de equipe)
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {/* Card 1: Investimento Total */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex flex-col justify-between gap-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-slate-500">
                  {investmentMode === "total" ? "Investimento Global" : "Investimento PDI (Tarifa)"}
                </p>
                <p className="text-2xl font-bold text-slate-900 tabular-nums mt-1">
                  {formatCompactBRL(summary.activeTotal)}
                </p>
              </div>
              <div className="p-2.5 rounded-xl bg-slate-100 text-adasa-dark shrink-0">
                <Wallet size={20} />
              </div>
            </div>
            <p className="text-xs text-slate-500 leading-relaxed tabular-nums">
              Projetos: {formatCurrencyBRL(summary.totalPdiProjects)} · Gerenciamento:{" "}
              {formatCurrencyBRL(summary.totalManagementResource)}
              {investmentMode === "total" && summary.totalPartner > 0
                ? ` · Parceiros: ${formatCurrencyBRL(summary.totalPartner)}`
                : ""}
            </p>
          </div>

          {/* Card 2: 1° Ciclo */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex flex-col justify-between gap-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-slate-500">1° Ciclo · Res. 23/2023</p>
                <p className="text-2xl font-bold text-adasa-dark tabular-nums mt-1">
                  {formatCompactBRL(cycle1?.selectedSum || 0)}
                </p>
              </div>
              <div className="p-2.5 rounded-xl bg-slate-100 text-adasa-dark shrink-0">
                <Layers size={20} />
              </div>
            </div>
            <p className="text-xs text-slate-500 leading-relaxed tabular-nums">
              {cycle1?.count || 0} {(cycle1?.count || 0) === 1 ? "projeto" : "projetos"} (
              {formatCurrencyBRL(cycle1?.selectedSum || 0)}) · Gerenc.:{" "}
              {formatCurrencyBRL(cycle1?.managementResource || 0)}
            </p>
          </div>

          {/* Card 3: 2° Ciclo */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex flex-col justify-between gap-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-slate-500">2° Ciclo · Res. 57/2025</p>
                <p className="text-2xl font-bold text-sky-700 tabular-nums mt-1">
                  {formatCompactBRL(cycle2?.selectedSum || 0)}
                </p>
              </div>
              <div className="p-2.5 rounded-xl bg-slate-100 text-sky-700 shrink-0">
                <FlaskConical size={20} />
              </div>
            </div>
            <p className="text-xs text-slate-500 leading-relaxed tabular-nums">
              {cycle2?.count || 0} {(cycle2?.count || 0) === 1 ? "projeto" : "projetos"} (
              {formatCurrencyBRL(cycle2?.selectedSum || 0)}) · Gerenc.:{" "}
              {formatCurrencyBRL(cycle2?.managementResource || 0)}
            </p>
          </div>

          {/* Card 4: Projetos Concluídos */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex flex-col justify-between gap-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-slate-500">Projetos Concluídos</p>
                <p className="text-2xl font-bold text-emerald-700 tabular-nums mt-1">
                  {summary.completed.length} de {filteredProjects.length}
                </p>
              </div>
              <div className="p-2.5 rounded-xl bg-slate-100 text-emerald-700 shrink-0">
                <CheckCircle2 size={20} />
              </div>
            </div>
            <p className="text-xs text-slate-500 leading-relaxed">
              {summary.completed.length > 0
                ? summary.completed.map((p) => buildShortProjectTitle(p.project_name)).join(" · ")
                : "Nenhum projeto concluído no filtro atual."}
            </p>
          </div>

          {/* Card 5: Em Execução */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex flex-col justify-between gap-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-slate-500">Em Execução</p>
                <p className="text-2xl font-bold text-slate-900 tabular-nums mt-1">
                  {summary.inProgress.length}{" "}
                  {summary.inProgress.length === 1 ? "projeto" : "projetos"}
                </p>
              </div>
              <div className="p-2.5 rounded-xl bg-slate-100 text-adasa-dark shrink-0">
                <Clock size={20} />
              </div>
            </div>
            <p className="text-xs text-slate-500 leading-relaxed tabular-nums">
              {summary.inProgress.length > 0
                ? `Avanço físico médio de ${summary.avgExecutionRunning.toFixed(1)}% (${summary.inProgress
                    .map((p) => `${buildShortProjectTitle(p.project_name)}: ${Number(p.physical_execution || 0).toFixed(0)}%`)
                    .join(" · ")}).`
                : "Nenhum projeto em andamento no filtro atual."}
            </p>
          </div>

          {/* Card 6: Instituições Parceiras */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex flex-col justify-between gap-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-slate-500">Instituições Parceiras</p>
                <p className="text-2xl font-bold text-slate-900 mt-1 truncate">
                  {summary.partnersList.length > 0
                    ? summary.partnersList.map((p) => p.name).join(" e ")
                    : "—"}
                </p>
              </div>
              <div className="p-2.5 rounded-xl bg-slate-100 text-adasa-dark shrink-0">
                <Building2 size={20} />
              </div>
            </div>
            <p className="text-xs text-slate-500 leading-relaxed tabular-nums">
              {summary.partnersList
                .map((p) => `${p.count} ${p.count === 1 ? "projeto" : "projetos"} com ${p.name}`)
                .join(" · ") || "Sem parceiros vinculados."}
            </p>
          </div>
        </div>
      </section>

      {/* 3. ALOCAÇÃO DE RECURSOS (Inspirado no Slide 3) */}
      <section className="flex flex-col gap-3">
        <div className="px-1">
          <p className="text-xs font-semibold text-adasa-dark">Alocação de Recursos</p>
          <h3 className="text-lg md:text-xl font-bold text-slate-900 tracking-tight">
            Investimento por projeto e ciclo regulatório
          </h3>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
          {/* Gráfico de Barras Horizontais */}
          <div className="lg:col-span-8 bg-white rounded-2xl border border-slate-200 p-6 shadow-sm flex flex-col justify-between gap-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h4 className="text-sm font-bold text-slate-900">
                  {investmentMode === "total"
                    ? "Investimento total por projeto (PDI + Parceiro)"
                    : "Investimento PDI (tarifa) por projeto"}
                </h4>
                <p className="text-xs text-slate-500 mt-0.5">
                  Clique em uma barra para abrir a ficha técnica detalhada do projeto
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600">
                {summary.cycleBreakdown.map((c) => (
                  <span key={c.cycle} className="inline-flex items-center gap-1.5 font-medium">
                    <span
                      className="w-2.5 h-2.5 rounded-sm shrink-0"
                      style={{ backgroundColor: c.color }}
                    />
                    {c.cycle} ({c.count})
                  </span>
                ))}
              </div>
            </div>

            {chartData.length === 0 ? (
              <div className="h-64 flex items-center justify-center text-sm text-slate-400">
                Nenhum projeto corresponde aos filtros selecionados.
              </div>
            ) : (
              <div className="w-full" style={{ height: Math.max(270, chartData.length * 60) }}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={chartData}
                    layout="vertical"
                    margin={{ top: 8, right: 118, left: 12, bottom: 8 }}
                    barCategoryGap="24%"
                  >
                    <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#E2E8F0" />
                    <XAxis
                      type="number"
                      tickFormatter={(v) =>
                        `R$ ${(Number(v) / 1_000_000).toLocaleString("pt-BR", {
                          minimumFractionDigits: 1,
                          maximumFractionDigits: 1,
                        })} mi`
                      }
                      tick={{ fontSize: 11, fill: "#64748B" }}
                      axisLine={{ stroke: "#CBD5E1" }}
                      tickLine={false}
                    />
                    <YAxis
                      type="category"
                      dataKey="label"
                      width={215}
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
                          <div className="bg-white border border-slate-200 rounded-xl p-3.5 shadow-lg max-w-xs text-xs space-y-1.5">
                            <p className="font-bold text-slate-900 leading-snug">{row.fullName}</p>
                            <p className="text-slate-500">
                              {row.cycle} · {row.partner} · {row.horizon}
                            </p>
                            <div className="pt-1.5 border-t border-slate-100 space-y-1 tabular-nums">
                              <div className="flex justify-between gap-4">
                                <span className="text-slate-500">Investimento PDI:</span>
                                <span className="font-bold text-adasa-dark">
                                  {formatCurrencyBRL(row.pdiInvestment)}
                                </span>
                              </div>
                              <div className="flex justify-between gap-4">
                                <span className="text-slate-500">Contrapartida Parceiro:</span>
                                <span className="font-semibold text-slate-700">
                                  {formatCurrencyBRL(row.partnerInvestment)}
                                </span>
                              </div>
                              <div className="flex justify-between gap-4 pt-1 border-t border-slate-100">
                                <span className="text-slate-700 font-semibold">Total Global:</span>
                                <span className="font-bold text-slate-900">
                                  {formatCurrencyBRL(row.totalInvestment)}
                                </span>
                              </div>
                            </div>
                          </div>
                        );
                      }}
                    />
                    <Bar
                      dataKey="value"
                      radius={[0, 8, 8, 0]}
                      barSize={30}
                      onClick={(entry: any) => {
                        if (entry?.id) handleSelectProject(entry.id, true);
                      }}
                      className="cursor-pointer"
                    >
                      {chartData.map((entry) => (
                        <Cell key={entry.id} fill={entry.color} />
                      ))}
                      <LabelList
                        dataKey="value"
                        position="right"
                        formatter={(val: any) => formatCurrencyBRL(Number(val || 0))}
                        style={{ fill: "#0F172A", fontSize: 11, fontWeight: 700 }}
                      />
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>

          {/* Painel Lateral de Consolidação por Ciclo + Maior Aporte (single card with hairline dividers) */}
          <div className="lg:col-span-4 bg-white rounded-2xl border border-slate-200 p-6 shadow-sm flex flex-col justify-between divide-y divide-slate-100">
            {summary.cycleBreakdown.map((c) => (
              <div key={c.cycle} className="py-4 first:pt-0 last:pb-0 space-y-1">
                <div className="flex items-center justify-between text-xs text-slate-500">
                  <span className="font-semibold text-slate-700">Total {c.cycle}</span>
                  <span>{c.norma}</span>
                </div>
                <p
                  className="text-2xl font-bold tabular-nums tracking-tight"
                  style={{ color: c.color }}
                >
                  {formatCurrencyBRL(c.selectedSum)}
                </p>
                <p className="text-xs text-slate-500 tabular-nums">
                  {c.count} {c.count === 1 ? "projeto" : "projetos"} (fichas:{" "}
                  {formatCompactBRL(
                    investmentMode === "total" ? c.pdiProjectsSum + c.partnerSum : c.pdiProjectsSum
                  )}
                  ) · Gerenciamento: {formatCurrencyBRL(c.managementResource)}
                </p>
              </div>
            ))}

            <div className="py-4 space-y-1">
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span className="font-semibold text-slate-700">Recursos de Gerenciamento</span>
                <span>Associados aos ciclos</span>
              </div>
              <p className="text-xl font-bold text-slate-900 tabular-nums tracking-tight">
                {formatCurrencyBRL(summary.totalManagementResource)}
              </p>
              <p className="text-xs text-slate-500 tabular-nums">
                {summary.cycleBreakdown
                  .filter((c) => c.managementResource > 0)
                  .map((c) => `${c.cycle}: ${formatCurrencyBRL(c.managementResource)}`)
                  .join(" · ") || "Sem recurso de gerenciamento cadastrado"}
              </p>
            </div>

            {summary.topProject && (
              <div className="pt-4 space-y-1.5">
                <div className="flex items-center justify-between text-xs text-slate-500">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-slate-700">
                    <Award size={14} className="text-adasa-dark" />
                    Maior Aporte Individual
                  </span>
                  <span>
                    {projectCodeMap.get(summary.topProject.id)} · {summary.topProject.partner}
                  </span>
                </div>
                <p className="text-2xl font-bold text-slate-900 tabular-nums tracking-tight">
                  {formatCompactBRL(getMetricValue(summary.topProject))}
                </p>
                <p className="text-xs text-slate-500 tabular-nums">
                  {buildShortProjectTitle(summary.topProject.project_name)} (
                  {formatCurrencyBRL(getMetricValue(summary.topProject))})
                </p>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* 4. ACOMPANHAMENTO FÍSICO — TABELA DE EXECUÇÃO DOS PROJETOS (Inspirado no Slide 4) */}
      <section className="flex flex-col gap-3">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 px-1">
          <div>
            <p className="text-xs font-semibold text-adasa-dark">Acompanhamento Físico</p>
            <h3 className="text-lg md:text-xl font-bold text-slate-900 tracking-tight">
              Situação de execução dos projetos
            </h3>
          </div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
            <span className="font-medium text-emerald-700">Concluído (100%)</span>
            <span aria-hidden="true">·</span>
            <span className="font-medium text-adasa-dark">Em andamento</span>
            <span aria-hidden="true">·</span>
            <span className="font-medium text-slate-600">Previsto / Não iniciado</span>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-500">
                  <th className="py-3.5 px-5">Projeto e Ciclo</th>
                  <th className="py-3.5 px-4 whitespace-nowrap">Parceiro / Horizonte</th>
                  <th className="py-3.5 px-4 whitespace-nowrap min-w-[200px]">Avanço Físico</th>
                  <th className="py-3.5 px-4">Situação / Marco</th>
                  <th className="py-3.5 px-5 text-right whitespace-nowrap">Ficha</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredProjects.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-10 text-center text-sm text-slate-400">
                      Nenhum projeto encontrado para os filtros aplicados.
                    </td>
                  </tr>
                ) : (
                  [...filteredProjects]
                    .sort((a, b) => Number(b.physical_execution || 0) - Number(a.physical_execution || 0))
                    .map((project) => {
                      const code = projectCodeMap.get(project.id) || "P";
                      const pct = Math.min(100, Math.max(0, Number(project.physical_execution || 0)));
                      const vis = getStatusVisual(project.status);
                      const isSelected = activeProjectId === project.id;
                      const summaryText = (project.results || project.objectives || "").trim();
                      const snippet =
                        summaryText.length > 115 ? `${summaryText.slice(0, 112)}…` : summaryText;

                      return (
                        <tr
                          key={project.id}
                          onClick={() => handleSelectProject(project.id, true)}
                          className={`transition-colors cursor-pointer ${
                            isSelected ? "bg-indigo-50/40" : "hover:bg-slate-50/80"
                          }`}
                        >
                          <td className="py-4 px-5 align-top max-w-md">
                            <div className="flex items-start gap-3">
                              <span className="inline-flex items-center justify-center w-9 h-9 rounded-xl bg-adasa-dark text-white text-xs font-bold tabular-nums shrink-0 mt-0.5">
                                {code}
                              </span>
                              <div className="min-w-0">
                                <p className="text-sm font-semibold text-slate-900 leading-snug">
                                  {project.project_name}
                                </p>
                                <p className="text-xs text-slate-500 mt-1">
                                  {project.cycle} · {getNormaForCycle(project.cycle)} ·{" "}
                                  <span className="tabular-nums font-medium text-slate-700">
                                    {formatCurrencyBRL(getMetricValue(project))}
                                  </span>
                                </p>
                              </div>
                            </div>
                          </td>
                          <td className="py-4 px-4 align-top whitespace-nowrap">
                            <p className="text-sm font-semibold text-slate-800">
                              {project.partner || "—"}
                            </p>
                            <p className="text-xs text-slate-500 tabular-nums mt-0.5">
                              {project.horizon || "—"}
                              {project.duration_years ? ` · ${project.duration_years} anos` : ""}
                            </p>
                          </td>
                          <td className="py-4 px-4 align-top">
                            <div className="flex items-center gap-3 pt-1">
                              <div className="flex-1 h-2.5 bg-slate-100 rounded-full overflow-hidden">
                                <div
                                  className="h-full rounded-full transition-all duration-300"
                                  style={{ width: `${pct}%`, backgroundColor: vis.barColor }}
                                />
                              </div>
                              <span
                                className={`text-sm font-bold tabular-nums w-14 text-right ${vis.textClass}`}
                              >
                                {pct.toFixed(pct % 1 === 0 ? 0 : 1)}%
                              </span>
                            </div>
                          </td>
                          <td className="py-4 px-4 align-top max-w-sm">
                            <p className={`text-xs font-semibold ${vis.textClass}`}>{vis.label}</p>
                            <p className="text-xs text-slate-500 leading-relaxed mt-0.5">
                              {snippet || "Aguardando registro de marcos de execução."}
                            </p>
                          </td>
                          <td className="py-4 px-5 align-top text-right whitespace-nowrap">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleSelectProject(project.id, true);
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

      {/* 5. FICHAS TÉCNICAS INDIVIDUAIS DOS PROJETOS (Inspirado nos Slides 5 a 9) */}
      {activeProject && (
        <section ref={detailSectionRef} className="flex flex-col gap-3 scroll-mt-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 px-1">
            <div>
              <p className="text-xs font-semibold text-adasa-dark">Fichas Técnicas dos Projetos</p>
              <h3 className="text-lg md:text-xl font-bold text-slate-900 tracking-tight">
                Detalhamento técnico, equipe e entregas
              </h3>
            </div>
            <p className="text-xs text-slate-500">
              Selecione um projeto abaixo para consultar justificativa, objetivos, resultados e equipe
            </p>
          </div>

          {/* Seletor segmentado dos projetos */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 custom-scrollbar">
            {filteredProjects.map((proj) => {
              const code = projectCodeMap.get(proj.id) || "P";
              const isSelected = proj.id === activeProject.id;
              return (
                <button
                  key={proj.id}
                  onClick={() => handleSelectProject(proj.id, false)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 border ${
                    isSelected
                      ? "bg-adasa-dark text-white border-adasa-dark shadow-sm"
                      : "bg-white text-slate-700 border-slate-200 hover:bg-slate-100"
                  }`}
                >
                  {code} · {buildShortProjectTitle(proj.project_name)}
                </button>
              );
            })}
          </div>

          {/* Ficha Técnica Completa do Projeto Selecionado */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            {/* Cabeçalho da Ficha */}
            <div className="p-6 border-b border-slate-100 flex flex-col lg:flex-row lg:items-start justify-between gap-4">
              <div className="space-y-1.5 max-w-4xl">
                <p className="text-xs font-semibold text-adasa-dark">
                  {activeProject.cycle} · Projeto {projectCodeMap.get(activeProject.id)} ·{" "}
                  {getNormaForCycle(activeProject.cycle)} · {activeProject.status}
                </p>
                <h4 className="text-lg md:text-xl font-bold text-slate-900 leading-snug">
                  {activeProject.project_name}
                </h4>
              </div>
              {canManagePdi && onOpenManagePdi && (
                <button
                  onClick={onOpenManagePdi}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap shrink-0 self-start"
                >
                  <span>Editar no cadastro</span>
                  <ArrowRight size={13} />
                </button>
              )}
            </div>

            {/* Faixa de Métricas da Ficha (estilo Slides 5-9 sem cards aninhados) */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 divide-y sm:divide-y-0 sm:divide-x divide-slate-100 bg-slate-50/60 border-b border-slate-100">
              <div className="p-4">
                <p className="text-xs text-slate-500">Investimento PDI</p>
                <p className="text-sm font-bold text-adasa-dark tabular-nums mt-1">
                  {formatCurrencyBRL(activeProject.pdi_investment)}
                </p>
              </div>
              <div className="p-4">
                <p className="text-xs text-slate-500">Contrapartida Parceiro</p>
                <p className="text-sm font-bold text-slate-800 tabular-nums mt-1">
                  {formatCurrencyBRL(activeProject.partner_investment)}
                </p>
              </div>
              <div className="p-4">
                <p className="text-xs text-slate-500">Investimento Total</p>
                <p className="text-sm font-bold text-slate-900 tabular-nums mt-1">
                  {formatCurrencyBRL(activeProject.total_investment)}
                </p>
              </div>
              <div className="p-4">
                <p className="text-xs text-slate-500">Parceiro</p>
                <p className="text-sm font-bold text-slate-900 mt-1">
                  {activeProject.partner || "—"}
                </p>
              </div>
              <div className="p-4">
                <p className="text-xs text-slate-500">Horizonte e Duração</p>
                <p className="text-sm font-bold text-slate-900 tabular-nums mt-1">
                  {activeProject.horizon || "—"}
                  {activeProject.duration_years ? ` (${activeProject.duration_years} anos)` : ""}
                </p>
              </div>
              <div className="p-4">
                <p className="text-xs text-slate-500">Execução Física</p>
                <div className="flex items-center gap-2 mt-1.5">
                  <div className="flex-1 h-2 bg-slate-200 rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${Math.min(100, Math.max(0, Number(activeProject.physical_execution || 0)))}%`,
                        backgroundColor: getStatusVisual(activeProject.status).barColor,
                      }}
                    />
                  </div>
                  <span className="text-sm font-bold text-slate-900 tabular-nums">
                    {Number(activeProject.physical_execution || 0).toFixed(
                      Number(activeProject.physical_execution || 0) % 1 === 0 ? 0 : 1
                    )}
                    %
                  </span>
                </div>
              </div>
            </div>

            {/* Corpo da Ficha em 2 Colunas Balanceadas */}
            <div className="grid grid-cols-1 lg:grid-cols-2 divide-y lg:divide-y-0 lg:divide-x divide-slate-100">
              {/* Coluna Esquerda: Justificativa + Objetivos */}
              <div className="p-6 space-y-6">
                <div className="space-y-2">
                  <h5 className="text-sm font-bold text-slate-900">Justificativa</h5>
                  <p className="text-sm text-slate-600 leading-relaxed whitespace-pre-line">
                    {activeProject.justification || "Justificativa ainda não registrada."}
                  </p>
                </div>

                <div className="pt-5 border-t border-slate-100 space-y-2">
                  <h5 className="text-sm font-bold text-slate-900">Objetivos</h5>
                  <p className="text-sm text-slate-600 leading-relaxed whitespace-pre-line">
                    {activeProject.objectives || "Objetivos ainda não registrados."}
                  </p>
                </div>
              </div>

              {/* Coluna Direita: Resultados + Equipe + Mídias */}
              <div className="p-6 space-y-6">
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <h5 className="text-sm font-bold text-slate-900">
                      Resultados Obtidos e Situação Atual
                    </h5>
                    <span
                      className={`text-xs font-semibold ${getStatusVisual(activeProject.status).textClass}`}
                    >
                      {activeProject.status}
                    </span>
                  </div>
                  <p className="text-sm text-slate-600 leading-relaxed whitespace-pre-line">
                    {activeProject.results || "Sem resultados registrados até o momento."}
                  </p>
                </div>

                <div className="pt-5 border-t border-slate-100 space-y-3">
                  <div className="flex items-center justify-between">
                    <h5 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                      <Users size={15} className="text-adasa-dark" />
                      Equipe do Projeto ({activeProject.team_members?.length || 0})
                    </h5>
                    <span className="text-xs text-slate-400">Clique no nome para ver o currículo</span>
                  </div>

                  {!activeProject.team_members || activeProject.team_members.length === 0 ? (
                    <p className="text-xs text-slate-400">Nenhum membro vinculado a este projeto.</p>
                  ) : (
                    <div className="divide-y divide-slate-100 border-t border-slate-100">
                      {activeProject.team_members.map((member) => (
                        <button
                          key={member.id}
                          type="button"
                          onClick={() => setSelectedMember(member)}
                          className="w-full py-2.5 px-2 -mx-2 rounded-lg hover:bg-slate-50 transition-colors flex items-center justify-between gap-3 text-left cursor-pointer"
                        >
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-slate-900 truncate">
                              {member.name}
                            </p>
                            <p className="text-xs text-slate-500">{member.role}</p>
                          </div>
                          <span className="inline-flex items-center gap-1 text-xs font-medium text-adasa-dark shrink-0">
                            <Eye size={13} />
                            Currículo
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* Imagens e Documentos Anexados (se houver no banco) */}
                {((activeProject.images && activeProject.images.length > 0) ||
                  (activeProject.documents && activeProject.documents.length > 0)) && (
                  <div className="pt-5 border-t border-slate-100 space-y-3">
                    <h5 className="text-sm font-bold text-slate-900">Acervo e Documentos</h5>
                    {activeProject.images && activeProject.images.length > 0 && (
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                        {activeProject.images.map((img) => (
                          <button
                            key={img.id}
                            type="button"
                            onClick={() =>
                              setLightboxImage({ url: img.url, title: img.file_name })
                            }
                            className="group relative aspect-video rounded-xl overflow-hidden border border-slate-200 bg-slate-100 cursor-pointer"
                          >
                            <img
                              src={img.url}
                              alt={img.file_name}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                            />
                            <span className="sr-only">Ampliar {img.file_name}</span>
                          </button>
                        ))}
                      </div>
                    )}
                    {activeProject.documents && activeProject.documents.length > 0 && (
                      <div className="divide-y divide-slate-100 border-t border-slate-100">
                        {activeProject.documents.map((doc) => {
                          const href = doc.external_url || doc.url;
                          const safe = isSafeUrl(href);
                          return (
                            <div
                              key={doc.id}
                              className="py-2 flex items-center justify-between gap-3 text-xs"
                            >
                              <span className="inline-flex items-center gap-2 text-slate-700 font-medium truncate">
                                <FileText size={14} className="text-adasa-dark shrink-0" />
                                <span className="truncate">{doc.file_name}</span>
                              </span>
                              {safe && (
                                <a
                                  href={href}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 font-semibold text-adasa-dark hover:underline shrink-0"
                                >
                                  Abrir
                                  <ExternalLink size={12} />
                                </a>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>
      )}

      {/* 6. GOVERNANÇA E FLUXO REGULATÓRIO (Inspirado no Slide 10) */}
      <section className="flex flex-col gap-3">
        <div className="px-1">
          <p className="text-xs font-semibold text-adasa-dark">Governança e Marco Regulatório</p>
          <h3 className="text-lg md:text-xl font-bold text-slate-900 tracking-tight">
            Fluxo regulatório e pilares estratégicos do Programa PDI
          </h3>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-6">
          {/* Evolução em 4 etapas */}
          <div>
            <p className="text-sm font-bold text-slate-900 mb-5">
              Evolução do Programa PDI Adasa/Caesb em 4 etapas
            </p>
            <div className="grid grid-cols-1 md:grid-cols-4 gap-5">
              {[
                {
                  step: "01",
                  title: "Marco Regulatório",
                  ref: "Res. ADASA nº 13/2021",
                  desc: "Institui as diretrizes e o fomento tarifário à PDI no saneamento do DF.",
                },
                {
                  step: "02",
                  title: "1° Ciclo de PDI",
                  ref: "Res. nº 23/2023",
                  desc: `${cycle1?.count || 3} projetos (${formatCompactBRL(cycle1?.selectedSum || 0)}) em água, lago e micromedição.`,
                },
                {
                  step: "03",
                  title: "2° Ciclo de PDI",
                  ref: "Res. nº 57/2025",
                  desc: `${cycle2?.count || 2} projetos (${formatCompactBRL(cycle2?.selectedSum || 0)}) em saúde pública e reservatórios.`,
                },
                {
                  step: "04",
                  title: "Acompanhamento",
                  ref: "Adasa / SAE",
                  desc: "Fiscalização técnica, transparência, controle de metas e eficiência dos recursos.",
                },
              ].map((item, idx) => (
                <div
                  key={item.step}
                  className={`flex flex-col gap-2 ${
                    idx > 0 ? "md:border-l md:border-slate-100 md:pl-5" : ""
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-adasa-dark tabular-nums">
                      Etapa {item.step}
                    </span>
                    {idx < 3 && (
                      <ArrowRight size={14} className="hidden md:block text-slate-300" />
                    )}
                  </div>
                  <h4 className="text-sm font-bold text-slate-900">{item.title}</h4>
                  <p className="text-xs font-semibold text-sky-700">{item.ref}</p>
                  <p className="text-xs text-slate-500 leading-relaxed">{item.desc}</p>
                </div>
              ))}
            </div>
          </div>

          {/* 3 Pilares Estratégicos separados por hairline divider */}
          <div className="pt-6 border-t border-slate-100 grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="flex items-start gap-3">
              <div className="p-2.5 rounded-xl bg-slate-100 text-adasa-dark shrink-0">
                <Scale size={18} />
              </div>
              <div className="space-y-1">
                <h4 className="text-sm font-bold text-slate-900">Marco Regulatório Essencial</h4>
                <p className="text-xs text-slate-500 leading-relaxed">
                  A Resolução ADASA nº 13/2021 consolida a base normativa para fomentar pesquisa,
                  desenvolvimento e inovação no saneamento básico do Distrito Federal.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <div className="p-2.5 rounded-xl bg-slate-100 text-emerald-700 shrink-0">
                <Leaf size={18} />
              </div>
              <div className="space-y-1">
                <h4 className="text-sm font-bold text-slate-900">Gestão Sustentável dos Recursos</h4>
                <p className="text-xs text-slate-500 leading-relaxed">
                  Promove a proteção dos recursos hídricos e a melhoria contínua da qualidade dos
                  serviços prestados por meio de investimentos estratégicos.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <div className="p-2.5 rounded-xl bg-slate-100 text-adasa-dark shrink-0">
                <ShieldCheck size={18} />
              </div>
              <div className="space-y-1">
                <h4 className="text-sm font-bold text-slate-900">Transparência e Eficiência</h4>
                <p className="text-xs text-slate-500 leading-relaxed">
                  Garante rigor na aplicação dos recursos tarifários, com diretrizes claras para as
                  concessionárias e acompanhamento técnico contínuo pela Adasa.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 7. CONTATO E REFERÊNCIA OFICIAL (Inspirado no Slide 11) */}
      <section className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="space-y-2 max-w-2xl">
          <p className="text-xs font-semibold text-adasa-dark">Contato e Referência Oficial</p>
          <h4 className="text-base font-bold text-slate-900">
            Agência Reguladora de Águas, Energia e Saneamento Básico do Distrito Federal (Adasa)
          </h4>
          <p className="text-xs text-slate-600">
            Superintendência de Abastecimento de Água e Esgoto — SAE
          </p>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-1 text-xs text-slate-500">
            <span className="inline-flex items-center gap-1.5 font-medium text-slate-700 tabular-nums">
              <Phone size={13} className="text-adasa-dark" />
              (61) 3961-4991 / 99256-3394
            </span>
            <span aria-hidden="true">·</span>
            <span>Res. ADASA nº 13/2021</span>
            <span aria-hidden="true">·</span>
            <span>Res. nº 23/2023</span>
            <span aria-hidden="true">·</span>
            <span>Res. nº 57/2025</span>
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

      {/* MODAL: CURRÍCULO DO MEMBRO DA EQUIPE PDI */}
      {selectedMember && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setSelectedMember(null)}
        >
          <div
            className="bg-white rounded-2xl border border-slate-200 shadow-xl max-w-lg w-full p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-semibold text-adasa-dark">{selectedMember.role}</p>
                <h4 className="text-lg font-bold text-slate-900 mt-0.5">{selectedMember.name}</h4>
              </div>
              <button
                type="button"
                onClick={() => setSelectedMember(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
                aria-label="Fechar currículo"
              >
                <X size={18} />
              </button>
            </div>
            <div className="pt-3 border-t border-slate-100">
              <p className="text-xs font-semibold text-slate-500 mb-1.5">Resumo do Currículo</p>
              <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-line">
                {selectedMember.curriculum || "Currículo não informado."}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* LIGHTBOX DE IMAGEM ANEXADA */}
      {lightboxImage && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setLightboxImage(null)}
        >
          <div
            className="bg-white rounded-2xl overflow-hidden max-w-4xl w-full shadow-2xl border border-slate-200"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between gap-4">
              <span className="text-sm font-semibold text-slate-900 inline-flex items-center gap-2 truncate">
                <ImageIcon size={16} className="text-adasa-dark shrink-0" />
                {lightboxImage.title}
              </span>
              <button
                type="button"
                onClick={() => setLightboxImage(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
                aria-label="Fechar imagem"
              >
                <X size={18} />
              </button>
            </div>
            <div className="bg-slate-950 flex items-center justify-center max-h-[75vh] overflow-auto">
              <img
                src={lightboxImage.url}
                alt={lightboxImage.title}
                referrerPolicy="no-referrer"
                className="max-h-[75vh] w-auto object-contain"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
