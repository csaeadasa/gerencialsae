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
  MapPin,
  Maximize2,
  FileText,
  ArrowUpDown,
  ZoomIn,
  Link2,
} from "lucide-react";
import {
  parseGuardiaoPresentationParagraphs,
  type GuardiaoAward,
  type GuardiaoCompany,
  type GuardiaoDocumentLink,
  type GuardiaoEvent,
  type GuardiaoPresentation,
} from "./GuardiaoAguaTab";

interface GuardiaoDashboardTabProps {
  showToast?: (title: string, message: string, type: "success" | "error" | "warning" | "info") => void;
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

function formatEventDateBR(isoDate: string | null | undefined): string | null {
  if (!isoDate) return null;
  const match = String(isoDate).match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!match) return null;
  return `${match[3]}/${match[2]}/${match[1]}`;
}

function extractEventYear(ev: GuardiaoEvent): number {
  if (ev.event_date) {
    const match = String(ev.event_date).match(/^(\d{4})-/);
    if (match) return Number(match[1]);
  }
  const edMatch = String(ev.award_edition || "").match(/\b((?:19|20)\d{2})\b/);
  return edMatch ? Number(edMatch[1]) : 0;
}

function getEventChronoTimestamp(ev: GuardiaoEvent): number {
  if (ev.event_date) {
    const match = String(ev.event_date).match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (match) {
      return Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
    }
  }
  const year = extractEventYear(ev);
  return year > 0 ? Date.UTC(year, 0, 1) : 0;
}

function parseEventParagraphs(raw: string | null | undefined): string[] {
  const clean = String(raw || "").trim();
  if (!clean) return [];
  return clean
    .split(/\r?\n\s*\r?\n/)
    .map((p) => p.replace(/\r?\n/g, " ").replace(/\s+/g, " ").trim())
    .filter(Boolean);
}

function getPortfolioEditionAnchorId(edition: string): string {
  const slug = String(edition || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return `guardiao-portfolio-edition-${slug || "geral"}`;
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

function shortenMiniUseLabel(label: string): string {
  const clean = (label || "").trim();
  if (/descarga de bacias/i.test(clean)) return "Descarga sanit.";
  if (/lavagem de logradouros/i.test(clean)) return "Lavagem áreas";
  if (/irriga[çc][ãa]o/i.test(clean)) return "Irrigação";
  if (/resfriamento|ar-?condicionado/i.test(clean)) return "Resfriamento";
  if (/ornamental/i.test(clean)) return "Ornamental";
  if (/reserva t[ée]cnica/i.test(clean)) return "Reserva inc.";
  if (/lavagem de ve[íi]culos/i.test(clean)) return "Lav. veículos";
  if (/lavagem de roupas/i.test(clean)) return "Lav. roupas";
  return clean.length > 15 ? `${clean.slice(0, 14)}…` : clean;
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

function isSafeCoverImageUrl(url: string | null | undefined): boolean {
  if (!url) return false;
  const trimmed = url.trim();
  if (/^data:image\/(?:png|jpeg|jpg|gif|webp);base64,/i.test(trimmed)) return true;
  return isSafeExternalUrl(trimmed);
}

function formatGuardiaoResolutionTitle(res: NonNullable<GuardiaoDocumentLink["resolution"]>): string {
  const especie = (res.especie || "Resolução").trim();
  const num = res.numero !== null && res.numero !== undefined ? String(res.numero) : "--";
  const ano = res.ano !== null && res.ano !== undefined ? String(res.ano) : "--";
  return `${especie} nº ${num}/${ano}`;
}

function parseFlexibleDateTimestamp(raw: string | null | undefined, fallbackYear?: number | null, createdAt?: string): number {
  const val = String(raw || "").trim();
  if (val) {
    const isoMatch = val.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (isoMatch) {
      return Date.UTC(Number(isoMatch[1]), Number(isoMatch[2]) - 1, Number(isoMatch[3]));
    }
    const brMatch = val.match(/^(\d{2})\/(\d{2})\/(\d{4})/);
    if (brMatch) {
      return Date.UTC(Number(brMatch[3]), Number(brMatch[2]) - 1, Number(brMatch[1]));
    }
    const monthYearMatch = val.match(/^(\d{2})\/(\d{4})$/);
    if (monthYearMatch) {
      return Date.UTC(Number(monthYearMatch[2]), Number(monthYearMatch[1]) - 1, 1);
    }
    const yearMatch = val.match(/\b((?:19|20)\d{2})\b/);
    if (yearMatch) {
      return Date.UTC(Number(yearMatch[1]), 0, 1);
    }
  }
  if (fallbackYear && Number.isFinite(fallbackYear)) {
    return Date.UTC(fallbackYear, 0, 1);
  }
  const createdTs = Date.parse(createdAt || "");
  return Number.isFinite(createdTs) ? createdTs : 0;
}

function formatDisplayDateValue(raw: string | null | undefined, fallbackYear?: number | null, createdAt?: string): string {
  const val = String(raw || "").trim();
  if (val) {
    const isoMatch = val.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (isoMatch) return `${isoMatch[3]}/${isoMatch[2]}/${isoMatch[1]}`;
    return val;
  }
  if (fallbackYear) return String(fallbackYear);
  if (createdAt) {
    const isoPart = String(createdAt).slice(0, 10);
    const match = isoPart.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (match) return `${match[3]}/${match[2]}/${match[1]}`;
  }
  return "—";
}

function getGuardiaoDocumentTypeLabel(doc: GuardiaoDocumentLink): string {
  if (doc.doc_source === "resolution" && doc.resolution) {
    return (doc.resolution.especie || "Resolução").trim();
  }
  if (doc.doc_source === "publication" && doc.publication) {
    return (doc.publication.tipo_documento || "Publicação").trim();
  }
  return "Documento";
}

function getGuardiaoDocumentChronoTimestamp(doc: GuardiaoDocumentLink): number {
  if (doc.doc_source === "resolution" && doc.resolution) {
    return parseFlexibleDateTimestamp(doc.resolution.data, doc.resolution.ano, doc.created_at);
  }
  if (doc.doc_source === "publication" && doc.publication) {
    return parseFlexibleDateTimestamp(doc.publication.data_publicacao, null, doc.created_at);
  }
  const createdTs = Date.parse(doc.created_at || "");
  return Number.isFinite(createdTs) ? createdTs : 0;
}

function compareGuardiaoDocumentsChronologically(
  a: GuardiaoDocumentLink,
  b: GuardiaoDocumentLink,
  order: "asc" | "desc"
): number {
  const dir = order === "asc" ? 1 : -1;
  const tsA = getGuardiaoDocumentChronoTimestamp(a);
  const tsB = getGuardiaoDocumentChronoTimestamp(b);
  if (tsA !== tsB) return (tsA - tsB) * dir;
  const createdA = Date.parse(a.created_at || "") || 0;
  const createdB = Date.parse(b.created_at || "") || 0;
  if (createdA !== createdB) return (createdA - createdB) * dir;
  return (a.id - b.id) * dir;
}

function getGuardiaoDocumentTypeBadgeStyle(docType: string): string {
  const normalized = docType
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase();

  switch (normalized) {
    case "resolucao":
      return "bg-indigo-100 text-indigo-800 border-indigo-200";
    case "revista":
      return "bg-violet-100 text-violet-800 border-violet-200";
    case "informativo":
      return "bg-sky-100 text-sky-800 border-sky-200";
    case "apresentacao":
      return "bg-indigo-100 text-indigo-800 border-indigo-200";
    case "relatorio":
    case "relatorio de atividades":
      return "bg-emerald-100 text-emerald-800 border-emerald-200";
    case "cartilha":
    case "manual":
      return "bg-amber-100 text-amber-900 border-amber-200";
    default:
      return "bg-slate-100 text-slate-700 border-slate-200";
  }
}

function GuardiaoDocumentCoverThumb({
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

function GuardiaoDocumentListItem({
  doc,
  onPreviewCover,
}: {
  doc: GuardiaoDocumentLink;
  onPreviewCover: (url: string, title: string) => void;
}) {
  const isRes = doc.doc_source === "resolution" && doc.resolution;
  const pub = doc.doc_source === "publication" ? doc.publication : null;
  const res = isRes ? doc.resolution : null;

  const primaryTitle = res
    ? formatGuardiaoResolutionTitle(res)
    : pub?.titulo_assunto || "Documento";
  const docType = getGuardiaoDocumentTypeLabel(doc);
  const docDesc = res ? res.ementa : pub?.descricao || "";
  const href = res ? res.link : pub?.link_acesso || "";
  const safeHref = isSafeExternalUrl(href);
  const coverUrl = res ? res.imagem_capa : pub?.imagem_capa;
  const coverFormat = pub?.formato_capa;
  const dateText = res
    ? formatDisplayDateValue(res.data, res.ano, doc.created_at)
    : formatDisplayDateValue(pub?.data_publicacao, null, doc.created_at);
  const dateKindLabel = res ? "Normativo" : "Publicação";

  const metaParts = res
    ? [
        res.situacao ? `Situação: ${res.situacao}` : "",
        res.segmento || "",
        res.area || "",
      ].filter(Boolean)
    : [
        pub?.responsavel_autor || "",
        pub?.observacoes || "",
      ].filter(Boolean);

  return (
    <div className="px-5 py-5 flex flex-col lg:flex-row lg:items-center justify-between gap-5 hover:bg-slate-50/70 transition-colors">
      <div className="flex items-start gap-4 sm:gap-5 min-w-0 flex-1">
        <div className="hidden sm:flex flex-col items-end justify-center w-24 shrink-0 pt-1 text-right">
          <span className="text-xs font-bold text-slate-800 tabular-nums">
            {dateText}
          </span>
          <span className="text-[10px] font-medium text-slate-400">
            {dateKindLabel}
          </span>
        </div>

        <div className="flex flex-col sm:flex-row items-start gap-4 sm:gap-5 min-w-0 flex-1">
          <GuardiaoDocumentCoverThumb
            coverUrl={coverUrl}
            coverFormat={coverFormat}
            title={primaryTitle}
            fallbackIcon={
              res ? <FileText size={16} /> : safeHref ? <Link2 size={16} /> : <BookOpen size={16} />
            }
            onPreview={onPreviewCover}
          />

          <div className="min-w-0 space-y-2 flex-1 pt-0.5">
            <div className="flex items-center gap-2 sm:hidden text-[11px] font-semibold text-slate-500 tabular-nums">
              <Calendar size={12} className="text-adasa-dark" />
              <span>
                {dateKindLabel} · {dateText}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <span
                className={`inline-flex items-center px-2.5 py-0.5 rounded-md border text-[11px] font-extrabold uppercase tracking-wider ${getGuardiaoDocumentTypeBadgeStyle(
                  docType
                )}`}
              >
                {docType}
              </span>
              {res?.situacao && (
                <span className="inline-flex items-center px-2 py-0.5 rounded-md border border-slate-200 bg-slate-50 text-[11px] font-bold text-slate-700">
                  {res.situacao}
                </span>
              )}
            </div>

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

            {docDesc && (
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed whitespace-pre-line">
                {docDesc}
              </p>
            )}

            {doc.notes && (
              <p className="text-xs text-adasa-dark bg-indigo-50/70 border border-indigo-100 rounded-lg px-2.5 py-1.5 inline-block font-medium">
                {doc.notes}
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

      {safeHref && (
        <div className="flex items-center gap-2 shrink-0 self-end lg:self-center">
          <a
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-indigo-50 hover:border-indigo-200 text-xs font-bold text-adasa-dark transition-colors"
          >
            <ExternalLink size={12} />
            Abrir
          </a>
        </div>
      )}
    </div>
  );
}

export function GuardiaoDashboardTab({
  showToast,
}: GuardiaoDashboardTabProps) {
  const [awards, setAwards] = useState<GuardiaoAward[]>([]);
  const [companies, setCompanies] = useState<GuardiaoCompany[]>([]);
  const [events, setEvents] = useState<GuardiaoEvent[]>([]);
  const [documents, setDocuments] = useState<GuardiaoDocumentLink[]>([]);
  const [presentation, setPresentation] = useState<GuardiaoPresentation | null>(null);
  const [activeTab, setActiveTab] = useState<
    "apresentacao" | "eventos" | "panorama" | "documentos" | "empresas"
  >("apresentacao");
  const [eventSlideIndex, setEventSlideIndex] = useState<Record<number, number>>({});
  const [pendingPortfolioScrollEdition, setPendingPortfolioScrollEdition] = useState<string | null>(null);
  const [highlightedPortfolioEdition, setHighlightedPortfolioEdition] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [docOriginFilter, setDocOriginFilter] = useState<"TODOS" | "resolution" | "publication">("TODOS");
  const [selectedDocType, setSelectedDocType] = useState<string>("TODOS");
  const [docSearchQuery, setDocSearchQuery] = useState<string>("");
  const [docChronoOrder, setDocChronoOrder] = useState<"desc" | "asc">("desc");
  const [companySearchQuery, setCompanySearchQuery] = useState<string>("");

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
      const [awardsRes, compRes, eventsRes, presRes, docsRes] = await Promise.all([
        fetch("/api/reg/guardiao/awards", { credentials: "same-origin" }),
        fetch("/api/reg/guardiao/companies", { credentials: "same-origin" }),
        fetch("/api/reg/guardiao/events", { credentials: "same-origin" }),
        fetch("/api/reg/guardiao/presentation", { credentials: "same-origin" }).catch(() => null),
        fetch("/api/reg/guardiao/documents", { credentials: "same-origin" }).catch(() => null),
      ]);
      if (!awardsRes.ok) {
        throw new Error(`Erro ao carregar dados do Prêmio Guardião da Água (${awardsRes.status}).`);
      }
      const awardsJson = await awardsRes.json();
      const compJson = compRes.ok ? await compRes.json() : { success: true, data: [] };
      const eventsJson = eventsRes.ok ? await eventsRes.json() : { success: true, data: [] };
      const presJson = presRes
        ? await presRes.json().catch(() => ({ success: false, data: null }))
        : { success: false, data: null };
      const docsJson = docsRes
        ? await docsRes.json().catch(() => ({ success: true, data: [] }))
        : { success: true, data: [] };

      const list: GuardiaoAward[] = Array.isArray(awardsJson?.data)
        ? [...awardsJson.data].sort((a, b) => {
            const yrDiff = Number(b.award_year || 0) - Number(a.award_year || 0);
            return yrDiff !== 0 ? yrDiff : a.id - b.id;
          })
        : [];
      setAwards(list);
      setCompanies(Array.isArray(compJson?.data) ? compJson.data : []);
      setEvents(Array.isArray(eventsJson?.data) ? eventsJson.data : []);
      setPresentation(presJson?.success && presJson?.data ? presJson.data : null);
      setDocuments(Array.isArray(docsJson?.data) ? docsJson.data : []);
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

  const sortedEvents = useMemo(() => {
    return [...events].sort((a, b) => {
      const tsDiff = getEventChronoTimestamp(b) - getEventChronoTimestamp(a);
      if (tsDiff !== 0) return tsDiff;
      const hasDateA = Boolean(a.event_date);
      const hasDateB = Boolean(b.event_date);
      if (hasDateA !== hasDateB) return hasDateB ? 1 : -1;
      const edDiff = String(b.award_edition || "").localeCompare(
        String(a.award_edition || ""),
        "pt-BR"
      );
      if (edDiff !== 0) return edDiff;
      return b.id - a.id;
    });
  }, [events]);

  const totalEventImages = useMemo(
    () => sortedEvents.reduce((acc, ev) => acc + (ev.images?.length || 0), 0),
    [sortedEvents]
  );

  const totalResolutionsCount = useMemo(
    () => documents.filter((d) => d.doc_source === "resolution").length,
    [documents]
  );

  const totalPublicationsCount = useMemo(
    () => documents.filter((d) => d.doc_source === "publication").length,
    [documents]
  );

  const availableDocumentTypes = useMemo(() => {
    const present = new Set<string>();
    documents.forEach((doc) => {
      const label = getGuardiaoDocumentTypeLabel(doc);
      if (label) present.add(label);
    });
    return Array.from(present).sort((a, b) => a.localeCompare(b, "pt-BR"));
  }, [documents]);

  const filteredDocuments = useMemo(() => {
    const q = docSearchQuery.trim().toLowerCase();
    return documents
      .filter((doc) => {
        if (docOriginFilter !== "TODOS" && doc.doc_source !== docOriginFilter) return false;
        if (selectedDocType !== "TODOS" && getGuardiaoDocumentTypeLabel(doc) !== selectedDocType) {
          return false;
        }
        if (q) {
          const haystack = [
            doc.notes || "",
            doc.resolution ? formatGuardiaoResolutionTitle(doc.resolution) : "",
            doc.resolution?.ementa || "",
            doc.resolution?.segmento || "",
            doc.resolution?.area || "",
            doc.resolution?.situacao || "",
            doc.publication?.titulo_assunto || "",
            doc.publication?.descricao || "",
            doc.publication?.tipo_documento || "",
            doc.publication?.responsavel_autor || "",
            doc.publication?.observacoes || "",
          ]
            .join(" ")
            .toLowerCase();
          if (!haystack.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => compareGuardiaoDocumentsChronologically(a, b, docChronoOrder));
  }, [documents, docOriginFilter, selectedDocType, docSearchQuery, docChronoOrder]);

  const filteredCompanies = useMemo(() => {
    const q = companySearchQuery.trim().toLowerCase();
    const sorted = [...companies].sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
    if (!q) return sorted;
    return sorted.filter((c) => {
      const haystack = [
        c.name || "",
        c.description || "",
        c.contact_name || "",
        c.email || "",
        c.phone || "",
        c.website || "",
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [companies, companySearchQuery]);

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

  const groupedAwardsByEdition = useMemo(() => {
    const groupsMap = new Map<
      string,
      { edition: string; year: number; items: GuardiaoAward[] }
    >();

    filteredAwards.forEach((award) => {
      const editionLabel =
        (award.award_edition || "").trim() ||
        (award.award_year
          ? `Prêmio Guardião da Água ${award.award_year}`
          : "Prêmio Guardião da Água");
      const yearFromLabelMatch = editionLabel.match(/\b(19|20)\d{2}\b/);
      const yearValue =
        Number(award.award_year || 0) ||
        (yearFromLabelMatch ? Number(yearFromLabelMatch[0]) : 0);

      const existing = groupsMap.get(editionLabel);
      if (existing) {
        existing.items.push(award);
        if (yearValue > existing.year) existing.year = yearValue;
      } else {
        groupsMap.set(editionLabel, {
          edition: editionLabel,
          year: yearValue,
          items: [award],
        });
      }
    });

    return Array.from(groupsMap.values()).sort((a, b) => {
      if (b.year !== a.year) return b.year - a.year;
      return b.edition.localeCompare(a.edition, "pt-BR");
    });
  }, [filteredAwards]);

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
    const usePalette = [
      "#008A3F",
      "#0284C7",
      "#1A3E8A",
      "#0EA5E9",
      "#0D9488",
      "#475569",
      "#64748B",
    ];
    const useChart = Array.from(useCounts.entries())
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "pt-BR"))
      .map(([name, count], idx) => ({
        name,
        shortName: shortenUseLabel(name),
        miniName: shortenMiniUseLabel(name),
        count,
        pct: filteredAwards.length > 0 ? Math.round((count / filteredAwards.length) * 100) : 0,
        color: usePalette[idx % usePalette.length],
      }));
    const totalUseOccurrences = useChart.reduce((acc, item) => acc + item.count, 0);

    const editionMiniChart = [...editionBreakdown]
      .filter((e) => e.total > 0)
      .sort((a, b) => Number(a.year) - Number(b.year));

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
      editionMiniChart,
      sourceChart,
      useChart,
      totalUseOccurrences,
      categoryBreakdown,
    };
  }, [filteredAwards, yearOptions]);

  const realizedAwardsSummary = useMemo(() => {
    if (selectedYear === "TODOS") {
      if (sortedEvents.length > 0) {
        const years = Array.from(
          new Set(sortedEvents.map((ev) => extractEventYear(ev)).filter((y) => y > 0))
        ).sort((a, b) => a - b);
        const footerText =
          years.length > 0
            ? `Edições: ${years.join(" · ")}`
            : sortedEvents
                .map((ev) => ev.award_edition)
                .filter(Boolean)
                .slice(0, 3)
                .join(" · ");
        return { count: sortedEvents.length, footerText };
      }

      const fallbackCount = groupedAwardsByEdition.length || yearOptions.length;
      const ascendingYears = [...yearOptions].sort((a, b) => a - b);
      return {
        count: fallbackCount,
        footerText:
          ascendingYears.length > 0
            ? `Edições: ${ascendingYears.join(" · ")}`
            : "Nenhuma edição registrada",
      };
    }

    const matchingEvents = sortedEvents.filter(
      (ev) => String(extractEventYear(ev)) === selectedYear
    );
    if (matchingEvents.length > 0) {
      return {
        count: matchingEvents.length,
        footerText: matchingEvents.map((ev) => ev.award_edition).join(" · "),
      };
    }

    return {
      count: groupedAwardsByEdition.length,
      footerText:
        groupedAwardsByEdition.map((g) => g.edition).join(" · ") || `Edição ${selectedYear}`,
    };
  }, [sortedEvents, selectedYear, groupedAwardsByEdition, yearOptions]);

  const activeAward = useMemo(() => {
    if (!activeAwardId) return null;
    return filteredAwards.find((a) => a.id === activeAwardId) || null;
  }, [filteredAwards, activeAwardId]);

  const handleSelectAward = (awardId: number, scrollToDetail = false) => {
    setActiveAwardId(awardId);
    if (scrollToDetail) {
      const targetEl = document.getElementById(`guardiao-ficha-${awardId}`);
      if (targetEl) {
        targetEl.scrollIntoView({ behavior: "smooth", block: "start" });
      } else if (detailSectionRef.current) {
        detailSectionRef.current.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    }
  };

  useEffect(() => {
    if (activeTab !== "panorama" || !pendingPortfolioScrollEdition) return;
    const anchorId = getPortfolioEditionAnchorId(pendingPortfolioScrollEdition);
    const frameId = window.requestAnimationFrame(() => {
      const targetEl = document.getElementById(anchorId);
      if (targetEl) {
        targetEl.scrollIntoView({ behavior: "smooth", block: "center" });
        setPendingPortfolioScrollEdition(null);
      }
    });
    return () => window.cancelAnimationFrame(frameId);
  }, [activeTab, pendingPortfolioScrollEdition, groupedAwardsByEdition]);

  useEffect(() => {
    if (!highlightedPortfolioEdition) return;
    const timer = window.setTimeout(() => {
      setHighlightedPortfolioEdition(null);
    }, 2800);
    return () => window.clearTimeout(timer);
  }, [highlightedPortfolioEdition]);

  const handleNavigateToPortfolioEdition = (ev: GuardiaoEvent, matchedAwards: GuardiaoAward[]) => {
    if (matchedAwards.length === 0) return;
    const first = matchedAwards[0];
    const targetEdition =
      (first.award_edition || "").trim() ||
      (first.award_year
        ? `Prêmio Guardião da Água ${first.award_year}`
        : "Prêmio Guardião da Água");

    setSelectedYear("TODOS");
    setSelectedCategory("TODOS");
    setSelectedSource("TODOS");
    setSearchQuery("");
    setActiveAwardId(first.id);
    setHighlightedPortfolioEdition(targetEdition);
    setPendingPortfolioScrollEdition(targetEdition);
    setActiveTab("panorama");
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
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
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

  const activeBarData = chartDimension === "uses" ? summary.useChart : summary.sourceChart;
  const aboutParagraphs = parseGuardiaoPresentationParagraphs(presentation?.about_award);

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

      {/* NAVEGAÇÃO EM GUIAS DO PAINEL PRÊMIO GUARDIÃO DA ÁGUA */}
      <nav
        aria-label="Seções do Painel Prêmio Guardião da Água"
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
          <span>APRESENTAÇÃO</span>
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
          <span>EVENTOS DE PREMIAÇÃO</span>
          <span
            className={`px-2 py-0.5 rounded-md text-[10px] font-extrabold tabular-nums ${
              activeTab === "eventos"
                ? "bg-white/20 text-white"
                : "bg-slate-100 text-slate-700"
            }`}
          >
            {sortedEvents.length}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("panorama")}
          className={`flex-1 sm:flex-none inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider transition-all cursor-pointer ${
            activeTab === "panorama"
              ? "bg-adasa-dark text-white shadow-sm"
              : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
          }`}
        >
          <Award size={15} />
          <span>PANORAMA E PREMIADOS</span>
          <span
            className={`px-2 py-0.5 rounded-md text-[10px] font-extrabold tabular-nums ${
              activeTab === "panorama"
                ? "bg-white/20 text-white"
                : "bg-slate-100 text-slate-700"
            }`}
          >
            {awards.length}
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
            {documents.length}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("empresas")}
          className={`flex-1 sm:flex-none inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider transition-all cursor-pointer ${
            activeTab === "empresas"
              ? "bg-adasa-dark text-white shadow-sm"
              : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
          }`}
        >
          <Building2 size={15} />
          <span>EMPRESAS</span>
          <span
            className={`px-2 py-0.5 rounded-md text-[10px] font-extrabold tabular-nums ${
              activeTab === "empresas"
                ? "bg-white/20 text-white"
                : "bg-slate-100 text-slate-700"
            }`}
          >
            {companies.length}
          </span>
        </button>
      </nav>

      {/* ==================== GUIA 1: APRESENTAÇÃO ==================== */}
      {activeTab === "apresentacao" && (
        <div className="flex flex-col gap-6">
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
                    Sobre o Prêmio Guardião da Água — Adasa
                  </p>
                </div>
              </div>
              <span className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-[11px] font-semibold text-slate-700 self-start sm:self-auto shrink-0">
                Sobre o Prêmio
              </span>
            </div>

            <div className="p-6">
              {aboutParagraphs.length > 0 ? (
                <div className="space-y-4">
                  <div className="flex items-center gap-2.5">
                    <span className="w-1 h-5 rounded-full bg-adasa-dark shrink-0" />
                    <h4 className="text-xs font-bold uppercase tracking-wider text-adasa-dark">
                      Sobre o Prêmio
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
              ) : (
                <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50/70 px-6 py-10 text-center space-y-2">
                  <BookOpen size={26} className="mx-auto text-slate-300" />
                  <p className="text-sm font-bold text-slate-700">
                    Apresentação em preparação
                  </p>
                  <p className="text-xs text-slate-500 max-w-md mx-auto">
                    Cadastre o texto institucional em Gerenciar Prêmio Guardião &rsaquo; Apresentação (&ldquo;Sobre o Prêmio&rdquo;) para exibi-lo nesta seção.
                  </p>
                </div>
              )}
            </div>
          </section>

          {/* CRITÉRIOS DA PREMIAÇÃO */}
          <section className="flex flex-col gap-3">
            <div className="px-1">
              <p className="text-xs font-semibold text-adasa-dark">
                Contexto Regulatório · Informativo Guardião da Água 2026
              </p>
              <h3 className="text-lg md:text-xl font-bold text-slate-900 tracking-tight">
                Critérios de avaliação do Prêmio Guardião da Água
              </h3>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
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
            </div>
          </section>
        </div>
      )}

      {activeTab === "panorama" && (
        awards.length === 0 ? (
          <section className="bg-white rounded-2xl border border-slate-200 p-10 text-center flex flex-col items-center justify-center gap-3 shadow-sm">
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 text-adasa-dark">
              <Award size={28} />
            </div>
            <div className="space-y-1 max-w-lg">
              <h3 className="text-base font-bold text-slate-900">
                Nenhuma instituição premiada cadastrada
              </h3>
              <p className="text-sm text-slate-500">
                Cadastre os premiados do Prêmio Guardião da Água para acompanhar indicadores,
                fontes alternativas, usos não potáveis e acervo fotográfico nesta guia.
              </p>
            </div>
          </section>
        ) : (
          <div className="flex flex-col gap-6">
      {/* DESTAQUES PRINCIPAIS EM 4 BOXES INDEPENDENTES (SEPARADOS DO CABEÇALHO AZUL) */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm flex flex-col justify-between gap-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-semibold text-slate-500">Premiações Realizadas</p>
              <div className="flex items-baseline gap-2 mt-2">
                <p className="text-3xl md:text-4xl font-extrabold tracking-tight text-indigo-700 tabular-nums leading-none">
                  {realizedAwardsSummary.count}
                </p>
                <span className="text-base font-bold text-slate-700">
                  {realizedAwardsSummary.count === 1 ? "edição" : "edições"}
                </span>
              </div>
            </div>
            <div className="p-3 rounded-xl bg-slate-100 text-indigo-700 shrink-0">
              <Calendar size={22} />
            </div>
          </div>
          <p className="text-xs text-slate-500 tabular-nums pt-3 border-t border-slate-100 leading-relaxed">
            {realizedAwardsSummary.footerText}
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm flex flex-col justify-between gap-3">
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

          {summary.editionMiniChart.length > 0 ? (
            <div
              className="w-full h-24"
              aria-label="Mini gráfico de instituições premiadas por ano"
            >
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={summary.editionMiniChart}
                  margin={{ top: 16, right: 6, left: 6, bottom: 0 }}
                  barCategoryGap="24%"
                >
                  <XAxis
                    dataKey="year"
                    interval={0}
                    tick={{ fontSize: 10.5, fill: "#475569", fontWeight: 600 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis hide domain={[0, "dataMax"]} />
                  <Tooltip
                    cursor={{ fill: "rgba(26, 62, 138, 0.08)" }}
                    content={({ active, payload }) => {
                      if (!active || !payload || payload.length === 0) return null;
                      const row = payload[0].payload;
                      return (
                        <div className="bg-white border border-slate-200 rounded-xl px-2.5 py-2 shadow-lg text-[11px] space-y-0.5">
                          <p className="font-bold text-slate-900">{row.edition}</p>
                          <p className="text-slate-600 tabular-nums">
                            <span className="font-bold text-adasa-dark">{row.total}</span>{" "}
                            {row.total === 1 ? "instituição premiada" : "instituições premiadas"}
                          </p>
                        </div>
                      );
                    }}
                  />
                  <Bar
                    dataKey="total"
                    fill="#1A3E8A"
                    radius={[4, 4, 0, 0]}
                    maxBarSize={28}
                  >
                    <LabelList
                      dataKey="total"
                      position="top"
                      fill="#0F172A"
                      fontSize={11}
                      fontWeight={700}
                    />
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <p className="text-xs text-slate-400 py-3">
              Nenhuma premiação no filtro atual.
            </p>
          )}

          <p className="text-xs text-slate-500 tabular-nums pt-2.5 border-t border-slate-100 leading-relaxed">
            {summary.publicCount} pública{summary.publicCount === 1 ? "" : "s"} ·{" "}
            {summary.residentialCount} residencia{summary.residentialCount === 1 ? "l" : "is"} ·{" "}
            {summary.commercialCount} comercia{summary.commercialCount === 1 ? "l" : "is"}
            {summary.industrialCount > 0 ? ` · ${summary.industrialCount} industrial` : ""}
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm flex flex-col justify-between gap-3">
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

          {summary.sourceChart.length > 0 ? (
            <div
              className={`w-full ${
                summary.sourceChart.length > 4 ? "h-32" : "h-24"
              }`}
              aria-label="Mini gráfico de barras dos tipos de fontes alternativas"
            >
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={summary.sourceChart}
                  layout="vertical"
                  margin={{ top: 2, right: 26, left: 0, bottom: 2 }}
                  barCategoryGap="22%"
                >
                  <XAxis type="number" hide domain={[0, "dataMax"]} />
                  <YAxis
                    type="category"
                    dataKey="shortName"
                    width={94}
                    interval={0}
                    tick={{ fontSize: 10.5, fill: "#475569", fontWeight: 600 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    cursor={{ fill: "rgba(2, 132, 199, 0.08)" }}
                    content={({ active, payload }) => {
                      if (!active || !payload || payload.length === 0) return null;
                      const row = payload[0].payload;
                      return (
                        <div className="bg-white border border-slate-200 rounded-xl px-2.5 py-2 shadow-lg text-[11px] space-y-0.5">
                          <p className="font-bold text-slate-900">{row.name}</p>
                          <p className="text-slate-600 tabular-nums">
                            <span className="font-bold text-sky-700">{row.count}</span>{" "}
                            {row.count === 1 ? "sistema" : "sistemas"} ({row.pct}%)
                          </p>
                        </div>
                      );
                    }}
                  />
                  <Bar
                    dataKey="count"
                    radius={[0, 4, 4, 0]}
                    barSize={10}
                    background={{ fill: "#F1F5F9", radius: 4 }}
                  >
                    {summary.sourceChart.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                    <LabelList
                      dataKey="count"
                      position="right"
                      fill="#0F172A"
                      fontSize={11}
                      fontWeight={700}
                    />
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <p className="text-xs text-slate-400 py-3">
              Nenhuma fonte alternativa no filtro atual.
            </p>
          )}

          <p className="text-xs text-slate-500 tabular-nums pt-2.5 border-t border-slate-100 leading-relaxed">
            {summary.combinedSystemsCount}{" "}
            {summary.combinedSystemsCount === 1
              ? "sistema integrado (2+ fontes)"
              : "sistemas integrados (2+ fontes)"}
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm flex flex-col justify-between gap-3">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-semibold text-slate-500">
                Finalidades Não Potáveis
              </p>
              <div className="flex items-baseline flex-wrap gap-x-2 gap-y-1 mt-2">
                <p className="text-3xl md:text-4xl font-extrabold tracking-tight text-emerald-700 tabular-nums leading-none">
                  {summary.useChart.length}
                </p>
                <span className="text-sm font-semibold text-slate-600">
                  {summary.useChart.length === 1 ? "finalidade" : "finalidades"}
                </span>
              </div>
            </div>
            <div className="p-3 rounded-xl bg-slate-100 text-emerald-700 shrink-0">
              <CheckCircle2 size={22} />
            </div>
          </div>

          {summary.useChart.length > 0 ? (
            <div
              className={`w-full ${
                summary.useChart.length >= 7
                  ? "h-36"
                  : summary.useChart.length >= 5
                  ? "h-32"
                  : "h-24"
              }`}
              aria-label="Mini gráfico de barras das finalidades não potáveis por tipo"
            >
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={summary.useChart}
                  layout="vertical"
                  margin={{ top: 2, right: 26, left: 0, bottom: 2 }}
                  barCategoryGap="20%"
                >
                  <XAxis type="number" hide domain={[0, "dataMax"]} />
                  <YAxis
                    type="category"
                    dataKey="miniName"
                    width={96}
                    interval={0}
                    tick={{ fontSize: 10.5, fill: "#475569", fontWeight: 600 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    cursor={{ fill: "rgba(0, 138, 63, 0.08)" }}
                    content={({ active, payload }) => {
                      if (!active || !payload || payload.length === 0) return null;
                      const row = payload[0].payload;
                      return (
                        <div className="bg-white border border-slate-200 rounded-xl px-2.5 py-2 shadow-lg max-w-[220px] text-[11px] space-y-0.5">
                          <p className="font-bold text-slate-900">{row.name}</p>
                          <p className="text-slate-600 tabular-nums">
                            <span className="font-bold text-emerald-700">{row.count}</span>{" "}
                            {row.count === 1 ? "sistema" : "sistemas"} ({row.pct}%)
                          </p>
                        </div>
                      );
                    }}
                  />
                  <Bar
                    dataKey="count"
                    radius={[0, 4, 4, 0]}
                    barSize={9}
                    background={{ fill: "#F1F5F9", radius: 4 }}
                  >
                    {summary.useChart.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                    <LabelList
                      dataKey="count"
                      position="right"
                      fill="#0F172A"
                      fontSize={11}
                      fontWeight={700}
                    />
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <p className="text-xs text-slate-400 py-3">
              Nenhuma finalidade não potável no filtro atual.
            </p>
          )}

          <p className="text-xs text-slate-500 tabular-nums pt-2.5 border-t border-slate-100 leading-relaxed">
            {summary.totalUseOccurrences}{" "}
            {summary.totalUseOccurrences === 1
              ? "aplicação nos sistemas premiados"
              : "aplicações nos sistemas premiados"}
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
                {groupedAwardsByEdition.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-10 text-center text-sm text-slate-400">
                      Nenhuma instituição premiada encontrada para os filtros aplicados.
                    </td>
                  </tr>
                ) : (
                  groupedAwardsByEdition.map((group) => {
                    const isHighlightedEdition = highlightedPortfolioEdition === group.edition;
                    return (
                    <React.Fragment key={group.edition}>
                      <tr
                        id={getPortfolioEditionAnchorId(group.edition)}
                        className={`border-y transition-colors scroll-mt-6 ${
                          isHighlightedEdition
                            ? "bg-indigo-100/80 border-adasa-mid ring-2 ring-inset ring-adasa-mid/40"
                            : "bg-adasa-dark/[0.045] border-slate-200/80"
                        }`}
                      >
                        <td colSpan={5} className="py-2.5 px-5">
                          <div className="flex items-center justify-between gap-3">
                            <div className="flex items-center gap-2">
                              <span className="inline-flex items-center justify-center w-6 h-6 rounded-lg bg-adasa-dark text-white shrink-0">
                                <Award size={13} />
                              </span>
                              <span className="text-xs font-bold text-adasa-dark tracking-tight">
                                {group.edition}
                              </span>
                            </div>
                            <span className="text-[11px] font-semibold text-slate-500 tabular-nums">
                              {group.items.length}{" "}
                              {group.items.length === 1
                                ? "instituição premiada"
                                : "instituições premiadas"}
                            </span>
                          </div>
                        </td>
                      </tr>
                      {group.items.map((award) => {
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
                      })}
                    </React.Fragment>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* 5. FICHAS TÉCNICAS COMPLETAS DE TODOS OS SISTEMAS PREMIADOS */}
      {filteredAwards.length > 0 && (
        <section ref={detailSectionRef} className="flex flex-col gap-4 scroll-mt-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 px-1">
            <div>
              <p className="text-xs font-semibold text-adasa-dark">Fichas Técnicas dos Sistemas</p>
              <h3 className="text-lg md:text-xl font-bold text-slate-900 tracking-tight">
                Detalhamento operacional, usos não potáveis e acervo fotográfico
              </h3>
            </div>
            <p className="text-xs text-slate-500 tabular-nums">
              {filteredAwards.length}{" "}
              {filteredAwards.length === 1 ? "ficha técnica listada" : "fichas técnicas listadas"}
            </p>
          </div>

          <div className="flex flex-col gap-6">
            {filteredAwards.map((award) => (
              <div
                key={award.id}
                id={`guardiao-ficha-${award.id}`}
                className={`bg-white rounded-2xl border shadow-sm overflow-hidden scroll-mt-6 transition-colors ${
                  activeAwardId === award.id
                    ? "border-adasa-mid/60 ring-1 ring-adasa-mid/15"
                    : "border-slate-200"
                }`}
              >
                {/* Cabeçalho da Ficha */}
                <div className="p-6 border-b border-slate-100 flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                  <div className="space-y-1.5 max-w-4xl">
                    <p className="text-xs font-semibold text-adasa-dark">
                      {award.award_edition} · Categoria {award.category} · Resolução ADASA nº 005/2022
                    </p>
                    <h4 className="text-lg md:text-xl font-bold text-slate-900 leading-snug">
                      {award.awardee_name}
                    </h4>
                  </div>
                </div>

                {/* Faixa de Métricas da Ficha */}
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 divide-y sm:divide-y-0 sm:divide-x divide-slate-100 bg-slate-50/60 border-b border-slate-100">
                  <div className="p-4">
                    <p className="text-xs text-slate-500">Ano da Premiação</p>
                    <p className="text-sm font-bold text-adasa-dark tabular-nums mt-1">
                      {award.award_year || "—"}
                    </p>
                  </div>
                  <div className="p-4">
                    <p className="text-xs text-slate-500">Categoria</p>
                    <p className="text-sm font-bold text-slate-900 mt-1">{award.category}</p>
                  </div>
                  <div className="p-4">
                    <p className="text-xs text-slate-500">Data de Implantação</p>
                    <p className="text-sm font-bold text-slate-900 tabular-nums mt-1">
                      {formatImplementationDate(award.implementation_date)}
                    </p>
                  </div>
                  <div className="p-4">
                    <p className="text-xs text-slate-500">Fontes Alternativas</p>
                    <p className="text-sm font-bold text-sky-700 mt-1">
                      {(award.alternative_sources || []).join(" + ") || "—"}
                    </p>
                  </div>
                  <div className="p-4 col-span-2 sm:col-span-1">
                    <p className="text-xs text-slate-500">Empresa Responsável</p>
                    {award.company ? (
                      <button
                        type="button"
                        onClick={() => setSelectedCompanyModal(award.company)}
                        className="text-sm font-bold text-adasa-dark hover:underline text-left mt-1 cursor-pointer"
                      >
                        {award.company.name}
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
                        {award.system_description || "Descrição técnica ainda não registrada."}
                      </p>
                    </div>

                    <div className="pt-5 border-t border-slate-100 space-y-2">
                      <h5 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                        <Wrench size={15} className="text-adasa-dark" />
                        Tecnologia de Tratamento
                      </h5>
                      <p className="text-sm text-slate-700 font-medium leading-relaxed">
                        {award.treatment_technology || "Não especificada."}
                      </p>
                    </div>

                    <div className="pt-5 border-t border-slate-100 space-y-2.5">
                      <h5 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                        <Droplets size={15} className="text-sky-700" />
                        Usos Não Potáveis ({award.non_potable_uses?.length || 0})
                      </h5>
                      <ul className="space-y-2">
                        {(award.non_potable_uses || []).map((useItem) => (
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

                    {award.company && (
                      <div className="pt-5 border-t border-slate-100 space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <h5 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                            <Building2 size={15} className="text-adasa-dark" />
                            Empresa Responsável
                          </h5>
                          <button
                            type="button"
                            onClick={() => setSelectedCompanyModal(award.company)}
                            className="text-xs font-semibold text-adasa-dark hover:underline cursor-pointer"
                          >
                            Ver detalhes
                          </button>
                        </div>
                        <p className="text-sm font-semibold text-slate-900">
                          {award.company.name}
                        </p>
                        {award.company.description && (
                          <p className="text-xs text-slate-600 leading-relaxed">
                            {award.company.description}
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
                        Principais Componentes do Sistema ({award.images?.length || 0})
                      </h5>
                      <span className="text-xs text-slate-400">Clique na foto para ampliar</span>
                    </div>

                    {!award.images || award.images.length === 0 ? (
                      <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-10 text-center text-xs text-slate-400">
                        Nenhuma imagem cadastrada para este sistema.
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {award.images.map((img, idx) => (
                          <button
                            key={img.id}
                            type="button"
                            onClick={() => openLightbox(award, idx)}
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
            ))}
          </div>
        </section>
      )}
          </div>
        )
      )}

      {/* ==================== GUIA: EVENTOS DE PREMIAÇÃO ==================== */}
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
                  Eventos de Premiação
                </h3>
                <p className="text-xs text-slate-500">
                  Cerimônias de entrega, homenagens e registros fotográficos das edições do Prêmio Guardião da Água
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-600 shrink-0">
              <span className="px-3 py-1 rounded-xl bg-slate-100 text-slate-800 tabular-nums">
                {sortedEvents.length} {sortedEvents.length === 1 ? "evento" : "eventos"}
              </span>
              {totalEventImages > 0 && (
                <span className="px-3 py-1 rounded-xl bg-indigo-50 text-adasa-dark border border-indigo-100 tabular-nums inline-flex items-center gap-1.5">
                  <ImageIcon size={13} />
                  {totalEventImages} {totalEventImages === 1 ? "foto" : "fotos"}
                </span>
              )}
            </div>
          </section>

          {sortedEvents.length === 0 ? (
            <section className="bg-white rounded-2xl border border-slate-200 p-12 text-center flex flex-col items-center justify-center gap-3 shadow-sm">
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 text-slate-400">
                <Calendar size={30} />
              </div>
              <div className="space-y-1 max-w-md">
                <h4 className="text-base font-bold text-slate-900">
                  Nenhum evento de premiação cadastrado ainda
                </h4>
                <p className="text-sm text-slate-500">
                  Os eventos cadastrados em Gerenciar Prêmio Guardião aparecerão organizados do mais recente para o mais antigo nesta guia.
                </p>
              </div>
            </section>
          ) : (
            <div className="flex flex-col gap-6">
              {sortedEvents.map((ev) => {
                const dateLabel = formatEventDateBR(ev.event_date) || "Data não informada";
                const yearValue = extractEventYear(ev);
                const eventParagraphs = parseEventParagraphs(ev.description);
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
                  setLightboxState({
                    images: orderedImages.map((img) => ({
                      url: img.url,
                      caption: img.caption?.trim() || ev.award_edition,
                      fileName: img.file_name,
                    })),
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
                              alt={activeCaption || ev.award_edition}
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

                          {/* Faixa de miniaturas clicáveis */}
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
                                  const label =
                                    img.caption?.trim() || `${ev.award_edition} — Foto ${idx + 1}`;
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
                          {yearValue > 0 && (
                            <>
                              <span aria-hidden="true" className="text-slate-300">
                                ·
                              </span>
                              <span className="tabular-nums">{yearValue}</span>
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
                          {ev.award_count > 0 && (
                            <>
                              <span aria-hidden="true" className="text-slate-300">
                                ·
                              </span>
                              <span className="inline-flex items-center gap-1 tabular-nums">
                                <Award size={13} />
                                {ev.award_count}{" "}
                                {ev.award_count === 1 ? "premiado" : "premiados"}
                              </span>
                            </>
                          )}
                        </div>

                        <h4 className="text-lg md:text-xl font-bold text-slate-900 tracking-tight leading-snug">
                          {ev.award_edition}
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
                        {(() => {
                          const matchedAwards = awards.filter(
                            (a) =>
                              a.event_id === ev.id ||
                              (!a.event_id &&
                                (a.award_edition || "").trim().toLowerCase() ===
                                  (ev.award_edition || "").trim().toLowerCase())
                          );
                          if (matchedAwards.length === 0) return null;
                          return (
                            <div className="pt-3 mt-1 border-t border-slate-100 flex flex-wrap items-center gap-2">
                              <button
                                type="button"
                                onClick={() => handleNavigateToPortfolioEdition(ev, matchedAwards)}
                                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-indigo-50/90 hover:bg-adasa-dark text-adasa-dark hover:text-white border border-indigo-200/80 hover:border-adasa-dark text-xs font-bold transition-all cursor-pointer group"
                              >
                                <Award size={14} className="shrink-0" />
                                <span>
                                  Ver premiados desta edição no Portfólio ({matchedAwards.length})
                                </span>
                                <ArrowRight
                                  size={14}
                                  className="shrink-0 group-hover:translate-x-0.5 transition-transform"
                                />
                              </button>
                            </div>
                          );
                        })()}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ==================== GUIA: DOCUMENTOS (MODELO PAINEL DO PDI) ==================== */}
      {activeTab === "documentos" && (() => {
        const hasActiveDocFilters =
          docOriginFilter !== "TODOS" ||
          selectedDocType !== "TODOS" ||
          docSearchQuery.trim().length > 0;

        const filteredResolutions = filteredDocuments.filter((d) => d.doc_source === "resolution");
        const filteredPublications = filteredDocuments.filter((d) => d.doc_source === "publication");
        const showResolutionsSection = docOriginFilter !== "publication" && filteredResolutions.length > 0;
        const showPublicationsSection = docOriginFilter !== "resolution" && filteredPublications.length > 0;

        const renderDocumentRow = (doc: GuardiaoDocumentLink) => (
          <GuardiaoDocumentListItem
            key={doc.id}
            doc={doc}
            onPreviewCover={(url, title) =>
              setLightboxState({
                images: [{ url, caption: title, fileName: title }],
                index: 0,
              })
            }
          />
        );

        return (
          <div className="flex flex-col gap-6">
            {/* Cabeçalho e controles da aba Documentos */}
            <section className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 md:p-6 flex flex-col gap-4">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <FileText size={17} className="text-adasa-dark shrink-0" />
                    <h3 className="text-base font-bold text-slate-900 tracking-tight">
                      Acervo Documental do Prêmio Guardião da Água
                    </h3>
                  </div>
                  <p className="text-xs text-slate-500 flex flex-wrap items-center gap-x-2 gap-y-0.5 tabular-nums">
                    <span>
                      {documents.length}{" "}
                      {documents.length === 1 ? "documento" : "documentos"} no total
                    </span>
                    <span aria-hidden="true" className="text-slate-300">
                      ·
                    </span>
                    <span>
                      {totalResolutionsCount}{" "}
                      {totalResolutionsCount === 1 ? "resolução" : "resoluções"}
                    </span>
                    <span aria-hidden="true" className="text-slate-300">
                      ·
                    </span>
                    <span>
                      {totalPublicationsCount}{" "}
                      {totalPublicationsCount === 1 ? "publicação" : "publicações"}
                    </span>
                  </p>
                </div>

                {documents.length > 0 && (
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

              {documents.length > 0 && (
                <div className="pt-3 border-t border-slate-100 flex flex-col gap-3">
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                    {/* Filtro de Categoria: Todos / Resoluções / Publicações */}
                    <div
                      className="flex items-center gap-1.5 flex-wrap"
                      role="tablist"
                      aria-label="Filtrar documentos por origem"
                    >
                      <button
                        type="button"
                        role="tab"
                        aria-selected={docOriginFilter === "TODOS"}
                        onClick={() => setDocOriginFilter("TODOS")}
                        className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer tabular-nums ${
                          docOriginFilter === "TODOS"
                            ? "bg-adasa-dark text-white"
                            : "bg-slate-100 text-slate-600 hover:bg-slate-200/80 hover:text-slate-900"
                        }`}
                      >
                        Todos ({documents.length})
                      </button>
                      <button
                        type="button"
                        role="tab"
                        aria-selected={docOriginFilter === "resolution"}
                        onClick={() => setDocOriginFilter("resolution")}
                        className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer tabular-nums ${
                          docOriginFilter === "resolution"
                            ? "bg-adasa-dark text-white"
                            : "bg-slate-100 text-slate-600 hover:bg-slate-200/80 hover:text-slate-900"
                        }`}
                      >
                        Resoluções ({totalResolutionsCount})
                      </button>
                      <button
                        type="button"
                        role="tab"
                        aria-selected={docOriginFilter === "publication"}
                        onClick={() => setDocOriginFilter("publication")}
                        className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer tabular-nums ${
                          docOriginFilter === "publication"
                            ? "bg-adasa-dark text-white"
                            : "bg-slate-100 text-slate-600 hover:bg-slate-200/80 hover:text-slate-900"
                        }`}
                      >
                        Publicações ({totalPublicationsCount})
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
                        placeholder="Buscar título, ementa ou descrição..."
                        aria-label="Buscar documentos do Prêmio Guardião da Água"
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
            {documents.length === 0 ? (
              <section className="bg-white rounded-2xl border border-slate-200 p-10 text-center flex flex-col items-center justify-center gap-3 shadow-sm">
                <div className="p-3.5 rounded-2xl bg-slate-100 text-adasa-dark">
                  <FileText size={24} />
                </div>
                <div className="space-y-1 max-w-md">
                  <h4 className="text-base font-bold text-slate-900">
                    Nenhum documento cadastrado ainda
                  </h4>
                  <p className="text-sm text-slate-500">
                    Resoluções, informativos, relatórios e publicações vinculados ao Prêmio Guardião da Água aparecerão aqui em ordem cronológica.
                  </p>
                </div>
              </section>
            ) : !showResolutionsSection && !showPublicationsSection ? (
              <section className="bg-white rounded-2xl border border-slate-200 p-10 text-center flex flex-col items-center justify-center gap-3 shadow-sm">
                <div className="space-y-1 max-w-md">
                  <h4 className="text-sm font-bold text-slate-900">
                    Nenhum documento encontrado para os filtros aplicados
                  </h4>
                  <p className="text-xs text-slate-500">
                    Ajuste a origem, o tipo ou o termo de busca para visualizar os documentos cadastrados.
                  </p>
                </div>
                {hasActiveDocFilters && (
                  <button
                    type="button"
                    onClick={() => {
                      setDocOriginFilter("TODOS");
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
                {/* CATEGORIA 1: RESOLUÇÕES VINCULADAS */}
                {showResolutionsSection && (
                  <section className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
                    <div className="px-5 py-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-1.5">
                      <div className="flex items-center gap-2">
                        <FileText size={16} className="text-adasa-dark shrink-0" />
                        <h4 className="text-sm font-bold text-slate-900 tracking-tight">
                          Resoluções Relacionadas ao Prêmio
                        </h4>
                        <span className="text-xs font-semibold text-slate-500 tabular-nums">
                          · {filteredResolutions.length}{" "}
                          {filteredResolutions.length === 1 ? "documento" : "documentos"}
                        </span>
                      </div>
                      <span className="text-xs text-slate-500">
                        Normativos regulatórios · ordem cronológica
                      </span>
                    </div>

                    <div className="divide-y divide-slate-100">
                      {filteredResolutions.map((doc) => renderDocumentRow(doc))}
                    </div>
                  </section>
                )}

                {/* CATEGORIA 2: PUBLICAÇÕES VINCULADAS */}
                {showPublicationsSection && (
                  <section className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
                    <div className="px-5 py-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-1.5">
                      <div className="flex items-center gap-2">
                        <BookOpen size={16} className="text-adasa-dark shrink-0" />
                        <h4 className="text-sm font-bold text-slate-900 tracking-tight">
                          Publicações e Materiais Técnicos
                        </h4>
                        <span className="text-xs font-semibold text-slate-500 tabular-nums">
                          · {filteredPublications.length}{" "}
                          {filteredPublications.length === 1 ? "documento" : "documentos"}
                        </span>
                      </div>
                      <span className="text-xs text-slate-500">
                        Informativos, relatórios e materiais de apoio · ordem cronológica
                      </span>
                    </div>

                    <div className="divide-y divide-slate-100">
                      {filteredPublications.map((doc) => renderDocumentRow(doc))}
                    </div>
                  </section>
                )}
              </>
            )}
          </div>
        );
      })()}

      {/* ==================== GUIA: EMPRESAS ==================== */}
      {activeTab === "empresas" && (
        <div className="flex flex-col gap-6">
          {/* Cabeçalho e filtro da aba Empresas */}
          <section className="bg-white rounded-2xl border border-slate-200 px-6 py-4 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <span className="p-2.5 rounded-xl bg-indigo-50 text-adasa-dark border border-indigo-100 shrink-0">
                <Building2 size={18} />
              </span>
              <div>
                <h3 className="text-base font-bold text-slate-900 tracking-tight">
                  Empresas Responsáveis
                </h3>
                <p className="text-xs text-slate-500">
                  Empresas projetistas e instaladoras de sistemas prediais de água não potável cadastradas no Prêmio Guardião da Água
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <div className="relative w-full sm:w-72">
                <Search
                  size={14}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
                />
                <input
                  type="text"
                  value={companySearchQuery}
                  onChange={(e) => setCompanySearchQuery(e.target.value)}
                  placeholder="Buscar empresa, contato ou e-mail..."
                  aria-label="Buscar empresas cadastradas"
                  className="w-full pl-9 pr-8 py-1.5 rounded-xl border border-slate-200 bg-slate-50/70 focus:bg-white focus:border-adasa-dark focus:outline-none text-xs text-slate-800 placeholder:text-slate-400 transition-colors"
                />
                {companySearchQuery && (
                  <button
                    type="button"
                    onClick={() => setCompanySearchQuery("")}
                    aria-label="Limpar busca de empresas"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                  >
                    <X size={13} />
                  </button>
                )}
              </div>
              <span className="px-3 py-1 rounded-xl bg-slate-100 text-xs font-semibold text-slate-800 tabular-nums shrink-0">
                {filteredCompanies.length}{" "}
                {filteredCompanies.length === 1 ? "empresa" : "empresas"}
              </span>
            </div>
          </section>

          {companies.length === 0 ? (
            <section className="bg-white rounded-2xl border border-slate-200 p-12 text-center flex flex-col items-center justify-center gap-3 shadow-sm">
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 text-slate-400">
                <Building2 size={30} />
              </div>
              <div className="space-y-1 max-w-md">
                <h4 className="text-base font-bold text-slate-900">
                  Nenhuma empresa cadastrada ainda
                </h4>
                <p className="text-sm text-slate-500">
                  As empresas responsáveis cadastradas em Gerenciar Prêmio Guardião serão listadas nesta guia.
                </p>
              </div>
            </section>
          ) : filteredCompanies.length === 0 ? (
            <section className="bg-white rounded-2xl border border-slate-200 p-10 text-center flex flex-col items-center justify-center gap-3 shadow-sm">
              <div className="space-y-1 max-w-md">
                <h4 className="text-sm font-bold text-slate-900">
                  Nenhuma empresa encontrada para a busca aplicada
                </h4>
                <p className="text-xs text-slate-500">
                  Ajuste o termo pesquisado para visualizar as empresas responsáveis cadastradas.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCompanySearchQuery("")}
                className="px-4 py-1.5 rounded-xl bg-adasa-dark hover:bg-adasa-hover text-white text-xs font-semibold transition-colors cursor-pointer"
              >
                Limpar busca
              </button>
            </section>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {filteredCompanies.map((company) => {
                const linkedAwards = awards.filter((a) => a.company_id === company.id);
                const linkedCount = linkedAwards.length || company.award_count || 0;
                return (
                  <article
                    key={company.id}
                    className="bg-white rounded-2xl border border-slate-200 p-5 md:p-6 shadow-sm flex flex-col justify-between gap-4 hover:border-adasa-mid/40 transition-colors"
                  >
                    <div className="space-y-3.5">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-start gap-3 min-w-0">
                          <span className="p-2.5 rounded-xl bg-indigo-50 text-adasa-dark border border-indigo-100 shrink-0">
                            <Building2 size={18} />
                          </span>
                          <div className="min-w-0">
                            <h4 className="text-base font-bold text-slate-900 leading-snug">
                              {company.name}
                            </h4>
                            <p className="text-xs font-semibold text-adasa-dark mt-0.5 tabular-nums">
                              {linkedCount}{" "}
                              {linkedCount === 1
                                ? "sistema premiado vinculado"
                                : "sistemas premiados vinculados"}
                            </p>
                          </div>
                        </div>
                      </div>

                      {company.description && (
                        <p className="text-sm text-slate-600 leading-relaxed whitespace-pre-line">
                          {company.description}
                        </p>
                      )}

                      {linkedAwards.length > 0 && (
                        <div className="space-y-1.5 pt-1">
                          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                            Premiações relacionadas
                          </p>
                          <div className="flex flex-wrap gap-1.5">
                            {linkedAwards.map((aw) => (
                              <button
                                key={aw.id}
                                type="button"
                                onClick={() => {
                                  setSelectedYear("TODOS");
                                  setSelectedCategory("TODOS");
                                  setSelectedSource("TODOS");
                                  setSearchQuery("");
                                  setActiveAwardId(aw.id);
                                  setActiveTab("panorama");
                                  window.setTimeout(() => {
                                    handleSelectAward(aw.id, true);
                                  }, 100);
                                }}
                                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-50 hover:bg-indigo-50 border border-slate-200 hover:border-indigo-200 text-xs font-semibold text-slate-700 hover:text-adasa-dark transition-colors cursor-pointer text-left"
                              >
                                <Award size={12} className="text-adasa-dark shrink-0" />
                                <span>
                                  {aw.awardee_name}
                                  {aw.award_year ? ` (${aw.award_year})` : ""}
                                </span>
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>

                    {(company.contact_name ||
                      company.phone ||
                      company.email ||
                      (company.website && isSafeExternalUrl(company.website))) && (
                      <div className="pt-3.5 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs text-slate-600">
                        {company.contact_name && (
                          <div className="flex items-center gap-2 min-w-0">
                            <User size={14} className="text-adasa-dark shrink-0" />
                            <span className="truncate">{company.contact_name}</span>
                          </div>
                        )}
                        {company.phone && (
                          <div className="flex items-center gap-2 min-w-0">
                            <Phone size={14} className="text-adasa-dark shrink-0" />
                            <span className="truncate tabular-nums">{company.phone}</span>
                          </div>
                        )}
                        {company.email && (
                          <div className="flex items-center gap-2 min-w-0">
                            <Mail size={14} className="text-adasa-dark shrink-0" />
                            <a
                              href={`mailto:${company.email}`}
                              className="truncate hover:text-adasa-dark hover:underline"
                            >
                              {company.email}
                            </a>
                          </div>
                        )}
                        {company.website && isSafeExternalUrl(company.website) && (
                          <div className="flex items-center gap-2 min-w-0">
                            <Globe size={14} className="text-adasa-dark shrink-0" />
                            <a
                              href={company.website}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="font-semibold text-adasa-dark hover:underline inline-flex items-center gap-1 truncate"
                            >
                              <span className="truncate">
                                {company.website.replace(/^https?:\/\//i, "")}
                              </span>
                              <ExternalLink size={12} className="shrink-0" />
                            </a>
                          </div>
                        )}
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}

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
