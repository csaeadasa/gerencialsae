import * as React from "react";
import { useState, useEffect, useMemo } from "react";
import {
  Plus,
  Edit2,
  Trash2,
  Search,
  X,
  Download,
  ChevronDown,
  ChevronUp,
  ArrowUpDown,
  ArrowDown,
  ArrowUp,
  Users,
  Image as ImageIcon,
  FileText,
  FileSpreadsheet,
  Presentation,
  Video,
  Link as LinkIcon,
  Eye,
  Upload,
  Check,
  ExternalLink,
  Calendar,
  DollarSign,
  Briefcase,
  FlaskConical,
  Paperclip,
  UserPlus,
  AlertTriangle,
} from "lucide-react";
import * as XLSX from "xlsx";

export interface PdiOption {
  id: number;
  name: string;
}

export interface PdiCycleResolution {
  id: number;
  especie: string;
  numero: number | null;
  ano: number | null;
  data?: string;
  ementa?: string;
  situacao?: string;
  link?: string;
}

export interface PdiCycle extends PdiOption {
  management_resource: number;
  notes?: string;
  resolution_id?: number | null;
  resolution?: PdiCycleResolution | null;
}

export interface PdiProgramResolution {
  link_id: number;
  resolution_id: number;
  notes?: string;
  created_at?: string;
  resolution: PdiCycleResolution;
}

export interface PdiTeamMember {
  id: number;
  name: string;
  role: string;
  curriculum: string;
  project_count?: number;
  created_at?: string;
}

export interface PdiMediaItem {
  id: number;
  project_id: number;
  media_type: "image" | "document";
  file_name: string;
  mime_type: string;
  file_size: number;
  file_category: string;
  external_url?: string | null;
  url: string;
  caption?: string;
  created_at?: string;
}

export interface PdiProject {
  id: number;
  cycle: string;
  project_name: string;
  justification: string;
  objectives: string;
  results: string;
  status: string;
  partner: string;
  start_year: number | null;
  end_year: number | null;
  duration_years: number;
  horizon: string;
  physical_execution: number;
  pdi_investment: number;
  partner_investment: number;
  total_investment: number;
  team_members: PdiTeamMember[];
  images: PdiMediaItem[];
  documents: PdiMediaItem[];
  cycle_resolution?: PdiCycleResolution | null;
  created_at?: string;
  updated_at?: string;
}

interface PendingExternalLink {
  id: string;
  file_name: string;
  external_url: string;
  file_category: string;
}

interface PdiProjectsTabProps {
  showToast: (title: string, message: string, type: "success" | "error" | "warning" | "info") => void;
  currentUser?: { name?: string; email?: string } | null;
}

const STATUS_OPTIONS = [
  "Em Aprovação",
  "Não Iniciado",
  "Em Andamento",
  "Concluído",
] as const;

const TEAM_ROLE_OPTIONS = [
  "Coordenador Adasa",
  "Regulador Adasa",
  "Coordenador-Geral",
  "Responsável Técnico",
  "Pesquisador Responsável",
] as const;

function formatCurrencyBRL(value: number | null | undefined): string {
  const num = Number(value || 0);
  return num.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function formatCurrencyInputBRL(value: number | null | undefined): string {
  const num = Number(value || 0);
  const safe = Number.isFinite(num) && num >= 0 ? num : 0;
  return formatCurrencyBRL(safe);
}

function maskCurrencyDigitsBRL(raw: string): string {
  const digits = raw.replace(/\D/g, "").slice(0, 15);
  const num = digits ? Number(digits) / 100 : 0;
  return formatCurrencyBRL(num);
}

function parseCurrencyInputBRL(formatted: string): number {
  const digits = String(formatted || "").replace(/\D/g, "");
  if (!digits) return 0;
  const num = Number(digits) / 100;
  return Number.isFinite(num) ? Number(num.toFixed(2)) : 0;
}

function parsePastedCurrencyBRL(raw: string): number {
  const cleaned = String(raw || "").replace(/[^\d.,]/g, "").trim();
  if (!cleaned) return 0;
  if (/,\d{1,2}$/.test(cleaned)) {
    const num = Number(cleaned.replace(/\./g, "").replace(",", "."));
    return Number.isFinite(num) && num >= 0 ? Number(num.toFixed(2)) : 0;
  }
  if (/\.\d{1,2}$/.test(cleaned) && !/\.\d{3}/.test(cleaned)) {
    const num = Number(cleaned.replace(/,/g, ""));
    return Number.isFinite(num) && num >= 0 ? Number(num.toFixed(2)) : 0;
  }
  const num = Number(cleaned.replace(/[.,]/g, ""));
  return Number.isFinite(num) && num >= 0 ? Number(num.toFixed(2)) : 0;
}

function formatFileSize(bytes: number): string {
  if (!bytes || bytes <= 0) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function isSafeExternalUrl(url: string | null | undefined): boolean {
  if (!url) return false;
  if (url.startsWith("/api/reg/pdi/media/")) return true;
  try {
    const parsed = new URL(url);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

export function formatPdiResolutionTitle(res: PdiCycleResolution): string {
  const especie = (res.especie || "Resolução").trim();
  const numPart = res.numero !== null && res.numero !== undefined ? `nº ${res.numero}` : "";
  const anoPart = res.ano !== null && res.ano !== undefined ? `/${res.ano}` : "";
  return `${especie}${numPart ? ` ${numPart}` : ""}${anoPart}`.trim();
}

function getStatusBadgeClasses(status: string): string {
  switch (status) {
    case "Concluído":
      return "bg-emerald-50 text-emerald-700 border border-emerald-200/70";
    case "Em Andamento":
      return "bg-blue-50 text-blue-700 border border-blue-200/70";
    case "Em Aprovação":
      return "bg-amber-50 text-amber-700 border border-amber-200/70";
    case "Não Iniciado":
    default:
      return "bg-slate-100 text-slate-600 border border-slate-200";
  }
}

function getRoleBadgeClasses(role: string): string {
  switch (role) {
    case "Coordenador Adasa":
      return "bg-indigo-50 text-indigo-700 border border-indigo-200/70";
    case "Regulador Adasa":
      return "bg-blue-50 text-blue-700 border border-blue-200/70";
    case "Coordenador-Geral":
      return "bg-violet-50 text-violet-700 border border-violet-200/70";
    case "Responsável Técnico":
      return "bg-emerald-50 text-emerald-700 border border-emerald-200/70";
    case "Pesquisador Responsável":
      return "bg-amber-50 text-amber-700 border border-amber-200/70";
    default:
      return "bg-slate-100 text-slate-700 border border-slate-200";
  }
}

function getDocumentCategoryMeta(category: string) {
  switch (category) {
    case "pdf":
      return { label: "PDF", icon: FileText, color: "text-rose-600 bg-rose-50 border-rose-200" };
    case "excel":
      return { label: "Excel", icon: FileSpreadsheet, color: "text-emerald-600 bg-emerald-50 border-emerald-200" };
    case "powerpoint":
      return { label: "PowerPoint", icon: Presentation, color: "text-orange-600 bg-orange-50 border-orange-200" };
    case "video":
      return { label: "Vídeo", icon: Video, color: "text-purple-600 bg-purple-50 border-purple-200" };
    default:
      return { label: "Arquivo", icon: Paperclip, color: "text-slate-600 bg-slate-100 border-slate-200" };
  }
}

export function PdiProjectsTab({ showToast }: PdiProjectsTabProps) {
  // Active sub-view: projects, cycles (management resources), or team
  const [activeSubView, setActiveSubView] = useState<"projects" | "cycles" | "team">("projects");

  // Core data
  const [projects, setProjects] = useState<PdiProject[]>([]);
  const [teamMembers, setTeamMembers] = useState<PdiTeamMember[]>([]);
  const [cycles, setCycles] = useState<PdiCycle[]>([]);
  const [partners, setPartners] = useState<PdiOption[]>([]);
  const [resolutions, setResolutions] = useState<PdiCycleResolution[]>([]);
  const [programResolutions, setProgramResolutions] = useState<PdiProgramResolution[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Project filters & sorting
  const [searchQuery, setSearchQuery] = useState("");
  const [filterCycle, setFilterCycle] = useState("TODOS");
  const [filterStatus, setFilterStatus] = useState("TODOS");
  const [filterPartner, setFilterPartner] = useState("TODOS");
  const [sortConfig, setSortConfig] = useState<{
    key: "id" | "project_name" | "cycle" | "horizon" | "physical_execution" | "total_investment" | "status";
    direction: "asc" | "desc";
  }>({ key: "id", direction: "asc" });
  const [expandedDescriptions, setExpandedDescriptions] = useState<number[]>([]);

  // Team filters
  const [teamSearchQuery, setTeamSearchQuery] = useState("");
  const [filterTeamRole, setFilterTeamRole] = useState("TODOS");
  const [expandedCurriculums, setExpandedCurriculums] = useState<number[]>([]);

  // Project Modal state
  const [isProjectModalOpen, setIsProjectModalOpen] = useState(false);
  const [editingProjectId, setEditingProjectId] = useState<number | null>(null);
  const [isSavingProject, setIsSavingProject] = useState(false);

  const [formCycle, setFormCycle] = useState("1° Ciclo");
  const [formProjectName, setFormProjectName] = useState("");
  const [formJustification, setFormJustification] = useState("");
  const [formObjectives, setFormObjectives] = useState("");
  const [formResults, setFormResults] = useState("");
  const [formStatus, setFormStatus] = useState<string>("Em Aprovação");
  const [formPartner, setFormPartner] = useState("UnB/Finatec");
  const [formStartYear, setFormStartYear] = useState<string>(String(new Date().getFullYear()));
  const [formEndYear, setFormEndYear] = useState<string>(String(new Date().getFullYear() + 2));
  const [formPhysicalExecution, setFormPhysicalExecution] = useState<string>("0");
  const [formPdiInvestment, setFormPdiInvestment] = useState<string>(() => formatCurrencyInputBRL(0));
  const [formPartnerInvestment, setFormPartnerInvestment] = useState<string>(() => formatCurrencyInputBRL(0));
  const [formTeamIds, setFormTeamIds] = useState<number[]>([]);
  const [teamPickerSearch, setTeamPickerSearch] = useState("");

  // Inline Cycle / Partner creation
  const [isAddingCycle, setIsAddingCycle] = useState(false);
  const [newCycleName, setNewCycleName] = useState("");
  const [isAddingPartner, setIsAddingPartner] = useState(false);
  const [newPartnerName, setNewPartnerName] = useState("");

  // Media in Project Modal (existing + newly queued before save)
  const [existingImages, setExistingImages] = useState<PdiMediaItem[]>([]);
  const [originalImageCaptions, setOriginalImageCaptions] = useState<Record<number, string>>({});
  const [savingCaptionId, setSavingCaptionId] = useState<number | null>(null);
  const [existingDocuments, setExistingDocuments] = useState<PdiMediaItem[]>([]);
  const [pendingImages, setPendingImages] = useState<
    { id: string; file: File; previewUrl: string; caption: string }[]
  >([]);
  const [pendingDocuments, setPendingDocuments] = useState<{ id: string; file: File }[]>([]);
  const [pendingLinks, setPendingLinks] = useState<PendingExternalLink[]>([]);
  const [isAddingExternalLink, setIsAddingExternalLink] = useState(false);
  const [extLinkName, setExtLinkName] = useState("");
  const [extLinkUrl, setExtLinkUrl] = useState("");
  const [extLinkCategory, setExtLinkCategory] = useState("video");

  // Team Member Modal state
  const [isTeamModalOpen, setIsTeamModalOpen] = useState(false);
  const [editingTeamId, setEditingTeamId] = useState<number | null>(null);
  const [isSavingTeam, setIsSavingTeam] = useState(false);
  const [teamFormName, setTeamFormName] = useState("");
  const [teamFormRole, setTeamFormRole] = useState<string>(TEAM_ROLE_OPTIONS[0]);
  const [teamFormCurriculum, setTeamFormCurriculum] = useState("");
  const [autoSelectCreatedMember, setAutoSelectCreatedMember] = useState(false);

  // Detail & Lightbox Modals
  const [viewingProject, setViewingProject] = useState<PdiProject | null>(null);
  const [viewingMember, setViewingMember] = useState<PdiTeamMember | null>(null);
  const [lightboxImage, setLightboxImage] = useState<PdiMediaItem | null>(null);

  // Cycle / Management Resource Modal state
  const [isCycleModalOpen, setIsCycleModalOpen] = useState(false);
  const [editingCycleId, setEditingCycleId] = useState<number | null>(null);
  const [isSavingCycle, setIsSavingCycle] = useState(false);
  const [cycleFormName, setCycleFormName] = useState("");
  const [cycleFormManagementResource, setCycleFormManagementResource] = useState(() =>
    formatCurrencyInputBRL(0)
  );
  const [cycleFormNotes, setCycleFormNotes] = useState("");
  const [cycleFormResolutionId, setCycleFormResolutionId] = useState<string>("");
  const [cycleResolutionSearch, setCycleResolutionSearch] = useState("");

  // Program-level Resolutions (normas gerais do programa PDI)
  const [isAddingProgramResolution, setIsAddingProgramResolution] = useState(false);
  const [programResSearch, setProgramResSearch] = useState("");
  const [programResSelectedId, setProgramResSelectedId] = useState<string>("");
  const [programResNotes, setProgramResNotes] = useState("");
  const [isSavingProgramRes, setIsSavingProgramRes] = useState(false);

  // In-app delete confirmation modal
  const [deleteConfirm, setDeleteConfirm] = useState<{
    type: "project" | "team" | "media" | "cycle" | "program_resolution";
    id: number;
    label: string;
  } | null>(null);

  const parseJsonSafe = async (res: Response): Promise<any> => {
    const text = await res.text();
    if (!text) return { success: res.ok };
    try {
      return JSON.parse(text);
    } catch {
      if (res.status === 413) {
        return {
          success: false,
          error: "O arquivo enviado excede o limite de tamanho suportado pelo servidor (4,5 MB por envio).",
        };
      }
      return {
        success: false,
        error: `Resposta inesperada do servidor (HTTP ${res.status}).`,
      };
    }
  };

  const loadAllData = async () => {
    setIsLoading(true);
    try {
      const [projRes, teamRes, optRes, resolutionsRes] = await Promise.all([
        fetch("/api/reg/pdi/projects", { credentials: "same-origin" }),
        fetch("/api/reg/pdi/team", { credentials: "same-origin" }),
        fetch("/api/reg/pdi/options", { credentials: "same-origin" }),
        fetch("/api/resolutions", { credentials: "same-origin" }).catch(() => null),
      ]);
      const [projJson, teamJson, optJson, resJson] = await Promise.all([
        parseJsonSafe(projRes),
        parseJsonSafe(teamRes),
        parseJsonSafe(optRes),
        resolutionsRes ? parseJsonSafe(resolutionsRes) : Promise.resolve({ success: false, data: [] }),
      ]);

      if (projJson.success) setProjects(projJson.data || []);
      else showToast("Erro", projJson.error || "Erro ao carregar projetos PDI.", "error");

      if (teamJson.success) setTeamMembers(teamJson.data || []);
      if (optJson.success && optJson.data) {
        if (Array.isArray(optJson.data.cycles)) {
          setCycles(
            optJson.data.cycles.map((c: any) => ({
              id: c.id,
              name: c.name,
              management_resource: Number(c.management_resource || 0),
              notes: c.notes || "",
              resolution_id: c.resolution_id ?? null,
              resolution: c.resolution || null,
            }))
          );
        }
        if (Array.isArray(optJson.data.partners)) {
          setPartners(optJson.data.partners);
        }
        if (Array.isArray(optJson.data.program_resolutions)) {
          setProgramResolutions(optJson.data.program_resolutions);
        }
      }
      if (resJson?.success && Array.isArray(resJson.data)) {
        const normalizedResolutions: PdiCycleResolution[] = resJson.data
          .map((r: any) => ({
            id: Number(r.id),
            especie: r.especie || "Resolução",
            numero: r.numero !== null && r.numero !== undefined ? Number(r.numero) : null,
            ano: r.ano !== null && r.ano !== undefined ? Number(r.ano) : null,
            data: r.data || "",
            ementa: r.ementa || "",
            situacao: r.situacao || "",
            link: r.link || "",
          }))
          .sort((a: PdiCycleResolution, b: PdiCycleResolution) => {
            const yearDiff = Number(b.ano || 0) - Number(a.ano || 0);
            if (yearDiff !== 0) return yearDiff;
            return Number(b.numero || 0) - Number(a.numero || 0);
          });
        setResolutions(normalizedResolutions);
      }
    } catch (error) {
      console.error("Erro ao carregar módulo PDI:", error);
      showToast("Erro", "Não foi possível conectar ao servidor para carregar os dados do PDI.", "error");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadAllData();
  }, []);

  // Cleanup object URLs when pendingImages change or unmount
  const clearPendingMedia = () => {
    pendingImages.forEach((p) => URL.revokeObjectURL(p.previewUrl));
    setPendingImages([]);
    setPendingDocuments([]);
    setPendingLinks([]);
    setIsAddingExternalLink(false);
    setExtLinkName("");
    setExtLinkUrl("");
    setExtLinkCategory("video");
  };

  // Calculated form fields
  const parsedStartYear = formStartYear.trim() ? Number.parseInt(formStartYear, 10) : null;
  const parsedEndYear = formEndYear.trim() ? Number.parseInt(formEndYear, 10) : null;
  const hasValidYears =
    parsedStartYear !== null &&
    parsedEndYear !== null &&
    Number.isFinite(parsedStartYear) &&
    Number.isFinite(parsedEndYear);
  const calculatedDuration = hasValidYears
    ? parsedEndYear < parsedStartYear
      ? -1
      : parsedEndYear - parsedStartYear + 1
    : null;
  const calculatedHorizon = hasValidYears
    ? `${parsedStartYear}-${parsedEndYear}`
    : parsedStartYear
    ? `${parsedStartYear}`
    : parsedEndYear
    ? `${parsedEndYear}`
    : "--";
  const calculatedTotalInvestment =
    parseCurrencyInputBRL(formPdiInvestment) + parseCurrencyInputBRL(formPartnerInvestment);

  // Open new project modal
  const handleOpenNewProject = () => {
    clearPendingMedia();
    setEditingProjectId(null);
    setFormCycle(cycles[0]?.name || "1° Ciclo");
    setFormProjectName("");
    setFormJustification("");
    setFormObjectives("");
    setFormResults("");
    setFormStatus("Em Aprovação");
    setFormPartner(partners[0]?.name || "UnB/Finatec");
    const yearNow = new Date().getFullYear();
    setFormStartYear(String(yearNow));
    setFormEndYear(String(yearNow + 2));
    setFormPhysicalExecution("0");
    setFormPdiInvestment(formatCurrencyInputBRL(0));
    setFormPartnerInvestment(formatCurrencyInputBRL(0));
    setFormTeamIds([]);
    setTeamPickerSearch("");
    setExistingImages([]);
    setOriginalImageCaptions({});
    setSavingCaptionId(null);
    setExistingDocuments([]);
    setIsAddingCycle(false);
    setIsAddingPartner(false);
    setIsProjectModalOpen(true);
  };

  // Open edit project modal
  const handleOpenEditProject = (proj: PdiProject) => {
    clearPendingMedia();
    setEditingProjectId(proj.id);
    setFormCycle(proj.cycle || cycles[0]?.name || "1° Ciclo");
    setFormProjectName(proj.project_name || "");
    setFormJustification(proj.justification || "");
    setFormObjectives(proj.objectives || "");
    setFormResults(proj.results || "");
    setFormStatus(proj.status || "Em Aprovação");
    setFormPartner(proj.partner || partners[0]?.name || "UnB/Finatec");
    setFormStartYear(proj.start_year !== null && proj.start_year !== undefined ? String(proj.start_year) : "");
    setFormEndYear(proj.end_year !== null && proj.end_year !== undefined ? String(proj.end_year) : "");
    setFormPhysicalExecution(String(proj.physical_execution ?? 0));
    setFormPdiInvestment(formatCurrencyInputBRL(proj.pdi_investment ?? 0));
    setFormPartnerInvestment(formatCurrencyInputBRL(proj.partner_investment ?? 0));
    setFormTeamIds((proj.team_members || []).map((m) => m.id));
    setTeamPickerSearch("");
    const imgs = (proj.images || []).map((img) => ({ ...img, caption: img.caption || "" }));
    setExistingImages(imgs);
    const captionsMap: Record<number, string> = {};
    imgs.forEach((img) => {
      captionsMap[img.id] = img.caption || "";
    });
    setOriginalImageCaptions(captionsMap);
    setSavingCaptionId(null);
    setExistingDocuments(proj.documents || []);
    setIsAddingCycle(false);
    setIsAddingPartner(false);
    setIsProjectModalOpen(true);
  };

  // Add new Cycle inline
  const handleAddCycle = async () => {
    const trimmed = newCycleName.trim();
    if (!trimmed) {
      showToast("Atenção", "Digite o nome do novo ciclo.", "warning");
      return;
    }
    try {
      const res = await fetch("/api/reg/pdi/cycles", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: trimmed }),
      });
      const json = await parseJsonSafe(res);
      if (json.success && json.data) {
        setCycles((prev) =>
          prev.some((c) => c.name.toLowerCase() === json.data.name.toLowerCase())
            ? prev
            : [...prev, json.data]
        );
        setFormCycle(json.data.name);
        setNewCycleName("");
        setIsAddingCycle(false);
        showToast("Sucesso", `Ciclo "${json.data.name}" adicionado com sucesso!`, "success");
      } else {
        showToast("Erro", json.error || "Não foi possível adicionar o ciclo.", "error");
      }
    } catch {
      showToast("Erro", "Falha ao salvar novo ciclo.", "error");
    }
  };

  // Add new Partner inline
  const handleAddPartner = async () => {
    const trimmed = newPartnerName.trim();
    if (!trimmed) {
      showToast("Atenção", "Digite o nome do novo parceiro.", "warning");
      return;
    }
    try {
      const res = await fetch("/api/reg/pdi/partners", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: trimmed }),
      });
      const json = await parseJsonSafe(res);
      if (json.success && json.data) {
        setPartners((prev) =>
          prev.some((p) => p.name.toLowerCase() === json.data.name.toLowerCase())
            ? prev
            : [...prev, json.data]
        );
        setFormPartner(json.data.name);
        setNewPartnerName("");
        setIsAddingPartner(false);
        showToast("Sucesso", `Parceiro "${json.data.name}" adicionado com sucesso!`, "success");
      } else {
        showToast("Erro", json.error || "Não foi possível adicionar o parceiro.", "error");
      }
    } catch {
      showToast("Erro", "Falha ao salvar novo parceiro.", "error");
    }
  };

  // Queue images
  const handleSelectImages = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files: File[] = e.target.files ? Array.from(e.target.files) : [];
    if (files.length === 0) return;

    const valid: { id: string; file: File; previewUrl: string; caption: string }[] = [];
    for (const file of files) {
      if (!/^image\/(png|jpe?g|gif|webp)$/i.test(file.type)) {
        showToast("Formato não suportado", `"${file.name}" não é uma imagem válida (PNG, JPG, WEBP ou GIF).`, "warning");
        continue;
      }
      if (file.size > 15 * 1024 * 1024) {
        showToast("Arquivo muito grande", `"${file.name}" excede o limite de 15 MB.`, "warning");
        continue;
      }
      valid.push({
        id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
        file,
        previewUrl: URL.createObjectURL(file),
        caption: "",
      });
    }
    if (valid.length > 0) {
      setPendingImages((prev) => [...prev, ...valid]);
    }
    e.target.value = "";
  };

  const handleExistingImageCaptionChange = (imageId: number, caption: string) => {
    setExistingImages((prev) =>
      prev.map((img) => (img.id === imageId ? { ...img, caption } : img))
    );
  };

  const handlePendingImageCaptionChange = (tempId: string, caption: string) => {
    setPendingImages((prev) =>
      prev.map((item) => (item.id === tempId ? { ...item, caption } : item))
    );
  };

  const handleSaveSingleCaption = async (img: PdiMediaItem) => {
    const trimmed = (img.caption || "").trim();
    setSavingCaptionId(img.id);
    try {
      const res = await fetch(`/api/reg/pdi/media/${img.id}`, {
        method: "PUT",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ caption: trimmed }),
      });
      const json = await parseJsonSafe(res);
      if (!res.ok || !json.success) {
        showToast("Erro", json.error || "Não foi possível salvar a legenda da imagem.", "error");
        return;
      }
      const savedCaption = json.data?.caption ?? trimmed;
      setExistingImages((prev) =>
        prev.map((item) => (item.id === img.id ? { ...item, caption: savedCaption } : item))
      );
      setOriginalImageCaptions((prev) => ({ ...prev, [img.id]: savedCaption }));
      setProjects((prev) =>
        prev.map((proj) =>
          proj.id === img.project_id
            ? {
                ...proj,
                images: (proj.images || []).map((item) =>
                  item.id === img.id ? { ...item, caption: savedCaption } : item
                ),
              }
            : proj
        )
      );
      if (viewingProject && viewingProject.id === img.project_id) {
        setViewingProject({
          ...viewingProject,
          images: (viewingProject.images || []).map((item) =>
            item.id === img.id ? { ...item, caption: savedCaption } : item
          ),
        });
      }
      showToast("Legenda salva", "A legenda da imagem foi atualizada com sucesso.", "success");
    } catch {
      showToast("Erro", "Falha de comunicação ao salvar a legenda da imagem.", "error");
    } finally {
      setSavingCaptionId(null);
    }
  };

  // Queue documents (PDF, Excel, PowerPoint, Videos)
  const handleSelectDocuments = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files: File[] = e.target.files ? Array.from(e.target.files) : [];
    if (files.length === 0) return;

    const allowedExt = /\.(pdf|xls|xlsx|csv|ppt|pptx|mp4|webm|mov|ogg)$/i;
    const valid: { id: string; file: File }[] = [];
    for (const file of files) {
      if (!allowedExt.test(file.name)) {
        showToast(
          "Formato não suportado",
          `"${file.name}" deve estar em formato PDF, Excel (.xls/.xlsx), PowerPoint (.ppt/.pptx) ou Vídeo (.mp4/.webm/.mov).`,
          "warning"
        );
        continue;
      }
      if (file.size > 25 * 1024 * 1024) {
        showToast(
          "Arquivo muito grande",
          `"${file.name}" excede 25 MB. Para vídeos maiores, use a opção "Adicionar Link".`,
          "warning"
        );
        continue;
      }
      valid.push({
        id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
        file,
      });
    }
    if (valid.length > 0) {
      setPendingDocuments((prev) => [...prev, ...valid]);
    }
    e.target.value = "";
  };

  // Queue external link (e.g. YouTube/Drive video or doc)
  const handleQueueExternalLink = () => {
    const trimmedUrl = extLinkUrl.trim();
    const trimmedName = extLinkName.trim();
    if (!trimmedUrl) {
      showToast("Atenção", "Informe o link (URL) do documento ou vídeo.", "warning");
      return;
    }
    if (!isSafeExternalUrl(trimmedUrl)) {
      showToast("URL inválida", "Informe uma URL válida iniciada por http:// ou https://.", "error");
      return;
    }
    setPendingLinks((prev) => [
      ...prev,
      {
        id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
        file_name: trimmedName || trimmedUrl,
        external_url: trimmedUrl,
        file_category: extLinkCategory,
      },
    ]);
    setExtLinkName("");
    setExtLinkUrl("");
    setIsAddingExternalLink(false);
  };

  // Submit Project Form
  const handleSubmitProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formCycle.trim() || !formProjectName.trim()) {
      showToast("Campos obrigatórios", "Preencha pelo menos o Ciclo e o nome do Projeto.", "warning");
      return;
    }
    if (hasValidYears && parsedEndYear! < parsedStartYear!) {
      showToast("Período inválido", "O Ano Fim não pode ser menor que o Ano Início.", "error");
      return;
    }

    setIsSavingProject(true);
    try {
      const payload: Record<string, unknown> = {
        cycle: formCycle.trim(),
        project_name: formProjectName.trim(),
        justification: formJustification.trim(),
        objectives: formObjectives.trim(),
        results: formResults.trim(),
        status: formStatus,
        partner: formPartner.trim(),
        start_year: parsedStartYear,
        end_year: parsedEndYear,
        physical_execution: Number(formPhysicalExecution) || 0,
        pdi_investment: parseCurrencyInputBRL(formPdiInvestment),
        partner_investment: parseCurrencyInputBRL(formPartnerInvestment),
        team_member_ids: formTeamIds,
      };
      if (editingProjectId) {
        payload.image_captions = existingImages.map((img) => ({
          id: img.id,
          caption: (img.caption || "").trim(),
        }));
      }

      const url = editingProjectId
        ? `/api/reg/pdi/projects/${editingProjectId}`
        : "/api/reg/pdi/projects";
      const method = editingProjectId ? "PUT" : "POST";

      const response = await fetch(url, {
        method,
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await parseJsonSafe(response);

      if (!response.ok || !json.success) {
        showToast("Erro", json.error || "Não foi possível salvar o projeto PDI.", "error");
        return;
      }

      const savedProjectId: number = editingProjectId || json.data.id;

      // Upload pending images one-by-one (with caption) to stay safely under serverless body limits
      if (pendingImages.length > 0) {
        const failedImages: string[] = [];
        for (const p of pendingImages) {
          const imgForm = new FormData();
          imgForm.append("media_type", "image");
          imgForm.append("files", p.file);
          imgForm.append("captions", JSON.stringify([p.caption.trim()]));
          const uploadRes = await fetch(`/api/reg/pdi/projects/${savedProjectId}/media`, {
            method: "POST",
            credentials: "same-origin",
            body: imgForm,
          });
          const uploadJson = await parseJsonSafe(uploadRes);
          if (!uploadRes.ok || !uploadJson.success) {
            failedImages.push(uploadJson.error || p.file.name);
          }
        }
        if (failedImages.length > 0) {
          showToast(
            "Aviso",
            `Projeto salvo, mas houve erro ao enviar ${failedImages.length} imagem(ns): ${failedImages[0]}`,
            "warning"
          );
        }
      }

      // Upload pending documents one-by-one to stay safely under serverless body limits
      if (pendingDocuments.length > 0) {
        const failedDocs: string[] = [];
        for (const p of pendingDocuments) {
          const docForm = new FormData();
          docForm.append("media_type", "document");
          docForm.append("files", p.file);
          const uploadRes = await fetch(`/api/reg/pdi/projects/${savedProjectId}/media`, {
            method: "POST",
            credentials: "same-origin",
            body: docForm,
          });
          const uploadJson = await parseJsonSafe(uploadRes);
          if (!uploadRes.ok || !uploadJson.success) {
            failedDocs.push(uploadJson.error || p.file.name);
          }
        }
        if (failedDocs.length > 0) {
          showToast(
            "Aviso",
            `Projeto salvo, mas houve erro ao enviar ${failedDocs.length} documento(s): ${failedDocs[0]}`,
            "warning"
          );
        }
      }

      // Save pending external links
      for (const link of pendingLinks) {
        await fetch(`/api/reg/pdi/projects/${savedProjectId}/media-link`, {
          method: "POST",
          credentials: "same-origin",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            media_type: "document",
            file_name: link.file_name,
            external_url: link.external_url,
            file_category: link.file_category,
          }),
        });
      }

      showToast(
        "Sucesso",
        editingProjectId ? "Projeto PDI atualizado com sucesso!" : "Projeto PDI cadastrado com sucesso!",
        "success"
      );
      clearPendingMedia();
      setIsProjectModalOpen(false);
      await loadAllData();
    } catch (error) {
      console.error(error);
      showToast("Erro", "Falha ao salvar o projeto PDI.", "error");
    } finally {
      setIsSavingProject(false);
    }
  };

  // Team Member CRUD
  const handleOpenNewTeamMember = (autoSelectForProject = false) => {
    setEditingTeamId(null);
    setTeamFormName("");
    setTeamFormRole(TEAM_ROLE_OPTIONS[0]);
    setTeamFormCurriculum("");
    setAutoSelectCreatedMember(autoSelectForProject);
    setIsTeamModalOpen(true);
  };

  const handleOpenEditTeamMember = (member: PdiTeamMember) => {
    setEditingTeamId(member.id);
    setTeamFormName(member.name);
    setTeamFormRole(member.role);
    setTeamFormCurriculum(member.curriculum || "");
    setAutoSelectCreatedMember(false);
    setIsTeamModalOpen(true);
  };

  const handleSubmitTeamMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!teamFormName.trim()) {
      showToast("Campo obrigatório", "Informe o nome do membro da Equipe PDI.", "warning");
      return;
    }
    setIsSavingTeam(true);
    try {
      const url = editingTeamId ? `/api/reg/pdi/team/${editingTeamId}` : "/api/reg/pdi/team";
      const method = editingTeamId ? "PUT" : "POST";
      const response = await fetch(url, {
        method,
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: teamFormName.trim(),
          role: teamFormRole,
          curriculum: teamFormCurriculum.trim(),
        }),
      });
      const json = await parseJsonSafe(response);
      if (json.success && json.data) {
        showToast(
          "Sucesso",
          editingTeamId ? "Membro atualizado com sucesso!" : "Membro cadastrado na Equipe PDI!",
          "success"
        );
        if (autoSelectCreatedMember && !editingTeamId && json.data.id) {
          setFormTeamIds((prev) => (prev.includes(json.data.id) ? prev : [...prev, json.data.id]));
        }
        setIsTeamModalOpen(false);
        await loadAllData();
      } else {
        showToast("Erro", json.error || "Não foi possível salvar o membro.", "error");
      }
    } catch {
      showToast("Erro", "Falha ao salvar membro da Equipe PDI.", "error");
    } finally {
      setIsSavingTeam(false);
    }
  };

  const handleOpenNewCycle = () => {
    setEditingCycleId(null);
    setCycleFormName("");
    setCycleFormManagementResource(formatCurrencyInputBRL(0));
    setCycleFormNotes("");
    setCycleFormResolutionId("");
    setCycleResolutionSearch("");
    setIsCycleModalOpen(true);
  };

  const handleOpenEditCycle = (cycle: PdiCycle) => {
    setEditingCycleId(cycle.id);
    setCycleFormName(cycle.name || "");
    setCycleFormManagementResource(formatCurrencyInputBRL(cycle.management_resource ?? 0));
    setCycleFormNotes(cycle.notes || "");
    setCycleFormResolutionId(cycle.resolution_id ? String(cycle.resolution_id) : "");
    setCycleResolutionSearch("");
    setIsCycleModalOpen(true);
  };

  const handleSaveCycle = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = cycleFormName.trim();
    if (!trimmedName) {
      showToast("Atenção", "Informe o nome do ciclo.", "warning");
      return;
    }
    const parsedVal = parseCurrencyInputBRL(cycleFormManagementResource);
    if (!Number.isFinite(parsedVal) || parsedVal < 0) {
      showToast("Atenção", "Informe um valor numérico válido para o Recurso de Gerenciamento.", "warning");
      return;
    }

    setIsSavingCycle(true);
    try {
      const url = editingCycleId !== null ? `/api/reg/pdi/cycles/${editingCycleId}` : "/api/reg/pdi/cycles";
      const method = editingCycleId !== null ? "PUT" : "POST";
      const res = await fetch(url, {
        method,
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: trimmedName,
          management_resource: Number(parsedVal.toFixed(2)),
          notes: cycleFormNotes.trim(),
          resolution_id: cycleFormResolutionId ? Number(cycleFormResolutionId) : null,
        }),
      });
      const json = await parseJsonSafe(res);
      if (json.success) {
        showToast(
          "Sucesso",
          editingCycleId !== null
            ? "Ciclo e recurso de gerenciamento atualizados com sucesso!"
            : "Ciclo e recurso de gerenciamento cadastrados com sucesso!",
          "success"
        );
        setIsCycleModalOpen(false);
        await loadAllData();
      } else {
        showToast("Erro", json.error || "Não foi possível salvar o ciclo.", "error");
      }
    } catch {
      showToast("Erro", "Falha ao salvar o recurso de gerenciamento do ciclo.", "error");
    } finally {
      setIsSavingCycle(false);
    }
  };

  const handleAddProgramResolution = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!programResSelectedId) {
      showToast("Atenção", "Selecione uma resolução do módulo de resoluções para vincular ao programa.", "warning");
      return;
    }
    setIsSavingProgramRes(true);
    try {
      const res = await fetch("/api/reg/pdi/program-resolutions", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          resolution_id: Number(programResSelectedId),
          notes: programResNotes.trim(),
        }),
      });
      const json = await parseJsonSafe(res);
      if (json.success) {
        showToast("Sucesso", "Resolução vinculada ao Programa PDI com sucesso!", "success");
        setProgramResSelectedId("");
        setProgramResNotes("");
        setProgramResSearch("");
        setIsAddingProgramResolution(false);
        await loadAllData();
      } else {
        showToast("Erro", json.error || "Não foi possível vincular a resolução ao programa.", "error");
      }
    } catch {
      showToast("Erro", "Falha ao vincular resolução ao Programa PDI.", "error");
    } finally {
      setIsSavingProgramRes(false);
    }
  };

  // Execute confirmed delete
  const executeConfirmedDelete = async () => {
    if (!deleteConfirm) return;
    const { type, id } = deleteConfirm;
    setDeleteConfirm(null);

    try {
      if (type === "project") {
        const res = await fetch(`/api/reg/pdi/projects/${id}`, {
          method: "DELETE",
          credentials: "same-origin",
        });
        const json = await parseJsonSafe(res);
        if (json.success) {
          showToast("Sucesso", "Projeto PDI excluído com sucesso!", "success");
          if (viewingProject?.id === id) setViewingProject(null);
          await loadAllData();
        } else {
          showToast("Erro", json.error || "Erro ao excluir projeto.", "error");
        }
      } else if (type === "team") {
        const res = await fetch(`/api/reg/pdi/team/${id}`, {
          method: "DELETE",
          credentials: "same-origin",
        });
        const json = await parseJsonSafe(res);
        if (json.success) {
          showToast("Sucesso", "Membro excluído da Equipe PDI!", "success");
          setFormTeamIds((prev) => prev.filter((x) => x !== id));
          await loadAllData();
        } else {
          showToast("Erro", json.error || "Erro ao excluir membro.", "error");
        }
      } else if (type === "media") {
        const res = await fetch(`/api/reg/pdi/media/${id}`, {
          method: "DELETE",
          credentials: "same-origin",
        });
        const json = await parseJsonSafe(res);
        if (json.success) {
          setExistingImages((prev) => prev.filter((img) => img.id !== id));
          setOriginalImageCaptions((prev) => {
            const next = { ...prev };
            delete next[id];
            return next;
          });
          setExistingDocuments((prev) => prev.filter((doc) => doc.id !== id));
          showToast("Sucesso", "Arquivo removido com sucesso!", "success");
          await loadAllData();
        } else {
          showToast("Erro", json.error || "Erro ao remover arquivo.", "error");
        }
      } else if (type === "cycle") {
        const res = await fetch(`/api/reg/pdi/cycles/${id}`, {
          method: "DELETE",
          credentials: "same-origin",
        });
        const json = await parseJsonSafe(res);
        if (json.success) {
          showToast("Sucesso", "Ciclo excluído com sucesso!", "success");
          await loadAllData();
        } else {
          showToast("Erro", json.error || "Erro ao excluir ciclo.", "error");
        }
      } else if (type === "program_resolution") {
        const res = await fetch(`/api/reg/pdi/program-resolutions/${id}`, {
          method: "DELETE",
          credentials: "same-origin",
        });
        const json = await parseJsonSafe(res);
        if (json.success) {
          showToast("Sucesso", "Vínculo da resolução com o Programa PDI removido!", "success");
          await loadAllData();
        } else {
          showToast("Erro", json.error || "Erro ao remover vínculo da resolução.", "error");
        }
      }
    } catch {
      showToast("Erro", "Não foi possível concluir a exclusão.", "error");
    }
  };

  // Filtered & sorted projects
  const cycleFilterOptions = useMemo(
    () => ["TODOS", ...Array.from(new Set([...cycles.map((c) => c.name), ...projects.map((p) => p.cycle).filter(Boolean)]))],
    [cycles, projects]
  );

  const partnerFilterOptions = useMemo(
    () => ["TODOS", ...Array.from(new Set([...partners.map((p) => p.name), ...projects.map((p) => p.partner).filter(Boolean)]))],
    [partners, projects]
  );

  const filteredProjects = useMemo(() => {
    const term = searchQuery.toLowerCase().trim();
    return projects.filter((p) => {
      const matchSearch =
        !term ||
        (p.project_name || "").toLowerCase().includes(term) ||
        (p.cycle || "").toLowerCase().includes(term) ||
        (p.partner || "").toLowerCase().includes(term) ||
        (p.justification || "").toLowerCase().includes(term) ||
        (p.objectives || "").toLowerCase().includes(term) ||
        (p.results || "").toLowerCase().includes(term) ||
        (p.horizon || "").toLowerCase().includes(term) ||
        (p.team_members || []).some((m) => m.name.toLowerCase().includes(term));

      const matchCycle = filterCycle === "TODOS" || p.cycle === filterCycle;
      const matchStatus = filterStatus === "TODOS" || p.status === filterStatus;
      const matchPartner = filterPartner === "TODOS" || p.partner === filterPartner;
      return matchSearch && matchCycle && matchStatus && matchPartner;
    });
  }, [projects, searchQuery, filterCycle, filterStatus, filterPartner]);

  const sortedProjects = useMemo(() => {
    const dir = sortConfig.direction === "asc" ? 1 : -1;
    return [...filteredProjects].sort((a, b) => {
      const { key } = sortConfig;
      if (key === "id" || key === "physical_execution" || key === "total_investment") {
        return ((Number(a[key]) || 0) - (Number(b[key]) || 0)) * dir;
      }
      const valA = String(a[key] || "").toLowerCase();
      const valB = String(b[key] || "").toLowerCase();
      if (valA < valB) return -1 * dir;
      if (valA > valB) return 1 * dir;
      return 0;
    });
  }, [filteredProjects, sortConfig]);

  // Filtered team members
  const filteredTeam = useMemo(() => {
    const term = teamSearchQuery.toLowerCase().trim();
    return teamMembers.filter((m) => {
      const matchSearch =
        !term ||
        m.name.toLowerCase().includes(term) ||
        m.role.toLowerCase().includes(term) ||
        (m.curriculum || "").toLowerCase().includes(term);
      const matchRole = filterTeamRole === "TODOS" || m.role === filterTeamRole;
      return matchSearch && matchRole;
    });
  }, [teamMembers, teamSearchQuery, filterTeamRole]);

  // KPI metrics for filtered projects
  const kpiStats = useMemo(() => {
    const total = filteredProjects.length;
    const totalPdi = filteredProjects.reduce((acc, p) => acc + Number(p.pdi_investment || 0), 0);
    const totalPartner = filteredProjects.reduce((acc, p) => acc + Number(p.partner_investment || 0), 0);
    const totalInvest = totalPdi + totalPartner;
    const applicableCycles =
      filterCycle === "TODOS" ? cycles : cycles.filter((c) => c.name === filterCycle);
    const totalManagementResource = applicableCycles.reduce(
      (acc, c) => acc + Number(c.management_resource || 0),
      0
    );
    const avgExec =
      total > 0
        ? filteredProjects.reduce((acc, p) => acc + Number(p.physical_execution || 0), 0) / total
        : 0;
    const activeCount = filteredProjects.filter((p) => p.status === "Em Andamento").length;
    const doneCount = filteredProjects.filter((p) => p.status === "Concluído").length;
    return {
      total,
      totalInvest,
      totalPdi,
      totalPartner,
      totalManagementResource,
      totalPdiWithManagement: totalPdi + totalManagementResource,
      totalGlobalWithManagement: totalPdi + totalPartner + totalManagementResource,
      avgExec,
      activeCount,
      doneCount,
    };
  }, [filteredProjects, cycles, filterCycle]);

  const cycleSummaries = useMemo(() => {
    return cycles.map((cycle) => {
      const linked = projects.filter((p) => p.cycle === cycle.name);
      const projectsPdi = linked.reduce((acc, p) => acc + Number(p.pdi_investment || 0), 0);
      const projectsPartner = linked.reduce((acc, p) => acc + Number(p.partner_investment || 0), 0);
      const management = Number(cycle.management_resource || 0);
      return {
        ...cycle,
        projectCount: linked.length,
        projectsPdi,
        projectsPartner,
        totalPdiCycle: projectsPdi + management,
        totalGlobalCycle: projectsPdi + management + projectsPartner,
      };
    });
  }, [cycles, projects]);

  const filteredCycleResolutions = useMemo(() => {
    const term = cycleResolutionSearch.trim().toLowerCase();
    const selectedId = cycleFormResolutionId ? Number(cycleFormResolutionId) : null;
    if (!term) return resolutions;
    return resolutions.filter((res) => {
      if (selectedId !== null && res.id === selectedId) return true;
      const numYear = `${res.numero ?? ""}/${res.ano ?? ""}`.toLowerCase();
      const title = formatPdiResolutionTitle(res).toLowerCase();
      return (
        title.includes(term) ||
        numYear.includes(term) ||
        String(res.numero ?? "").includes(term) ||
        String(res.ano ?? "").includes(term) ||
        (res.ementa || "").toLowerCase().includes(term) ||
        (res.situacao || "").toLowerCase().includes(term)
      );
    });
  }, [resolutions, cycleResolutionSearch, cycleFormResolutionId]);

  const selectedCycleResolution = useMemo(() => {
    if (!cycleFormResolutionId) return null;
    const idNum = Number(cycleFormResolutionId);
    const fromCatalog = resolutions.find((r) => r.id === idNum);
    if (fromCatalog) return fromCatalog;
    const fromCycles = cycles.find((c) => c.resolution?.id === idNum)?.resolution;
    return fromCycles || null;
  }, [cycleFormResolutionId, resolutions, cycles]);

  const linkedProgramResolutionIds = useMemo(
    () => new Set(programResolutions.map((item) => item.resolution_id)),
    [programResolutions]
  );

  const availableProgramResolutions = useMemo(() => {
    const term = programResSearch.trim().toLowerCase();
    const selectedId = programResSelectedId ? Number(programResSelectedId) : null;
    return resolutions.filter((res) => {
      if (linkedProgramResolutionIds.has(res.id)) return false;
      if (!term) return true;
      if (selectedId !== null && res.id === selectedId) return true;
      const numYear = `${res.numero ?? ""}/${res.ano ?? ""}`.toLowerCase();
      const title = formatPdiResolutionTitle(res).toLowerCase();
      return (
        title.includes(term) ||
        numYear.includes(term) ||
        String(res.numero ?? "").includes(term) ||
        String(res.ano ?? "").includes(term) ||
        (res.ementa || "").toLowerCase().includes(term) ||
        (res.situacao || "").toLowerCase().includes(term)
      );
    });
  }, [resolutions, linkedProgramResolutionIds, programResSearch, programResSelectedId]);

  const selectedProgramResolutionPreview = useMemo(() => {
    if (!programResSelectedId) return null;
    return resolutions.find((r) => r.id === Number(programResSelectedId)) || null;
  }, [programResSelectedId, resolutions]);

  const handleSort = (key: typeof sortConfig.key) => {
    setSortConfig((prev) =>
      prev.key === key
        ? { key, direction: prev.direction === "asc" ? "desc" : "asc" }
        : { key, direction: "asc" }
    );
  };

  const getSortIcon = (key: typeof sortConfig.key) => {
    if (sortConfig.key !== key) return <ArrowUpDown size={12} className="text-slate-300 ml-1" />;
    return sortConfig.direction === "asc" ? (
      <ArrowUp size={12} className="text-indigo-600 ml-1" />
    ) : (
      <ArrowDown size={12} className="text-indigo-600 ml-1" />
    );
  };

  // Export filtered projects to Excel
  const handleExportExcel = () => {
    if (sortedProjects.length === 0) {
      showToast("Aviso", "Não há projetos PDI filtrados para exportar.", "warning");
      return;
    }
    const rows = sortedProjects.map((p) => ({
      Ciclo: p.cycle || "",
      Projeto: p.project_name || "",
      Situação: p.status || "",
      Parceiro: p.partner || "",
      "Ano Início": p.start_year ?? "",
      "Ano Fim": p.end_year ?? "",
      "Duração (anos)": p.duration_years ?? 0,
      Horizonte: p.horizon || "",
      "Execução Física (%)": Number(p.physical_execution || 0),
      "Investimento PDI (R$)": Number(p.pdi_investment || 0),
      "Investimento Parceiro (R$)": Number(p.partner_investment || 0),
      "Investimento Total (R$)": Number(p.total_investment || 0),
      "Equipe do Projeto": (p.team_members || []).map((m) => `${m.name} (${m.role})`).join("; "),
      Justificativa: p.justification || "",
      Objetivos: p.objectives || "",
      Resultados: p.results || "",
    }));

    const ws = XLSX.utils.json_to_sheet(rows);
    ws["!cols"] = [
      { wch: 14 },
      { wch: 42 },
      { wch: 18 },
      { wch: 22 },
      { wch: 12 },
      { wch: 12 },
      { wch: 16 },
      { wch: 14 },
      { wch: 18 },
      { wch: 22 },
      { wch: 24 },
      { wch: 22 },
      { wch: 40 },
      { wch: 50 },
      { wch: 50 },
      { wch: 50 },
    ];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "PDI Adasa-Caesb");
    const todayStr = new Date().toISOString().split("T")[0];
    XLSX.writeFile(wb, `pdi_adasa_caesb_${todayStr}.xlsx`);
    showToast("Sucesso", `${sortedProjects.length} projeto(s) exportado(s) para Excel!`, "success");
  };

  const toggleProjectDesc = (id: number) => {
    setExpandedDescriptions((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const toggleCurriculum = (id: number) => {
    setExpandedCurriculums((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const toggleTeamSelection = (memberId: number) => {
    setFormTeamIds((prev) =>
      prev.includes(memberId) ? prev.filter((id) => id !== memberId) : [...prev, memberId]
    );
  };

  return (
    <div className="w-full bg-white rounded-3xl p-8 shadow-sm border border-slate-200 text-left flex flex-col relative min-h-[80vh]">
      {/* Header matching Gerenciar Resoluções */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-6 pb-6 border-b border-slate-100">
        <div>
          <h3 className="text-2xl font-black text-slate-800 tracking-tight flex items-center gap-2.5">
            <FlaskConical className="text-adasa-mid" size={28} />
            Gerenciar PDI Adasa/Caesb
          </h3>
          <p className="text-sm text-slate-500 font-medium mt-1">
            Cadastro e gestão de projetos especiais do Programa de Pesquisa, Desenvolvimento e Inovação (PDI) Adasa/Caesb e sua Equipe Técnica.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {activeSubView === "projects" ? (
            <>
              <button
                onClick={handleExportExcel}
                disabled={sortedProjects.length === 0}
                title="Exportar projetos PDI filtrados para planilha Excel (.xlsx)"
                className="flex items-center gap-2 border-2 border-emerald-200 bg-emerald-50/70 hover:bg-emerald-100/80 hover:border-emerald-300 text-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed px-5 py-3 rounded-xl text-xs font-black uppercase tracking-wider transition-all cursor-pointer"
              >
                <Download size={16} /> Exportar Excel
              </button>
              <button
                onClick={() => setActiveSubView("cycles")}
                className="flex items-center gap-2 border-2 border-slate-200 hover:border-indigo-300 hover:bg-indigo-50/60 text-slate-700 hover:text-indigo-700 px-5 py-3 rounded-xl text-xs font-black uppercase tracking-wider transition-all cursor-pointer"
              >
                <DollarSign size={16} /> Recurso de Gerenciamento
              </button>
              <button
                onClick={handleOpenNewProject}
                className="flex items-center gap-2 bg-adasa-mid hover:bg-adasa-hover text-white px-5 py-3 rounded-xl text-xs font-black uppercase tracking-wider transition-all shadow-md shadow-adasa-dark/20 cursor-pointer"
              >
                <Plus size={16} /> Novo Projeto PDI
              </button>
            </>
          ) : activeSubView === "cycles" ? (
            <>
              <button
                onClick={() => setActiveSubView("projects")}
                className="flex items-center gap-2 border-2 border-slate-200 hover:border-slate-300 hover:bg-slate-50 text-slate-700 px-5 py-3 rounded-xl text-xs font-black uppercase tracking-wider transition-all cursor-pointer"
              >
                <FlaskConical size={16} /> Projetos PDI ({projects.length})
              </button>
              <button
                onClick={handleOpenNewCycle}
                className="flex items-center gap-2 bg-adasa-mid hover:bg-adasa-hover text-white px-5 py-3 rounded-xl text-xs font-black uppercase tracking-wider transition-all shadow-md shadow-adasa-dark/20 cursor-pointer"
              >
                <Plus size={16} /> Novo Ciclo / Recurso
              </button>
            </>
          ) : (
            <>
              <button
                onClick={() => setActiveSubView("projects")}
                className="flex items-center gap-2 border-2 border-slate-200 hover:border-slate-300 hover:bg-slate-50 text-slate-700 px-5 py-3 rounded-xl text-xs font-black uppercase tracking-wider transition-all cursor-pointer"
              >
                <FlaskConical size={16} /> Projetos PDI ({projects.length})
              </button>
              <button
                onClick={() => handleOpenNewTeamMember(false)}
                className="flex items-center gap-2 bg-adasa-mid hover:bg-adasa-hover text-white px-5 py-3 rounded-xl text-xs font-black uppercase tracking-wider transition-all shadow-md shadow-adasa-dark/20 cursor-pointer"
              >
                <UserPlus size={16} /> Novo Membro PDI
              </button>
            </>
          )}
        </div>
      </div>

      {/* Sub-view Tabs */}
      <div className="flex items-center gap-2 flex-wrap mb-6">
        <button
          onClick={() => setActiveSubView("projects")}
          className={`px-4 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider flex items-center gap-2 transition-all cursor-pointer ${
            activeSubView === "projects"
              ? "bg-adasa-dark text-white shadow-sm"
              : "bg-slate-100 text-slate-600 hover:bg-slate-200/80"
          }`}
        >
          <FlaskConical size={15} />
          Projetos PDI Adasa/Caesb
          <span
            className={`px-2 py-0.5 rounded-lg text-[10px] ${
              activeSubView === "projects" ? "bg-white/20 text-white" : "bg-white text-slate-700"
            }`}
          >
            {projects.length}
          </span>
        </button>

        <button
          onClick={() => setActiveSubView("cycles")}
          className={`px-4 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider flex items-center gap-2 transition-all cursor-pointer ${
            activeSubView === "cycles"
              ? "bg-adasa-dark text-white shadow-sm"
              : "bg-slate-100 text-slate-600 hover:bg-slate-200/80"
          }`}
        >
          <DollarSign size={15} />
          Ciclos e Recurso de Gerenciamento
          <span
            className={`px-2 py-0.5 rounded-lg text-[10px] ${
              activeSubView === "cycles" ? "bg-white/20 text-white" : "bg-white text-slate-700"
            }`}
          >
            {cycles.length}
          </span>
        </button>

        <button
          onClick={() => setActiveSubView("team")}
          className={`px-4 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider flex items-center gap-2 transition-all cursor-pointer ${
            activeSubView === "team"
              ? "bg-adasa-dark text-white shadow-sm"
              : "bg-slate-100 text-slate-600 hover:bg-slate-200/80"
          }`}
        >
          <Users size={15} />
          Cadastro de Equipe PDI
          <span
            className={`px-2 py-0.5 rounded-lg text-[10px] ${
              activeSubView === "team" ? "bg-white/20 text-white" : "bg-white text-slate-700"
            }`}
          >
            {teamMembers.length}
          </span>
        </button>
      </div>

      {activeSubView === "projects" ? (
        <>
          {/* Compact KPI Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
            <div className="bg-slate-50/80 border border-slate-200/80 rounded-2xl p-4">
              <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">
                Projetos Listados
              </span>
              <div className="text-2xl font-black text-slate-800 mt-1 tabular-nums">{kpiStats.total}</div>
              <p className="text-[11px] text-slate-500 font-semibold mt-0.5">
                {kpiStats.activeCount} em andamento • {kpiStats.doneCount} concluído(s)
              </p>
            </div>
            <div className="bg-slate-50/80 border border-slate-200/80 rounded-2xl p-4">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">
                  Recursos PDI Tarifa
                </span>
                <button
                  onClick={() => setActiveSubView("cycles")}
                  className="text-[10px] text-indigo-600 hover:text-indigo-800 font-bold cursor-pointer whitespace-nowrap"
                >
                  Ciclos →
                </button>
              </div>
              <div
                className="text-xl font-black text-slate-800 mt-1 truncate tabular-nums"
                title={formatCurrencyBRL(kpiStats.totalPdiWithManagement)}
              >
                {formatCurrencyBRL(kpiStats.totalPdiWithManagement)}
              </div>
              <p className="text-[11px] text-slate-500 font-semibold mt-1 leading-snug tabular-nums">
                Projetos: {formatCurrencyBRL(kpiStats.totalPdi)} · Gerenciamento:{" "}
                {formatCurrencyBRL(kpiStats.totalManagementResource)}
              </p>
            </div>
            <div className="bg-indigo-50/50 border border-indigo-200/70 rounded-2xl p-4">
              <span className="text-[10px] font-black uppercase tracking-widest text-indigo-500">
                Investimento Total
              </span>
              <div
                className="text-xl font-black text-indigo-900 mt-1 truncate tabular-nums"
                title={formatCurrencyBRL(kpiStats.totalGlobalWithManagement)}
              >
                {formatCurrencyBRL(kpiStats.totalGlobalWithManagement)}
              </div>
              <p className="text-[11px] text-indigo-600/80 font-semibold mt-1 leading-snug tabular-nums">
                PDI: {formatCurrencyBRL(kpiStats.totalPdi)} · Gerenc.:{" "}
                {formatCurrencyBRL(kpiStats.totalManagementResource)} · Parceiros:{" "}
                {formatCurrencyBRL(kpiStats.totalPartner)}
              </p>
            </div>
            <div className="bg-emerald-50/50 border border-emerald-200/70 rounded-2xl p-4">
              <span className="text-[10px] font-black uppercase tracking-widest text-emerald-600">
                Execução Física Média
              </span>
              <div className="text-2xl font-black text-emerald-800 mt-1 tabular-nums">
                {kpiStats.avgExec.toFixed(1)}%
              </div>
              <div className="w-full h-1.5 bg-emerald-100 rounded-full mt-2 overflow-hidden">
                <div
                  className="h-full bg-emerald-500 rounded-full transition-all"
                  style={{ width: `${Math.min(100, kpiStats.avgExec)}%` }}
                />
              </div>
            </div>
          </div>

          {/* Filters Bar */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6 bg-slate-50 border border-slate-200/80 rounded-2xl p-4">
            <div>
              <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1.5">
                Pesquisar
              </label>
              <div className="relative">
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Projeto, objetivo, parceiro, equipe..."
                  className="w-full bg-white border border-slate-200 text-slate-700 placeholder:text-slate-400 text-xs font-semibold rounded-xl pl-9 pr-4 py-2.5 outline-none focus:border-indigo-500 transition-all"
                />
                <Search className="absolute left-3 top-2.5 text-slate-400" size={16} />
              </div>
            </div>

            <div>
              <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1.5">
                Ciclo
              </label>
              <select
                value={filterCycle}
                onChange={(e) => setFilterCycle(e.target.value)}
                className="w-full bg-white border border-slate-200 text-slate-700 text-xs font-semibold rounded-xl px-3 py-2.5 outline-none focus:border-indigo-500 transition-all cursor-pointer"
              >
                {cycleFilterOptions.map((c) => (
                  <option key={c} value={c}>
                    {c === "TODOS" ? "Todos os Ciclos" : c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1.5">
                Situação
              </label>
              <select
                value={filterStatus}
                onChange={(e) => setFilterStatus(e.target.value)}
                className="w-full bg-white border border-slate-200 text-slate-700 text-xs font-semibold rounded-xl px-3 py-2.5 outline-none focus:border-indigo-500 transition-all cursor-pointer"
              >
                <option value="TODOS">Todas as Situações</option>
                {STATUS_OPTIONS.map((sit) => (
                  <option key={sit} value={sit}>
                    {sit}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1.5">
                Parceiro
              </label>
              <select
                value={filterPartner}
                onChange={(e) => setFilterPartner(e.target.value)}
                className="w-full bg-white border border-slate-200 text-slate-700 text-xs font-semibold rounded-xl px-3 py-2.5 outline-none focus:border-indigo-500 transition-all cursor-pointer"
              >
                {partnerFilterOptions.map((par) => (
                  <option key={par} value={par}>
                    {par === "TODOS" ? "Todos os Parceiros" : par}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Projects Table */}
          {isLoading ? (
            <div className="flex-1 flex flex-col items-center justify-center py-20 bg-slate-50/50 border border-slate-200/60 rounded-3xl">
              <div className="w-10 h-10 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin mb-4" />
              <h4 className="text-sm font-black text-slate-700 uppercase tracking-wider">
                Carregando Projetos PDI...
              </h4>
              <p className="text-xs text-slate-400 mt-1">Consultando base de dados Neon.</p>
            </div>
          ) : (
            <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden flex flex-col flex-1">
              <div className="overflow-x-auto min-h-[380px]">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-[11px] text-slate-500 uppercase tracking-widest font-black">
                      <th
                        className="px-4 py-4 w-20 cursor-pointer hover:bg-slate-100 transition-colors whitespace-nowrap"
                        onClick={() => handleSort("id")}
                      >
                        <div className="flex items-center">ID {getSortIcon("id")}</div>
                      </th>
                      <th
                        className="px-5 py-4 cursor-pointer hover:bg-slate-100 transition-colors min-w-[280px]"
                        onClick={() => handleSort("project_name")}
                      >
                        <div className="flex items-center">Projeto / Ciclo / Parceiro {getSortIcon("project_name")}</div>
                      </th>
                      <th
                        className="px-4 py-4 w-32 cursor-pointer hover:bg-slate-100 transition-colors"
                        onClick={() => handleSort("horizon")}
                      >
                        <div className="flex items-center">Horizonte {getSortIcon("horizon")}</div>
                      </th>
                      <th
                        className="px-4 py-4 w-36 cursor-pointer hover:bg-slate-100 transition-colors"
                        onClick={() => handleSort("physical_execution")}
                      >
                        <div className="flex items-center">Execução {getSortIcon("physical_execution")}</div>
                      </th>
                      <th
                        className="px-4 py-4 w-44 cursor-pointer hover:bg-slate-100 transition-colors"
                        onClick={() => handleSort("total_investment")}
                      >
                        <div className="flex items-center">Investimentos {getSortIcon("total_investment")}</div>
                      </th>
                      <th
                        className="px-4 py-4 w-36 text-center cursor-pointer hover:bg-slate-100 transition-colors"
                        onClick={() => handleSort("status")}
                      >
                        <div className="flex items-center justify-center">Situação {getSortIcon("status")}</div>
                      </th>
                      <th className="px-4 py-4 w-40">Equipe / Anexos</th>
                      <th className="px-5 py-4 w-28 text-right">Ações</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {sortedProjects.map((proj) => {
                      const isExpanded = expandedDescriptions.includes(proj.id);
                      const coverImg = proj.images?.[0];
                      const summaryText = proj.objectives || proj.justification || proj.results || "";
                      return (
                        <tr key={proj.id} className="hover:bg-slate-50/50 transition-colors group align-top">
                          <td className="px-4 py-4 whitespace-nowrap">
                            <span className="inline-flex items-center justify-center px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 text-xs font-black tabular-nums">
                              #{proj.id}
                            </span>
                          </td>
                          <td className="px-5 py-4">
                            <div className="flex items-start gap-3">
                              {coverImg ? (
                                <button
                                  type="button"
                                  onClick={() => setLightboxImage(coverImg)}
                                  className="w-14 h-14 rounded-xl border border-slate-200 overflow-hidden shrink-0 bg-slate-100 cursor-pointer hover:opacity-90 transition"
                                  title="Visualizar imagem"
                                >
                                  <img
                                    src={coverImg.url}
                                    alt={proj.project_name}
                                    className="w-full h-full object-cover"
                                  />
                                </button>
                              ) : (
                                <div className="w-14 h-14 rounded-xl border border-slate-200 bg-indigo-50/70 text-indigo-500 flex items-center justify-center shrink-0">
                                  <FlaskConical size={22} />
                                </div>
                              )}
                              <div className="min-w-0 flex-1">
                                <div className="flex flex-wrap items-center gap-1.5 mb-1">
                                  <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-700 border border-indigo-100">
                                    {proj.cycle}
                                  </span>
                                  {proj.partner && (
                                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-slate-100 text-slate-600">
                                      {proj.partner}
                                    </span>
                                  )}
                                </div>
                                <button
                                  type="button"
                                  onClick={() => setViewingProject(proj)}
                                  className="text-sm font-bold text-slate-800 hover:text-indigo-700 text-left leading-snug transition-colors cursor-pointer"
                                >
                                  {proj.project_name}
                                </button>
                                {summaryText && (
                                  <div className="mt-1">
                                    <p className={`text-xs text-slate-500 leading-relaxed ${isExpanded ? "" : "line-clamp-2"}`}>
                                      {summaryText}
                                    </p>
                                    {summaryText.length > 130 && (
                                      <button
                                        type="button"
                                        onClick={() => toggleProjectDesc(proj.id)}
                                        className="text-[10px] text-indigo-600 hover:text-indigo-800 font-bold mt-0.5 flex items-center gap-0.5 cursor-pointer"
                                      >
                                        {isExpanded ? (
                                          <>Recolher <ChevronUp size={12} /></>
                                        ) : (
                                          <>Mostrar mais <ChevronDown size={12} /></>
                                        )}
                                      </button>
                                    )}
                                  </div>
                                )}
                              </div>
                            </div>
                          </td>

                          <td className="px-4 py-4">
                            <div className="text-xs font-black text-slate-800">{proj.horizon || "--"}</div>
                            <div className="text-[11px] font-semibold text-slate-400 mt-0.5">
                              {proj.start_year && proj.end_year
                                ? `${proj.duration_years} ${proj.duration_years === 1 ? "ano" : "anos"}`
                                : "Duração n/d"}
                            </div>
                          </td>

                          <td className="px-4 py-4">
                            <div className="flex items-center justify-between text-xs font-black text-slate-700 mb-1">
                              <span>{Number(proj.physical_execution || 0).toFixed(1)}%</span>
                            </div>
                            <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                              <div
                                className={`h-full rounded-full transition-all ${
                                  proj.physical_execution >= 100
                                    ? "bg-emerald-500"
                                    : proj.physical_execution >= 50
                                    ? "bg-blue-500"
                                    : "bg-indigo-500"
                                }`}
                                style={{ width: `${Math.min(100, Math.max(0, Number(proj.physical_execution || 0)))}%` }}
                              />
                            </div>
                          </td>

                          <td className="px-4 py-4">
                            <div className="text-xs font-black text-slate-800">
                              {formatCurrencyBRL(proj.total_investment)}
                            </div>
                            <div className="text-[10px] text-slate-500 font-medium mt-0.5">
                              PDI: {formatCurrencyBRL(proj.pdi_investment)}
                            </div>
                            <div className="text-[10px] text-slate-400 font-medium">
                              Parceiro: {formatCurrencyBRL(proj.partner_investment)}
                            </div>
                          </td>

                          <td className="px-4 py-4 text-center align-middle">
                            <span
                              className={`inline-flex px-2.5 py-1 text-[10px] font-black uppercase tracking-wider rounded-full whitespace-nowrap ${getStatusBadgeClasses(
                                proj.status
                              )}`}
                            >
                              {proj.status}
                            </span>
                          </td>

                          <td className="px-4 py-4">
                            <div className="space-y-1.5">
                              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-600">
                                <Users size={13} className="text-indigo-500 shrink-0" />
                                <span className="truncate">
                                  {proj.team_members?.length
                                    ? `${proj.team_members.length} ${proj.team_members.length === 1 ? "membro" : "membros"}`
                                    : "Sem equipe"}
                                </span>
                              </div>
                              <div className="flex items-center gap-2 text-[11px] text-slate-500">
                                <span className="inline-flex items-center gap-1 bg-slate-100 px-2 py-0.5 rounded-md font-semibold">
                                  <ImageIcon size={11} className="text-slate-500" />
                                  {proj.images?.length || 0}
                                </span>
                                <span
                                  className="inline-flex items-center gap-1 bg-slate-100 px-2 py-0.5 rounded-md font-semibold"
                                  title={
                                    proj.cycle_resolution
                                      ? `Inclui ${formatPdiResolutionTitle(proj.cycle_resolution)} (aprovação do ciclo)`
                                      : undefined
                                  }
                                >
                                  <Paperclip size={11} className="text-slate-500" />
                                  {(proj.documents?.length || 0) + (proj.cycle_resolution ? 1 : 0)}
                                </span>
                              </div>
                            </div>
                          </td>

                          <td className="px-5 py-4 text-right align-middle">
                            <div className="flex gap-1 justify-end">
                              <button
                                onClick={() => setViewingProject(proj)}
                                className="p-1.5 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition cursor-pointer"
                                title="Visualizar Detalhes"
                              >
                                <Eye size={15} />
                              </button>
                              <button
                                onClick={() => handleOpenEditProject(proj)}
                                className="p-1.5 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition cursor-pointer"
                                title="Editar Projeto"
                              >
                                <Edit2 size={15} />
                              </button>
                              <button
                                onClick={() =>
                                  setDeleteConfirm({
                                    type: "project",
                                    id: proj.id,
                                    label: proj.project_name,
                                  })
                                }
                                className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition cursor-pointer"
                                title="Excluir Projeto"
                              >
                                <Trash2 size={15} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}

                    {sortedProjects.length === 0 && (
                      <tr>
                        <td colSpan={8} className="px-5 py-16 text-center">
                          <FlaskConical size={36} className="mx-auto text-slate-300 mb-3" />
                          <p className="text-slate-500 text-sm font-bold">
                            Nenhum projeto PDI encontrado com os filtros atuais.
                          </p>
                          <p className="text-xs text-slate-400 mt-1">
                            Clique em &ldquo;Novo Projeto PDI&rdquo; para cadastrar o primeiro projeto.
                          </p>
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      ) : activeSubView === "team" ? (
        /* EQUIPE PDI VIEW */
        <>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6 bg-slate-50 border border-slate-200/80 rounded-2xl p-4">
            <div className="md:col-span-2">
              <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1.5">
                Pesquisar Membro
              </label>
              <div className="relative">
                <input
                  type="text"
                  value={teamSearchQuery}
                  onChange={(e) => setTeamSearchQuery(e.target.value)}
                  placeholder="Nome, cargo ou palavras-chave do currículo..."
                  className="w-full bg-white border border-slate-200 text-slate-700 placeholder:text-slate-400 text-xs font-semibold rounded-xl pl-9 pr-4 py-2.5 outline-none focus:border-indigo-500 transition-all"
                />
                <Search className="absolute left-3 top-2.5 text-slate-400" size={16} />
              </div>
            </div>

            <div>
              <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1.5">
                Cargo
              </label>
              <select
                value={filterTeamRole}
                onChange={(e) => setFilterTeamRole(e.target.value)}
                className="w-full bg-white border border-slate-200 text-slate-700 text-xs font-semibold rounded-xl px-3 py-2.5 outline-none focus:border-indigo-500 transition-all cursor-pointer"
              >
                <option value="TODOS">Todos os Cargos</option>
                {TEAM_ROLE_OPTIONS.map((role) => (
                  <option key={role} value={role}>
                    {role}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden flex flex-col flex-1">
            <div className="overflow-x-auto min-h-[380px]">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-[11px] text-slate-500 uppercase tracking-widest font-black">
                    <th className="px-5 py-4 w-64">Nome</th>
                    <th className="px-5 py-4 w-52">Cargo</th>
                    <th className="px-5 py-4">Currículo</th>
                    <th className="px-4 py-4 w-28 text-center">Projetos</th>
                    <th className="px-5 py-4 w-28 text-right">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {filteredTeam.map((member) => {
                    const isExp = expandedCurriculums.includes(member.id);
                    return (
                      <tr key={member.id} className="hover:bg-slate-50/50 transition-colors align-top">
                        <td className="px-5 py-4">
                          <div className="flex items-center gap-3">
                            <div className="w-9 h-9 rounded-xl bg-adasa-dark/10 text-adasa-dark font-black text-xs flex items-center justify-center shrink-0">
                              {member.name
                                .split(" ")
                                .map((n) => n[0])
                                .join("")
                                .slice(0, 2)
                                .toUpperCase()}
                            </div>
                            <span className="font-bold text-slate-800">{member.name}</span>
                          </div>
                        </td>
                        <td className="px-5 py-4">
                          <span
                            className={`inline-flex px-2.5 py-1 text-[10px] font-black uppercase tracking-wider rounded-full ${getRoleBadgeClasses(
                              member.role
                            )}`}
                          >
                            {member.role}
                          </span>
                        </td>
                        <td className="px-5 py-4 text-xs text-slate-600 leading-relaxed">
                          {member.curriculum ? (
                            <div>
                              <p className={`whitespace-pre-line ${isExp ? "" : "line-clamp-3"}`}>
                                {member.curriculum}
                              </p>
                              {member.curriculum.length > 160 && (
                                <button
                                  type="button"
                                  onClick={() => toggleCurriculum(member.id)}
                                  className="text-[10px] text-indigo-600 hover:text-indigo-800 font-bold mt-1 flex items-center gap-0.5 cursor-pointer"
                                >
                                  {isExp ? (
                                    <>Recolher <ChevronUp size={12} /></>
                                  ) : (
                                    <>Mostrar mais <ChevronDown size={12} /></>
                                  )}
                                </button>
                              )}
                            </div>
                          ) : (
                            <span className="text-slate-400 italic">Currículo não informado</span>
                          )}
                        </td>
                        <td className="px-4 py-4 text-center align-middle">
                          <span className="inline-flex px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 text-xs font-black">
                            {member.project_count ?? 0}
                          </span>
                        </td>
                        <td className="px-5 py-4 text-right align-middle">
                          <div className="flex gap-1 justify-end">
                            <button
                              onClick={() => handleOpenEditTeamMember(member)}
                              className="p-1.5 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition cursor-pointer"
                              title="Editar Membro"
                            >
                              <Edit2 size={15} />
                            </button>
                            <button
                              onClick={() =>
                                setDeleteConfirm({
                                  type: "team",
                                  id: member.id,
                                  label: member.name,
                                })
                              }
                              className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition cursor-pointer"
                              title="Excluir Membro"
                            >
                              <Trash2 size={15} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}

                  {filteredTeam.length === 0 && (
                    <tr>
                      <td colSpan={5} className="px-5 py-16 text-center">
                        <Users size={36} className="mx-auto text-slate-300 mb-3" />
                        <p className="text-slate-500 text-sm font-bold">
                          Nenhum membro da Equipe PDI cadastrado.
                        </p>
                        <p className="text-xs text-slate-400 mt-1">
                          Clique em &ldquo;Novo Membro PDI&rdquo; para cadastrar os responsáveis pelos projetos.
                        </p>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      ) : null}

      {activeSubView === "cycles" && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            <div className="bg-slate-50/80 border border-slate-200/80 rounded-2xl p-4">
              <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">
                Ciclos Cadastrados
              </span>
              <div className="text-2xl font-black text-slate-800 mt-1 tabular-nums">{cycles.length}</div>
              <p className="text-[11px] text-slate-500 font-semibold mt-0.5">
                Ciclos regulatórios do Programa PDI
              </p>
            </div>
            <div className="bg-slate-50/80 border border-slate-200/80 rounded-2xl p-4">
              <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">
                Investimentos Projetos PDI
              </span>
              <div className="text-xl font-black text-slate-800 mt-1 tabular-nums">
                {formatCurrencyBRL(
                  cycleSummaries.reduce((acc, c) => acc + c.projectsPdi, 0)
                )}
              </div>
              <p className="text-[11px] text-slate-500 font-semibold mt-0.5">
                Soma das fichas individuais
              </p>
            </div>
            <div className="bg-indigo-50/50 border border-indigo-200/70 rounded-2xl p-4">
              <span className="text-[10px] font-black uppercase tracking-widest text-indigo-500">
                Recursos Gerenciamento
              </span>
              <div className="text-xl font-black text-indigo-900 mt-1 tabular-nums">
                {formatCurrencyBRL(
                  cycleSummaries.reduce((acc, c) => acc + Number(c.management_resource || 0), 0)
                )}
              </div>
              <p className="text-[11px] text-indigo-600/80 font-semibold mt-0.5">
                Associado diretamente aos ciclos
              </p>
            </div>
            <div className="bg-sky-50/60 border border-sky-200/80 rounded-2xl p-4">
              <span className="text-[10px] font-black uppercase tracking-widest text-sky-600">
                Investimentos Parceiros
              </span>
              <div className="text-xl font-black text-sky-900 mt-1 tabular-nums">
                {formatCurrencyBRL(
                  cycleSummaries.reduce((acc, c) => acc + c.projectsPartner, 0)
                )}
              </div>
              <p className="text-[11px] text-sky-700/80 font-semibold mt-0.5">
                Soma dos recursos dos parceiros
              </p>
            </div>
            <div className="bg-emerald-50/50 border border-emerald-200/70 rounded-2xl p-4">
              <span className="text-[10px] font-black uppercase tracking-widest text-emerald-600">
                Investimento Total
              </span>
              <div className="text-xl font-black text-emerald-800 mt-1 tabular-nums">
                {formatCurrencyBRL(
                  cycleSummaries.reduce((acc, c) => acc + c.totalGlobalCycle, 0)
                )}
              </div>
              <p className="text-[11px] text-emerald-700/80 font-semibold mt-0.5">
                Projetos PDI + Gerenc. + Parceiros
              </p>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50/80 border-b border-slate-200 text-[10px] font-black uppercase tracking-widest text-slate-400">
                    <th className="px-5 py-3.5">Ciclo</th>
                    <th className="px-4 py-3.5">Resolução de Aprovação</th>
                    <th className="px-4 py-3.5 text-center">Projetos</th>
                    <th className="px-4 py-3.5 text-right">PDI Projetos (R$)</th>
                    <th className="px-4 py-3.5 text-right">Recurso de Gerenciamento (R$)</th>
                    <th className="px-4 py-3.5 text-right">Investimentos Parceiros (R$)</th>
                    <th className="px-4 py-3.5 text-right">Investimento Total (R$)</th>
                    <th className="px-4 py-3.5">Observações</th>
                    <th className="px-5 py-3.5 text-right">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {cycleSummaries.map((cycle) => (
                    <tr key={cycle.id} className="hover:bg-slate-50/60 transition-colors">
                      <td className="px-5 py-4 font-bold text-slate-800 whitespace-nowrap">
                        {cycle.name}
                      </td>
                      <td className="px-4 py-4">
                        {cycle.resolution ? (
                          <div className="flex flex-col gap-0.5 max-w-[240px]">
                            {isSafeExternalUrl(cycle.resolution.link) ? (
                              <a
                                href={cycle.resolution.link}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1.5 font-bold text-adasa-dark hover:text-indigo-700 hover:underline whitespace-nowrap"
                                title={cycle.resolution.ementa || formatPdiResolutionTitle(cycle.resolution)}
                              >
                                <FileText size={13} className="shrink-0" />
                                <span>{formatPdiResolutionTitle(cycle.resolution)}</span>
                                <ExternalLink size={11} className="shrink-0 opacity-75" />
                              </a>
                            ) : (
                              <span
                                className="inline-flex items-center gap-1.5 font-bold text-slate-700 whitespace-nowrap"
                                title={cycle.resolution.ementa || formatPdiResolutionTitle(cycle.resolution)}
                              >
                                <FileText size={13} className="text-adasa-dark shrink-0" />
                                <span>{formatPdiResolutionTitle(cycle.resolution)}</span>
                              </span>
                            )}
                            {cycle.resolution.ementa && (
                              <span className="text-[11px] text-slate-500 line-clamp-1">
                                {cycle.resolution.ementa}
                              </span>
                            )}
                          </div>
                        ) : (
                          <span className="text-[11px] text-slate-400 italic">Não vinculada</span>
                        )}
                      </td>
                      <td className="px-4 py-4 text-center tabular-nums font-bold text-slate-600">
                        {cycle.projectCount}
                      </td>
                      <td className="px-4 py-4 text-right tabular-nums font-semibold text-slate-700 whitespace-nowrap">
                        {formatCurrencyBRL(cycle.projectsPdi)}
                      </td>
                      <td className="px-4 py-4 text-right tabular-nums font-black text-adasa-dark whitespace-nowrap">
                        {formatCurrencyBRL(cycle.management_resource)}
                      </td>
                      <td className="px-4 py-4 text-right tabular-nums font-bold text-sky-700 whitespace-nowrap">
                        {formatCurrencyBRL(cycle.projectsPartner)}
                      </td>
                      <td className="px-4 py-4 text-right tabular-nums font-black text-emerald-700 whitespace-nowrap">
                        {formatCurrencyBRL(cycle.totalGlobalCycle)}
                      </td>
                      <td className="px-4 py-4 text-slate-500 max-w-xs">
                        <p className="line-clamp-2">{cycle.notes || "—"}</p>
                      </td>
                      <td className="px-5 py-4 text-right whitespace-nowrap">
                        <div className="flex gap-1 justify-end">
                          <button
                            onClick={() => handleOpenEditCycle(cycle)}
                            className="p-1.5 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition cursor-pointer"
                            title="Editar Ciclo, Resolução e Recurso de Gerenciamento"
                          >
                            <Edit2 size={15} />
                          </button>
                          <button
                            onClick={() =>
                              setDeleteConfirm({
                                type: "cycle",
                                id: cycle.id,
                                label: cycle.name,
                              })
                            }
                            disabled={cycle.projectCount > 0}
                            className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 disabled:opacity-30 disabled:cursor-not-allowed rounded-lg transition cursor-pointer"
                            title={
                              cycle.projectCount > 0
                                ? "Não é possível excluir ciclo com projetos vinculados"
                                : "Excluir Ciclo"
                            }
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                  {cycleSummaries.length === 0 && (
                    <tr>
                      <td colSpan={9} className="px-5 py-12 text-center text-slate-400">
                        Nenhum ciclo cadastrado. Clique em &ldquo;Novo Ciclo / Recurso&rdquo; para adicionar.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Resoluções Gerais do Programa PDI (Normas que aprovam/regulam o programa como um todo) */}
          <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
            <div className="px-6 py-5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h4 className="text-sm font-black text-slate-800 uppercase tracking-wider flex items-center gap-2">
                  <FileText size={16} className="text-adasa-mid shrink-0" />
                  Resoluções Gerais do Programa PDI
                  <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 text-[11px] font-bold tabular-nums">
                    {programResolutions.length}
                  </span>
                </h4>
                <p className="text-xs text-slate-500 mt-1">
                  Normas que aprovam, instituem ou alteram o Programa PDI como um todo (ex.: Resolução nº 13/2021), independentemente de um ciclo específico.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setIsAddingProgramResolution((v) => !v);
                  setProgramResSearch("");
                  setProgramResSelectedId("");
                  setProgramResNotes("");
                }}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-adasa-mid hover:bg-adasa-hover text-white text-xs font-black uppercase tracking-wider transition-all shadow-sm cursor-pointer whitespace-nowrap shrink-0"
              >
                {isAddingProgramResolution ? <X size={14} /> : <Plus size={14} />}
                {isAddingProgramResolution ? "Fechar" : "Vincular Resolução"}
              </button>
            </div>

            {isAddingProgramResolution && (
              <form
                onSubmit={handleAddProgramResolution}
                className="p-5 bg-slate-50/80 border-b border-slate-200 space-y-3"
              >
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest">
                      Filtrar no Módulo de Resoluções
                    </label>
                    <div className="relative">
                      <Search
                        size={14}
                        className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
                      />
                      <input
                        type="text"
                        value={programResSearch}
                        onChange={(e) => setProgramResSearch(e.target.value)}
                        placeholder="Buscar por número (ex.: 13/2021), ano ou ementa..."
                        className="w-full bg-white border border-slate-200 rounded-xl pl-9 pr-3.5 py-2 text-xs text-slate-700 focus:border-indigo-500 outline-none transition-all"
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest">
                      Observação / Papel da Norma (opcional)
                    </label>
                    <input
                      type="text"
                      value={programResNotes}
                      onChange={(e) => setProgramResNotes(e.target.value)}
                      placeholder="Ex.: Norma instituidora do Programa PDI Adasa/Caesb"
                      className="w-full bg-white border border-slate-200 rounded-xl px-3.5 py-2 text-xs text-slate-700 focus:border-indigo-500 outline-none transition-all"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest">
                    Selecionar Resolução *
                  </label>
                  <select
                    required
                    value={programResSelectedId}
                    onChange={(e) => setProgramResSelectedId(e.target.value)}
                    className="w-full bg-white border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs font-semibold text-slate-800 focus:border-indigo-500 outline-none transition-all cursor-pointer"
                  >
                    <option value="">Selecione uma resolução do módulo...</option>
                    {availableProgramResolutions.map((res) => {
                      const ementaShort = (res.ementa || "").trim();
                      const snippet =
                        ementaShort.length > 88 ? `${ementaShort.slice(0, 85)}…` : ementaShort;
                      return (
                        <option key={res.id} value={String(res.id)}>
                          {formatPdiResolutionTitle(res)}
                          {snippet ? ` — ${snippet}` : ""}
                        </option>
                      );
                    })}
                  </select>
                </div>

                {selectedProgramResolutionPreview && (
                  <div className="bg-white border border-indigo-200/80 rounded-xl p-3 space-y-1.5">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <span className="text-xs font-bold text-adasa-dark inline-flex items-center gap-1.5">
                        <FileText size={13} className="shrink-0" />
                        {formatPdiResolutionTitle(selectedProgramResolutionPreview)}
                      </span>
                      {selectedProgramResolutionPreview.situacao && (
                        <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-slate-100 text-slate-600">
                          {selectedProgramResolutionPreview.situacao}
                        </span>
                      )}
                    </div>
                    {selectedProgramResolutionPreview.ementa && (
                      <p className="text-[11px] text-slate-600 leading-relaxed line-clamp-2">
                        {selectedProgramResolutionPreview.ementa}
                      </p>
                    )}
                    {isSafeExternalUrl(selectedProgramResolutionPreview.link) ? (
                      <a
                        href={selectedProgramResolutionPreview.link}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[11px] font-bold text-indigo-600 hover:text-indigo-800 hover:underline"
                      >
                        <ExternalLink size={12} />
                        Abrir documento da resolução
                      </a>
                    ) : (
                      <span className="text-[11px] text-amber-600 font-medium">
                        Esta resolução não possui link externo cadastrado no módulo de resoluções.
                      </span>
                    )}
                  </div>
                )}

                <div className="flex items-center justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setIsAddingProgramResolution(false);
                      setProgramResSelectedId("");
                      setProgramResNotes("");
                      setProgramResSearch("");
                    }}
                    className="px-4 py-2 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={isSavingProgramRes || !programResSelectedId}
                    className="px-5 py-2 rounded-xl bg-adasa-mid hover:bg-adasa-hover disabled:opacity-50 text-white text-xs font-black uppercase tracking-wider shadow-sm cursor-pointer"
                  >
                    {isSavingProgramRes ? "Vinculando..." : "Vincular ao Programa"}
                  </button>
                </div>
              </form>
            )}

            <div className="divide-y divide-slate-100">
              {programResolutions.length === 0 ? (
                <div className="px-6 py-10 text-center">
                  <FileText size={28} className="mx-auto text-slate-300 mb-2" />
                  <p className="text-xs font-bold text-slate-500">
                    Nenhuma resolução geral vinculada ao Programa PDI.
                  </p>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    Clique em &ldquo;Vincular Resolução&rdquo; para relacionar normas gerais como a Resolução nº 13/2021.
                  </p>
                </div>
              ) : (
                programResolutions.map((item) => {
                  const title = formatPdiResolutionTitle(item.resolution);
                  const hasSafeLink = isSafeExternalUrl(item.resolution.link);
                  return (
                    <div
                      key={item.link_id}
                      className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/60 transition-colors"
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
                                <ExternalLink size={12} className="opacity-75" />
                              </a>
                            ) : (
                              <span className="text-sm font-bold text-slate-800">{title}</span>
                            )}
                            {item.resolution.situacao && (
                              <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-slate-100 text-slate-600">
                                {item.resolution.situacao}
                              </span>
                            )}
                            {item.notes && (
                              <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-100">
                                {item.notes}
                              </span>
                            )}
                          </div>
                          {item.resolution.ementa && (
                            <p className="text-xs text-slate-500 leading-relaxed line-clamp-2">
                              {item.resolution.ementa}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                        {hasSafeLink && (
                          <a
                            href={item.resolution.link}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-indigo-50 hover:border-indigo-200 text-xs font-bold text-adasa-dark transition-colors"
                          >
                            <ExternalLink size={12} />
                            Abrir
                          </a>
                        )}
                        <button
                          type="button"
                          onClick={() =>
                            setDeleteConfirm({
                              type: "program_resolution",
                              id: item.link_id,
                              label: `o vínculo de ${title} com o Programa PDI`,
                            })
                          }
                          className="p-2 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-xl transition cursor-pointer"
                          title="Remover vínculo desta resolução com o Programa PDI"
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* ==================== CREATE / EDIT CYCLE & MANAGEMENT RESOURCE MODAL ==================== */}
      {isCycleModalOpen && (
        <div className="fixed inset-0 bg-slate-900/45 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl w-full max-w-xl max-h-[92vh] overflow-y-auto p-6 sm:p-8 shadow-2xl relative">
            <button
              type="button"
              onClick={() => setIsCycleModalOpen(false)}
              className="absolute top-6 right-6 text-slate-400 hover:text-slate-600 p-1.5 transition-colors cursor-pointer"
            >
              <X size={20} />
            </button>

            <h3 className="text-xl font-black text-slate-800 mb-2 uppercase tracking-tight flex items-center gap-2 pr-8">
              <DollarSign size={20} className="text-adasa-mid shrink-0" />
              {editingCycleId !== null
                ? "Editar Ciclo e Recurso de Gerenciamento"
                : "Novo Ciclo / Recurso de Gerenciamento"}
            </h3>
            <p className="text-xs text-slate-500 mb-6">
              O Recurso de Gerenciamento e a Resolução de Aprovação ficam vinculados diretamente ao ciclo regulatório do PDI e são exibidos nos projetos deste ciclo no painel gerencial.
            </p>

            <form onSubmit={handleSaveCycle} className="space-y-4">
              <div>
                <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1.5">
                  Ciclo *
                </label>
                <input
                  type="text"
                  required
                  value={cycleFormName}
                  onChange={(e) => setCycleFormName(e.target.value)}
                  placeholder="Ex.: 1° Ciclo, 2° Ciclo, 3° Ciclo"
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-sm font-semibold text-slate-800 focus:border-indigo-500 focus:bg-white outline-none transition-all"
                />
              </div>

              <div>
                <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1.5">
                  Valor do Recurso de Gerenciamento (R$) *
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  required
                  value={cycleFormManagementResource}
                  onChange={(e) => setCycleFormManagementResource(maskCurrencyDigitsBRL(e.target.value))}
                  onPaste={(e) => {
                    e.preventDefault();
                    const pasted = e.clipboardData.getData("text");
                    setCycleFormManagementResource(formatCurrencyInputBRL(parsePastedCurrencyBRL(pasted)));
                  }}
                  placeholder="R$ 0,00"
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-sm font-bold text-slate-800 tabular-nums focus:border-indigo-500 focus:bg-white outline-none transition-all"
                />
              </div>

              <div className="bg-slate-50/80 border border-slate-200 rounded-2xl p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-[10px] font-black text-slate-600 uppercase tracking-widest flex items-center gap-1.5">
                    <FileText size={13} className="text-adasa-mid" />
                    Resolução que Aprovou o Ciclo (Módulo de Resoluções)
                  </label>
                  {cycleFormResolutionId && (
                    <button
                      type="button"
                      onClick={() => setCycleFormResolutionId("")}
                      className="text-[11px] font-bold text-rose-600 hover:text-rose-700 cursor-pointer"
                    >
                      Remover vínculo
                    </button>
                  )}
                </div>

                <div className="relative">
                  <Search
                    size={14}
                    className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
                  />
                  <input
                    type="text"
                    value={cycleResolutionSearch}
                    onChange={(e) => setCycleResolutionSearch(e.target.value)}
                    placeholder="Filtrar resoluções por número, ano ou ementa..."
                    className="w-full bg-white border border-slate-200 rounded-xl pl-9 pr-3.5 py-2 text-xs text-slate-700 focus:border-indigo-500 outline-none transition-all"
                  />
                </div>

                <select
                  value={cycleFormResolutionId}
                  onChange={(e) => setCycleFormResolutionId(e.target.value)}
                  className="w-full bg-white border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs font-semibold text-slate-800 focus:border-indigo-500 outline-none transition-all cursor-pointer"
                >
                  <option value="">Nenhuma resolução vinculada</option>
                  {filteredCycleResolutions.map((res) => {
                    const ementaShort = (res.ementa || "").trim();
                    const snippet =
                      ementaShort.length > 78 ? `${ementaShort.slice(0, 75)}…` : ementaShort;
                    return (
                      <option key={res.id} value={String(res.id)}>
                        {formatPdiResolutionTitle(res)}
                        {snippet ? ` — ${snippet}` : ""}
                      </option>
                    );
                  })}
                </select>

                {selectedCycleResolution && (
                  <div className="bg-white border border-indigo-200/80 rounded-xl p-3 space-y-1.5">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <span className="text-xs font-bold text-adasa-dark inline-flex items-center gap-1.5">
                        <FileText size={13} className="shrink-0" />
                        {formatPdiResolutionTitle(selectedCycleResolution)}
                      </span>
                      {selectedCycleResolution.situacao && (
                        <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-slate-100 text-slate-600">
                          {selectedCycleResolution.situacao}
                        </span>
                      )}
                    </div>
                    {selectedCycleResolution.ementa && (
                      <p className="text-[11px] text-slate-600 leading-relaxed line-clamp-2">
                        {selectedCycleResolution.ementa}
                      </p>
                    )}
                    <div className="pt-1 flex items-center justify-between gap-2">
                      {isSafeExternalUrl(selectedCycleResolution.link) ? (
                        <a
                          href={selectedCycleResolution.link}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[11px] font-bold text-indigo-600 hover:text-indigo-800 hover:underline"
                        >
                          <ExternalLink size={12} />
                          Abrir documento da resolução
                        </a>
                      ) : (
                        <span className="text-[11px] text-amber-600 font-medium">
                          Esta resolução não possui link externo cadastrado no módulo de resoluções.
                        </span>
                      )}
                    </div>
                  </div>
                )}

                <p className="text-[11px] text-slate-500">
                  O link desta resolução aparecerá automaticamente no campo de anexos de todos os projetos deste ciclo no Painel PDI.
                </p>
              </div>

              <div>
                <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1.5">
                  Observações / Base Normativa
                </label>
                <textarea
                  rows={3}
                  value={cycleFormNotes}
                  onChange={(e) => setCycleFormNotes(e.target.value)}
                  placeholder="Ex.: Recurso destinado à gestão e acompanhamento do ciclo (Resolução nº 23/2023)."
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-sm text-slate-700 focus:border-indigo-500 focus:bg-white outline-none transition-all resize-none"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsCycleModalOpen(false)}
                  className="px-5 py-2.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isSavingCycle}
                  className="px-6 py-2.5 rounded-xl bg-adasa-mid hover:bg-adasa-hover disabled:opacity-50 text-white text-xs font-black uppercase tracking-wider shadow-md cursor-pointer"
                >
                  {isSavingCycle ? "Salvando..." : "Salvar Ciclo"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==================== CREATE / EDIT PROJECT MODAL ==================== */}
      {isProjectModalOpen && (
        <div className="fixed inset-0 bg-slate-900/45 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl w-full max-w-4xl p-6 sm:p-8 shadow-2xl relative max-h-[92vh] overflow-y-auto">
            <button
              type="button"
              onClick={() => {
                clearPendingMedia();
                setIsProjectModalOpen(false);
              }}
              className="absolute top-6 right-6 text-slate-400 hover:text-slate-600 p-1.5 transition-colors cursor-pointer"
            >
              <X size={20} />
            </button>

            <h3 className="text-xl font-black text-slate-800 mb-6 uppercase tracking-tight flex items-center gap-2">
              {editingProjectId !== null ? (
                <Edit2 size={20} className="text-indigo-600" />
              ) : (
                <Plus size={20} className="text-indigo-600" />
              )}
              {editingProjectId !== null ? "Editar Projeto PDI Adasa/Caesb" : "Cadastrar Novo Projeto PDI Adasa/Caesb"}
            </h3>

            <form onSubmit={handleSubmitProject} className="space-y-6">
              {/* Section 1: Identificação */}
              <div className="bg-slate-50/70 border border-slate-200/80 rounded-2xl p-5 space-y-4">
                <h4 className="text-xs font-black text-slate-700 uppercase tracking-widest flex items-center gap-2">
                  <FlaskConical size={14} className="text-adasa-mid" />
                  1. Identificação do Projeto
                </h4>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {/* Ciclo com opção de adicionar */}
                  <div className="space-y-1">
                    <div className="flex items-center justify-between">
                      <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest">
                        Ciclo *
                      </label>
                      <button
                        type="button"
                        onClick={() => setIsAddingCycle((v) => !v)}
                        className="text-[10px] font-black text-indigo-600 hover:text-indigo-800 cursor-pointer"
                      >
                        {isAddingCycle ? "Cancelar" : "+ Adicionar ciclo"}
                      </button>
                    </div>
                    <select
                      value={formCycle}
                      onChange={(e) => setFormCycle(e.target.value)}
                      required
                      className="w-full bg-white border-2 border-slate-200 rounded-xl px-3.5 py-2.5 text-xs font-semibold text-slate-700 focus:border-indigo-500 outline-none transition-all cursor-pointer"
                    >
                      {cycles.map((c) => (
                        <option key={c.id} value={c.name}>
                          {c.name}
                        </option>
                      ))}
                      {formCycle && !cycles.some((c) => c.name === formCycle) && (
                        <option value={formCycle}>{formCycle}</option>
                      )}
                    </select>
                    {isAddingCycle && (
                      <div className="flex items-center gap-1.5 pt-1">
                        <input
                          type="text"
                          value={newCycleName}
                          onChange={(e) => setNewCycleName(e.target.value)}
                          placeholder="Ex: 3° Ciclo"
                          className="flex-1 bg-white border border-indigo-300 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-slate-700 outline-none focus:border-indigo-500"
                        />
                        <button
                          type="button"
                          onClick={handleAddCycle}
                          className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-bold rounded-lg cursor-pointer"
                        >
                          Salvar
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Parceiro com opção de adicionar */}
                  <div className="space-y-1">
                    <div className="flex items-center justify-between">
                      <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest">
                        Parceiro
                      </label>
                      <button
                        type="button"
                        onClick={() => setIsAddingPartner((v) => !v)}
                        className="text-[10px] font-black text-indigo-600 hover:text-indigo-800 cursor-pointer"
                      >
                        {isAddingPartner ? "Cancelar" : "+ Adicionar parceiro"}
                      </button>
                    </div>
                    <select
                      value={formPartner}
                      onChange={(e) => setFormPartner(e.target.value)}
                      className="w-full bg-white border-2 border-slate-200 rounded-xl px-3.5 py-2.5 text-xs font-semibold text-slate-700 focus:border-indigo-500 outline-none transition-all cursor-pointer"
                    >
                      <option value="">Selecione um parceiro...</option>
                      {partners.map((p) => (
                        <option key={p.id} value={p.name}>
                          {p.name}
                        </option>
                      ))}
                      {formPartner && !partners.some((p) => p.name === formPartner) && (
                        <option value={formPartner}>{formPartner}</option>
                      )}
                    </select>
                    {isAddingPartner && (
                      <div className="flex items-center gap-1.5 pt-1">
                        <input
                          type="text"
                          value={newPartnerName}
                          onChange={(e) => setNewPartnerName(e.target.value)}
                          placeholder="Nome da instituição parceira"
                          className="flex-1 bg-white border border-indigo-300 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-slate-700 outline-none focus:border-indigo-500"
                        />
                        <button
                          type="button"
                          onClick={handleAddPartner}
                          className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-bold rounded-lg cursor-pointer"
                        >
                          Salvar
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Situação */}
                  <div className="space-y-1">
                    <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest">
                      Situação *
                    </label>
                    <select
                      value={formStatus}
                      onChange={(e) => setFormStatus(e.target.value)}
                      required
                      className="w-full bg-white border-2 border-slate-200 rounded-xl px-3.5 py-2.5 text-xs font-semibold text-slate-700 focus:border-indigo-500 outline-none transition-all cursor-pointer"
                    >
                      {STATUS_OPTIONS.map((sit) => (
                        <option key={sit} value={sit}>
                          {sit}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Nome do Projeto */}
                <div className="space-y-1">
                  <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest">
                    Projeto *
                  </label>
                  <input
                    type="text"
                    required
                    value={formProjectName}
                    onChange={(e) => setFormProjectName(e.target.value)}
                    placeholder="Título completo do projeto PDI Adasa/Caesb"
                    className="w-full bg-white border-2 border-slate-200 rounded-xl px-4 py-3 text-xs font-semibold text-slate-700 focus:border-indigo-500 outline-none transition-all"
                  />
                </div>
              </div>

              {/* Section 2: Cronograma e Execução Física */}
              <div className="bg-slate-50/70 border border-slate-200/80 rounded-2xl p-5 space-y-4">
                <h4 className="text-xs font-black text-slate-700 uppercase tracking-widest flex items-center gap-2">
                  <Calendar size={14} className="text-adasa-mid" />
                  2. Cronograma e Execução Física
                </h4>

                <div className="grid grid-cols-2 md:grid-cols-5 gap-4 items-end">
                  <div className="space-y-1">
                    <label className="block text-[10px] font-black text-slate-400 uppercase tracking-wider whitespace-nowrap">
                      Ano Início (XXXX)
                    </label>
                    <input
                      type="number"
                      min={1990}
                      max={2100}
                      value={formStartYear}
                      onChange={(e) => setFormStartYear(e.target.value.slice(0, 4))}
                      placeholder="2024"
                      className="w-full h-[42px] bg-white border-2 border-slate-200 rounded-xl px-3.5 text-xs font-bold text-slate-700 focus:border-indigo-500 outline-none"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="block text-[10px] font-black text-slate-400 uppercase tracking-wider whitespace-nowrap">
                      Ano Fim (XXXX)
                    </label>
                    <input
                      type="number"
                      min={1990}
                      max={2100}
                      value={formEndYear}
                      onChange={(e) => setFormEndYear(e.target.value.slice(0, 4))}
                      placeholder="2028"
                      className="w-full h-[42px] bg-white border-2 border-slate-200 rounded-xl px-3.5 text-xs font-bold text-slate-700 focus:border-indigo-500 outline-none"
                    />
                  </div>

                  {/* Duração calculada */}
                  <div className="space-y-1">
                    <label className="block text-[10px] font-black text-indigo-500 uppercase tracking-wider whitespace-nowrap">
                      Duração (Calculada)
                    </label>
                    <div
                      className={`w-full h-[42px] flex items-center rounded-xl px-3.5 text-xs font-black border-2 ${
                        calculatedDuration !== null && calculatedDuration < 0
                          ? "bg-rose-50 border-rose-200 text-rose-700"
                          : "bg-indigo-50/70 border-indigo-100 text-indigo-800"
                      }`}
                    >
                      {calculatedDuration === null
                        ? "--"
                        : calculatedDuration < 0
                        ? "Ano Fim < Início"
                        : `${calculatedDuration} ${calculatedDuration === 1 ? "ano" : "anos"}`}
                    </div>
                  </div>

                  {/* Horizonte calculado */}
                  <div className="space-y-1">
                    <label className="block text-[10px] font-black text-indigo-500 uppercase tracking-wider whitespace-nowrap">
                      Horizonte (Calculado)
                    </label>
                    <div className="w-full h-[42px] flex items-center bg-indigo-50/70 border-2 border-indigo-100 rounded-xl px-3.5 text-xs font-black text-indigo-800">
                      {calculatedHorizon}
                    </div>
                  </div>

                  {/* Execução Física (%) */}
                  <div className="space-y-1 col-span-2 md:col-span-1">
                    <label className="block text-[10px] font-black text-slate-400 uppercase tracking-wider whitespace-nowrap">
                      Execução Física (%)
                    </label>
                    <div className="relative">
                      <input
                        type="number"
                        min={0}
                        max={100}
                        step="0.1"
                        value={formPhysicalExecution}
                        onChange={(e) => setFormPhysicalExecution(e.target.value)}
                        className="w-full h-[42px] bg-white border-2 border-slate-200 rounded-xl pl-3.5 pr-8 text-xs font-bold text-slate-700 focus:border-indigo-500 outline-none"
                      />
                      <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-black text-slate-400">%</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Section 3: Investimentos */}
              <div className="bg-slate-50/70 border border-slate-200/80 rounded-2xl p-5 space-y-4">
                <h4 className="text-xs font-black text-slate-700 uppercase tracking-widest flex items-center gap-2">
                  <DollarSign size={14} className="text-adasa-mid" />
                  3. Investimentos Financeiros
                </h4>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="space-y-1">
                    <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest">
                      Investimento PDI — Tarifa (R$)
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={formPdiInvestment}
                      onChange={(e) => setFormPdiInvestment(maskCurrencyDigitsBRL(e.target.value))}
                      onPaste={(e) => {
                        e.preventDefault();
                        const pasted = e.clipboardData.getData("text");
                        setFormPdiInvestment(formatCurrencyInputBRL(parsePastedCurrencyBRL(pasted)));
                      }}
                      placeholder="R$ 0,00"
                      className="w-full bg-white border-2 border-slate-200 rounded-xl px-4 py-2.5 text-xs font-bold text-slate-700 tabular-nums focus:border-indigo-500 outline-none"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest">
                      Investimento Parceiro (R$)
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={formPartnerInvestment}
                      onChange={(e) => setFormPartnerInvestment(maskCurrencyDigitsBRL(e.target.value))}
                      onPaste={(e) => {
                        e.preventDefault();
                        const pasted = e.clipboardData.getData("text");
                        setFormPartnerInvestment(formatCurrencyInputBRL(parsePastedCurrencyBRL(pasted)));
                      }}
                      placeholder="R$ 0,00"
                      className="w-full bg-white border-2 border-slate-200 rounded-xl px-4 py-2.5 text-xs font-bold text-slate-700 tabular-nums focus:border-indigo-500 outline-none"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="block text-[10px] font-black text-emerald-600 uppercase tracking-widest">
                      Investimento Total (Calculado)
                    </label>
                    <div className="w-full bg-emerald-50/80 border-2 border-emerald-200 rounded-xl px-4 py-2.5 text-xs font-black text-emerald-800 tabular-nums">
                      {formatCurrencyBRL(calculatedTotalInvestment)}
                    </div>
                  </div>
                </div>
              </div>

              {/* Section 4: Detalhamento Técnico */}
              <div className="bg-slate-50/70 border border-slate-200/80 rounded-2xl p-5 space-y-4">
                <h4 className="text-xs font-black text-slate-700 uppercase tracking-widest flex items-center gap-2">
                  <FileText size={14} className="text-adasa-mid" />
                  4. Detalhamento Técnico
                </h4>

                <div className="space-y-1">
                  <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest">
                    Justificativa
                  </label>
                  <textarea
                    rows={3}
                    value={formJustification}
                    onChange={(e) => setFormJustification(e.target.value)}
                    placeholder="Descreva a justificativa técnica e regulatória do projeto..."
                    className="w-full bg-white border-2 border-slate-200 rounded-xl px-4 py-3 text-xs font-medium text-slate-700 focus:border-indigo-500 outline-none resize-y"
                  />
                </div>

                <div className="space-y-1">
                  <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest">
                    Objetivos
                  </label>
                  <textarea
                    rows={3}
                    value={formObjectives}
                    onChange={(e) => setFormObjectives(e.target.value)}
                    placeholder="Liste os objetivos gerais e específicos do projeto..."
                    className="w-full bg-white border-2 border-slate-200 rounded-xl px-4 py-3 text-xs font-medium text-slate-700 focus:border-indigo-500 outline-none resize-y"
                  />
                </div>

                <div className="space-y-1">
                  <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest">
                    Resultados (Já Obtidos)
                  </label>
                  <textarea
                    rows={3}
                    value={formResults}
                    onChange={(e) => setFormResults(e.target.value)}
                    placeholder="Descreva os resultados já obtidos, entregas parciais ou impactos alcançados..."
                    className="w-full bg-white border-2 border-slate-200 rounded-xl px-4 py-3 text-xs font-medium text-slate-700 focus:border-indigo-500 outline-none resize-y"
                  />
                </div>
              </div>

              {/* Section 5: Equipe do Projeto */}
              <div className="bg-slate-50/70 border border-slate-200/80 rounded-2xl p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="text-xs font-black text-slate-700 uppercase tracking-widest flex items-center gap-2">
                    <Users size={14} className="text-adasa-mid" />
                    5. Equipe do Projeto ({formTeamIds.length} selecionado{formTeamIds.length === 1 ? "" : "s"})
                  </h4>
                  <button
                    type="button"
                    onClick={() => handleOpenNewTeamMember(true)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 text-[11px] font-black uppercase tracking-wider transition cursor-pointer"
                  >
                    <UserPlus size={13} /> Cadastrar Novo Membro
                  </button>
                </div>

                {/* Selected chips */}
                {formTeamIds.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {formTeamIds.map((id) => {
                      const member = teamMembers.find((m) => m.id === id);
                      if (!member) return null;
                      return (
                        <span
                          key={id}
                          className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white border border-indigo-200 text-xs font-bold text-slate-800 shadow-2xs"
                        >
                          <span>{member.name}</span>
                          <span className="text-[10px] font-bold text-indigo-600 bg-indigo-50 px-1.5 py-0.5 rounded-md">
                            {member.role}
                          </span>
                          <button
                            type="button"
                            onClick={() => toggleTeamSelection(id)}
                            className="text-slate-400 hover:text-rose-600 cursor-pointer"
                          >
                            <X size={13} />
                          </button>
                        </span>
                      );
                    })}
                  </div>
                )}

                {teamMembers.length === 0 ? (
                  <div className="p-4 bg-white border border-dashed border-slate-300 rounded-xl text-center">
                    <p className="text-xs font-semibold text-slate-500">
                      Nenhum membro cadastrado na Equipe PDI ainda. Clique em &ldquo;Cadastrar Novo Membro&rdquo; acima para adicionar.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <div className="relative">
                      <input
                        type="text"
                        value={teamPickerSearch}
                        onChange={(e) => setTeamPickerSearch(e.target.value)}
                        placeholder="Filtrar membros da Equipe PDI por nome ou cargo..."
                        className="w-full bg-white border border-slate-200 rounded-xl pl-9 pr-3 py-2 text-xs font-semibold text-slate-700 outline-none focus:border-indigo-500"
                      />
                      <Search size={14} className="absolute left-3 top-2.5 text-slate-400" />
                    </div>
                    <div className="max-h-44 overflow-y-auto bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
                      {teamMembers
                        .filter((m) => {
                          const t = teamPickerSearch.toLowerCase().trim();
                          return !t || m.name.toLowerCase().includes(t) || m.role.toLowerCase().includes(t);
                        })
                        .map((member) => {
                          const selected = formTeamIds.includes(member.id);
                          return (
                            <label
                              key={member.id}
                              className={`flex items-center justify-between px-3.5 py-2.5 cursor-pointer transition-colors ${
                                selected ? "bg-indigo-50/60" : "hover:bg-slate-50"
                              }`}
                            >
                              <div className="flex items-center gap-3 min-w-0">
                                <input
                                  type="checkbox"
                                  checked={selected}
                                  onChange={() => toggleTeamSelection(member.id)}
                                  className="w-4 h-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 cursor-pointer"
                                />
                                <span className="text-xs font-bold text-slate-800 truncate">{member.name}</span>
                              </div>
                              <span
                                className={`text-[10px] font-black uppercase px-2 py-0.5 rounded-full shrink-0 ${getRoleBadgeClasses(
                                  member.role
                                )}`}
                              >
                                {member.role}
                              </span>
                            </label>
                          );
                        })}
                    </div>
                  </div>
                )}
              </div>

              {/* Section 6 & 7: Imagens e Documentos empilhados */}
              <div className="space-y-6">
                {/* 6. Imagens do Projeto */}
                <div className="bg-slate-50/70 border border-slate-200/80 rounded-2xl p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h4 className="text-xs font-black text-slate-700 uppercase tracking-widest flex items-center gap-2">
                      <ImageIcon size={14} className="text-adasa-mid" />
                      6. Imagens do Projeto
                    </h4>
                    <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white hover:bg-indigo-50 border border-slate-200 hover:border-indigo-300 text-indigo-700 text-[11px] font-black uppercase cursor-pointer transition">
                      <Upload size={13} /> Enviar Imagens
                      <input
                        type="file"
                        multiple
                        accept="image/png,image/jpeg,image/webp,image/gif"
                        onChange={handleSelectImages}
                        className="hidden"
                      />
                    </label>
                  </div>
                  <p className="text-[11px] text-slate-400">
                    PNG, JPG, WEBP ou GIF (máx. 15 MB por imagem). Você pode editar a legenda de cada foto individualmente ou ao salvar o projeto.
                  </p>

                  {existingImages.length === 0 && pendingImages.length === 0 ? (
                    <div className="py-6 text-center border border-dashed border-slate-300 rounded-xl text-xs text-slate-400 font-medium bg-white">
                      Nenhuma imagem anexada.
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                      {existingImages.map((img) => {
                        const savedCaption = originalImageCaptions[img.id] ?? "";
                        const currentCaption = img.caption ?? "";
                        const isDirty = currentCaption.trim() !== savedCaption.trim();
                        return (
                          <div
                            key={`existing-${img.id}`}
                            className="relative group rounded-xl overflow-hidden border border-slate-200 bg-white flex flex-col"
                          >
                            <div className="relative">
                              <img
                                src={img.url}
                                alt={currentCaption || img.file_name}
                                className="w-full h-32 object-cover cursor-pointer"
                                onClick={() => setLightboxImage(img)}
                              />
                              <button
                                type="button"
                                onClick={() =>
                                  setDeleteConfirm({
                                    type: "media",
                                    id: img.id,
                                    label: currentCaption.trim() || img.file_name,
                                  })
                                }
                                className="absolute top-2 right-2 p-1.5 bg-rose-600/90 text-white rounded-lg opacity-90 hover:opacity-100 transition cursor-pointer shadow-sm"
                                title="Excluir imagem salva"
                              >
                                <Trash2 size={12} />
                              </button>
                            </div>
                            <div className="p-2.5 space-y-1.5 bg-white flex-1 flex flex-col justify-between">
                              <div className="space-y-1">
                                <div className="flex items-center justify-between gap-2">
                                  <label
                                    htmlFor={`pdi-caption-${img.id}`}
                                    className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500"
                                  >
                                    Legenda da foto
                                  </label>
                                  {isDirty && (
                                    <button
                                      type="button"
                                      disabled={savingCaptionId === img.id}
                                      onClick={() => handleSaveSingleCaption(img)}
                                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-adasa-mid hover:bg-adasa-hover disabled:opacity-60 text-white text-[10px] font-bold transition-colors cursor-pointer"
                                      title="Salvar legenda desta foto agora"
                                    >
                                      <Check size={10} />
                                      {savingCaptionId === img.id ? "Salvando..." : "Salvar"}
                                    </button>
                                  )}
                                </div>
                                <input
                                  id={`pdi-caption-${img.id}`}
                                  type="text"
                                  maxLength={300}
                                  value={currentCaption}
                                  onChange={(e) => handleExistingImageCaptionChange(img.id, e.target.value)}
                                  placeholder="Adicionar legenda da foto..."
                                  className={`w-full px-2.5 py-1.5 rounded-lg border text-xs font-medium text-slate-800 bg-slate-50/70 focus:bg-white focus:outline-none focus:ring-2 focus:ring-adasa-mid/30 focus:border-adasa-mid transition-colors ${
                                    isDirty ? "border-adasa-mid/60" : "border-slate-200"
                                  }`}
                                />
                              </div>
                              <p className="text-[10px] text-slate-400 truncate" title={img.file_name}>
                                Arquivo: {img.file_name}
                              </p>
                            </div>
                          </div>
                        );
                      })}

                      {pendingImages.map((img) => (
                        <div
                          key={img.id}
                          className="relative rounded-xl overflow-hidden border-2 border-dashed border-adasa-mid/50 bg-blue-50/30 flex flex-col"
                        >
                          <div className="relative">
                            <img
                              src={img.previewUrl}
                              alt={img.caption || img.file.name}
                              className="w-full h-32 object-cover"
                            />
                            <button
                              type="button"
                              onClick={() => {
                                URL.revokeObjectURL(img.previewUrl);
                                setPendingImages((prev) => prev.filter((x) => x.id !== img.id));
                              }}
                              className="absolute top-2 right-2 p-1.5 bg-slate-900/80 text-white rounded-lg cursor-pointer"
                              title="Cancelar envio desta imagem"
                            >
                              <X size={12} />
                            </button>
                          </div>
                          <div className="p-2.5 space-y-1.5 bg-white/90 flex-1 flex flex-col justify-between">
                            <div className="space-y-1">
                              <label
                                htmlFor={`pdi-pending-caption-${img.id}`}
                                className="block text-[10px] font-extrabold uppercase tracking-wider text-adasa-dark"
                              >
                                Legenda (Nova foto)
                              </label>
                              <input
                                id={`pdi-pending-caption-${img.id}`}
                                type="text"
                                maxLength={300}
                                value={img.caption}
                                onChange={(e) => handlePendingImageCaptionChange(img.id, e.target.value)}
                                placeholder="Adicionar legenda da foto..."
                                className="w-full px-2.5 py-1.5 rounded-lg border border-blue-200 text-xs font-medium text-slate-800 bg-white focus:outline-none focus:ring-2 focus:ring-adasa-mid/30 focus:border-adasa-mid"
                              />
                            </div>
                            <p className="text-[10px] font-semibold text-adasa-mid truncate" title={img.file.name}>
                              Nova: {img.file.name}
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* 7. Documentos e Vídeos (PDF, Excel, PowerPoint, Vídeos) */}
                <div className="bg-slate-50/70 border border-slate-200/80 rounded-2xl p-5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h4 className="text-xs font-black text-slate-700 uppercase tracking-widest flex items-center gap-2">
                      <Paperclip size={14} className="text-adasa-mid" />
                      7. Documentos e Vídeos
                    </h4>
                    <div className="flex items-center gap-1.5">
                      <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white hover:bg-indigo-50 border border-slate-200 hover:border-indigo-300 text-indigo-700 text-[11px] font-black uppercase cursor-pointer transition">
                        <Upload size={13} /> Anexar Arquivo
                        <input
                          type="file"
                          multiple
                          accept=".pdf,.xls,.xlsx,.csv,.ppt,.pptx,.mp4,.webm,.mov,.ogg"
                          onChange={handleSelectDocuments}
                          className="hidden"
                        />
                      </label>
                      <button
                        type="button"
                        onClick={() => setIsAddingExternalLink((v) => !v)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white hover:bg-slate-100 border border-slate-200 text-slate-600 text-[11px] font-black uppercase cursor-pointer transition"
                        title="Adicionar link de vídeo ou documento externo"
                      >
                        <LinkIcon size={12} /> Link
                      </button>
                    </div>
                  </div>
                  <p className="text-[11px] text-slate-400">
                    PDF, Excel (.xls/.xlsx), PowerPoint (.ppt/.pptx) e Vídeos (.mp4/.webm/.mov ou link).
                  </p>

                  {isAddingExternalLink && (
                    <div className="p-3 bg-white border border-indigo-200 rounded-xl space-y-2">
                      <div className="grid grid-cols-3 gap-2">
                        <input
                          type="text"
                          value={extLinkName}
                          onChange={(e) => setExtLinkName(e.target.value)}
                          placeholder="Nome do vídeo/documento"
                          className="col-span-2 border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs font-semibold outline-none focus:border-indigo-500"
                        />
                        <select
                          value={extLinkCategory}
                          onChange={(e) => setExtLinkCategory(e.target.value)}
                          className="border border-slate-200 rounded-lg px-2 py-1.5 text-xs font-semibold outline-none cursor-pointer"
                        >
                          <option value="video">Vídeo</option>
                          <option value="pdf">PDF</option>
                          <option value="excel">Excel</option>
                          <option value="powerpoint">PowerPoint</option>
                        </select>
                      </div>
                      <div className="flex gap-2">
                        <input
                          type="url"
                          value={extLinkUrl}
                          onChange={(e) => setExtLinkUrl(e.target.value)}
                          placeholder="https://..."
                          className="flex-1 border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs font-semibold outline-none focus:border-indigo-500"
                        />
                        <button
                          type="button"
                          onClick={handleQueueExternalLink}
                          className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-lg cursor-pointer"
                        >
                          Adicionar
                        </button>
                      </div>
                    </div>
                  )}

                  <div className="space-y-2 max-h-52 overflow-y-auto">
                    {existingDocuments.map((doc) => {
                      const meta = getDocumentCategoryMeta(doc.file_category);
                      const IconComp = meta.icon;
                      return (
                        <div
                          key={doc.id}
                          className="flex items-center justify-between gap-2 p-2.5 bg-white border border-slate-200 rounded-xl"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span className={`p-1.5 rounded-lg border shrink-0 ${meta.color}`}>
                              <IconComp size={14} />
                            </span>
                            <div className="min-w-0">
                              <p className="text-xs font-bold text-slate-700 truncate">{doc.file_name}</p>
                              <p className="text-[10px] text-slate-400 font-semibold">
                                {meta.label} {doc.file_size ? `• ${formatFileSize(doc.file_size)}` : doc.external_url ? "• Link externo" : ""}
                              </p>
                            </div>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            {isSafeExternalUrl(doc.url) && (
                              <a
                                href={doc.url}
                                target="_blank"
                                rel="noreferrer"
                                className="p-1 text-slate-400 hover:text-indigo-600"
                                title="Abrir"
                              >
                                <ExternalLink size={13} />
                              </a>
                            )}
                            <button
                              type="button"
                              onClick={() =>
                                setDeleteConfirm({ type: "media", id: doc.id, label: doc.file_name })
                              }
                              className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                              title="Excluir documento"
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>
                        </div>
                      );
                    })}

                    {pendingDocuments.map((item) => (
                      <div
                        key={item.id}
                        className="flex items-center justify-between gap-2 p-2.5 bg-indigo-50/50 border border-indigo-200 rounded-xl"
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-indigo-900 truncate">{item.file.name}</p>
                          <p className="text-[10px] text-indigo-600 font-semibold">
                            Novo arquivo • {formatFileSize(item.file.size)}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setPendingDocuments((prev) => prev.filter((x) => x.id !== item.id))
                          }
                          className="p-1 text-indigo-400 hover:text-rose-600 cursor-pointer"
                        >
                          <X size={14} />
                        </button>
                      </div>
                    ))}

                    {pendingLinks.map((link) => (
                      <div
                        key={link.id}
                        className="flex items-center justify-between gap-2 p-2.5 bg-indigo-50/50 border border-indigo-200 rounded-xl"
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-indigo-900 truncate">{link.file_name}</p>
                          <p className="text-[10px] text-indigo-600 font-semibold truncate">{link.external_url}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setPendingLinks((prev) => prev.filter((x) => x.id !== link.id))
                          }
                          className="p-1 text-indigo-400 hover:text-rose-600 cursor-pointer"
                        >
                          <X size={14} />
                        </button>
                      </div>
                    ))}

                    {existingDocuments.length === 0 &&
                      pendingDocuments.length === 0 &&
                      pendingLinks.length === 0 && (
                        <div className="py-6 text-center border border-dashed border-slate-300 rounded-xl text-xs text-slate-400 font-medium bg-white">
                          Nenhum documento ou vídeo anexado.
                        </div>
                      )}
                  </div>
                </div>
              </div>

              {/* Submit / Cancel Buttons */}
              <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => {
                    clearPendingMedia();
                    setIsProjectModalOpen(false);
                  }}
                  className="px-5 py-3 rounded-xl border-2 border-slate-200 hover:bg-slate-50 text-slate-600 text-xs font-black uppercase tracking-wider transition cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isSavingProject}
                  className="px-6 py-3 rounded-xl bg-adasa-mid hover:bg-adasa-hover disabled:opacity-60 text-white text-xs font-black uppercase tracking-wider transition shadow-md shadow-adasa-dark/20 flex items-center gap-2 cursor-pointer"
                >
                  <Check size={16} />
                  {isSavingProject
                    ? "Salvando..."
                    : editingProjectId !== null
                    ? "Salvar Alterações"
                    : "Cadastrar Projeto PDI"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==================== CREATE / EDIT TEAM MEMBER MODAL ==================== */}
      {isTeamModalOpen && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-[60] flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl w-full max-w-xl p-7 shadow-2xl relative max-h-[90vh] overflow-y-auto">
            <button
              type="button"
              onClick={() => setIsTeamModalOpen(false)}
              className="absolute top-6 right-6 text-slate-400 hover:text-slate-600 p-1.5 transition-colors cursor-pointer"
            >
              <X size={20} />
            </button>

            <h3 className="text-lg font-black text-slate-800 mb-6 uppercase tracking-tight flex items-center gap-2">
              <Briefcase size={20} className="text-indigo-600" />
              {editingTeamId !== null ? "Editar Membro da Equipe PDI" : "Cadastrar Membro — Equipe PDI"}
            </h3>

            <form onSubmit={handleSubmitTeamMember} className="space-y-4">
              <div className="space-y-1">
                <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest">
                  Nome *
                </label>
                <input
                  type="text"
                  required
                  value={teamFormName}
                  onChange={(e) => setTeamFormName(e.target.value)}
                  placeholder="Nome completo do membro da equipe PDI"
                  className="w-full border-2 border-slate-200 rounded-xl px-4 py-3 text-xs font-semibold text-slate-700 focus:border-indigo-500 outline-none"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest">
                  Cargo *
                </label>
                <select
                  value={teamFormRole}
                  onChange={(e) => setTeamFormRole(e.target.value)}
                  required
                  className="w-full bg-white border-2 border-slate-200 rounded-xl px-4 py-3 text-xs font-semibold text-slate-700 focus:border-indigo-500 outline-none cursor-pointer"
                >
                  {TEAM_ROLE_OPTIONS.map((role) => (
                    <option key={role} value={role}>
                      {role}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest">
                  Currículo
                </label>
                <textarea
                  rows={6}
                  value={teamFormCurriculum}
                  onChange={(e) => setTeamFormCurriculum(e.target.value)}
                  placeholder="Formação acadêmica, titulação, experiência profissional, link Lattes e atuação em pesquisa..."
                  className="w-full border-2 border-slate-200 rounded-xl px-4 py-3 text-xs font-medium text-slate-700 focus:border-indigo-500 outline-none resize-y"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsTeamModalOpen(false)}
                  className="px-5 py-2.5 rounded-xl border-2 border-slate-200 hover:bg-slate-50 text-slate-600 text-xs font-black uppercase tracking-wider cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isSavingTeam}
                  className="px-6 py-2.5 rounded-xl bg-adasa-mid hover:bg-adasa-hover disabled:opacity-60 text-white text-xs font-black uppercase tracking-wider shadow-md cursor-pointer"
                >
                  {isSavingTeam ? "Salvando..." : editingTeamId !== null ? "Salvar Alterações" : "Cadastrar Membro"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==================== PROJECT DETAILS MODAL ==================== */}
      {viewingProject && (
        <div
          className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-50 flex items-center justify-center p-4"
          onClick={() => setViewingProject(null)}
        >
          <div
            className="bg-white rounded-3xl w-full max-w-4xl shadow-2xl overflow-hidden max-h-[92vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="bg-adasa-dark text-white p-6 flex items-start justify-between gap-4">
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="px-2.5 py-0.5 rounded-full bg-white/15 text-[11px] font-black uppercase tracking-wider">
                    {viewingProject.cycle}
                  </span>
                  {viewingProject.partner && (
                    <span className="px-2.5 py-0.5 rounded-full bg-white/10 text-[11px] font-bold">
                      Parceiro: {viewingProject.partner}
                    </span>
                  )}
                  <span className="px-2.5 py-0.5 rounded-full bg-white text-adasa-dark text-[10px] font-black uppercase tracking-wider">
                    {viewingProject.status}
                  </span>
                </div>
                <h3 className="text-xl font-black tracking-tight">{viewingProject.project_name}</h3>
              </div>
              <button
                type="button"
                onClick={() => setViewingProject(null)}
                className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white transition cursor-pointer shrink-0"
              >
                <X size={18} />
              </button>
            </div>

            {/* Body */}
            <div className="p-6 overflow-y-auto space-y-6 flex-1">
              {/* Metrics Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200">
                  <span className="text-[10px] font-black uppercase text-slate-400">Horizonte / Duração</span>
                  <p className="text-sm font-black text-slate-800 mt-1">{viewingProject.horizon || "--"}</p>
                  <p className="text-[11px] text-slate-500 font-semibold">
                    {viewingProject.duration_years} {viewingProject.duration_years === 1 ? "ano" : "anos"}
                  </p>
                </div>
                <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200">
                  <span className="text-[10px] font-black uppercase text-slate-400">Execução Física</span>
                  <p className="text-sm font-black text-indigo-700 mt-1">
                    {Number(viewingProject.physical_execution || 0).toFixed(1)}%
                  </p>
                  <div className="w-full h-1.5 bg-slate-200 rounded-full mt-1.5 overflow-hidden">
                    <div
                      className="h-full bg-indigo-600 rounded-full"
                      style={{ width: `${Math.min(100, Number(viewingProject.physical_execution || 0))}%` }}
                    />
                  </div>
                </div>
                <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200">
                  <span className="text-[10px] font-black uppercase text-slate-400">PDI / Parceiro</span>
                  <p className="text-xs font-bold text-slate-700 mt-1">
                    PDI: {formatCurrencyBRL(viewingProject.pdi_investment)}
                  </p>
                  <p className="text-xs font-bold text-slate-500">
                    Parceiro: {formatCurrencyBRL(viewingProject.partner_investment)}
                  </p>
                </div>
                <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200">
                  <span className="text-[10px] font-black uppercase text-emerald-700">Investimento Total</span>
                  <p className="text-base font-black text-emerald-900 mt-1">
                    {formatCurrencyBRL(viewingProject.total_investment)}
                  </p>
                </div>
              </div>

              {/* Long Text Fields */}
              <div className="space-y-4">
                <div className="p-4 rounded-2xl bg-slate-50/70 border border-slate-200/80">
                  <h4 className="text-[11px] font-black uppercase tracking-widest text-slate-500 mb-1.5">
                    Justificativa
                  </h4>
                  <p className="text-xs text-slate-700 leading-relaxed whitespace-pre-line">
                    {viewingProject.justification || "Não informada."}
                  </p>
                </div>

                <div className="p-4 rounded-2xl bg-slate-50/70 border border-slate-200/80">
                  <h4 className="text-[11px] font-black uppercase tracking-widest text-slate-500 mb-1.5">
                    Objetivos
                  </h4>
                  <p className="text-xs text-slate-700 leading-relaxed whitespace-pre-line">
                    {viewingProject.objectives || "Não informados."}
                  </p>
                </div>

                <div className="p-4 rounded-2xl bg-emerald-50/40 border border-emerald-200/70">
                  <h4 className="text-[11px] font-black uppercase tracking-widest text-emerald-700 mb-1.5">
                    Resultados Obtidos
                  </h4>
                  <p className="text-xs text-slate-700 leading-relaxed whitespace-pre-line">
                    {viewingProject.results || "Nenhum resultado registrado até o momento."}
                  </p>
                </div>
              </div>

              {/* Equipe do Projeto */}
              <div>
                <h4 className="text-xs font-black uppercase tracking-widest text-slate-600 mb-2.5 flex items-center gap-2">
                  <Users size={14} className="text-indigo-600" />
                  Equipe do Projeto ({viewingProject.team_members?.length || 0})
                </h4>
                {viewingProject.team_members && viewingProject.team_members.length > 0 ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {viewingProject.team_members.map((member) => (
                      <button
                        type="button"
                        key={member.id}
                        onClick={() => setViewingMember(member)}
                        className="p-3.5 rounded-2xl bg-white border border-slate-200 hover:border-indigo-300 text-left transition flex items-start justify-between gap-2 cursor-pointer"
                      >
                        <div>
                          <p className="text-xs font-black text-slate-800">{member.name}</p>
                          <span
                            className={`inline-flex mt-1 px-2 py-0.5 text-[10px] font-black uppercase rounded-full ${getRoleBadgeClasses(
                              member.role
                            )}`}
                          >
                            {member.role}
                          </span>
                        </div>
                        <span className="text-[10px] font-bold text-indigo-600 shrink-0">Ver currículo →</span>
                      </button>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-slate-400 italic">Nenhum membro vinculado.</p>
                )}
              </div>

              {/* Galeria de Imagens */}
              {viewingProject.images && viewingProject.images.length > 0 && (
                <div>
                  <h4 className="text-xs font-black uppercase tracking-widest text-slate-600 mb-2.5 flex items-center gap-2">
                    <ImageIcon size={14} className="text-indigo-600" />
                    Imagens ({viewingProject.images.length})
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {viewingProject.images.map((img) => {
                      const label = img.caption?.trim() || img.file_name;
                      return (
                        <button
                          type="button"
                          key={img.id}
                          onClick={() => setLightboxImage(img)}
                          className="rounded-2xl overflow-hidden border border-slate-200 bg-white hover:border-indigo-300 transition cursor-pointer text-left flex flex-col"
                        >
                          <div className="aspect-video w-full bg-slate-100 overflow-hidden">
                            <img src={img.url} alt={label} className="w-full h-full object-cover" />
                          </div>
                          <div className="px-3 py-2 bg-white border-t border-slate-100">
                            <p className="text-xs font-semibold text-slate-700 line-clamp-2" title={label}>
                              {label}
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Documentos, Anexos e Vídeos */}
              {((viewingProject.documents && viewingProject.documents.length > 0) ||
                viewingProject.cycle_resolution) && (
                <div>
                  <h4 className="text-xs font-black uppercase tracking-widest text-slate-600 mb-2.5 flex items-center gap-2">
                    <Paperclip size={14} className="text-indigo-600" />
                    Anexos, Documentos e Vídeos (
                    {(viewingProject.documents?.length || 0) + (viewingProject.cycle_resolution ? 1 : 0)})
                  </h4>
                  <div className="space-y-3">
                    {viewingProject.cycle_resolution && (
                      <div className="p-3.5 rounded-2xl bg-indigo-50/50 border border-indigo-200/80 space-y-2">
                        <div className="flex items-center justify-between gap-3">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span className="p-2 rounded-xl border shrink-0 text-adasa-dark bg-white border-indigo-200">
                              <FileText size={15} />
                            </span>
                            <div className="min-w-0">
                              <p className="text-xs font-bold text-slate-800 truncate">
                                {formatPdiResolutionTitle(viewingProject.cycle_resolution)}
                              </p>
                              <p className="text-[10px] text-indigo-700 font-semibold">
                                Resolução de aprovação do {viewingProject.cycle}
                                {viewingProject.cycle_resolution.situacao
                                  ? ` • ${viewingProject.cycle_resolution.situacao}`
                                  : ""}
                              </p>
                            </div>
                          </div>
                          {isSafeExternalUrl(viewingProject.cycle_resolution.link) && (
                            <a
                              href={viewingProject.cycle_resolution.link}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="px-3 py-1.5 rounded-xl bg-white hover:bg-indigo-50 border border-indigo-200 text-indigo-700 text-[11px] font-bold flex items-center gap-1 shrink-0"
                            >
                              <ExternalLink size={12} /> Abrir
                            </a>
                          )}
                        </div>
                        {viewingProject.cycle_resolution.ementa && (
                          <p className="text-[11px] text-slate-600 leading-relaxed line-clamp-2">
                            {viewingProject.cycle_resolution.ementa}
                          </p>
                        )}
                      </div>
                    )}
                    {(viewingProject.documents || []).map((doc) => {
                      const meta = getDocumentCategoryMeta(doc.file_category);
                      const IconComp = meta.icon;
                      const isDirectVideo =
                        doc.file_category === "video" && !doc.external_url && doc.url.startsWith("/api/reg/pdi/media/");
                      return (
                        <div key={doc.id} className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-2.5">
                          <div className="flex items-center justify-between gap-3">
                            <div className="flex items-center gap-2.5 min-w-0">
                              <span className={`p-2 rounded-xl border shrink-0 ${meta.color}`}>
                                <IconComp size={15} />
                              </span>
                              <div className="min-w-0">
                                <p className="text-xs font-bold text-slate-800 truncate">{doc.file_name}</p>
                                <p className="text-[10px] text-slate-400 font-semibold">
                                  {meta.label} {doc.file_size ? `• ${formatFileSize(doc.file_size)}` : "• Link externo"}
                                </p>
                              </div>
                            </div>
                            {isSafeExternalUrl(doc.url) && (
                              <div className="flex items-center gap-2 shrink-0">
                                <a
                                  href={doc.url}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="px-3 py-1.5 rounded-xl bg-white hover:bg-indigo-50 border border-slate-200 text-indigo-700 text-[11px] font-bold flex items-center gap-1"
                                >
                                  <ExternalLink size={12} /> Abrir
                                </a>
                                {!doc.external_url && (
                                  <a
                                    href={`${doc.url}?download=1`}
                                    download={doc.file_name}
                                    className="px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-bold flex items-center gap-1"
                                  >
                                    <Download size={12} /> Baixar
                                  </a>
                                )}
                              </div>
                            )}
                          </div>
                          {isDirectVideo && (
                            <video controls className="w-full max-h-72 rounded-xl bg-black">
                              <source src={doc.url} type={doc.mime_type} />
                            </video>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="p-4 bg-slate-50 border-t border-slate-100 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  const target = viewingProject;
                  setViewingProject(null);
                  handleOpenEditProject(target);
                }}
                className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black uppercase tracking-wider flex items-center gap-1.5 cursor-pointer"
              >
                <Edit2 size={14} /> Editar Projeto
              </button>
              <button
                type="button"
                onClick={() => setViewingProject(null)}
                className="px-4 py-2 rounded-xl bg-white hover:bg-slate-100 border border-slate-200 text-slate-700 text-xs font-bold cursor-pointer"
              >
                Fechar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================== MEMBER CURRICULUM MODAL ==================== */}
      {viewingMember && (
        <div
          className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-[70] flex items-center justify-center p-4"
          onClick={() => setViewingMember(null)}
        >
          <div
            className="bg-white rounded-3xl w-full max-w-lg p-6 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h4 className="text-lg font-black text-slate-800">{viewingMember.name}</h4>
                <span
                  className={`inline-flex mt-1 px-2.5 py-0.5 text-[10px] font-black uppercase rounded-full ${getRoleBadgeClasses(
                    viewingMember.role
                  )}`}
                >
                  {viewingMember.role}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setViewingMember(null)}
                className="p-1.5 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 max-h-72 overflow-y-auto">
              <p className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-1.5">Currículo</p>
              <p className="text-xs text-slate-700 leading-relaxed whitespace-pre-line">
                {viewingMember.curriculum || "Currículo não informado."}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* ==================== IMAGE LIGHTBOX ==================== */}
      {lightboxImage && (
        <div
          className="fixed inset-0 bg-slate-950/85 backdrop-blur-sm z-[80] flex items-center justify-center p-4"
          onClick={() => setLightboxImage(null)}
        >
          <div className="relative max-w-4xl w-full flex flex-col items-center" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              onClick={() => setLightboxImage(null)}
              className="absolute -top-12 right-0 p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white cursor-pointer"
            >
              <X size={20} />
            </button>
            <img
              src={lightboxImage.url}
              alt={lightboxImage.caption?.trim() || lightboxImage.file_name}
              className="max-h-[80vh] rounded-2xl shadow-2xl object-contain bg-black"
            />
            <p className="text-sm text-white font-semibold mt-3 text-center max-w-2xl">
              {lightboxImage.caption?.trim() || lightboxImage.file_name}
            </p>
            {lightboxImage.caption?.trim() && (
              <p className="text-[11px] text-white/60 mt-1">{lightboxImage.file_name}</p>
            )}
          </div>
        </div>
      )}

      {/* ==================== DELETE CONFIRM MODAL ==================== */}
      {deleteConfirm && (
        <div
          className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-[90] flex items-center justify-center p-4"
          onClick={() => setDeleteConfirm(null)}
        >
          <div
            className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-200 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
                <AlertTriangle size={22} />
              </div>
              <div>
                <h4 className="text-base font-black text-slate-800">Confirmar Exclusão</h4>
                <p className="text-xs text-slate-500 mt-0.5">Esta ação não poderá ser desfeita.</p>
              </div>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed bg-slate-50 p-3.5 rounded-xl border border-slate-200">
              Deseja realmente excluir{" "}
              <strong className="text-slate-900">&ldquo;{deleteConfirm.label}&rdquo;</strong>?
            </p>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setDeleteConfirm(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-bold cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={executeConfirmedDelete}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-black uppercase tracking-wider cursor-pointer"
              >
                Excluir
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
