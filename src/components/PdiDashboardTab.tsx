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
  ChevronLeft,
  ChevronRight,
  Maximize2,
  CheckCircle2,
  Clock,
  Building2,
  Wallet,
  DollarSign,
  Layers,
  Award,
  Users,
  FileText,
  Image as ImageIcon,
  ExternalLink,
  Eye,
  X,
  FolderKanban,
  SlidersHorizontal,
  Paperclip,
  Video,
  BookOpen,
  Calendar,
  MapPin,
  Download,
  Link2,
  Search,
  ArrowUpDown,
  ZoomIn,
} from "lucide-react";
import {
  DOCUMENT_TYPE_OPTIONS,
  formatIsoDateBR,
  formatPdiEventDateRange,
  formatPdiResolutionTitle,
  isSafeCoverImageUrl,
  parsePresentationParagraphs,
  parseResearchLinesItems,
  resolveInstitutionalVideoEmbed,
  type PdiCentralDocument,
  type PdiCycle,
  type PdiCycleResolution,
  type PdiEvent,
  type PdiInstitutionalVideo,
  type PdiPresentation,
  type PdiProgramResolution,
  type PdiProject,
  type PdiTeamMember,
} from "./PdiProjectsTab";
import { ResolutionDetailsModal } from "./ResolutionDetailsModal";
import { getPanelPublicUrl } from "../lib/panelAccess";

interface PdiDashboardTabProps {
  showToast?: (title: string, message: string, type: "success" | "error" | "warning" | "info") => void;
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
  if (
    url.startsWith("/api/reg/pdi/media/") ||
    url.startsWith("/api/reg/pdi/institutional-video/stream") ||
    url.startsWith("/api/reg/pdi/event-images/")
  ) {
    return true;
  }
  try {
    const parsed = new URL(url);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

function formatFileSize(bytes: number | null | undefined): string {
  const num = Number(bytes || 0);
  if (!Number.isFinite(num) || num <= 0) return "";
  if (num < 1024) return `${num} B`;
  if (num < 1024 * 1024) return `${(num / 1024).toFixed(1).replace(".", ",")} KB`;
  return `${(num / (1024 * 1024)).toFixed(1).replace(".", ",")} MB`;
}

function getDocumentChronoTimestamp(doc: PdiCentralDocument): number {
  const pub = (doc.publication_date || "").trim();
  const isoMatch = pub.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (isoMatch) {
    return Date.UTC(Number(isoMatch[1]), Number(isoMatch[2]) - 1, Number(isoMatch[3]));
  }
  const createdTs = Date.parse(doc.created_at || "");
  return Number.isFinite(createdTs) ? createdTs : 0;
}

function compareDocumentsChronologically(
  a: PdiCentralDocument,
  b: PdiCentralDocument,
  order: "asc" | "desc"
): number {
  const dir = order === "asc" ? 1 : -1;
  const tsA = getDocumentChronoTimestamp(a);
  const tsB = getDocumentChronoTimestamp(b);
  if (tsA !== tsB) return (tsA - tsB) * dir;
  const createdA = Date.parse(a.created_at || "") || 0;
  const createdB = Date.parse(b.created_at || "") || 0;
  if (createdA !== createdB) return (createdA - createdB) * dir;
  return (a.id - b.id) * dir;
}

function getDocumentDisplayDate(doc: PdiCentralDocument): { dateText: string; isPublication: boolean } {
  if (doc.publication_date) {
    const formatted = formatIsoDateBR(doc.publication_date);
    if (formatted) return { dateText: formatted, isPublication: true };
  }
  if (doc.created_at) {
    const isoPart = String(doc.created_at).slice(0, 10);
    const formatted = formatIsoDateBR(isoPart);
    if (formatted) return { dateText: formatted, isPublication: false };
  }
  return { dateText: "—", isPublication: false };
}

function getDocumentTypeBadgeStyle(docType: string): string {
  const normalized = docType
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase();

  switch (normalized) {
    case "revista":
      return "bg-violet-100 text-violet-800 border-violet-200";
    case "informativo":
      return "bg-sky-100 text-sky-800 border-sky-200";
    case "apresentacao":
      return "bg-indigo-100 text-indigo-800 border-indigo-200";
    case "relatorio":
      return "bg-emerald-100 text-emerald-800 border-emerald-200";
    case "video":
      return "bg-rose-100 text-rose-800 border-rose-200";
    case "proposta autorizada":
      return "bg-amber-100 text-amber-900 border-amber-200";
    default:
      return "bg-slate-100 text-slate-700 border-slate-200";
  }
}

function PdiDocumentCoverThumb({
  coverUrl,
  coverFormat,
  title,
  fallbackIcon,
  onPreview,
}: {
  coverUrl?: string;
  coverFormat?: "retrato" | "paisagem";
  title: string;
  fallbackIcon: React.ReactNode;
  onPreview: (url: string, title: string) => void;
}) {
  const [imgError, setImgError] = useState(false);
  const [detectedFormat, setDetectedFormat] = useState<"retrato" | "paisagem" | null>(null);

  useEffect(() => {
    setImgError(false);
    setDetectedFormat(null);
  }, [coverUrl]);

  if (!isSafeCoverImageUrl(coverUrl) || imgError) {
    return (
      <span className="p-2 rounded-xl bg-slate-100 text-adasa-dark shrink-0 mt-0.5 inline-flex items-center justify-center">
        {fallbackIcon}
      </span>
    );
  }

  const effectiveFormat = coverFormat || detectedFormat || "retrato";
  const isLandscape = effectiveFormat === "paisagem";
  const sizeClass = isLandscape
    ? "w-full max-w-[384px] aspect-video sm:w-[320px] sm:h-[180px] sm:aspect-auto lg:w-[384px] lg:h-[216px]"
    : "w-44 h-[234px] sm:w-52 sm:h-[276px] lg:w-56 lg:h-[296px]";

  return (
    <button
      type="button"
      onClick={() => onPreview(coverUrl!, title)}
      title="Clique para ampliar a imagem da capa"
      className={`${sizeClass} relative shrink-0 rounded-2xl overflow-hidden border border-slate-200 bg-slate-100 shadow-md group cursor-pointer focus:outline-none focus:ring-2 focus:ring-adasa-dark/40`}
    >
      <img
        src={coverUrl}
        alt={`Capa de ${title}`}
        referrerPolicy="no-referrer"
        className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
        onError={() => setImgError(true)}
        onLoad={(e) => {
          const img = e.currentTarget;
          if (!coverFormat && img.naturalWidth && img.naturalHeight) {
            setDetectedFormat(
              img.naturalWidth > img.naturalHeight * 1.15 ? "paisagem" : "retrato"
            );
          }
        }}
      />
      <div className="absolute inset-0 bg-slate-950/0 group-hover:bg-slate-950/25 transition-all flex items-center justify-center opacity-0 group-hover:opacity-100">
        <div className="px-3 py-1.5 rounded-full bg-white/95 shadow-md text-slate-800 transform scale-90 group-hover:scale-100 transition-transform inline-flex items-center gap-1.5 text-xs font-black">
          <ZoomIn size={15} className="text-adasa-dark" />
          <span>Ver Capa</span>
        </div>
      </div>
      <div className="absolute bottom-2 right-2 px-2 py-0.5 rounded-md bg-black/65 backdrop-blur-xs text-white text-[10px] font-bold font-mono tracking-tight">
        {isLandscape ? "Paisagem 16:9" : "Retrato 3:4"}
      </div>
    </button>
  );
}

export function PdiDashboardTab({
  showToast,
}: PdiDashboardTabProps) {
  const [activeTab, setActiveTab] = useState<"apresentacao" | "projetos" | "eventos" | "documentos">("apresentacao");
  const [projects, setProjects] = useState<PdiProject[]>([]);
  const [team, setTeam] = useState<PdiTeamMember[]>([]);
  const [cycles, setCycles] = useState<PdiCycle[]>([]);
  const [programResolutions, setProgramResolutions] = useState<PdiProgramResolution[]>([]);
  const [institutionalVideo, setInstitutionalVideo] = useState<PdiInstitutionalVideo | null>(null);
  const [presentation, setPresentation] = useState<PdiPresentation | null>(null);
  const [events, setEvents] = useState<PdiEvent[]>([]);
  const [centralDocuments, setCentralDocuments] = useState<PdiCentralDocument[]>([]);
  const [docScopeFilter, setDocScopeFilter] = useState<"TODOS" | "program" | "project">("TODOS");
  const [selectedDocType, setSelectedDocType] = useState<string>("TODOS");
  const [docSearchQuery, setDocSearchQuery] = useState<string>("");
  const [docChronoOrder, setDocChronoOrder] = useState<"desc" | "asc">("desc");
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [selectedCycle, setSelectedCycle] = useState<string>("TODOS");
  const [selectedStatus, setSelectedStatus] = useState<string>("TODOS");
  const [investmentMode, setInvestmentMode] = useState<InvestmentMode>("total");
  const [activeProjectId, setActiveProjectId] = useState<number | null>(null);
  const [selectedMember, setSelectedMember] = useState<PdiTeamMember | null>(null);
  const [selectedResolution, setSelectedResolution] = useState<PdiCycleResolution | null>(null);
  const [eventSlideIndex, setEventSlideIndex] = useState<Record<number, number>>({});
  const [lightboxImage, setLightboxImage] = useState<{
    url: string;
    title: string;
    slides?: { url: string; title: string }[];
    index?: number;
  } | null>(null);

  useEffect(() => {
    if (!lightboxImage) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setLightboxImage(null);
      } else if (
        (e.key === "ArrowRight" || e.key === "ArrowLeft") &&
        lightboxImage.slides &&
        lightboxImage.slides.length > 1
      ) {
        const total = lightboxImage.slides.length;
        const current = lightboxImage.index ?? 0;
        const nextIdx =
          e.key === "ArrowRight" ? (current + 1) % total : (current - 1 + total) % total;
        const nextSlide = lightboxImage.slides[nextIdx];
        setLightboxImage({
          url: nextSlide.url,
          title: nextSlide.title,
          slides: lightboxImage.slides,
          index: nextIdx,
        });
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [lightboxImage]);

  const detailSectionRef = useRef<HTMLDivElement | null>(null);

  const loadDashboardData = async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const [projRes, teamRes, optRes, eventsRes, docsRes] = await Promise.all([
        fetch("/api/reg/pdi/projects"),
        fetch("/api/reg/pdi/team"),
        fetch("/api/reg/pdi/options"),
        fetch("/api/reg/pdi/events").catch(() => null),
        fetch("/api/reg/pdi/documents").catch(() => null),
      ]);
      if (!projRes.ok) {
        throw new Error(`Erro ao carregar projetos PDI (${projRes.status}).`);
      }
      const projJson = await projRes.json();
      const teamJson = teamRes.ok ? await teamRes.json() : { success: true, data: [] };
      const optJson = optRes.ok ? await optRes.json() : { success: true, data: { cycles: [] } };
      const eventsJson =
        eventsRes && eventsRes.ok ? await eventsRes.json() : { success: true, data: [] };
      const docsJson =
        docsRes && docsRes.ok ? await docsRes.json() : { success: true, data: [] };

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
            resolution_id: c.resolution_id ?? null,
            resolution: c.resolution || null,
          }))
        : [];
      setCycles(cycleRows);
      setProgramResolutions(
        Array.isArray(optJson?.data?.program_resolutions)
          ? optJson.data.program_resolutions
          : []
      );
      setInstitutionalVideo(optJson?.data?.institutional_video || null);
      setPresentation(optJson?.data?.presentation || null);
      setEvents(Array.isArray(eventsJson?.data) ? eventsJson.data : []);
      setCentralDocuments(Array.isArray(docsJson?.data) ? docsJson.data : []);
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

  const cycleResolutionMap = useMemo(() => {
    const map = new Map<string, PdiCycleResolution>();
    cycles.forEach((c) => {
      if (c.name && c.resolution) {
        map.set(c.name, c.resolution);
      }
    });
    projects.forEach((p) => {
      if (p.cycle && p.cycle_resolution && !map.has(p.cycle)) {
        map.set(p.cycle, p.cycle_resolution);
      }
    });
    return map;
  }, [cycles, projects]);

  const getCycleNormaLabel = (cycleName: string): string => {
    const linked = cycleResolutionMap.get(cycleName);
    if (linked) return formatPdiResolutionTitle(linked);
    return getNormaForCycle(cycleName);
  };

  const relatedResolutions = useMemo(() => {
    const items: {
      key: string;
      resolution: PdiCycleResolution;
      scopeLabel: string;
      notes?: string;
    }[] = [];
    const seenIds = new Set<number>();

    programResolutions.forEach((item) => {
      if (!item.resolution) return;
      seenIds.add(item.resolution.id);
      items.push({
        key: `program-${item.link_id}`,
        resolution: item.resolution,
        scopeLabel: "Programa PDI",
        notes: item.notes?.trim() || undefined,
      });
    });

    const sortedCycles = [...cycles].sort((a, b) => {
      const numA = a.name.match(/(\d+)/);
      const numB = b.name.match(/(\d+)/);
      const orderA = numA ? Number(numA[1]) : Number.MAX_SAFE_INTEGER;
      const orderB = numB ? Number(numB[1]) : Number.MAX_SAFE_INTEGER;
      if (orderA !== orderB) return orderA - orderB;
      return a.name.localeCompare(b.name, "pt-BR", { numeric: true });
    });

    sortedCycles.forEach((cycle) => {
      const res = cycle.resolution || cycleResolutionMap.get(cycle.name);
      if (!res || seenIds.has(res.id)) return;
      seenIds.add(res.id);
      items.push({
        key: `cycle-${cycle.id}-${res.id}`,
        resolution: res,
        scopeLabel: cycle.name,
      });
    });

    return items;
  }, [programResolutions, cycles, cycleResolutionMap]);

  const availableDocumentTypes = useMemo(() => {
    const present = new Set<string>();
    centralDocuments.forEach((doc) => {
      const t = doc.document_type?.trim();
      if (t) present.add(t);
    });
    const preferredOrder = DOCUMENT_TYPE_OPTIONS as readonly string[];
    return Array.from(present).sort((a, b) => {
      const idxA = preferredOrder.indexOf(a);
      const idxB = preferredOrder.indexOf(b);
      if (idxA !== -1 && idxB !== -1) return idxA - idxB;
      if (idxA !== -1) return -1;
      if (idxB !== -1) return 1;
      return a.localeCompare(b, "pt-BR");
    });
  }, [centralDocuments]);

  const totalProgramDocsCount = useMemo(
    () => centralDocuments.filter((doc) => doc.project_id === null || doc.scope === "program").length,
    [centralDocuments]
  );

  const totalProjectDocsCount = useMemo(
    () => centralDocuments.filter((doc) => doc.project_id !== null && doc.scope !== "program").length,
    [centralDocuments]
  );

  const filteredCentralDocuments = useMemo(() => {
    const q = docSearchQuery.trim().toLowerCase();
    return centralDocuments.filter((doc) => {
      const isProgramDoc = doc.project_id === null || doc.scope === "program";
      if (docScopeFilter === "program" && !isProgramDoc) return false;
      if (docScopeFilter === "project" && isProgramDoc) return false;
      if (selectedDocType !== "TODOS" && (doc.document_type?.trim() || "") !== selectedDocType) {
        return false;
      }
      if (q) {
        const haystack = [
          doc.title || "",
          doc.description || "",
          doc.file_name || "",
          doc.document_type || "",
          doc.project_name || "",
          doc.project_cycle || "",
        ]
          .join(" ")
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [centralDocuments, docScopeFilter, selectedDocType, docSearchQuery]);

  const sortedProgramDocuments = useMemo(() => {
    return filteredCentralDocuments
      .filter((doc) => doc.project_id === null || doc.scope === "program")
      .sort((a, b) => compareDocumentsChronologically(a, b, docChronoOrder));
  }, [filteredCentralDocuments, docChronoOrder]);

  const groupedProjectDocuments = useMemo(() => {
    const projectMap = new Map<number, PdiProject>();
    projects.forEach((p) => projectMap.set(p.id, p));

    const groups = new Map<
      number,
      {
        projectId: number;
        projectName: string;
        projectCycle: string;
        cycleOrder: number;
        documents: PdiCentralDocument[];
      }
    >();

    filteredCentralDocuments.forEach((doc) => {
      if (doc.project_id === null || doc.scope === "program") return;
      const pid = doc.project_id;
      let group = groups.get(pid);
      if (!group) {
        const proj = projectMap.get(pid);
        const cycleName = doc.project_cycle || proj?.cycle || "Sem ciclo";
        const cycleMatch = cycleName.match(/(\d+)/);
        const cycleOrder = cycleMatch ? Number(cycleMatch[1]) : Number.MAX_SAFE_INTEGER;
        group = {
          projectId: pid,
          projectName: doc.project_name || proj?.project_name || `Projeto #${pid}`,
          projectCycle: cycleName,
          cycleOrder,
          documents: [],
        };
        groups.set(pid, group);
      }
      group.documents.push(doc);
    });

    const list = Array.from(groups.values());
    list.forEach((group) => {
      group.documents.sort((a, b) => compareDocumentsChronologically(a, b, docChronoOrder));
    });

    return list.sort((a, b) => {
      if (a.cycleOrder !== b.cycleOrder) return a.cycleOrder - b.cycleOrder;
      const cycleCmp = a.projectCycle.localeCompare(b.projectCycle, "pt-BR", { numeric: true });
      if (cycleCmp !== 0) return cycleCmp;
      return a.projectId - b.projectId;
    });
  }, [filteredCentralDocuments, projects, docChronoOrder]);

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

  const groupedProjectsByCycle = useMemo(() => {
    const groupsMap = new Map<
      string,
      { cycle: string; orderNum: number; norma: string; color: string; items: PdiProject[] }
    >();

    filteredProjects.forEach((project) => {
      const cycleName = (project.cycle || "").trim() || "Sem ciclo informado";
      const numMatch = cycleName.match(/(\d+)/);
      const orderNum = numMatch ? Number(numMatch[1]) : Number.MAX_SAFE_INTEGER;

      const existing = groupsMap.get(cycleName);
      if (existing) {
        existing.items.push(project);
      } else {
        groupsMap.set(cycleName, {
          cycle: cycleName,
          orderNum,
          norma: getCycleNormaLabel(cycleName),
          color: cycleColorMap[cycleName] || "#1A3E8A",
          items: [project],
        });
      }
    });

    return Array.from(groupsMap.values())
      .sort((a, b) => {
        if (a.orderNum !== b.orderNum) return a.orderNum - b.orderNum;
        return a.cycle.localeCompare(b.cycle, "pt-BR", { numeric: true });
      })
      .map((group) => ({
        ...group,
        items: [...group.items].sort((a, b) => a.id - b.id),
      }));
  }, [filteredProjects, cycleColorMap, cycleResolutionMap]);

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
    const totalGlobal = totalPdiProjects + totalPartner + totalManagementResource;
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
        norma: getCycleNormaLabel(cycle),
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
  }, [filteredProjects, cycleOptions, cycleColorMap, managementByCycle, cycleResolutionMap, selectedCycle, investmentMode]);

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
          sublabel: `${p.partner || "—"} · ${p.duration_years ? `${p.duration_years} ${p.duration_years === 1 ? "ano" : "anos"}` : p.horizon || "—"}`,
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
    if (scrollToDetail) {
      const targetEl = document.getElementById(`pdi-ficha-${projectId}`);
      if (targetEl) {
        targetEl.scrollIntoView({ behavior: "smooth", block: "start" });
      } else if (detailSectionRef.current) {
        detailSectionRef.current.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    }
  };

  const handleSharePanel = () => {
    const shareUrl = getPanelPublicUrl("reg_pdi_painel");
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

  const cycle1 = summary.cycleBreakdown.find((c) => /1[°º]?\s*ciclo/i.test(c.cycle));
  const cycle2 = summary.cycleBreakdown.find((c) => /2[°º]?\s*ciclo/i.test(c.cycle));
  const hasPresentationContent =
    Boolean(
      presentation &&
        (presentation.about_program?.trim() || presentation.research_lines?.trim())
    ) ||
    Boolean(
      institutionalVideo &&
        resolveInstitutionalVideoEmbed(institutionalVideo.source_type, institutionalVideo.url)
    ) ||
    relatedResolutions.length > 0;
  const totalEventImages = events.reduce((acc, ev) => acc + (ev.images?.length || 0), 0);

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
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 pt-1 text-xs text-white/80">
              <span>Superintendência de Abastecimento de Água e Esgoto (SAE)</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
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

      {/* NAVEGAÇÃO EM GUIAS DO PAINEL PDI */}
      <nav
        aria-label="Seções do Painel PDI"
        className="bg-white rounded-2xl border border-slate-200 p-1.5 shadow-sm flex flex-wrap items-center gap-1.5"
      >
        <button
          type="button"
          onClick={() => setActiveTab("apresentacao")}
          className={`flex-1 sm:flex-none inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider transition-all cursor-pointer ${
            activeTab === "apresentacao"
              ? "bg-adasa-dark text-white shadow-sm"
              : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
          }`}
        >
          <BookOpen size={15} />
          <span>APRESENTAÇÃO E RESOLUÇÕES</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("projetos")}
          className={`flex-1 sm:flex-none inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider transition-all cursor-pointer ${
            activeTab === "projetos"
              ? "bg-adasa-dark text-white shadow-sm"
              : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
          }`}
        >
          <FlaskConical size={15} />
          <span>PROJETOS DO PROGRAMA</span>
          <span
            className={`px-2 py-0.5 rounded-md text-[10px] font-extrabold tabular-nums ${
              activeTab === "projetos"
                ? "bg-white/20 text-white"
                : "bg-slate-100 text-slate-700"
            }`}
          >
            {projects.length}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("eventos")}
          className={`flex-1 sm:flex-none inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider transition-all cursor-pointer ${
            activeTab === "eventos"
              ? "bg-adasa-dark text-white shadow-sm"
              : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
          }`}
        >
          <Calendar size={15} />
          <span>EVENTOS REALIZADOS</span>
          <span
            className={`px-2 py-0.5 rounded-md text-[10px] font-extrabold tabular-nums ${
              activeTab === "eventos"
                ? "bg-white/20 text-white"
                : "bg-slate-100 text-slate-700"
            }`}
          >
            {events.length}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("documentos")}
          className={`flex-1 sm:flex-none inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider transition-all cursor-pointer ${
            activeTab === "documentos"
              ? "bg-adasa-dark text-white shadow-sm"
              : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
          }`}
        >
          <FileText size={15} />
          <span>DOCUMENTOS</span>
          <span
            className={`px-2 py-0.5 rounded-md text-[10px] font-extrabold tabular-nums ${
              activeTab === "documentos"
                ? "bg-white/20 text-white"
                : "bg-slate-100 text-slate-700"
            }`}
          >
            {centralDocuments.length}
          </span>
        </button>
      </nav>

      {/* ==================== GUIA 1: APRESENTAÇÃO ==================== */}
      {activeTab === "apresentacao" && (
        <div className="flex flex-col gap-6">
          {!hasPresentationContent && (
            <section className="bg-white rounded-2xl border border-slate-200 p-10 text-center flex flex-col items-center justify-center gap-3 shadow-sm">
              <div className="p-3.5 rounded-2xl bg-indigo-50 text-adasa-dark border border-indigo-100">
                <BookOpen size={26} />
              </div>
              <div className="space-y-1 max-w-md">
                <h3 className="text-base font-bold text-slate-900">
                  Apresentação em preparação
                </h3>
                <p className="text-sm text-slate-500">
                  As informações institucionais, vídeo de apresentação e resoluções do Programa PDI serão exibidas aqui assim que cadastradas.
                </p>
              </div>
              {projects.length > 0 && (
                <button
                  type="button"
                  onClick={() => setActiveTab("projetos")}
                  className="mt-1 inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-adasa-dark hover:bg-adasa-hover text-white text-xs font-bold transition-colors cursor-pointer"
                >
                  <span>Explorar Projetos do Programa</span>
                  <ArrowRight size={14} />
                </button>
              )}
            </section>
          )}

      {/* VÍDEO INSTITUCIONAL DO PROGRAMA PDI */}
      {institutionalVideo && (() => {
        const videoEmbed = resolveInstitutionalVideoEmbed(
          institutionalVideo.source_type,
          institutionalVideo.url
        );
        if (!videoEmbed) return null;
        const hasExternalLink =
          institutionalVideo.source_type === "link" && isSafeUrl(institutionalVideo.external_url);

        return (
          <section className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <Video size={16} className="text-adasa-dark shrink-0" />
                <h3 className="text-sm font-bold text-slate-900 tracking-tight truncate">
                  Vídeo Institucional
                </h3>
              </div>
              {hasExternalLink && institutionalVideo.external_url && (
                <a
                  href={institutionalVideo.external_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-indigo-50 hover:border-indigo-200 text-xs font-bold text-adasa-dark transition-colors self-start sm:self-center shrink-0"
                >
                  <ExternalLink size={12} />
                  Abrir vídeo
                </a>
              )}
            </div>

            <div className="p-5 sm:p-6 flex flex-col gap-5">
              <div className="flex flex-col space-y-2">
                <p className="text-[11px] font-bold uppercase tracking-wider text-adasa-mid">
                  Apresentação do Programa
                </p>
                <h4 className="text-lg sm:text-xl font-bold text-slate-900 leading-snug tracking-tight">
                  {institutionalVideo.title || "Programa PDI Adasa/Caesb"}
                </h4>
                <p className="text-sm text-slate-600 leading-relaxed whitespace-pre-line">
                  {institutionalVideo.description?.trim() ||
                    "Conheça os objetivos, os resultados esperados e o impacto dos projetos do Programa de Pesquisa, Desenvolvimento e Inovação (PDI) Adasa/Caesb para o saneamento básico no Distrito Federal."}
                </p>
                {hasExternalLink && institutionalVideo.external_url && (
                  <div className="pt-1">
                    <a
                      href={institutionalVideo.external_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-xs font-bold text-adasa-dark hover:text-indigo-700 hover:underline"
                    >
                      <ExternalLink size={13} />
                      Assistir na plataforma de origem
                    </a>
                  </div>
                )}
              </div>

              <div className="w-full">
                {videoEmbed.kind === "iframe" ? (
                  <div className="w-full aspect-video rounded-xl overflow-hidden bg-slate-950 border border-slate-200 shadow-sm">
                    <iframe
                      src={videoEmbed.src}
                      title={institutionalVideo.title || "Vídeo Institucional do Programa PDI"}
                      className="w-full h-full border-0"
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                      allowFullScreen
                    />
                  </div>
                ) : videoEmbed.kind === "native" ? (
                  <div className="w-full aspect-video rounded-xl overflow-hidden bg-slate-950 border border-slate-200 shadow-sm">
                    <video
                      src={videoEmbed.src}
                      controls
                      playsInline
                      preload="metadata"
                      className="w-full h-full object-contain"
                    />
                  </div>
                ) : (
                  <div className="w-full aspect-video rounded-xl bg-adasa-dark text-white flex flex-col items-center justify-center p-6 text-center gap-3 border border-slate-800">
                    <Video size={36} className="text-adasa-light" />
                    <p className="text-sm font-bold">
                      {institutionalVideo.title || "Vídeo Institucional do Programa PDI"}
                    </p>
                    <a
                      href={videoEmbed.src}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white text-adasa-dark text-xs font-bold hover:bg-slate-100 transition-colors"
                    >
                      <ExternalLink size={14} />
                      Assistir Vídeo Institucional
                    </a>
                  </div>
                )}
              </div>
            </div>
          </section>
        );
      })()}

      {/* APRESENTAÇÃO DO PROGRAMA PDI (SOBRE O PROGRAMA & LINHAS DE PESQUISA) */}
      {presentation && (() => {
        const aboutParagraphs = parsePresentationParagraphs(presentation.about_program);
        const researchLines = parseResearchLinesItems(presentation.research_lines);
        const hasAbout = aboutParagraphs.length > 0;
        const hasLines = researchLines !== null;
        if (!hasAbout && !hasLines) return null;

        return (
          <section className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100 bg-gradient-to-r from-slate-50/90 via-white to-indigo-50/40 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex items-center gap-3 min-w-0">
                <span className="p-2 rounded-xl bg-indigo-50 text-adasa-dark border border-indigo-100 shrink-0">
                  <BookOpen size={18} />
                </span>
                <div className="min-w-0">
                  <h3 className="text-base font-bold text-slate-900 tracking-tight">
                    Apresentação
                  </h3>
                  <p className="text-xs text-slate-500">
                    Visão geral e eixos estratégicos do Programa PDI Adasa/Caesb
                  </p>
                </div>
              </div>
              {hasAbout && hasLines && (
                <div className="flex items-center gap-2 text-[11px] font-semibold text-slate-500 shrink-0">
                  <span className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-slate-700">
                    Sobre o Programa
                  </span>
                  <span className="px-2.5 py-1 rounded-lg bg-indigo-50/80 border border-indigo-100 text-adasa-dark">
                    Linhas de Pesquisa
                  </span>
                </div>
              )}
            </div>

            <div
              className={`p-6 grid grid-cols-1 ${
                hasAbout && hasLines ? "lg:grid-cols-12" : ""
              } gap-6 items-start`}
            >
              {hasAbout && (
                <div className={hasLines ? "lg:col-span-7 space-y-4" : "space-y-4"}>
                  <div className="flex items-center gap-2.5">
                    <span className="w-1 h-5 rounded-full bg-adasa-dark shrink-0" />
                    <h4 className="text-xs font-bold uppercase tracking-wider text-adasa-dark">
                      Sobre o Programa
                    </h4>
                  </div>

                  <div className="space-y-3.5 pl-3.5 border-l border-slate-100">
                    {aboutParagraphs.map((paragraph, idx) => (
                      <p
                        key={idx}
                        className={`text-sm leading-relaxed ${
                          idx === 0
                            ? "text-slate-800 font-medium text-[15px]"
                            : "text-slate-600"
                        }`}
                      >
                        {paragraph}
                      </p>
                    ))}
                  </div>
                </div>
              )}

              {hasLines && researchLines && (
                <div
                  className={`${
                    hasAbout ? "lg:col-span-5" : ""
                  } bg-slate-50/90 border border-slate-200/80 rounded-2xl p-5 space-y-4`}
                >
                  <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-200/70">
                    <div className="flex items-center gap-2.5">
                      <span className="p-2 rounded-xl bg-adasa-dark text-white shrink-0">
                        <FlaskConical size={15} />
                      </span>
                      <div>
                        <h4 className="text-xs font-bold uppercase tracking-wider text-slate-900">
                          Linhas de Pesquisa
                        </h4>
                        <p className="text-[11px] text-slate-500">
                          Áreas temáticas priorizadas pelo programa
                        </p>
                      </div>
                    </div>
                    {researchLines.mode === "list" && (
                      <span className="px-2.5 py-1 rounded-full bg-white border border-slate-200 text-[11px] font-bold text-adasa-dark tabular-nums shrink-0">
                        {researchLines.items.length}{" "}
                        {researchLines.items.length === 1 ? "linha" : "linhas"}
                      </span>
                    )}
                  </div>

                  {researchLines.mode === "list" ? (
                    <ol className="space-y-2.5">
                      {researchLines.items.map((item, idx) => (
                        <li
                          key={idx}
                          className="bg-white border border-slate-200/80 rounded-xl px-4 py-3 flex items-start gap-3 shadow-[0_1px_2px_rgba(15,23,42,0.03)] hover:border-indigo-200/90 transition-colors"
                        >
                          <span className="w-7 h-7 rounded-lg bg-indigo-50 text-adasa-dark border border-indigo-100/90 text-[11px] font-black tabular-nums flex items-center justify-center shrink-0 mt-0.5">
                            {String(idx + 1).padStart(2, "0")}
                          </span>
                          <div className="min-w-0 space-y-0.5">
                            <p className="text-sm font-bold text-slate-900 leading-snug">
                              {item.title}
                            </p>
                            {item.detail && (
                              <p className="text-xs text-slate-600 leading-relaxed">
                                {item.detail}
                              </p>
                            )}
                          </div>
                        </li>
                      ))}
                    </ol>
                  ) : (
                    <div className="space-y-3">
                      {researchLines.paragraphs.map((paragraph, idx) => (
                        <p key={idx} className="text-sm text-slate-700 leading-relaxed">
                          {paragraph}
                        </p>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          </section>
        );
      })()}

      {/* RESOLUÇÕES RELACIONADAS AO PROGRAMA E AOS CICLOS */}
      {relatedResolutions.length > 0 && (
        <section className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-1.5">
            <div className="flex items-center gap-2">
              <FileText size={16} className="text-adasa-dark shrink-0" />
              <h3 className="text-sm font-bold text-slate-900 tracking-tight">
                Resoluções Relacionadas
              </h3>
              <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 text-[11px] font-semibold tabular-nums">
                {relatedResolutions.length}
              </span>
            </div>
            <p className="text-xs text-slate-500">
              Normativos vinculados ao Programa PDI e à aprovação dos ciclos
            </p>
          </div>
          <div className="divide-y divide-slate-100">
            {relatedResolutions.map((item) => {
              const title = formatPdiResolutionTitle(item.resolution);
              const hasSafeLink = isSafeUrl(item.resolution.link);
              return (
                <div
                  key={item.key}
                  className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/60 transition-colors"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <span className="p-2 rounded-xl bg-indigo-50 text-adasa-dark border border-indigo-100 shrink-0 mt-0.5">
                      <FileText size={16} />
                    </span>
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        {hasSafeLink ? (
                          <a
                            href={item.resolution.link}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-sm font-bold text-adasa-dark hover:text-indigo-700 hover:underline inline-flex items-center gap-1.5"
                          >
                            <span>{title}</span>
                            <ExternalLink size={12} className="opacity-75 shrink-0" />
                          </a>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setSelectedResolution(item.resolution)}
                            className="text-sm font-bold text-adasa-dark hover:underline text-left cursor-pointer"
                          >
                            {title}
                          </button>
                        )}
                        {item.resolution.situacao && (
                          <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-slate-100 text-slate-600">
                            {item.resolution.situacao}
                          </span>
                        )}
                        <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-100">
                          {item.scopeLabel}
                        </span>
                        {item.notes && (
                          <span className="text-[11px] font-medium text-slate-500">
                            · {item.notes}
                          </span>
                        )}
                      </div>
                      {item.resolution.ementa && (
                        <p className="text-xs text-slate-600 leading-relaxed">
                          {item.resolution.ementa}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                    {hasSafeLink ? (
                      <a
                        href={item.resolution.link}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-indigo-50 hover:border-indigo-200 text-xs font-bold text-adasa-dark transition-colors"
                      >
                        <ExternalLink size={12} />
                        Abrir
                      </a>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setSelectedResolution(item.resolution)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-indigo-50 hover:border-indigo-200 text-xs font-bold text-adasa-dark transition-colors cursor-pointer"
                      >
                        <Eye size={12} />
                        Ver resolução
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}
        </div>
      )}

      {/* ==================== GUIA 2: PROJETOS DO PROGRAMA ==================== */}
      {activeTab === "projetos" && (
        projects.length === 0 ? (
          <section className="bg-white rounded-2xl border border-slate-200 p-10 text-center flex flex-col items-center justify-center gap-4 min-h-[300px] shadow-sm">
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 text-adasa-dark">
              <FlaskConical size={30} />
            </div>
            <div className="space-y-1.5 max-w-lg">
              <h3 className="text-lg font-bold text-slate-900">Nenhum projeto PDI cadastrado</h3>
              <p className="text-sm text-slate-500">
                Cadastre projetos do Programa PDI Adasa/Caesb para visualizar indicadores consolidados,
                alocação de recursos e acompanhamento físico neste painel.
              </p>
            </div>
          </section>
        ) : (
          <div className="flex flex-col gap-6">
      {/* DESTAQUES PRINCIPAIS EM BOXES INDEPENDENTES */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex flex-col justify-between gap-3">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                Recursos PDI Tarifa
              </p>
              <p className="text-2xl font-extrabold tracking-tight text-slate-900 tabular-nums mt-2 leading-tight">
                {formatCurrencyBRL(summary.totalPdi)}
              </p>
            </div>
            <div className="p-2.5 rounded-xl bg-slate-100 text-adasa-dark shrink-0">
              <DollarSign size={20} />
            </div>
          </div>
          <p className="text-xs text-slate-500 font-medium tabular-nums pt-3 border-t border-slate-100 leading-relaxed">
            Projetos: {formatCurrencyBRL(summary.totalPdiProjects)} · Gerenciamento:{" "}
            {formatCurrencyBRL(summary.totalManagementResource)}
          </p>
        </div>

        <div className="bg-indigo-50/50 rounded-2xl border border-indigo-200/70 p-5 shadow-sm flex flex-col justify-between gap-3">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[11px] font-bold uppercase tracking-wider text-indigo-600">
                Investimento Total
              </p>
              <p className="text-2xl font-extrabold tracking-tight text-adasa-dark tabular-nums mt-2 leading-tight">
                {formatCurrencyBRL(summary.totalGlobal)}
              </p>
            </div>
            <div className="p-2.5 rounded-xl bg-white/80 text-adasa-dark border border-indigo-100 shrink-0">
              <Wallet size={20} />
            </div>
          </div>
          <p className="text-xs text-indigo-700/85 font-medium tabular-nums pt-3 border-t border-indigo-200/50 leading-relaxed">
            PDI: {formatCurrencyBRL(summary.totalPdiProjects)} · Gerenc.:{" "}
            {formatCurrencyBRL(summary.totalManagementResource)} · Parceiros:{" "}
            {formatCurrencyBRL(summary.totalPartner)}
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex flex-col justify-between gap-3">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                Portfólio de Projetos
              </p>
              <div className="flex items-baseline gap-2 mt-2">
                <p className="text-2xl md:text-3xl font-extrabold tracking-tight text-slate-900 tabular-nums leading-none">
                  {filteredProjects.length}
                </p>
                <span className="text-sm font-bold text-slate-700">
                  {filteredProjects.length === 1 ? "projeto" : "projetos"}
                </span>
              </div>
            </div>
            <div className="p-2.5 rounded-xl bg-slate-100 text-sky-700 shrink-0">
              <FlaskConical size={20} />
            </div>
          </div>
          <p className="text-xs text-slate-500 pt-3 border-t border-slate-100 leading-relaxed">
            {summary.cycleBreakdown
              .filter((c) => c.count > 0)
              .map((c) => `${c.count} no ${c.cycle}`)
              .join(" · ") || "Sem projetos no filtro atual"}
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex flex-col justify-between gap-3">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                Situação do Portfólio
              </p>
              <div className="flex items-baseline flex-wrap gap-x-2 gap-y-1 mt-2">
                <p className="text-2xl md:text-3xl font-extrabold tracking-tight text-emerald-700 tabular-nums leading-none">
                  {summary.avgExecutionAll.toLocaleString("pt-BR", {
                    minimumFractionDigits: 1,
                    maximumFractionDigits: 1,
                  })}
                  %
                </p>
                <span className="text-xs font-semibold text-slate-500">execução média</span>
              </div>
            </div>
            <div className="p-2.5 rounded-xl bg-slate-100 text-emerald-700 shrink-0">
              <CheckCircle2 size={20} />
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
                <p className="text-xs font-semibold text-slate-500">Investimento Total</p>
                <p className="text-2xl font-bold text-slate-900 tabular-nums mt-1">
                  {formatCompactBRL(summary.totalGlobal)}
                </p>
              </div>
              <div className="p-2.5 rounded-xl bg-slate-100 text-adasa-dark shrink-0">
                <Wallet size={20} />
              </div>
            </div>
            <div className="text-xs text-slate-500 tabular-nums pt-2 border-t border-slate-100 space-y-1">
              <div className="flex items-center justify-between gap-2">
                <span>Investimentos Projetos PDI:</span>
                <span className="font-semibold text-slate-700">
                  {formatCurrencyBRL(summary.totalPdiProjects)}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span>Recursos Gerenciamento:</span>
                <span className="font-semibold text-slate-700">
                  {formatCurrencyBRL(summary.totalManagementResource)}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span>Investimentos Parceiros:</span>
                <span className="font-semibold text-slate-700">
                  {formatCurrencyBRL(summary.totalPartner)}
                </span>
              </div>
            </div>
          </div>

          {/* Card 2: 1° Ciclo */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex flex-col justify-between gap-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-slate-500">
                  {cycle1 ? `${cycle1.cycle} · ${cycle1.norma}` : "1° Ciclo · Res. 23/2023"}
                </p>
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
              {formatCurrencyBRL(cycle1?.pdiProjectsSum || 0)}) · Gerenc.:{" "}
              {formatCurrencyBRL(cycle1?.managementResource || 0)}
              {(cycle1?.partnerSum || 0) > 0
                ? ` · Parceiros: ${formatCurrencyBRL(cycle1?.partnerSum || 0)}`
                : ""}
            </p>
          </div>

          {/* Card 3: 2° Ciclo */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex flex-col justify-between gap-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-slate-500">
                  {cycle2 ? `${cycle2.cycle} · ${cycle2.norma}` : "2° Ciclo · Res. 57/2025"}
                </p>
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
              {formatCurrencyBRL(cycle2?.pdiProjectsSum || 0)}) · Gerenc.:{" "}
              {formatCurrencyBRL(cycle2?.managementResource || 0)}
              {(cycle2?.partnerSum || 0) > 0
                ? ` · Parceiros: ${formatCurrencyBRL(cycle2?.partnerSum || 0)}`
                : ""}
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
          <div className="lg:col-span-8 bg-white rounded-2xl border border-slate-200 p-6 shadow-sm flex flex-col gap-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 shrink-0">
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
              <div className="flex-1 min-h-[260px] flex items-center justify-center text-sm text-slate-400">
                Nenhum projeto corresponde aos filtros selecionados.
              </div>
            ) : (
              <div
                className="relative flex-1 w-full"
                style={{ minHeight: Math.max(400, chartData.length * 88) }}
              >
                <div className="absolute inset-0">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={chartData}
                      layout="vertical"
                      margin={{ top: 12, right: 118, left: 12, bottom: 8 }}
                      barCategoryGap="36%"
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
                  {c.count} {c.count === 1 ? "projeto" : "projetos"} (PDI:{" "}
                  {formatCurrencyBRL(c.pdiProjectsSum)}) · Gerenc.:{" "}
                  {formatCurrencyBRL(c.managementResource)}
                  {c.partnerSum > 0 ? ` · Parceiros: ${formatCurrencyBRL(c.partnerSum)}` : ""}
                </p>
              </div>
            ))}

            <div className="py-4 space-y-1">
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span className="font-semibold text-slate-700">Recursos PDI Tarifa</span>
                <span>Projetos + Gerenciamento</span>
              </div>
              <p className="text-xl font-bold text-slate-900 tabular-nums tracking-tight">
                {formatCurrencyBRL(summary.totalPdi)}
              </p>
              <p className="text-xs text-slate-500 tabular-nums leading-relaxed">
                Projetos: {formatCurrencyBRL(summary.totalPdiProjects)} · Gerenciamento:{" "}
                {formatCurrencyBRL(summary.totalManagementResource)}
              </p>
            </div>

            <div className="py-4 space-y-1">
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span className="font-semibold text-slate-700">Investimentos Parceiros</span>
                <span>Contrapartidas nos projetos</span>
              </div>
              <p className="text-xl font-bold text-sky-700 tabular-nums tracking-tight">
                {formatCurrencyBRL(summary.totalPartner)}
              </p>
              <p className="text-xs text-slate-500 tabular-nums">
                {summary.cycleBreakdown
                  .filter((c) => c.partnerSum > 0)
                  .map((c) => `${c.cycle}: ${formatCurrencyBRL(c.partnerSum)}`)
                  .join(" · ") || "Sem investimento de parceiros registrado"}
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
                {groupedProjectsByCycle.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-10 text-center text-sm text-slate-400">
                      Nenhum projeto encontrado para os filtros aplicados.
                    </td>
                  </tr>
                ) : (
                  groupedProjectsByCycle.map((group) => (
                    <React.Fragment key={group.cycle}>
                      <tr className="bg-adasa-dark/[0.045] border-y border-slate-200/80">
                        <td colSpan={5} className="py-2.5 px-5">
                          <div className="flex items-center justify-between gap-3">
                            <div className="flex items-center gap-2">
                              <span
                                className="inline-flex items-center justify-center w-6 h-6 rounded-lg text-white shrink-0"
                                style={{ backgroundColor: group.color }}
                              >
                                <Layers size={13} />
                              </span>
                              <span className="text-xs font-bold text-slate-900 tracking-tight">
                                {group.cycle}
                              </span>
                              {group.norma && (
                                <span className="text-xs font-medium text-slate-500">
                                  · {group.norma}
                                </span>
                              )}
                            </div>
                            <span className="text-[11px] font-semibold text-slate-500 tabular-nums">
                              {group.items.length}{" "}
                              {group.items.length === 1 ? "projeto" : "projetos"}
                            </span>
                          </div>
                        </td>
                      </tr>
                      {group.items.map((project) => {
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
                                    {project.cycle} · {getCycleNormaLabel(project.cycle)} ·{" "}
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
                                {project.duration_years
                                  ? ` · ${project.duration_years} ${project.duration_years === 1 ? "ano" : "anos"}`
                                  : ""}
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
                      })}
                    </React.Fragment>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* 5. FICHAS TÉCNICAS COMPLETAS DE TODOS OS PROJETOS (Inspirado nos Slides 5 a 9) */}
      {filteredProjects.length > 0 && (
        <section ref={detailSectionRef} className="flex flex-col gap-4 scroll-mt-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 px-1">
            <div>
              <p className="text-xs font-semibold text-adasa-dark">Fichas Técnicas dos Projetos</p>
              <h3 className="text-lg md:text-xl font-bold text-slate-900 tracking-tight">
                Detalhamento técnico, equipe e entregas
              </h3>
            </div>
            <p className="text-xs text-slate-500 tabular-nums">
              {filteredProjects.length}{" "}
              {filteredProjects.length === 1 ? "ficha técnica listada" : "fichas técnicas listadas"}
            </p>
          </div>

          <div className="flex flex-col gap-6">
            {filteredProjects.map((project) => (
              <div
                key={project.id}
                id={`pdi-ficha-${project.id}`}
                className={`bg-white rounded-2xl border shadow-sm overflow-hidden scroll-mt-6 transition-colors ${
                  activeProjectId === project.id
                    ? "border-adasa-mid/60 ring-1 ring-adasa-mid/15"
                    : "border-slate-200"
                }`}
              >
                {/* Cabeçalho da Ficha */}
                <div className="p-6 border-b border-slate-100 flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                  <div className="flex items-start gap-3.5 max-w-4xl">
                    <span className="inline-flex items-center justify-center w-10 h-10 rounded-xl bg-adasa-dark text-white text-sm font-bold tabular-nums shrink-0 mt-0.5 shadow-xs">
                      {projectCodeMap.get(project.id) || "P"}
                    </span>
                    <div className="space-y-1.5 min-w-0">
                      <p className="text-xs font-semibold text-adasa-dark">
                        {project.cycle} · Projeto {projectCodeMap.get(project.id)} ·{" "}
                        {getCycleNormaLabel(project.cycle)} · {project.status}
                      </p>
                      <h4 className="text-lg md:text-xl font-bold text-slate-900 leading-snug">
                        {project.project_name}
                      </h4>
                    </div>
                  </div>
                </div>

                {/* Faixa de Métricas da Ficha (estilo Slides 5-9 sem cards aninhados) */}
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 divide-y sm:divide-y-0 sm:divide-x divide-slate-100 bg-slate-50/60 border-b border-slate-100">
                  <div className="p-4">
                    <p className="text-xs text-slate-500">Investimento PDI</p>
                    <p className="text-sm font-bold text-adasa-dark tabular-nums mt-1">
                      {formatCurrencyBRL(project.pdi_investment)}
                    </p>
                  </div>
                  <div className="p-4">
                    <p className="text-xs text-slate-500">Contrapartida Parceiro</p>
                    <p className="text-sm font-bold text-slate-800 tabular-nums mt-1">
                      {formatCurrencyBRL(project.partner_investment)}
                    </p>
                  </div>
                  <div className="p-4">
                    <p className="text-xs text-slate-500">Investimento Total</p>
                    <p className="text-sm font-bold text-slate-900 tabular-nums mt-1">
                      {formatCurrencyBRL(project.total_investment)}
                    </p>
                  </div>
                  <div className="p-4">
                    <p className="text-xs text-slate-500">Parceiro</p>
                    <p className="text-sm font-bold text-slate-900 mt-1">
                      {project.partner || "—"}
                    </p>
                  </div>
                  <div className="p-4">
                    <p className="text-xs text-slate-500">Horizonte e Duração</p>
                    <p className="text-sm font-bold text-slate-900 tabular-nums mt-1">
                      {project.horizon || "—"}
                      {project.duration_years
                        ? ` (${project.duration_years} ${project.duration_years === 1 ? "ano" : "anos"})`
                        : ""}
                    </p>
                  </div>
                  <div className="p-4">
                    <p className="text-xs text-slate-500">Execução Física</p>
                    <div className="flex items-center gap-2 mt-1.5">
                      <div className="flex-1 h-2 bg-slate-200 rounded-full overflow-hidden">
                        <div
                          className="h-full rounded-full"
                          style={{
                            width: `${Math.min(100, Math.max(0, Number(project.physical_execution || 0)))}%`,
                            backgroundColor: getStatusVisual(project.status).barColor,
                          }}
                        />
                      </div>
                      <span className="text-sm font-bold text-slate-900 tabular-nums">
                        {Number(project.physical_execution || 0).toFixed(
                          Number(project.physical_execution || 0) % 1 === 0 ? 0 : 1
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
                        {project.justification || "Justificativa ainda não registrada."}
                      </p>
                    </div>

                    <div className="pt-5 border-t border-slate-100 space-y-2">
                      <h5 className="text-sm font-bold text-slate-900">Objetivos</h5>
                      <p className="text-sm text-slate-600 leading-relaxed whitespace-pre-line">
                        {project.objectives || "Objetivos ainda não registrados."}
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
                          className={`text-xs font-semibold ${getStatusVisual(project.status).textClass}`}
                        >
                          {project.status}
                        </span>
                      </div>
                      <p className="text-sm text-slate-600 leading-relaxed whitespace-pre-line">
                        {project.results || "Sem resultados registrados até o momento."}
                      </p>
                    </div>

                    <div className="pt-5 border-t border-slate-100 space-y-3">
                      <div className="flex items-center justify-between">
                        <h5 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                          <Users size={15} className="text-adasa-dark" />
                          Equipe do Projeto ({project.team_members?.length || 0})
                        </h5>
                        <span className="text-xs text-slate-400">Clique no nome para ver o currículo</span>
                      </div>

                      {!project.team_members || project.team_members.length === 0 ? (
                        <p className="text-xs text-slate-400">Nenhum membro vinculado a este projeto.</p>
                      ) : (
                        <div className="divide-y divide-slate-100 border-t border-slate-100">
                          {project.team_members.map((member) => (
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

                    {/* Anexos (Resolução do Ciclo, Documentos e Acervo Fotográfico) */}
                    {(() => {
                      const cycleResolution =
                        project.cycle_resolution || cycleResolutionMap.get(project.cycle) || null;
                      const hasImages = Boolean(project.images && project.images.length > 0);
                      const hasDocuments = Boolean(project.documents && project.documents.length > 0);
                      if (!cycleResolution && !hasImages && !hasDocuments) return null;

                      const resolutionTitle = cycleResolution
                        ? formatPdiResolutionTitle(cycleResolution)
                        : "";
                      const resolutionHasSafeLink = cycleResolution
                        ? isSafeUrl(cycleResolution.link)
                        : false;

                      return (
                        <div className="pt-5 border-t border-slate-100 space-y-3">
                          <h5 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                            <Paperclip size={15} className="text-adasa-dark" />
                            Anexos
                          </h5>

                          {(cycleResolution || hasDocuments) && (
                            <div className="divide-y divide-slate-100 border-t border-slate-100">
                              {cycleResolution && (
                                <div className="py-2.5 flex items-center justify-between gap-3 text-xs">
                                  <div
                                    className="inline-flex items-start gap-2 text-slate-700 min-w-0"
                                    title={cycleResolution.ementa || resolutionTitle}
                                  >
                                    <FileText size={14} className="text-adasa-dark shrink-0 mt-0.5" />
                                    <div className="min-w-0">
                                      <p className="font-semibold text-slate-900 truncate">
                                        {resolutionTitle}
                                      </p>
                                      <p className="text-[11px] text-slate-500 truncate">
                                        Resolução de aprovação do {project.cycle}
                                      </p>
                                    </div>
                                  </div>
                                  <div className="flex items-center gap-3 shrink-0">
                                    {resolutionHasSafeLink ? (
                                      <a
                                        href={cycleResolution.link}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="inline-flex items-center gap-1 font-semibold text-adasa-dark hover:underline shrink-0"
                                      >
                                        Abrir
                                        <ExternalLink size={12} />
                                      </a>
                                    ) : (
                                      <button
                                        type="button"
                                        onClick={() => setSelectedResolution(cycleResolution)}
                                        className="inline-flex items-center gap-1 font-semibold text-adasa-dark hover:underline shrink-0 cursor-pointer"
                                      >
                                        Ver resolução
                                        <Eye size={12} />
                                      </button>
                                    )}
                                  </div>
                                </div>
                              )}

                              {hasDocuments &&
                                project.documents.map((doc) => {
                                  const href = doc.external_url || doc.url;
                                  const safe = isSafeUrl(href);
                                  const docTitle = doc.title?.trim() || "";
                                  const docType = doc.document_type?.trim() || "";
                                  const docDesc = doc.description?.trim() || "";
                                  const primaryTitle = docTitle || docDesc || doc.file_name;
                                  return (
                                    <div
                                      key={doc.id}
                                      className="py-2.5 flex items-start justify-between gap-3 text-xs"
                                    >
                                      <div className="flex items-start gap-2 min-w-0">
                                        <FileText size={14} className="text-adasa-dark shrink-0 mt-0.5" />
                                        <div className="min-w-0 space-y-0.5">
                                          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                                            {docType && (
                                              <span className="font-bold text-adasa-dark">
                                                {docType}
                                              </span>
                                            )}
                                            {docType && (
                                              <span aria-hidden="true" className="text-slate-300">
                                                ·
                                              </span>
                                            )}
                                            <span className="font-semibold text-slate-800 break-words">
                                              {primaryTitle}
                                            </span>
                                          </div>
                                          {docTitle && docDesc && (
                                            <p className="text-[11px] text-slate-600 leading-relaxed whitespace-pre-line">
                                              {docDesc}
                                            </p>
                                          )}
                                          {(primaryTitle !== doc.file_name || doc.publication_date) && (
                                            <p className="text-[11px] text-slate-500 flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                                              {doc.publication_date && (
                                                <span className="tabular-nums">
                                                  Publicado em {formatIsoDateBR(doc.publication_date)}
                                                </span>
                                              )}
                                              {doc.publication_date && primaryTitle !== doc.file_name && (
                                                <span aria-hidden="true" className="text-slate-300">
                                                  ·
                                                </span>
                                              )}
                                              {primaryTitle !== doc.file_name && (
                                                <span className="truncate">{doc.file_name}</span>
                                              )}
                                            </p>
                                          )}
                                        </div>
                                      </div>
                                      {safe && (
                                        <a
                                          href={href}
                                          target="_blank"
                                          rel="noopener noreferrer"
                                          className="inline-flex items-center gap-1 font-semibold text-adasa-dark hover:underline shrink-0 mt-0.5"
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

                          {hasImages && (
                            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 pt-1">
                              {project.images.map((img) => {
                                const captionLabel = img.caption?.trim() || img.file_name;
                                return (
                                  <button
                                    key={img.id}
                                    type="button"
                                    onClick={() =>
                                      setLightboxImage({ url: img.url, title: captionLabel })
                                    }
                                    className="group rounded-xl overflow-hidden border border-slate-200 bg-white hover:border-adasa-mid/50 transition-colors cursor-pointer text-left flex flex-col"
                                  >
                                    <div className="relative aspect-video w-full bg-slate-100 overflow-hidden">
                                      <img
                                        src={img.url}
                                        alt={captionLabel}
                                        referrerPolicy="no-referrer"
                                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                                      />
                                    </div>
                                    {img.caption?.trim() && (
                                      <p
                                        className="px-2.5 py-1.5 text-[11px] font-medium text-slate-700 line-clamp-2 border-t border-slate-100"
                                        title={img.caption}
                                      >
                                        {img.caption}
                                      </p>
                                    )}
                                    <span className="sr-only">Ampliar {captionLabel}</span>
                                  </button>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      );
                    })()}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
          </div>
        )
      )}

      {/* ==================== GUIA 3: EVENTOS REALIZADOS ==================== */}
      {activeTab === "eventos" && (
        <div className="flex flex-col gap-6">
          {/* Header resumo de eventos */}
          <section className="bg-white rounded-2xl border border-slate-200 px-6 py-4 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="p-2.5 rounded-xl bg-indigo-50 text-adasa-dark border border-indigo-100 shrink-0">
                <Calendar size={18} />
              </span>
              <div>
                <h3 className="text-base font-bold text-slate-900 tracking-tight">
                  Eventos Realizados
                </h3>
                <p className="text-xs text-slate-500">
                  Seminários, workshops, encontros técnicos e ações de divulgação do Programa PDI Adasa/Caesb
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-600 shrink-0">
              <span className="px-3 py-1 rounded-xl bg-slate-100 text-slate-800 tabular-nums">
                {events.length} {events.length === 1 ? "evento" : "eventos"}
              </span>
              {totalEventImages > 0 && (
                <span className="px-3 py-1 rounded-xl bg-indigo-50 text-adasa-dark border border-indigo-100 tabular-nums inline-flex items-center gap-1.5">
                  <ImageIcon size={13} />
                  {totalEventImages} {totalEventImages === 1 ? "foto" : "fotos"}
                </span>
              )}
            </div>
          </section>

          {events.length === 0 ? (
            <section className="bg-white rounded-2xl border border-slate-200 p-12 text-center flex flex-col items-center justify-center gap-3 shadow-sm">
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 text-slate-400">
                <Calendar size={30} />
              </div>
              <div className="space-y-1 max-w-md">
                <h4 className="text-base font-bold text-slate-900">
                  Nenhum evento registrado ainda
                </h4>
                <p className="text-sm text-slate-500">
                  Os eventos, seminários e registros fotográficos cadastrados em Gerenciar PDI aparecerão organizados cronologicamente nesta guia.
                </p>
              </div>
            </section>
          ) : (
            <div className="flex flex-col gap-6">
              {events.map((ev) => {
                const dateLabel = formatPdiEventDateRange(ev.start_date, ev.end_date);
                const eventParagraphs = parsePresentationParagraphs(ev.description);
                const rawImages = ev.images || [];
                const orderedImages = [...rawImages].sort((a, b) => {
                  const aCover = a.is_cover || (ev.cover_image_id ? a.id === ev.cover_image_id : false);
                  const bCover = b.is_cover || (ev.cover_image_id ? b.id === ev.cover_image_id : false);
                  if (aCover === bCover) return 0;
                  return aCover ? -1 : 1;
                });
                const totalSlides = orderedImages.length;
                const currentSlideIdx =
                  totalSlides > 0 ? (eventSlideIndex[ev.id] ?? 0) % totalSlides : 0;
                const activeImage = totalSlides > 0 ? orderedImages[currentSlideIdx] : null;
                const activeCaption = activeImage?.caption?.trim() || "";

                const goToSlide = (nextIdx: number) => {
                  if (totalSlides <= 1) return;
                  const normalized = ((nextIdx % totalSlides) + totalSlides) % totalSlides;
                  setEventSlideIndex((prev) => ({ ...prev, [ev.id]: normalized }));
                };

                const openEventLightbox = (idx: number) => {
                  if (totalSlides === 0) return;
                  const slides = orderedImages.map((img) => ({
                    url: img.url,
                    title: img.caption?.trim() || ev.name,
                  }));
                  const target = slides[idx] || slides[0];
                  setLightboxImage({
                    url: target.url,
                    title: target.title,
                    slides,
                    index: idx,
                  });
                };

                return (
                  <article
                    key={ev.id}
                    className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden p-5 sm:p-6"
                  >
                    <div
                      className={`grid grid-cols-1 ${
                        activeImage ? "lg:grid-cols-12" : ""
                      } gap-6 items-start`}
                    >
                      {activeImage && (
                        <div className="lg:col-span-7 flex flex-col gap-3">
                          {/* Palco principal em formato paisagem (16:9) com slideshow */}
                          <div className="relative w-full aspect-video rounded-xl overflow-hidden bg-slate-950 select-none group">
                            <img
                              src={activeImage.url}
                              alt={activeCaption || ev.name}
                              referrerPolicy="no-referrer"
                              onClick={() => openEventLightbox(currentSlideIdx)}
                              className="w-full h-full object-cover cursor-pointer transition-opacity duration-300"
                            />

                            {/* Botão de ampliar em tela cheia */}
                            <button
                              type="button"
                              onClick={() => openEventLightbox(currentSlideIdx)}
                              aria-label="Ampliar imagem"
                              title="Ampliar imagem"
                              className="absolute top-3 right-3 w-9 h-9 rounded-lg bg-slate-950/65 hover:bg-slate-950/85 text-white inline-flex items-center justify-center backdrop-blur-xs border border-white/15 transition-colors cursor-pointer"
                            >
                              <Maximize2 size={15} />
                            </button>

                            {/* Setas do slideshow */}
                            {totalSlides > 1 && (
                              <>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    goToSlide(currentSlideIdx - 1);
                                  }}
                                  aria-label="Imagem anterior"
                                  title="Imagem anterior"
                                  className="absolute left-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-slate-950/65 hover:bg-slate-950/90 text-white inline-flex items-center justify-center shadow-md backdrop-blur-xs border border-white/20 transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                                >
                                  <ChevronLeft size={20} />
                                </button>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    goToSlide(currentSlideIdx + 1);
                                  }}
                                  aria-label="Próxima imagem"
                                  title="Próxima imagem"
                                  className="absolute right-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-slate-950/65 hover:bg-slate-950/90 text-white inline-flex items-center justify-center shadow-md backdrop-blur-xs border border-white/20 transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                                >
                                  <ChevronRight size={20} />
                                </button>
                              </>
                            )}

                            {/* Rodapé discreto com legenda e contador de slides */}
                            {(activeCaption || totalSlides > 1) && (
                              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950/80 via-slate-950/35 to-transparent px-4 pt-8 pb-3 flex items-end justify-between gap-3 pointer-events-none">
                                <p className="text-xs text-white/95 font-medium leading-snug line-clamp-2">
                                  {activeCaption}
                                </p>
                                {totalSlides > 1 && (
                                  <span className="text-[11px] font-bold text-white bg-slate-950/70 px-2.5 py-1 rounded-md tabular-nums shrink-0 border border-white/15">
                                    {currentSlideIdx + 1} / {totalSlides}
                                  </span>
                                )}
                              </div>
                            )}
                          </div>

                          {/* Faixa de miniaturas clicáveis + indicadores do slideshow */}
                          {totalSlides > 1 && (
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => goToSlide(currentSlideIdx - 1)}
                                aria-label="Slide anterior"
                                className="w-8 h-8 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 hover:text-adasa-dark inline-flex items-center justify-center shrink-0 transition-colors cursor-pointer"
                              >
                                <ChevronLeft size={15} />
                              </button>
                              <div className="flex items-center gap-2 overflow-x-auto py-0.5 flex-1">
                                {orderedImages.map((img, idx) => {
                                  const isActive = idx === currentSlideIdx;
                                  const label = img.caption?.trim() || `${ev.name} — Foto ${idx + 1}`;
                                  return (
                                    <button
                                      key={img.id}
                                      type="button"
                                      onClick={() => goToSlide(idx)}
                                      title={label}
                                      className={`relative aspect-video w-20 sm:w-24 rounded-lg overflow-hidden shrink-0 border transition-all cursor-pointer ${
                                        isActive
                                          ? "border-adasa-mid ring-2 ring-adasa-mid/30 opacity-100"
                                          : "border-slate-200 opacity-65 hover:opacity-100"
                                      }`}
                                    >
                                      <img
                                        src={img.url}
                                        alt={label}
                                        referrerPolicy="no-referrer"
                                        className="w-full h-full object-cover"
                                      />
                                    </button>
                                  );
                                })}
                              </div>
                              <button
                                type="button"
                                onClick={() => goToSlide(currentSlideIdx + 1)}
                                aria-label="Próximo slide"
                                className="w-8 h-8 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 hover:text-adasa-dark inline-flex items-center justify-center shrink-0 transition-colors cursor-pointer"
                              >
                                <ChevronRight size={15} />
                              </button>
                            </div>
                          )}
                        </div>
                      )}

                      <div
                        className={`${
                          activeImage ? "lg:col-span-5" : ""
                        } flex flex-col gap-3`}
                      >
                        <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-slate-500">
                          <span className="inline-flex items-center gap-1.5 text-adasa-dark">
                            <Calendar size={14} />
                            {dateLabel}
                          </span>
                          {ev.start_date && (
                            <>
                              <span aria-hidden="true" className="text-slate-300">
                                ·
                              </span>
                              <span className="tabular-nums">{ev.start_date.slice(0, 4)}</span>
                            </>
                          )}
                          {totalSlides > 0 && (
                            <>
                              <span aria-hidden="true" className="text-slate-300">
                                ·
                              </span>
                              <span className="inline-flex items-center gap-1 tabular-nums">
                                <ImageIcon size={13} />
                                {totalSlides} {totalSlides === 1 ? "foto" : "fotos"}
                              </span>
                            </>
                          )}
                        </div>

                        <h4 className="text-lg md:text-xl font-bold text-slate-900 tracking-tight leading-snug">
                          {ev.name}
                        </h4>

                        {ev.location && (
                          <p className="text-xs font-semibold text-slate-600 inline-flex items-center gap-1.5">
                            <MapPin size={14} className="text-adasa-dark shrink-0" />
                            <span>{ev.location}</span>
                          </p>
                        )}

                        {eventParagraphs.length > 0 ? (
                          <div className="space-y-2.5 pt-1">
                            {eventParagraphs.map((paragraph, idx) => (
                              <p
                                key={idx}
                                className="text-sm text-slate-600 leading-relaxed"
                              >
                                {paragraph}
                              </p>
                            ))}
                          </div>
                        ) : (
                          <p className="text-sm text-slate-400 italic">
                            Sem descrição detalhada cadastrada.
                          </p>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ==================== GUIA 4: DOCUMENTOS ==================== */}
      {activeTab === "documentos" && (() => {
        const hasActiveDocFilters =
          docScopeFilter !== "TODOS" ||
          selectedDocType !== "TODOS" ||
          docSearchQuery.trim().length > 0;

        const renderDocumentRow = (doc: PdiCentralDocument) => {
          const isExternalLink = Boolean(doc.external_url);
          const href = doc.external_url || doc.url;
          const safeHref = isSafeUrl(href);
          const downloadHref = !isExternalLink && doc.url ? `${doc.url}?download=1` : "";
          const safeDownload = !isExternalLink && isSafeUrl(downloadHref);
          const docTitle = doc.title?.trim() || "";
          const docType = doc.document_type?.trim() || "";
          const docDesc = doc.description?.trim() || "";
          const primaryTitle = docTitle || docDesc || doc.file_name;
          const sizeText = !isExternalLink ? formatFileSize(doc.file_size) : "";
          const formatLabel = isExternalLink
            ? "Link externo"
            : doc.file_category
            ? doc.file_category.toUpperCase()
            : "";
          const isVideoDoc =
            docType.toLowerCase() === "vídeo" ||
            docType.toLowerCase() === "video" ||
            doc.file_category === "video";
          const { dateText, isPublication } = getDocumentDisplayDate(doc);

          const metaParts = [
            primaryTitle !== doc.file_name ? doc.file_name : "",
            formatLabel,
            sizeText,
          ].filter(Boolean);

          return (
            <div
              key={doc.id}
              className="px-5 py-5 flex flex-col lg:flex-row lg:items-center justify-between gap-5 hover:bg-slate-50/70 transition-colors"
            >
              <div className="flex items-start gap-4 sm:gap-5 min-w-0 flex-1">
                <div className="hidden sm:flex flex-col items-end justify-center w-24 shrink-0 pt-1 text-right">
                  <span className="text-xs font-bold text-slate-800 tabular-nums">
                    {dateText}
                  </span>
                  <span className="text-[10px] font-medium text-slate-400">
                    {isPublication ? "Publicação" : "Cadastro"}
                  </span>
                </div>

                <div className="flex flex-col sm:flex-row items-start gap-4 sm:gap-5 min-w-0 flex-1">
                  <PdiDocumentCoverThumb
                    coverUrl={doc.cover_image}
                    coverFormat={doc.cover_format}
                    title={primaryTitle}
                    fallbackIcon={
                      isVideoDoc ? (
                        <Video size={16} />
                      ) : isExternalLink ? (
                        <Link2 size={16} />
                      ) : (
                        <FileText size={16} />
                      )
                    }
                    onPreview={(url, title) => setLightboxImage({ url, title })}
                  />

                  <div className="min-w-0 space-y-2 flex-1 pt-0.5">
                  <div className="flex items-center gap-2 sm:hidden text-[11px] font-semibold text-slate-500 tabular-nums">
                    <Calendar size={12} className="text-adasa-dark" />
                    <span>
                      {isPublication ? "Publicado em" : "Cadastrado em"} {dateText}
                    </span>
                  </div>

                  {docType && (
                    <div>
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-md border text-[11px] font-extrabold uppercase tracking-wider ${getDocumentTypeBadgeStyle(
                          docType
                        )}`}
                      >
                        {docType}
                      </span>
                    </div>
                  )}

                  {safeHref ? (
                    <a
                      href={href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-base font-bold text-slate-900 hover:text-adasa-dark hover:underline inline-flex items-center gap-1.5 break-words leading-snug"
                    >
                      <span>{primaryTitle}</span>
                      <ExternalLink size={13} className="opacity-70 shrink-0" />
                    </a>
                  ) : (
                    <p className="text-base font-bold text-slate-900 break-words leading-snug">
                      {primaryTitle}
                    </p>
                  )}

                  {docTitle && docDesc && (
                    <p className="text-xs sm:text-sm text-slate-600 leading-relaxed whitespace-pre-line">
                      {docDesc}
                    </p>
                  )}

                  {metaParts.length > 0 && (
                    <p className="text-xs text-slate-500 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 pt-0.5">
                      {metaParts.map((part, idx) => (
                        <React.Fragment key={`${doc.id}-meta-${idx}`}>
                          {idx > 0 && (
                            <span aria-hidden="true" className="text-slate-300">
                              ·
                            </span>
                          )}
                          <span className="truncate max-w-[320px]">{part}</span>
                        </React.Fragment>
                      ))}
                    </p>
                  )}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0 self-end lg:self-center">
                {safeHref && (
                  <a
                    href={href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-indigo-50 hover:border-indigo-200 text-xs font-bold text-adasa-dark transition-colors"
                  >
                    <ExternalLink size={12} />
                    Abrir
                  </a>
                )}
                {safeDownload && (
                  <a
                    href={downloadHref}
                    download={doc.file_name}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-700 transition-colors"
                  >
                    <Download size={12} />
                    Baixar
                  </a>
                )}
              </div>
            </div>
          );
        };

        const showProgramSection =
          docScopeFilter !== "project" && sortedProgramDocuments.length > 0;
        const showProjectsSection =
          docScopeFilter !== "program" && groupedProjectDocuments.length > 0;

        return (
          <div className="flex flex-col gap-6">
            {/* Cabeçalho e controles da aba Documentos */}
            <section className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 md:p-6 flex flex-col gap-4">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <FileText size={17} className="text-adasa-dark shrink-0" />
                    <h3 className="text-base font-bold text-slate-900 tracking-tight">
                      Acervo Documental do Programa PDI
                    </h3>
                  </div>
                  <p className="text-xs text-slate-500 flex flex-wrap items-center gap-x-2 gap-y-0.5 tabular-nums">
                    <span>
                      {centralDocuments.length}{" "}
                      {centralDocuments.length === 1 ? "documento" : "documentos"} no total
                    </span>
                    <span aria-hidden="true" className="text-slate-300">
                      ·
                    </span>
                    <span>{totalProgramDocsCount} do programa</span>
                    <span aria-hidden="true" className="text-slate-300">
                      ·
                    </span>
                    <span>{totalProjectDocsCount} vinculados a projetos</span>
                  </p>
                </div>

                {centralDocuments.length > 0 && (
                  <div
                    className="inline-flex items-center gap-1 bg-slate-100 p-1 rounded-xl self-start md:self-auto"
                    role="group"
                    aria-label="Ordenação cronológica dos documentos"
                  >
                    <span className="inline-flex items-center gap-1 px-2 text-[11px] font-semibold text-slate-500">
                      <ArrowUpDown size={12} />
                      Ordem:
                    </span>
                    <button
                      type="button"
                      onClick={() => setDocChronoOrder("desc")}
                      className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                        docChronoOrder === "desc"
                          ? "bg-white text-adasa-dark shadow-xs"
                          : "text-slate-600 hover:text-slate-900"
                      }`}
                    >
                      Mais recentes
                    </button>
                    <button
                      type="button"
                      onClick={() => setDocChronoOrder("asc")}
                      className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                        docChronoOrder === "asc"
                          ? "bg-white text-adasa-dark shadow-xs"
                          : "text-slate-600 hover:text-slate-900"
                      }`}
                    >
                      Mais antigos
                    </button>
                  </div>
                )}
              </div>

              {centralDocuments.length > 0 && (
                <div className="pt-3 border-t border-slate-100 flex flex-col gap-3">
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                    {/* Filtro de Categoria: Todos / Programa / Por Projeto */}
                    <div
                      className="flex items-center gap-1.5 flex-wrap"
                      role="tablist"
                      aria-label="Filtrar documentos por categoria"
                    >
                      <button
                        type="button"
                        role="tab"
                        aria-selected={docScopeFilter === "TODOS"}
                        onClick={() => setDocScopeFilter("TODOS")}
                        className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer tabular-nums ${
                          docScopeFilter === "TODOS"
                            ? "bg-adasa-dark text-white"
                            : "bg-slate-100 text-slate-600 hover:bg-slate-200/80 hover:text-slate-900"
                        }`}
                      >
                        Todos ({centralDocuments.length})
                      </button>
                      <button
                        type="button"
                        role="tab"
                        aria-selected={docScopeFilter === "program"}
                        onClick={() => setDocScopeFilter("program")}
                        className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer tabular-nums ${
                          docScopeFilter === "program"
                            ? "bg-adasa-dark text-white"
                            : "bg-slate-100 text-slate-600 hover:bg-slate-200/80 hover:text-slate-900"
                        }`}
                      >
                        Programa PDI ({totalProgramDocsCount})
                      </button>
                      <button
                        type="button"
                        role="tab"
                        aria-selected={docScopeFilter === "project"}
                        onClick={() => setDocScopeFilter("project")}
                        className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer tabular-nums ${
                          docScopeFilter === "project"
                            ? "bg-adasa-dark text-white"
                            : "bg-slate-100 text-slate-600 hover:bg-slate-200/80 hover:text-slate-900"
                        }`}
                      >
                        Por Projeto ({totalProjectDocsCount})
                      </button>
                    </div>

                    {/* Busca textual */}
                    <div className="relative w-full lg:w-72">
                      <Search
                        size={14}
                        className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
                      />
                      <input
                        type="text"
                        value={docSearchQuery}
                        onChange={(e) => setDocSearchQuery(e.target.value)}
                        placeholder="Buscar título, descrição ou projeto..."
                        aria-label="Buscar documentos do PDI"
                        className="w-full pl-9 pr-8 py-1.5 rounded-xl border border-slate-200 bg-slate-50/70 focus:bg-white focus:border-adasa-dark focus:outline-none text-xs text-slate-800 placeholder:text-slate-400 transition-colors"
                      />
                      {docSearchQuery && (
                        <button
                          type="button"
                          onClick={() => setDocSearchQuery("")}
                          aria-label="Limpar busca"
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                        >
                          <X size={13} />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Filtro por Tipo de Documento */}
                  {availableDocumentTypes.length > 1 && (
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-[11px] font-semibold text-slate-400 mr-1">
                        Tipo:
                      </span>
                      <button
                        type="button"
                        onClick={() => setSelectedDocType("TODOS")}
                        className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                          selectedDocType === "TODOS"
                            ? "bg-slate-900 text-white"
                            : "bg-slate-100 text-slate-600 hover:bg-slate-200/80 hover:text-slate-900"
                        }`}
                      >
                        Todos
                      </button>
                      {availableDocumentTypes.map((typeOption) => {
                        const active = selectedDocType === typeOption;
                        return (
                          <button
                            key={typeOption}
                            type="button"
                            onClick={() => setSelectedDocType(typeOption)}
                            className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                              active
                                ? "bg-slate-900 text-white"
                                : "bg-slate-100 text-slate-600 hover:bg-slate-200/80 hover:text-slate-900"
                            }`}
                          >
                            {typeOption}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </section>

            {/* Estado vazio geral */}
            {centralDocuments.length === 0 ? (
              <section className="bg-white rounded-2xl border border-slate-200 p-10 text-center flex flex-col items-center justify-center gap-3 shadow-sm">
                <div className="p-3.5 rounded-2xl bg-slate-100 text-adasa-dark">
                  <FileText size={24} />
                </div>
                <div className="space-y-1 max-w-md">
                  <h4 className="text-base font-bold text-slate-900">
                    Nenhum documento cadastrado ainda
                  </h4>
                  <p className="text-sm text-slate-500">
                    Revistas, informativos, apresentações, relatórios e propostas autorizadas do Programa PDI e de seus projetos aparecerão aqui em ordem cronológica.
                  </p>
                </div>
              </section>
            ) : !showProgramSection && !showProjectsSection ? (
              <section className="bg-white rounded-2xl border border-slate-200 p-10 text-center flex flex-col items-center justify-center gap-3 shadow-sm">
                <div className="space-y-1 max-w-md">
                  <h4 className="text-sm font-bold text-slate-900">
                    Nenhum documento encontrado para os filtros aplicados
                  </h4>
                  <p className="text-xs text-slate-500">
                    Ajuste a categoria, o tipo ou o termo de busca para visualizar os documentos cadastrados.
                  </p>
                </div>
                {hasActiveDocFilters && (
                  <button
                    type="button"
                    onClick={() => {
                      setDocScopeFilter("TODOS");
                      setSelectedDocType("TODOS");
                      setDocSearchQuery("");
                    }}
                    className="px-4 py-1.5 rounded-xl bg-adasa-dark hover:bg-adasa-hover text-white text-xs font-semibold transition-colors cursor-pointer"
                  >
                    Limpar filtros
                  </button>
                )}
              </section>
            ) : (
              <>
                {/* CATEGORIA 1: DOCUMENTOS DO PROGRAMA PDI (GERAL) */}
                {showProgramSection && (
                  <section className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
                    <div className="px-5 py-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-1.5">
                      <div className="flex items-center gap-2">
                        <BookOpen size={16} className="text-adasa-dark shrink-0" />
                        <h4 className="text-sm font-bold text-slate-900 tracking-tight">
                          Documentos do Programa PDI
                        </h4>
                        <span className="text-xs font-semibold text-slate-500 tabular-nums">
                          · {sortedProgramDocuments.length}{" "}
                          {sortedProgramDocuments.length === 1 ? "documento" : "documentos"}
                        </span>
                      </div>
                      <span className="text-xs text-slate-500">
                        Publicações gerais do programa · ordem cronológica
                      </span>
                    </div>

                    <div className="divide-y divide-slate-100">
                      {sortedProgramDocuments.map((doc) => renderDocumentRow(doc))}
                    </div>
                  </section>
                )}

                {/* CATEGORIA 2: DOCUMENTOS POR PROJETO */}
                {showProjectsSection && (
                  <div className="flex flex-col gap-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 px-1">
                      <div className="flex items-center gap-2">
                        <FolderKanban size={16} className="text-adasa-dark shrink-0" />
                        <h4 className="text-sm font-bold text-slate-900 tracking-tight">
                          Documentos por Projeto
                        </h4>
                        <span className="text-xs font-semibold text-slate-500 tabular-nums">
                          · {groupedProjectDocuments.length}{" "}
                          {groupedProjectDocuments.length === 1 ? "projeto" : "projetos"}
                        </span>
                      </div>
                      <span className="text-xs text-slate-500">
                        Organizados por projeto em ordem cronológica
                      </span>
                    </div>

                    {groupedProjectDocuments.map((group) => (
                      <section
                        key={group.projectId}
                        className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden"
                      >
                        <div className="px-5 py-3.5 border-b border-slate-100 bg-slate-50/50 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                          <div className="min-w-0 space-y-0.5">
                            <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs font-semibold text-slate-500">
                              <span className="text-adasa-dark">{group.projectCycle}</span>
                              <span aria-hidden="true" className="text-slate-300">
                                ·
                              </span>
                              <span className="tabular-nums">
                                {group.documents.length}{" "}
                                {group.documents.length === 1 ? "documento" : "documentos"}
                              </span>
                            </div>
                            <h5 className="text-sm font-bold text-slate-900 leading-snug">
                              {group.projectName}
                            </h5>
                          </div>

                          <button
                            type="button"
                            onClick={() => {
                              setSelectedCycle("TODOS");
                              setSelectedStatus("TODOS");
                              setActiveProjectId(group.projectId);
                              setActiveTab("projetos");
                              window.setTimeout(() => {
                                handleSelectProject(group.projectId, true);
                              }, 100);
                            }}
                            className="inline-flex items-center gap-1.5 text-xs font-bold text-adasa-dark hover:text-adasa-hover shrink-0 self-start sm:self-center cursor-pointer transition-colors"
                          >
                            <span>Ver projeto</span>
                            <ArrowRight size={13} />
                          </button>
                        </div>

                        <div className="divide-y divide-slate-100">
                          {group.documents.map((doc) => renderDocumentRow(doc))}
                        </div>
                      </section>
                    ))}
                  </div>
                )}
              </>
            )}
          </div>
        );
      })()}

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

      {/* LIGHTBOX DE IMAGEM ANEXADA / SLIDESHOW */}
      {lightboxImage && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setLightboxImage(null)}
        >
          <div
            className="bg-white rounded-2xl overflow-hidden max-w-5xl w-full shadow-2xl border border-slate-200"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between gap-4">
              <span className="text-sm font-semibold text-slate-900 inline-flex items-center gap-2 truncate">
                <ImageIcon size={16} className="text-adasa-dark shrink-0" />
                {lightboxImage.title}
              </span>
              <div className="flex items-center gap-3 shrink-0">
                {lightboxImage.slides && lightboxImage.slides.length > 1 && (
                  <span className="text-xs font-semibold text-slate-500 tabular-nums">
                    {(lightboxImage.index ?? 0) + 1} / {lightboxImage.slides.length}
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => setLightboxImage(null)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
                  aria-label="Fechar imagem"
                >
                  <X size={18} />
                </button>
              </div>
            </div>
            <div className="relative bg-slate-950 flex items-center justify-center max-h-[78vh] overflow-hidden">
              <img
                src={lightboxImage.url}
                alt={lightboxImage.title}
                referrerPolicy="no-referrer"
                className="max-h-[78vh] w-auto object-contain"
              />
              {lightboxImage.slides && lightboxImage.slides.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      const total = lightboxImage.slides!.length;
                      const prevIdx = ((lightboxImage.index ?? 0) - 1 + total) % total;
                      const target = lightboxImage.slides![prevIdx];
                      setLightboxImage({
                        url: target.url,
                        title: target.title,
                        slides: lightboxImage.slides,
                        index: prevIdx,
                      });
                    }}
                    aria-label="Imagem anterior"
                    className="absolute left-4 top-1/2 -translate-y-1/2 w-11 h-11 rounded-full bg-slate-950/70 hover:bg-slate-950/90 text-white inline-flex items-center justify-center border border-white/20 shadow-lg cursor-pointer transition-colors"
                  >
                    <ChevronLeft size={22} />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const total = lightboxImage.slides!.length;
                      const nextIdx = ((lightboxImage.index ?? 0) + 1) % total;
                      const target = lightboxImage.slides![nextIdx];
                      setLightboxImage({
                        url: target.url,
                        title: target.title,
                        slides: lightboxImage.slides,
                        index: nextIdx,
                      });
                    }}
                    aria-label="Próxima imagem"
                    className="absolute right-4 top-1/2 -translate-y-1/2 w-11 h-11 rounded-full bg-slate-950/70 hover:bg-slate-950/90 text-white inline-flex items-center justify-center border border-white/20 shadow-lg cursor-pointer transition-colors"
                  >
                    <ChevronRight size={22} />
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* MODAL: DETALHES DA RESOLUÇÃO VINCULADA AO CICLO */}
      {selectedResolution && (
        <ResolutionDetailsModal
          resolution={selectedResolution}
          onClose={() => setSelectedResolution(null)}
        />
      )}
    </div>
  );
}
