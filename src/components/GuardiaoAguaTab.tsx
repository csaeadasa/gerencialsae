import * as React from "react";
import { useState, useEffect, useMemo } from "react";
import {
  Plus,
  Edit2,
  Trash2,
  Search,
  X,
  Download,
  ArrowUpDown,
  ArrowDown,
  ArrowUp,
  Building2,
  Image as ImageIcon,
  Eye,
  Upload,
  Check,
  ExternalLink,
  Calendar,
  Award,
  Droplets,
  Globe,
  Phone,
  Mail,
  User,
  AlertTriangle,
  Wrench,
  MapPin,
  Star,
  BookOpen,
  FileText,
  Link2,
  Smartphone,
  Monitor,
} from "lucide-react";
import * as XLSX from "xlsx";

export interface GuardiaoCompany {
  id: number;
  name: string;
  description: string;
  website: string;
  contact_name: string;
  phone: string;
  email: string;
  award_count?: number;
  created_at?: string;
}

export interface GuardiaoEventImage {
  id: number;
  event_id: number;
  file_name: string;
  mime_type: string;
  file_size: number;
  caption?: string;
  is_cover?: boolean;
  url: string;
  created_at?: string;
}

export interface GuardiaoEvent {
  id: number;
  award_edition: string;
  event_date: string | null;
  location: string;
  description: string;
  award_count?: number;
  cover_image_id?: number | null;
  images: GuardiaoEventImage[];
  created_at?: string;
  updated_at?: string;
}

export interface GuardiaoImageItem {
  id: number;
  award_id: number;
  file_name: string;
  mime_type: string;
  file_size: number;
  caption?: string;
  url: string;
  created_at?: string;
}

export interface GuardiaoAward {
  id: number;
  event_id?: number | null;
  award_edition: string;
  award_year: number | null;
  awardee_name: string;
  category: string;
  system_description: string;
  alternative_sources: string[];
  non_potable_uses: string[];
  treatment_technology: string;
  implementation_date: string;
  company_id: number | null;
  company: GuardiaoCompany | null;
  images: GuardiaoImageItem[];
  created_at?: string;
  updated_at?: string;
}

export interface GuardiaoPresentation {
  id: number;
  about_award: string;
  updated_at: string | null;
}

export interface GuardiaoResolutionSummary {
  id: number;
  especie: string;
  numero: number | null;
  ano: number | null;
  data: string;
  ementa: string;
  situacao: string;
  area: string;
  segmento: string;
  tipo: string;
  link: string;
  imagem_capa?: string;
}

export interface GuardiaoPublicationSummary {
  id: number;
  titulo_assunto: string;
  descricao: string;
  tipo_documento: string;
  responsavel_autor: string;
  data_publicacao: string;
  link_acesso: string;
  observacoes: string;
  imagem_capa?: string;
  formato_capa?: "retrato" | "paisagem";
}

export interface GuardiaoDocumentLink {
  id: number;
  doc_source: "resolution" | "publication";
  resolution_id: number | null;
  publication_id: number | null;
  notes: string;
  created_at?: string;
  resolution: GuardiaoResolutionSummary | null;
  publication: GuardiaoPublicationSummary | null;
}

export function parseGuardiaoPresentationParagraphs(text: string | null | undefined): string[] {
  return String(text || "")
    .split(/\n\s*\n/)
    .map((p) => p.replace(/\n+/g, " ").trim())
    .filter(Boolean);
}

interface GuardiaoAguaTabProps {
  showToast: (title: string, message: string, type: "success" | "error" | "warning" | "info") => void;
  currentUser?: { name?: string; email?: string } | null;
}

const AWARD_EDITION_OPTIONS = [
  "Prêmio Guardião da Água 2022",
  "Prêmio Guardião da Água 2023",
  "Prêmio Guardião da Água 2024",
  "Prêmio Guardião da Água 2025",
  "Prêmio Guardião da Água 2026",
] as const;

const CATEGORY_OPTIONS = [
  "Pública",
  "Residencial",
  "Comercial",
  "Industrial",
] as const;

const ALTERNATIVE_SOURCE_OPTIONS = [
  "Água de chuva",
  "Água clara",
  "Água cinza",
  "Água residuária",
] as const;

const NON_POTABLE_USE_OPTIONS = [
  "Descarga de bacias sanitárias e mictórios",
  "Lavagem de logradouros, pátios, garagens e áreas externas",
  "Lavagem de veículos",
  "Irrigação para fins paisagísticos",
  "Uso ornamental (fontes, chafarizes e lagos)",
  "Lavagem de roupas",
  "Reserva técnica de incêndio",
] as const;

function isSafeExternalUrl(url: string): boolean {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

function formatDateBR(isoDate: string | null | undefined): string {
  if (!isoDate) return "--";
  const match = String(isoDate).match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (match) return `${match[3]}/${match[2]}/${match[1]}`;
  return String(isoDate);
}

function getCategoryStyle(category: string): string {
  switch (category) {
    case "Pública":
      return "bg-blue-50 text-adasa-dark border-blue-200";
    case "Residencial":
      return "bg-emerald-50 text-emerald-700 border-emerald-200";
    case "Comercial":
      return "bg-amber-50 text-amber-800 border-amber-200";
    case "Industrial":
      return "bg-slate-100 text-slate-700 border-slate-300";
    default:
      return "bg-slate-50 text-slate-700 border-slate-200";
  }
}

function extractYearFromEdition(edition: string): number | null {
  const match = edition.match(/\b(20\d{2}|19\d{2})\b/);
  return match ? Number.parseInt(match[1], 10) : null;
}

function isSafeImageSrc(src: string | null | undefined): boolean {
  if (!src) return false;
  const trimmed = src.trim();
  if (/^data:image\/(?:png|jpeg|jpg|gif|webp);base64,/i.test(trimmed)) return true;
  return isSafeExternalUrl(trimmed);
}

function formatResolutionTitle(res: Pick<GuardiaoResolutionSummary, "especie" | "numero" | "ano">): string {
  const especie = (res.especie || "Resolução").trim();
  const num = res.numero !== null && res.numero !== undefined ? String(res.numero) : "--";
  const ano = res.ano !== null && res.ano !== undefined ? String(res.ano) : "--";
  return `${especie} nº ${num}/${ano}`;
}

export function GuardiaoAguaTab({ showToast }: GuardiaoAguaTabProps) {
  const [activeSubView, setActiveSubView] = useState<
    "presentation" | "awards" | "events" | "companies" | "documents"
  >("awards");

  // Server data
  const [awards, setAwards] = useState<GuardiaoAward[]>([]);
  const [events, setEvents] = useState<GuardiaoEvent[]>([]);
  const [companies, setCompanies] = useState<GuardiaoCompany[]>([]);
  const [documents, setDocuments] = useState<GuardiaoDocumentLink[]>([]);
  const [availableResolutions, setAvailableResolutions] = useState<GuardiaoResolutionSummary[]>([]);
  const [availablePublications, setAvailablePublications] = useState<GuardiaoPublicationSummary[]>([]);
  const [presentation, setPresentation] = useState<GuardiaoPresentation | null>(null);
  const [presentationAbout, setPresentationAbout] = useState("");
  const [isSavingPresentation, setIsSavingPresentation] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  // Filters & sorting (Awards)
  const [searchQuery, setSearchQuery] = useState("");
  const [filterEdition, setFilterEdition] = useState("TODOS");
  const [filterCategory, setFilterCategory] = useState("TODOS");
  const [filterSource, setFilterSource] = useState("TODOS");
  const [filterCompany, setFilterCompany] = useState("TODOS");
  const [sortConfig, setSortConfig] = useState<{
    key: "award_year" | "award_edition" | "awardee_name" | "category" | "implementation_date";
    direction: "asc" | "desc";
  }>({ key: "award_year", direction: "desc" });

  // Filters (Events & Companies)
  const [eventSearchQuery, setEventSearchQuery] = useState("");
  const [companySearchQuery, setCompanySearchQuery] = useState("");

  // Award Form Modal State
  const [isAwardModalOpen, setIsAwardModalOpen] = useState(false);
  const [editingAwardId, setEditingAwardId] = useState<number | null>(null);
  const [isSavingAward, setIsSavingAward] = useState(false);
  const [formEventId, setFormEventId] = useState<string>("");
  const [formAwardEdition, setFormAwardEdition] = useState<string>("");
  const [formAwardYear, setFormAwardYear] = useState<string>("");
  const [formAwardeeName, setFormAwardeeName] = useState("");
  const [formCategory, setFormCategory] = useState<string>(CATEGORY_OPTIONS[0]);
  const [formSystemDescription, setFormSystemDescription] = useState("");
  const [formAlternativeSources, setFormAlternativeSources] = useState<string[]>([]);
  const [formNonPotableUses, setFormNonPotableUses] = useState<string[]>([]);
  const [formTreatmentTechnology, setFormTreatmentTechnology] = useState("");
  const [formImplementationDate, setFormImplementationDate] = useState("");
  const [formCompanyId, setFormCompanyId] = useState<string>("");

  // Images state inside award modal
  const [existingImages, setExistingImages] = useState<GuardiaoImageItem[]>([]);
  const [originalImageCaptions, setOriginalImageCaptions] = useState<Record<number, string>>({});
  const [savingCaptionId, setSavingCaptionId] = useState<number | null>(null);
  const [pendingImages, setPendingImages] = useState<
    { id: string; file: File; previewUrl: string; caption: string }[]
  >([]);

  // Event Form Modal State (Modelo Novo Evento PDI)
  const [isEventModalOpen, setIsEventModalOpen] = useState(false);
  const [editingEventId, setEditingEventId] = useState<number | null>(null);
  const [isSavingEvent, setIsSavingEvent] = useState(false);
  const [autoSelectCreatedEvent, setAutoSelectCreatedEvent] = useState(false);
  const [eventFormEdition, setEventFormEdition] = useState("");
  const [eventFormDate, setEventFormDate] = useState("");
  const [eventFormLocation, setEventFormLocation] = useState("");
  const [eventFormDescription, setEventFormDescription] = useState("");
  const [existingEventImages, setExistingEventImages] = useState<GuardiaoEventImage[]>([]);
  const [originalEventImageCaptions, setOriginalEventImageCaptions] = useState<Record<number, string>>({});
  const [savingEventCaptionId, setSavingEventCaptionId] = useState<number | null>(null);
  const [pendingEventImages, setPendingEventImages] = useState<
    { id: string; file: File; previewUrl: string; caption: string }[]
  >([]);
  const [selectedEventCoverKey, setSelectedEventCoverKey] = useState<string | null>(null);

  // Company Form Modal State
  const [isCompanyModalOpen, setIsCompanyModalOpen] = useState(false);
  const [editingCompanyId, setEditingCompanyId] = useState<number | null>(null);
  const [isSavingCompany, setIsSavingCompany] = useState(false);
  const [autoSelectCreatedCompany, setAutoSelectCreatedCompany] = useState(false);
  const [companyFormName, setCompanyFormName] = useState("");
  const [companyFormDescription, setCompanyFormDescription] = useState("");
  const [companyFormWebsite, setCompanyFormWebsite] = useState("");
  const [companyFormContactName, setCompanyFormContactName] = useState("");
  const [companyFormPhone, setCompanyFormPhone] = useState("");
  const [companyFormEmail, setCompanyFormEmail] = useState("");

  // Filters (Documents) & Document Modal State
  const [docSearchQuery, setDocSearchQuery] = useState("");
  const [docSourceFilter, setDocSourceFilter] = useState<"TODOS" | "resolution" | "publication">("TODOS");
  const [isDocModalOpen, setIsDocModalOpen] = useState(false);
  const [docFormTarget, setDocFormTarget] = useState<"resolution" | "publication">("publication");
  const [docFormAction, setDocFormAction] = useState<"link" | "create">("link");
  const [isSavingDoc, setIsSavingDoc] = useState(false);
  const [docLinkSearch, setDocLinkSearch] = useState("");
  const [docSelectedId, setDocSelectedId] = useState("");
  const [docLinkNotes, setDocLinkNotes] = useState("");

  // Create Publication form fields (synced with Publicações module)
  const [pubTitulo, setPubTitulo] = useState("");
  const [pubDescricao, setPubDescricao] = useState("");
  const [pubTipoDoc, setPubTipoDoc] = useState("Relatório de Atividades");
  const [pubAutor, setPubAutor] = useState("Superintendência");
  const [pubDataPub, setPubDataPub] = useState("");
  const [pubLink, setPubLink] = useState("");
  const [pubImagemCapa, setPubImagemCapa] = useState("");
  const [pubFormatoCapa, setPubFormatoCapa] = useState<"retrato" | "paisagem">("retrato");
  const [pubObservacoes, setPubObservacoes] = useState("");

  // Create Resolution form fields (synced with Resoluções module)
  const [resEspecie, setResEspecie] = useState("Resolução");
  const [resNumero, setResNumero] = useState("");
  const [resAno, setResAno] = useState(String(new Date().getFullYear()));
  const [resData, setResData] = useState("");
  const [resEmenta, setResEmenta] = useState("");
  const [resSituacao, setResSituacao] = useState("Vigente");
  const [resArea, setResArea] = useState("Saneamento Básico");
  const [resSegmento, setResSegmento] = useState("");
  const [resTipo, setResTipo] = useState("Principal");
  const [resLink, setResLink] = useState("");
  const [resImagemCapa, setResImagemCapa] = useState("");

  // Edit link notes modal state
  const [editingDocNote, setEditingDocNote] = useState<{
    id: number;
    title: string;
    notes: string;
  } | null>(null);
  const [isSavingDocNote, setIsSavingDocNote] = useState(false);

  // Detail & Lightbox modals
  const [viewingAward, setViewingAward] = useState<GuardiaoAward | null>(null);
  const [lightboxImage, setLightboxImage] = useState<{ url: string; name: string } | null>(null);

  // In-app Delete Confirmation Modal
  const [deleteConfirm, setDeleteConfirm] = useState<{
    type: "award" | "company" | "image" | "event" | "event_image" | "document";
    id: number;
    label: string;
  } | null>(null);

  const loadAllData = async () => {
    setIsLoading(true);
    try {
      const [awardsRes, compRes, eventsRes, presRes, docsRes, allResolutionsRes, allPubsRes] =
        await Promise.all([
          fetch("/api/reg/guardiao/awards", { credentials: "same-origin" }),
          fetch("/api/reg/guardiao/companies", { credentials: "same-origin" }),
          fetch("/api/reg/guardiao/events", { credentials: "same-origin" }).catch(() => null),
          fetch("/api/reg/guardiao/presentation", { credentials: "same-origin" }).catch(() => null),
          fetch("/api/reg/guardiao/documents", { credentials: "same-origin" }).catch(() => null),
          fetch("/api/resolutions", { credentials: "same-origin" }).catch(() => null),
          fetch("/api/publications", { credentials: "same-origin" }).catch(() => null),
        ]);
      const [awardsJson, compJson, eventsJson, presJson, docsJson, allResJson, allPubsJson] =
        await Promise.all([
          awardsRes.json(),
          compRes.json(),
          eventsRes
            ? eventsRes.json().catch(() => ({ success: false, data: [] }))
            : Promise.resolve({ success: false, data: [] }),
          presRes
            ? presRes.json().catch(() => ({ success: false, data: null }))
            : Promise.resolve({ success: false, data: null }),
          docsRes
            ? docsRes.json().catch(() => ({ success: false, data: [] }))
            : Promise.resolve({ success: false, data: [] }),
          allResolutionsRes
            ? allResolutionsRes.json().catch(() => ({ success: false, data: [] }))
            : Promise.resolve({ success: false, data: [] }),
          allPubsRes
            ? allPubsRes.json().catch(() => ({ success: false, data: [] }))
            : Promise.resolve({ success: false, data: [] }),
        ]);

      if (awardsJson.success) {
        const nextAwards: GuardiaoAward[] = awardsJson.data || [];
        setAwards(nextAwards);
        setViewingAward((prev) => (prev ? nextAwards.find((a) => a.id === prev.id) || null : null));
      } else {
        showToast("Erro", awardsJson.error || "Erro ao carregar registros do Prêmio Guardião da Água.", "error");
      }

      if (compJson.success) {
        setCompanies(compJson.data || []);
      }

      if (eventsJson?.success && Array.isArray(eventsJson.data)) {
        setEvents(eventsJson.data);
      }

      if (presJson?.success && presJson.data) {
        const loadedPres: GuardiaoPresentation = presJson.data;
        setPresentation(loadedPres);
        setPresentationAbout(loadedPres.about_award || "");
      }

      if (docsJson?.success && Array.isArray(docsJson.data)) {
        setDocuments(docsJson.data);
      }

      if (allResJson?.success && Array.isArray(allResJson.data)) {
        setAvailableResolutions(allResJson.data);
      }

      if (allPubsJson?.success && Array.isArray(allPubsJson.data)) {
        setAvailablePublications(allPubsJson.data);
      }
    } catch (error) {
      console.error("Erro ao carregar módulo Prêmio Guardião da Água:", error);
      showToast("Erro", "Não foi possível conectar ao servidor para carregar os dados.", "error");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadAllData();
  }, []);

  const handleSavePresentation = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSavingPresentation(true);
    try {
      const res = await fetch("/api/reg/guardiao/presentation", {
        method: "PUT",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ about_award: presentationAbout.trim() }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || "Erro ao salvar apresentação do Prêmio Guardião da Água.");
      }
      const saved: GuardiaoPresentation = json.data;
      setPresentation(saved);
      setPresentationAbout(saved.about_award || "");
      showToast("Sucesso", "Apresentação do Prêmio Guardião da Água salva com sucesso!", "success");
    } catch (err: any) {
      showToast("Erro", err.message || "Erro ao salvar apresentação.", "error");
    } finally {
      setIsSavingPresentation(false);
    }
  };

  const clearPendingImages = () => {
    pendingImages.forEach((p) => URL.revokeObjectURL(p.previewUrl));
    setPendingImages([]);
  };

  const clearPendingEventImages = () => {
    pendingEventImages.forEach((p) => URL.revokeObjectURL(p.previewUrl));
    setPendingEventImages([]);
  };

  const deriveYearFromEvent = (ev: GuardiaoEvent): string => {
    if (ev.event_date && /^\d{4}/.test(ev.event_date)) {
      return ev.event_date.slice(0, 4);
    }
    const extracted = extractYearFromEdition(ev.award_edition);
    return extracted ? String(extracted) : "";
  };

  const handleSelectAwardEvent = (selectedValue: string) => {
    if (!selectedValue) {
      setFormEventId("");
      setFormAwardEdition("");
      return;
    }
    if (selectedValue.startsWith("legacy:")) {
      const legacyEdition = selectedValue.slice("legacy:".length);
      setFormEventId("");
      setFormAwardEdition(legacyEdition);
      const yr = extractYearFromEdition(legacyEdition);
      if (yr) setFormAwardYear(String(yr));
      return;
    }
    const matched = events.find((ev) => String(ev.id) === selectedValue);
    if (matched) {
      setFormEventId(String(matched.id));
      setFormAwardEdition(matched.award_edition);
      const yr = deriveYearFromEvent(matched);
      if (yr) setFormAwardYear(yr);
    }
  };

  const toggleAlternativeSource = (source: string) => {
    setFormAlternativeSources((prev) =>
      prev.includes(source) ? prev.filter((item) => item !== source) : [...prev, source]
    );
  };

  const toggleNonPotableUse = (useOption: string) => {
    setFormNonPotableUses((prev) =>
      prev.includes(useOption) ? prev.filter((item) => item !== useOption) : [...prev, useOption]
    );
  };

  // Open new award modal
  const handleOpenNewAward = () => {
    clearPendingImages();
    setEditingAwardId(null);
    const defaultEvent = events[0] || null;
    if (defaultEvent) {
      setFormEventId(String(defaultEvent.id));
      setFormAwardEdition(defaultEvent.award_edition);
      setFormAwardYear(deriveYearFromEvent(defaultEvent));
    } else {
      setFormEventId("");
      setFormAwardEdition("");
      setFormAwardYear(String(new Date().getFullYear()));
    }
    setFormAwardeeName("");
    setFormCategory(CATEGORY_OPTIONS[0]);
    setFormSystemDescription("");
    setFormAlternativeSources([]);
    setFormNonPotableUses([]);
    setFormTreatmentTechnology("");
    setFormImplementationDate("");
    setFormCompanyId("");
    setExistingImages([]);
    setOriginalImageCaptions({});
    setIsAwardModalOpen(true);
  };

  // Open edit award modal
  const handleOpenEditAward = (award: GuardiaoAward) => {
    clearPendingImages();
    setEditingAwardId(award.id);
    const matchedEvent =
      (award.event_id ? events.find((ev) => ev.id === award.event_id) : null) ||
      events.find(
        (ev) =>
          ev.award_edition.trim().toLowerCase() === (award.award_edition || "").trim().toLowerCase()
      ) ||
      null;
    setFormEventId(matchedEvent ? String(matchedEvent.id) : "");
    setFormAwardEdition(matchedEvent ? matchedEvent.award_edition : award.award_edition || "");
    setFormAwardYear(award.award_year !== null && award.award_year !== undefined ? String(award.award_year) : "");
    setFormAwardeeName(award.awardee_name || "");
    setFormCategory(award.category || CATEGORY_OPTIONS[0]);
    setFormSystemDescription(award.system_description || "");
    setFormAlternativeSources(Array.isArray(award.alternative_sources) ? award.alternative_sources : []);
    setFormNonPotableUses(Array.isArray(award.non_potable_uses) ? award.non_potable_uses : []);
    setFormTreatmentTechnology(award.treatment_technology || "");
    setFormImplementationDate(award.implementation_date || "");
    setFormCompanyId(award.company_id ? String(award.company_id) : "");
    const imgs = (award.images || []).map((img) => ({ ...img, caption: img.caption || "" }));
    setExistingImages(imgs);
    const captionMap: Record<number, string> = {};
    imgs.forEach((img) => {
      captionMap[img.id] = img.caption || "";
    });
    setOriginalImageCaptions(captionMap);
    setIsAwardModalOpen(true);
  };

  const handleExistingImageCaptionChange = (imgId: number, value: string) => {
    setExistingImages((prev) =>
      prev.map((img) => (img.id === imgId ? { ...img, caption: value } : img))
    );
  };

  const handlePendingImageCaptionChange = (pendingId: string, value: string) => {
    setPendingImages((prev) =>
      prev.map((item) => (item.id === pendingId ? { ...item, caption: value } : item))
    );
  };

  const handleSaveSingleCaption = async (img: GuardiaoImageItem) => {
    setSavingCaptionId(img.id);
    try {
      const caption = (img.caption || "").trim();
      const res = await fetch(`/api/reg/guardiao/media/${img.id}`, {
        method: "PUT",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ caption }),
      });
      const json = await res.json();
      if (json.success) {
        setExistingImages((prev) =>
          prev.map((item) => (item.id === img.id ? { ...item, caption } : item))
        );
        setOriginalImageCaptions((prev) => ({ ...prev, [img.id]: caption }));
        setAwards((prev) =>
          prev.map((award) =>
            award.id === img.award_id
              ? {
                  ...award,
                  images: award.images.map((m) => (m.id === img.id ? { ...m, caption } : m)),
                }
              : award
          )
        );
        showToast("Legenda salva", "A legenda da foto foi atualizada com sucesso.", "success");
      } else {
        showToast("Erro", json.error || "Não foi possível salvar a legenda da foto.", "error");
      }
    } catch {
      showToast("Erro", "Falha ao atualizar a legenda da foto.", "error");
    } finally {
      setSavingCaptionId(null);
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

  // Submit Award Form
  const handleSubmitAward = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formAwardEdition.trim() || !formAwardeeName.trim()) {
      showToast("Campos obrigatórios", "Preencha pelo menos a Premiação e o nome do Premiado.", "warning");
      return;
    }

    const parsedYear = formAwardYear.trim() ? Number.parseInt(formAwardYear, 10) : null;
    if (formAwardYear.trim() && (!Number.isFinite(parsedYear) || parsedYear! < 1900 || parsedYear! > 2100)) {
      showToast("Ano inválido", "Informe um ano válido no formato AAAA (ex.: 2025).", "warning");
      return;
    }

    setIsSavingAward(true);
    try {
      const payload = {
        event_id: formEventId ? Number(formEventId) : null,
        award_edition: formAwardEdition.trim(),
        award_year: parsedYear,
        awardee_name: formAwardeeName.trim(),
        category: formCategory,
        system_description: formSystemDescription.trim(),
        alternative_sources: formAlternativeSources,
        non_potable_uses: formNonPotableUses,
        treatment_technology: formTreatmentTechnology.trim(),
        implementation_date: formImplementationDate.trim(),
        company_id: formCompanyId ? Number(formCompanyId) : null,
        ...(editingAwardId
          ? {
              image_captions: existingImages.map((img) => ({
                id: img.id,
                caption: (img.caption || "").trim(),
              })),
            }
          : {}),
      };

      const url = editingAwardId
        ? `/api/reg/guardiao/awards/${editingAwardId}`
        : "/api/reg/guardiao/awards";
      const method = editingAwardId ? "PUT" : "POST";

      const response = await fetch(url, {
        method,
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await response.json();

      if (!json.success) {
        showToast("Erro", json.error || "Não foi possível salvar o registro.", "error");
        return;
      }

      const savedAwardId: number = editingAwardId || json.data.id;

      if (pendingImages.length > 0) {
        const imgForm = new FormData();
        pendingImages.forEach((p) => imgForm.append("files", p.file));
        imgForm.append(
          "captions",
          JSON.stringify(pendingImages.map((p) => (p.caption || "").trim()))
        );
        const uploadRes = await fetch(`/api/reg/guardiao/awards/${savedAwardId}/images`, {
          method: "POST",
          credentials: "same-origin",
          body: imgForm,
        });
        const uploadJson = await uploadRes.json();
        if (!uploadJson.success) {
          showToast(
            "Aviso",
            uploadJson.error || "Registro salvo, mas houve erro ao enviar algumas imagens.",
            "warning"
          );
        }
      }

      showToast(
        "Sucesso",
        editingAwardId
          ? "Registro do Prêmio Guardião da Água atualizado com sucesso!"
          : "Registro do Prêmio Guardião da Água cadastrado com sucesso!",
        "success"
      );
      clearPendingImages();
      setIsAwardModalOpen(false);
      await loadAllData();
    } catch (error) {
      console.error(error);
      showToast("Erro", "Falha ao salvar o registro do Prêmio Guardião da Água.", "error");
    } finally {
      setIsSavingAward(false);
    }
  };

  // Company Modal Handlers
  const handleOpenNewCompany = (autoSelectForAward = false) => {
    setEditingCompanyId(null);
    setCompanyFormName("");
    setCompanyFormDescription("");
    setCompanyFormWebsite("");
    setCompanyFormContactName("");
    setCompanyFormPhone("");
    setCompanyFormEmail("");
    setAutoSelectCreatedCompany(autoSelectForAward);
    setIsCompanyModalOpen(true);
  };

  const handleOpenEditCompany = (company: GuardiaoCompany) => {
    setEditingCompanyId(company.id);
    setCompanyFormName(company.name || "");
    setCompanyFormDescription(company.description || "");
    setCompanyFormWebsite(company.website || "");
    setCompanyFormContactName(company.contact_name || "");
    setCompanyFormPhone(company.phone || "");
    setCompanyFormEmail(company.email || "");
    setAutoSelectCreatedCompany(false);
    setIsCompanyModalOpen(true);
  };

  const handleSubmitCompany = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!companyFormName.trim()) {
      showToast("Campo obrigatório", "Informe o nome da empresa responsável.", "warning");
      return;
    }

    setIsSavingCompany(true);
    try {
      const url = editingCompanyId
        ? `/api/reg/guardiao/companies/${editingCompanyId}`
        : "/api/reg/guardiao/companies";
      const method = editingCompanyId ? "PUT" : "POST";

      const response = await fetch(url, {
        method,
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: companyFormName.trim(),
          description: companyFormDescription.trim(),
          website: companyFormWebsite.trim(),
          contact_name: companyFormContactName.trim(),
          phone: companyFormPhone.trim(),
          email: companyFormEmail.trim(),
        }),
      });
      const json = await response.json();

      if (json.success && json.data) {
        showToast(
          "Sucesso",
          editingCompanyId
            ? "Empresa responsável atualizada com sucesso!"
            : "Empresa responsável cadastrada com sucesso!",
          "success"
        );
        if (autoSelectCreatedCompany && !editingCompanyId && json.data.id) {
          setFormCompanyId(String(json.data.id));
        }
        setIsCompanyModalOpen(false);
        await loadAllData();
      } else {
        showToast("Erro", json.error || "Não foi possível salvar a empresa.", "error");
      }
    } catch {
      showToast("Erro", "Falha ao salvar empresa responsável.", "error");
    } finally {
      setIsSavingCompany(false);
    }
  };

  // Event Modal Handlers (Modelo Novo Evento PDI)
  const handleOpenNewEvent = (autoSelectForAward = false) => {
    clearPendingEventImages();
    setEditingEventId(null);
    setEventFormEdition("");
    setEventFormDate("");
    setEventFormLocation("");
    setEventFormDescription("");
    setExistingEventImages([]);
    setOriginalEventImageCaptions({});
    setSelectedEventCoverKey(null);
    setAutoSelectCreatedEvent(autoSelectForAward);
    setIsEventModalOpen(true);
  };

  const handleOpenEditEvent = (ev: GuardiaoEvent) => {
    clearPendingEventImages();
    setEditingEventId(ev.id);
    setEventFormEdition(ev.award_edition || "");
    setEventFormDate((ev.event_date || "").slice(0, 10));
    setEventFormLocation(ev.location || "");
    setEventFormDescription(ev.description || "");
    const imgs = (ev.images || []).map((img) => ({ ...img, caption: img.caption || "" }));
    setExistingEventImages(imgs);
    const captionMap: Record<number, string> = {};
    imgs.forEach((img) => {
      captionMap[img.id] = img.caption || "";
    });
    setOriginalEventImageCaptions(captionMap);
    const coverImg =
      imgs.find((img) => img.is_cover) ||
      (ev.cover_image_id ? imgs.find((img) => img.id === ev.cover_image_id) : null) ||
      imgs[0] ||
      null;
    setSelectedEventCoverKey(coverImg ? `existing:${coverImg.id}` : null);
    setAutoSelectCreatedEvent(false);
    setIsEventModalOpen(true);
  };

  const handleCloseEventModal = () => {
    clearPendingEventImages();
    setSelectedEventCoverKey(null);
    setAutoSelectCreatedEvent(false);
    setIsEventModalOpen(false);
  };

  const handleEventImagesSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files: File[] = Array.from(e.target.files || []);
    e.target.value = "";
    const allowedExt = /\.(png|jpe?g|gif|webp)$/i;
    const valid: { id: string; file: File; previewUrl: string; caption: string }[] = [];
    for (const file of files) {
      if (!allowedExt.test(file.name) || !/^image\/(png|jpe?g|gif|webp)$/i.test(file.type)) {
        showToast(
          "Formato não suportado",
          `"${file.name}" deve estar em formato PNG, JPG, GIF ou WEBP.`,
          "warning"
        );
        continue;
      }
      if (file.size > 15 * 1024 * 1024) {
        showToast("Imagem muito grande", `"${file.name}" excede 15 MB.`, "warning");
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
      setPendingEventImages((prev) => [...prev, ...valid]);
      setSelectedEventCoverKey((prev) => prev || `pending:${valid[0].id}`);
    }
  };

  const handleRemovePendingEventImage = (id: string) => {
    const nextPending = pendingEventImages.filter((item) => item.id !== id);
    const target = pendingEventImages.find((item) => item.id === id);
    if (target) URL.revokeObjectURL(target.previewUrl);
    setPendingEventImages(nextPending);
    if (selectedEventCoverKey === `pending:${id}`) {
      if (existingEventImages.length > 0) {
        setSelectedEventCoverKey(`existing:${existingEventImages[0].id}`);
      } else if (nextPending.length > 0) {
        setSelectedEventCoverKey(`pending:${nextPending[0].id}`);
      } else {
        setSelectedEventCoverKey(null);
      }
    }
  };

  const handleSaveEventImageCaption = async (imageId: number, caption: string) => {
    setSavingEventCaptionId(imageId);
    try {
      const res = await fetch(`/api/reg/guardiao/event-images/${imageId}`, {
        method: "PUT",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ caption: caption.trim() }),
      });
      const json = await res.json();
      if (json.success) {
        const cleanCaption = caption.trim();
        setOriginalEventImageCaptions((prev) => ({ ...prev, [imageId]: cleanCaption }));
        setExistingEventImages((prev) =>
          prev.map((img) => (img.id === imageId ? { ...img, caption: cleanCaption } : img))
        );
        showToast("Legenda salva", "Legenda da imagem atualizada.", "success");
        await loadAllData();
      } else {
        showToast("Erro", json.error || "Erro ao salvar legenda da imagem.", "error");
      }
    } catch {
      showToast("Erro", "Falha ao atualizar legenda da imagem.", "error");
    } finally {
      setSavingEventCaptionId(null);
    }
  };

  const handleSaveEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    const edition = eventFormEdition.trim();
    const eventDate = eventFormDate.trim();

    if (!edition) {
      showToast("Campo obrigatório", "Informe o nome da Premiação.", "warning");
      return;
    }
    if (!eventDate) {
      showToast("Campo obrigatório", "Informe a Data da Premiação.", "warning");
      return;
    }

    setIsSavingEvent(true);
    try {
      const selectedExistingCoverId =
        selectedEventCoverKey && selectedEventCoverKey.startsWith("existing:")
          ? Number(selectedEventCoverKey.slice("existing:".length))
          : null;

      const url =
        editingEventId !== null
          ? `/api/reg/guardiao/events/${editingEventId}`
          : "/api/reg/guardiao/events";
      const method = editingEventId !== null ? "PUT" : "POST";

      const res = await fetch(url, {
        method,
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          award_edition: edition,
          event_date: eventDate,
          location: eventFormLocation.trim(),
          description: eventFormDescription.trim(),
          ...(editingEventId !== null && selectedExistingCoverId
            ? { cover_image_id: selectedExistingCoverId }
            : {}),
        }),
      });
      const json = await res.json();
      if (!json.success || !json.data) {
        showToast("Erro", json.error || "Não foi possível salvar o evento de premiação.", "error");
        return;
      }

      const savedEvent: GuardiaoEvent = json.data;
      const savedEventId = Number(savedEvent.id);

      // Update modified captions on existing images
      if (editingEventId !== null) {
        for (const img of existingEventImages) {
          const nextCaption = (img.caption || "").trim();
          const prevCaption = (originalEventImageCaptions[img.id] || "").trim();
          if (nextCaption !== prevCaption) {
            await fetch(`/api/reg/guardiao/event-images/${img.id}`, {
              method: "PUT",
              credentials: "same-origin",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ caption: nextCaption }),
            });
          }
        }
      }

      // Upload pending images one-by-one (preserving cover selection)
      if (pendingEventImages.length > 0) {
        const failedImages: string[] = [];
        for (const item of pendingEventImages) {
          const fd = new FormData();
          fd.append("files", item.file);
          fd.append("captions", JSON.stringify([item.caption.trim()]));
          if (selectedEventCoverKey === `pending:${item.id}`) {
            fd.append("is_cover", "true");
          }
          const upRes = await fetch(`/api/reg/guardiao/events/${savedEventId}/images`, {
            method: "POST",
            credentials: "same-origin",
            body: fd,
          });
          const upJson = await upRes.json().catch(() => ({ success: false }));
          if (!upJson.success) {
            failedImages.push(item.file.name);
          }
        }
        if (failedImages.length > 0) {
          showToast(
            "Aviso no envio de imagens",
            `Evento salvo, mas algumas imagens falharam: ${failedImages.join(", ")}.`,
            "warning"
          );
        }
      }

      if (autoSelectCreatedEvent && editingEventId === null && savedEventId) {
        setFormEventId(String(savedEventId));
        setFormAwardEdition(savedEvent.award_edition || edition);
        const yr = deriveYearFromEvent(savedEvent);
        if (yr) setFormAwardYear(yr);
      }

      showToast(
        "Sucesso",
        editingEventId !== null
          ? "Evento de premiação atualizado com sucesso!"
          : "Evento de premiação cadastrado com sucesso!",
        "success"
      );
      clearPendingEventImages();
      setSelectedEventCoverKey(null);
      setAutoSelectCreatedEvent(false);
      setIsEventModalOpen(false);
      await loadAllData();
    } catch {
      showToast("Erro", "Falha ao salvar o evento de premiação.", "error");
    } finally {
      setIsSavingEvent(false);
    }
  };

  // Execute confirmed delete
  const executeConfirmedDelete = async () => {
    if (!deleteConfirm) return;
    const { type, id } = deleteConfirm;
    setDeleteConfirm(null);

    try {
      if (type === "award") {
        const res = await fetch(`/api/reg/guardiao/awards/${id}`, {
          method: "DELETE",
          credentials: "same-origin",
        });
        const json = await res.json();
        if (json.success) {
          showToast("Sucesso", "Registro excluído com sucesso!", "success");
          if (viewingAward?.id === id) setViewingAward(null);
          await loadAllData();
        } else {
          showToast("Erro", json.error || "Erro ao excluir registro.", "error");
        }
      } else if (type === "company") {
        const res = await fetch(`/api/reg/guardiao/companies/${id}`, {
          method: "DELETE",
          credentials: "same-origin",
        });
        const json = await res.json();
        if (json.success) {
          showToast("Sucesso", "Empresa excluída com sucesso!", "success");
          if (formCompanyId === String(id)) setFormCompanyId("");
          await loadAllData();
        } else {
          showToast("Erro", json.error || "Erro ao excluir empresa.", "error");
        }
      } else if (type === "image") {
        const res = await fetch(`/api/reg/guardiao/media/${id}`, {
          method: "DELETE",
          credentials: "same-origin",
        });
        const json = await res.json();
        if (json.success) {
          setExistingImages((prev) => prev.filter((img) => img.id !== id));
          showToast("Sucesso", "Imagem removida com sucesso!", "success");
          await loadAllData();
        } else {
          showToast("Erro", json.error || "Erro ao remover imagem.", "error");
        }
      } else if (type === "event") {
        const res = await fetch(`/api/reg/guardiao/events/${id}`, {
          method: "DELETE",
          credentials: "same-origin",
        });
        const json = await res.json();
        if (json.success) {
          showToast("Sucesso", "Evento de premiação excluído com sucesso!", "success");
          if (formEventId === String(id)) {
            setFormEventId("");
            setFormAwardEdition("");
          }
          await loadAllData();
        } else {
          showToast("Erro", json.error || "Erro ao excluir evento de premiação.", "error");
        }
      } else if (type === "event_image") {
        const res = await fetch(`/api/reg/guardiao/event-images/${id}`, {
          method: "DELETE",
          credentials: "same-origin",
        });
        const json = await res.json();
        if (json.success) {
          const remaining = existingEventImages.filter((img) => img.id !== id);
          setExistingEventImages(remaining);
          if (selectedEventCoverKey === `existing:${id}`) {
            if (remaining.length > 0) {
              setSelectedEventCoverKey(`existing:${remaining[0].id}`);
            } else if (pendingEventImages.length > 0) {
              setSelectedEventCoverKey(`pending:${pendingEventImages[0].id}`);
            } else {
              setSelectedEventCoverKey(null);
            }
          }
          showToast("Sucesso", "Imagem do evento removida com sucesso!", "success");
          await loadAllData();
        } else {
          showToast("Erro", json.error || "Erro ao remover imagem do evento.", "error");
        }
      } else if (type === "document") {
        const res = await fetch(`/api/reg/guardiao/documents/${id}`, {
          method: "DELETE",
          credentials: "same-origin",
        });
        const json = await res.json();
        if (json.success) {
          showToast(
            "Vínculo removido",
            "Documento desvinculado do Prêmio Guardião da Água. O registro original foi mantido em seu módulo.",
            "success"
          );
          await loadAllData();
        } else {
          showToast("Erro", json.error || "Erro ao desvincular documento.", "error");
        }
      }
    } catch {
      showToast("Erro", "Não foi possível concluir a exclusão.", "error");
    }
  };

  // Document Modal & Handlers (Resoluções e Publicações)
  const resetDocumentModalFields = (
    target: "resolution" | "publication",
    action: "link" | "create" = "link"
  ) => {
    setDocFormTarget(target);
    setDocFormAction(action);
    setDocLinkSearch("");
    setDocSelectedId("");
    setDocLinkNotes("");

    setPubTitulo("");
    setPubDescricao("");
    setPubTipoDoc("Relatório de Atividades");
    setPubAutor("Superintendência");
    setPubDataPub("");
    setPubLink("");
    setPubImagemCapa("");
    setPubFormatoCapa("retrato");
    setPubObservacoes("");

    setResEspecie("Resolução");
    setResNumero("");
    setResAno(String(new Date().getFullYear()));
    setResData("");
    setResEmenta("");
    setResSituacao("Vigente");
    setResArea("Saneamento Básico");
    setResSegmento("");
    setResTipo("Principal");
    setResLink("");
    setResImagemCapa("");
  };

  const handleOpenDocumentModal = (
    target: "resolution" | "publication",
    action: "link" | "create" = "link"
  ) => {
    resetDocumentModalFields(target, action);
    setIsDocModalOpen(true);
  };

  const handlePubCoverUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (file.size > 3 * 1024 * 1024) {
      showToast("Arquivo muito grande", "A imagem de capa deve ter no máximo 3 MB.", "error");
      return;
    }
    const reader = new FileReader();
    reader.onload = (event) => {
      if (event.target?.result) {
        const base64 = event.target.result as string;
        setPubImagemCapa(base64);
        const img = new Image();
        img.onload = () => {
          const ratio = img.naturalWidth / (img.naturalHeight || 1);
          setPubFormatoCapa(ratio > 1.15 ? "paisagem" : "retrato");
        };
        img.src = base64;
      }
    };
    reader.readAsDataURL(file);
  };

  const handleResCoverUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      showToast("Arquivo muito grande", "A imagem de capa deve ter no máximo 2 MB.", "error");
      return;
    }
    const reader = new FileReader();
    reader.onload = (event) => {
      if (event.target?.result) {
        setResImagemCapa(event.target.result as string);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSaveDocumentModal = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSavingDoc(true);
    try {
      if (docFormAction === "link") {
        if (!docSelectedId) {
          showToast(
            "Seleção obrigatória",
            docFormTarget === "resolution"
              ? "Selecione uma Resolução para vincular."
              : "Selecione uma Publicação para vincular.",
            "warning"
          );
          return;
        }
        const payload =
          docFormTarget === "resolution"
            ? {
                doc_source: "resolution",
                resolution_id: Number(docSelectedId),
                notes: docLinkNotes.trim(),
              }
            : {
                doc_source: "publication",
                publication_id: Number(docSelectedId),
                notes: docLinkNotes.trim(),
              };

        const res = await fetch("/api/reg/guardiao/documents/link", {
          method: "POST",
          credentials: "same-origin",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        const json = await res.json();
        if (!res.ok || !json.success) {
          showToast("Erro", json.error || "Não foi possível vincular o documento.", "error");
          return;
        }
        showToast(
          "Documento vinculado",
          docFormTarget === "resolution"
            ? "Resolução vinculada ao Prêmio Guardião da Água com sucesso!"
            : "Publicação vinculada ao Prêmio Guardião da Água com sucesso!",
          "success"
        );
        setIsDocModalOpen(false);
        await loadAllData();
        return;
      }

      if (docFormTarget === "publication") {
        if (!pubTitulo.trim() || !pubDescricao.trim()) {
          showToast("Campos obrigatórios", "Preencha Título/Assunto e Descrição.", "warning");
          return;
        }
        const res = await fetch("/api/reg/guardiao/documents/create-publication", {
          method: "POST",
          credentials: "same-origin",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            titulo_assunto: pubTitulo.trim(),
            descricao: pubDescricao.trim(),
            tipo_documento: pubTipoDoc,
            responsavel_autor: pubAutor.trim(),
            data_publicacao: pubDataPub.trim(),
            link_acesso: pubLink.trim(),
            imagem_capa: pubImagemCapa.trim(),
            formato_capa: pubFormatoCapa,
            observacoes: pubObservacoes.trim(),
            notes: docLinkNotes.trim(),
          }),
        });
        const json = await res.json();
        if (!res.ok || !json.success) {
          showToast("Erro", json.error || "Erro ao cadastrar publicação.", "error");
          return;
        }
        showToast(
          "Publicação cadastrada",
          "Publicação cadastrada no módulo Publicações e vinculada ao Prêmio Guardião da Água!",
          "success"
        );
        setIsDocModalOpen(false);
        await loadAllData();
        return;
      }

      // Create Resolution + Link
      if (!resNumero.trim() || !resAno.trim() || !resEmenta.trim()) {
        showToast("Campos obrigatórios", "Preencha Número, Ano e Ementa da resolução.", "warning");
        return;
      }
      const res = await fetch("/api/reg/guardiao/documents/create-resolution", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          especie: resEspecie.trim() || "Resolução",
          numero: Number.parseInt(resNumero, 10),
          ano: Number.parseInt(resAno, 10),
          data: resData.trim(),
          ementa: resEmenta.trim(),
          situacao: resSituacao,
          area: resArea.trim(),
          segmento: resSegmento.trim(),
          tipo: resTipo,
          link: resLink.trim(),
          imagem_capa: resImagemCapa.trim(),
          notes: docLinkNotes.trim(),
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        showToast("Erro", json.error || "Erro ao cadastrar resolução.", "error");
        return;
      }
      showToast(
        "Resolução cadastrada",
        "Resolução cadastrada no módulo Resoluções e vinculada ao Prêmio Guardião da Água!",
        "success"
      );
      setIsDocModalOpen(false);
      await loadAllData();
    } catch {
      showToast("Erro", "Falha ao salvar documento do Prêmio Guardião da Água.", "error");
    } finally {
      setIsSavingDoc(false);
    }
  };

  const handleSaveDocNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingDocNote) return;
    setIsSavingDocNote(true);
    try {
      const res = await fetch(`/api/reg/guardiao/documents/${editingDocNote.id}`, {
        method: "PUT",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ notes: editingDocNote.notes.trim() }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        showToast("Erro", json.error || "Erro ao atualizar observação.", "error");
        return;
      }
      showToast("Sucesso", "Observação do vínculo atualizada.", "success");
      setEditingDocNote(null);
      await loadAllData();
    } catch {
      showToast("Erro", "Não foi possível salvar a observação.", "error");
    } finally {
      setIsSavingDocNote(false);
    }
  };

  // Filter options & filtered lists
  const editionFilterOptions = useMemo(() => {
    const all = Array.from(
      new Set([
        ...events.map((ev) => ev.award_edition).filter(Boolean),
        ...awards.map((a) => a.award_edition).filter(Boolean),
      ])
    );
    return ["TODOS", ...all];
  }, [events, awards]);

  const filteredEvents = useMemo(() => {
    const term = eventSearchQuery.toLowerCase().trim();
    if (!term) return events;
    return events.filter(
      (ev) =>
        ev.award_edition.toLowerCase().includes(term) ||
        (ev.location || "").toLowerCase().includes(term) ||
        (ev.description || "").toLowerCase().includes(term) ||
        formatDateBR(ev.event_date).toLowerCase().includes(term)
    );
  }, [events, eventSearchQuery]);

  const filteredAwards = useMemo(() => {
    const term = searchQuery.toLowerCase().trim();
    return awards.filter((a) => {
      const matchSearch =
        !term ||
        a.awardee_name.toLowerCase().includes(term) ||
        a.award_edition.toLowerCase().includes(term) ||
        String(a.award_year || "").includes(term) ||
        (a.system_description || "").toLowerCase().includes(term) ||
        (a.treatment_technology || "").toLowerCase().includes(term) ||
        (a.company?.name || "").toLowerCase().includes(term) ||
        (a.alternative_sources || []).some((s) => s.toLowerCase().includes(term)) ||
        (a.non_potable_uses || []).some((u) => u.toLowerCase().includes(term));

      const matchEdition = filterEdition === "TODOS" || a.award_edition === filterEdition;
      const matchCategory = filterCategory === "TODOS" || a.category === filterCategory;
      const matchSource =
        filterSource === "TODOS" || (a.alternative_sources || []).includes(filterSource);
      const matchCompany =
        filterCompany === "TODOS" || String(a.company_id || "") === filterCompany;

      return matchSearch && matchEdition && matchCategory && matchSource && matchCompany;
    });
  }, [awards, searchQuery, filterEdition, filterCategory, filterSource, filterCompany]);

  const sortedAwards = useMemo(() => {
    const copy = [...filteredAwards];
    const dir = sortConfig.direction === "asc" ? 1 : -1;
    copy.sort((a, b) => {
      switch (sortConfig.key) {
        case "award_year":
          return ((a.award_year || 0) - (b.award_year || 0)) * dir;
        case "award_edition":
          return (a.award_edition || "").localeCompare(b.award_edition || "", "pt-BR") * dir;
        case "awardee_name":
          return (a.awardee_name || "").localeCompare(b.awardee_name || "", "pt-BR") * dir;
        case "category":
          return (a.category || "").localeCompare(b.category || "", "pt-BR") * dir;
        case "implementation_date":
          return (a.implementation_date || "").localeCompare(b.implementation_date || "") * dir;
        default:
          return 0;
      }
    });
    return copy;
  }, [filteredAwards, sortConfig]);

  const filteredCompanies = useMemo(() => {
    const term = companySearchQuery.toLowerCase().trim();
    return companies.filter((c) => {
      if (!term) return true;
      return (
        c.name.toLowerCase().includes(term) ||
        (c.description || "").toLowerCase().includes(term) ||
        (c.contact_name || "").toLowerCase().includes(term) ||
        (c.email || "").toLowerCase().includes(term) ||
        (c.phone || "").toLowerCase().includes(term) ||
        (c.website || "").toLowerCase().includes(term)
      );
    });
  }, [companies, companySearchQuery]);

  const linkedResolutionIds = useMemo(
    () =>
      new Set(
        documents
          .filter((d) => d.doc_source === "resolution" && d.resolution_id)
          .map((d) => d.resolution_id!)
      ),
    [documents]
  );

  const linkedPublicationIds = useMemo(
    () =>
      new Set(
        documents
          .filter((d) => d.doc_source === "publication" && d.publication_id)
          .map((d) => d.publication_id!)
      ),
    [documents]
  );

  const filteredDocuments = useMemo(() => {
    const term = docSearchQuery.toLowerCase().trim();
    return documents.filter((doc) => {
      if (docSourceFilter !== "TODOS" && doc.doc_source !== docSourceFilter) return false;
      if (!term) return true;
      const notesMatch = (doc.notes || "").toLowerCase().includes(term);
      if (doc.doc_source === "resolution" && doc.resolution) {
        const title = formatResolutionTitle(doc.resolution).toLowerCase();
        return (
          notesMatch ||
          title.includes(term) ||
          (doc.resolution.ementa || "").toLowerCase().includes(term) ||
          (doc.resolution.segmento || "").toLowerCase().includes(term) ||
          (doc.resolution.area || "").toLowerCase().includes(term) ||
          (doc.resolution.situacao || "").toLowerCase().includes(term) ||
          (doc.resolution.data || "").toLowerCase().includes(term)
        );
      }
      if (doc.doc_source === "publication" && doc.publication) {
        return (
          notesMatch ||
          (doc.publication.titulo_assunto || "").toLowerCase().includes(term) ||
          (doc.publication.descricao || "").toLowerCase().includes(term) ||
          (doc.publication.tipo_documento || "").toLowerCase().includes(term) ||
          (doc.publication.responsavel_autor || "").toLowerCase().includes(term) ||
          (doc.publication.data_publicacao || "").toLowerCase().includes(term) ||
          (doc.publication.observacoes || "").toLowerCase().includes(term)
        );
      }
      return notesMatch;
    });
  }, [documents, docSearchQuery, docSourceFilter]);

  const filteredAvailableResolutions = useMemo(() => {
    const term = docLinkSearch.toLowerCase().trim();
    const list = [...availableResolutions].sort((a, b) => {
      const anoDiff = (b.ano || 0) - (a.ano || 0);
      if (anoDiff !== 0) return anoDiff;
      return (b.numero || 0) - (a.numero || 0);
    });
    if (!term) return list;
    return list.filter(
      (r) =>
        formatResolutionTitle(r).toLowerCase().includes(term) ||
        (r.ementa || "").toLowerCase().includes(term) ||
        (r.segmento || "").toLowerCase().includes(term) ||
        (r.area || "").toLowerCase().includes(term)
    );
  }, [availableResolutions, docLinkSearch]);

  const filteredAvailablePublications = useMemo(() => {
    const term = docLinkSearch.toLowerCase().trim();
    if (!term) return availablePublications;
    return availablePublications.filter(
      (p) =>
        (p.titulo_assunto || "").toLowerCase().includes(term) ||
        (p.descricao || "").toLowerCase().includes(term) ||
        (p.tipo_documento || "").toLowerCase().includes(term) ||
        (p.responsavel_autor || "").toLowerCase().includes(term)
    );
  }, [availablePublications, docLinkSearch]);

  const selectedResolutionPreview = useMemo(() => {
    if (docFormTarget !== "resolution" || !docSelectedId) return null;
    return availableResolutions.find((r) => String(r.id) === docSelectedId) || null;
  }, [availableResolutions, docFormTarget, docSelectedId]);

  const selectedPublicationPreview = useMemo(() => {
    if (docFormTarget !== "publication" || !docSelectedId) return null;
    return availablePublications.find((p) => String(p.id) === docSelectedId) || null;
  }, [availablePublications, docFormTarget, docSelectedId]);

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
      <ArrowUp size={12} className="text-adasa-mid ml-1" />
    ) : (
      <ArrowDown size={12} className="text-adasa-mid ml-1" />
    );
  };

  const handleExportExcel = () => {
    if (sortedAwards.length === 0) {
      showToast("Aviso", "Não há registros filtrados para exportar.", "warning");
      return;
    }
    const rows = sortedAwards.map((a) => ({
      Premiação: a.award_edition || "",
      Ano: a.award_year ?? "",
      Premiado: a.awardee_name || "",
      Categoria: a.category || "",
      "Fonte Alternativa": (a.alternative_sources || []).join("; "),
      "Usos Não Potáveis": (a.non_potable_uses || []).join("; "),
      "Tecnologia de Tratamento": a.treatment_technology || "",
      "Data de Implantação": formatDateBR(a.implementation_date),
      "Empresa Responsável": a.company?.name || "",
      "Descrição do Sistema": a.system_description || "",
      "Qtd. Imagens": a.images?.length || 0,
    }));

    const ws = XLSX.utils.json_to_sheet(rows);
    ws["!cols"] = [
      { wch: 28 },
      { wch: 8 },
      { wch: 34 },
      { wch: 16 },
      { wch: 30 },
      { wch: 46 },
      { wch: 28 },
      { wch: 18 },
      { wch: 28 },
      { wch: 52 },
      { wch: 12 },
    ];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Guardiao da Agua");
    const todayStr = new Date().toISOString().split("T")[0];
    XLSX.writeFile(wb, `premio_guardiao_da_agua_${todayStr}.xlsx`);
    showToast("Sucesso", `${sortedAwards.length} registro(s) exportado(s) para Excel!`, "success");
  };

  return (
    <div className="w-full bg-white rounded-3xl p-6 md:p-8 shadow-sm border border-slate-200 text-left flex flex-col relative min-h-[80vh]">
      {/* Header matching Gerenciar PDI */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-6 pb-6 border-b border-slate-100">
        <div>
          <h3 className="text-2xl font-black text-slate-800 tracking-tight flex items-center gap-2.5">
            <Award className="text-adasa-mid" size={28} />
            Gerenciar Prêmio Guardião da Água
          </h3>
          <p className="text-sm text-slate-500 font-medium mt-1">
            Cadastro de instituições premiadas, sistemas de água não potável e Empresas Responsáveis de Sistemas Não Potáveis.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {activeSubView === "awards" ? (
            <>
              <button
                onClick={handleExportExcel}
                disabled={sortedAwards.length === 0}
                title="Exportar registros filtrados para planilha Excel (.xlsx)"
                className="flex items-center gap-2 border-2 border-emerald-200 bg-emerald-50/70 hover:bg-emerald-100/80 hover:border-emerald-300 text-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed px-5 py-3 rounded-xl text-xs font-black uppercase tracking-wider transition-all cursor-pointer"
              >
                <Download size={16} /> Exportar Excel
              </button>
              <button
                onClick={handleOpenNewAward}
                className="flex items-center gap-2 bg-adasa-mid hover:bg-adasa-hover text-white px-5 py-3 rounded-xl text-xs font-black uppercase tracking-wider transition-all shadow-md shadow-adasa-dark/20 cursor-pointer"
              >
                <Plus size={16} /> Novo Premiado
              </button>
            </>
          ) : activeSubView === "events" ? (
            <button
              onClick={() => handleOpenNewEvent(false)}
              className="flex items-center gap-2 bg-adasa-mid hover:bg-adasa-hover text-white px-5 py-3 rounded-xl text-xs font-black uppercase tracking-wider transition-all shadow-md shadow-adasa-dark/20 cursor-pointer"
            >
              <Plus size={16} /> Novo Evento de Premiação
            </button>
          ) : activeSubView === "companies" ? (
            <button
              onClick={() => handleOpenNewCompany(false)}
              className="flex items-center gap-2 bg-adasa-mid hover:bg-adasa-hover text-white px-5 py-3 rounded-xl text-xs font-black uppercase tracking-wider transition-all shadow-md shadow-adasa-dark/20 cursor-pointer"
            >
              <Plus size={16} /> Nova Empresa Responsável
            </button>
          ) : activeSubView === "documents" ? (
            <>
              <button
                onClick={() => handleOpenDocumentModal("resolution", "link")}
                className="flex items-center gap-2 border-2 border-slate-200 bg-white hover:border-adasa-mid hover:bg-blue-50/40 text-adasa-dark px-4 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider transition-all cursor-pointer"
              >
                <FileText size={15} /> Vincular / Cadastrar Resolução
              </button>
              <button
                onClick={() => handleOpenDocumentModal("publication", "link")}
                className="flex items-center gap-2 bg-adasa-mid hover:bg-adasa-hover text-white px-5 py-3 rounded-xl text-xs font-black uppercase tracking-wider transition-all shadow-md shadow-adasa-dark/20 cursor-pointer"
              >
                <BookOpen size={15} /> Vincular / Cadastrar Publicação
              </button>
            </>
          ) : null}
        </div>
      </div>

      {/* Sub-navigation Tabs */}
      <div className="flex items-center gap-2 mb-6 border-b border-slate-200 overflow-x-auto">
        <button
          onClick={() => setActiveSubView("presentation")}
          className={`flex items-center gap-2 px-5 py-3 text-xs font-extrabold uppercase tracking-wider border-b-2 transition-colors cursor-pointer shrink-0 ${
            activeSubView === "presentation"
              ? "border-adasa-mid text-adasa-dark bg-blue-50/40 rounded-t-xl"
              : "border-transparent text-slate-500 hover:text-slate-800"
          }`}
        >
          <BookOpen size={15} />
          Apresentação
          {Boolean(presentation?.about_award?.trim()) && (
            <span
              className={`px-2 py-0.5 rounded-lg text-[10px] ${
                activeSubView === "presentation"
                  ? "bg-emerald-100 text-emerald-700"
                  : "bg-emerald-100 text-emerald-700"
              }`}
            >
              Ativo
            </span>
          )}
        </button>
        <button
          onClick={() => setActiveSubView("events")}
          className={`flex items-center gap-2 px-5 py-3 text-xs font-extrabold uppercase tracking-wider border-b-2 transition-colors cursor-pointer shrink-0 ${
            activeSubView === "events"
              ? "border-adasa-mid text-adasa-dark bg-blue-50/40 rounded-t-xl"
              : "border-transparent text-slate-500 hover:text-slate-800"
          }`}
        >
          <Calendar size={15} />
          Eventos de Premiação ({events.length})
        </button>
        <button
          onClick={() => setActiveSubView("awards")}
          className={`flex items-center gap-2 px-5 py-3 text-xs font-extrabold uppercase tracking-wider border-b-2 transition-colors cursor-pointer shrink-0 ${
            activeSubView === "awards"
              ? "border-adasa-mid text-adasa-dark bg-blue-50/40 rounded-t-xl"
              : "border-transparent text-slate-500 hover:text-slate-800"
          }`}
        >
          <Award size={15} />
          Premiados ({awards.length})
        </button>
        <button
          onClick={() => setActiveSubView("companies")}
          className={`flex items-center gap-2 px-5 py-3 text-xs font-extrabold uppercase tracking-wider border-b-2 transition-colors cursor-pointer shrink-0 ${
            activeSubView === "companies"
              ? "border-adasa-mid text-adasa-dark bg-blue-50/40 rounded-t-xl"
              : "border-transparent text-slate-500 hover:text-slate-800"
          }`}
        >
          <Building2 size={15} />
          Empresas ({companies.length})
        </button>
        <button
          onClick={() => setActiveSubView("documents")}
          className={`flex items-center gap-2 px-5 py-3 text-xs font-extrabold uppercase tracking-wider border-b-2 transition-colors cursor-pointer shrink-0 ${
            activeSubView === "documents"
              ? "border-adasa-mid text-adasa-dark bg-blue-50/40 rounded-t-xl"
              : "border-transparent text-slate-500 hover:text-slate-800"
          }`}
        >
          <FileText size={15} />
          Documentos ({documents.length})
        </button>
      </div>

      {/* ==========================================
          SUB-VIEW 0: APRESENTAÇÃO (SOBRE O PRÊMIO)
         ========================================== */}
      {activeSubView === "presentation" ? (() => {
        const previewParagraphs = parseGuardiaoPresentationParagraphs(presentationAbout);
        const hasPreview = previewParagraphs.length > 0;

        return (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Form Column */}
            <form
              onSubmit={handleSavePresentation}
              className="lg:col-span-6 bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-5"
            >
              <div className="pb-4 border-b border-slate-100">
                <h4 className="text-base font-black text-slate-800 flex items-center gap-2">
                  <BookOpen size={18} className="text-adasa-mid" />
                  Apresentação do Prêmio Guardião da Água
                </h4>
                <p className="text-xs text-slate-500 mt-1">
                  Cadastre o texto institucional de apresentação do Prêmio Guardião da Água. Essas informações serão exibidas em destaque na guia Apresentação do Painel Prêmio Guardião da Água, juntamente com os critérios de avaliação.
                </p>
              </div>

              <div className="space-y-1.5">
                <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest">
                  Sobre o Prêmio
                </label>
                <textarea
                  rows={12}
                  value={presentationAbout}
                  onChange={(e) => setPresentationAbout(e.target.value)}
                  placeholder="Descreva os objetivos do Prêmio Guardião da Água, o reconhecimento pela Adasa às boas práticas de sistemas prediais de água não potável no Distrito Federal, regulamento e benefícios esperados...&#10;&#10;Use linhas em branco para separar parágrafos."
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-sm text-slate-800 leading-relaxed focus:border-indigo-500 focus:bg-white outline-none transition-all resize-y"
                />
                <p className="text-[11px] text-slate-400">
                  Separe parágrafos com uma linha em branco para melhor leitura didática no painel.
                </p>
              </div>

              <div className="flex items-center justify-between gap-3 pt-2 border-t border-slate-100">
                {presentation?.updated_at ? (
                  <span className="text-[11px] text-slate-400">
                    Atualizado em {new Date(presentation.updated_at).toLocaleString("pt-BR")}
                  </span>
                ) : (
                  <span />
                )}
                <button
                  type="submit"
                  disabled={isSavingPresentation}
                  className="inline-flex items-center gap-2 bg-adasa-mid hover:bg-adasa-hover disabled:opacity-60 text-white px-5 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider shadow-md shadow-adasa-dark/15 transition-all cursor-pointer"
                >
                  <Check size={15} />
                  {isSavingPresentation
                    ? "Salvando..."
                    : presentation?.about_award
                    ? "Atualizar Apresentação"
                    : "Salvar Apresentação"}
                </button>
              </div>
            </form>

            {/* Live Didactic Preview Column */}
            <div className="lg:col-span-6 bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
              <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">
                    Pré-visualização no Painel do Prêmio
                  </p>
                  <h5 className="text-sm font-bold text-slate-800 mt-0.5 flex items-center gap-1.5">
                    <BookOpen size={15} className="text-adasa-dark" />
                    Apresentação
                  </h5>
                </div>
              </div>

              <div className="p-5 space-y-5">
                {!hasPreview ? (
                  <div className="rounded-2xl border-2 border-dashed border-slate-200 bg-slate-50 px-6 py-12 text-center space-y-2">
                    <BookOpen size={32} className="mx-auto text-slate-300" />
                    <p className="text-xs font-bold text-slate-500">
                      Nenhum conteúdo cadastrado ainda
                    </p>
                    <p className="text-[11px] text-slate-400 max-w-xs mx-auto">
                      Preencha o campo &ldquo;Sobre o Prêmio&rdquo; ao lado para visualizar como a seção será apresentada na guia Apresentação do Painel.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    <div className="flex items-center gap-2">
                      <span className="w-1 h-4 rounded-full bg-adasa-dark" />
                      <h6 className="text-xs font-black uppercase tracking-wider text-adasa-dark">
                        Sobre o Prêmio
                      </h6>
                    </div>
                    <div className="space-y-2.5 pl-3">
                      {previewParagraphs.map((paragraph, idx) => (
                        <p
                          key={idx}
                          className={`text-xs leading-relaxed ${
                            idx === 0 ? "text-slate-800 font-medium" : "text-slate-600"
                          }`}
                        >
                          {paragraph}
                        </p>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        );
      })() : activeSubView === "awards" ? (
        <div className="flex flex-col gap-5">
          {/* Search & Filters */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-3 bg-slate-50/80 p-4 rounded-2xl border border-slate-200">
            <div className="relative lg:col-span-2">
              <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Buscar por premiado, edição, tecnologia, empresa ou descrição..."
                className="w-full pl-10 pr-9 py-2.5 bg-white border border-slate-200 rounded-xl text-xs font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-adasa-mid/30 focus:border-adasa-mid"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery("")}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  <X size={14} />
                </button>
              )}
            </div>

            <select
              value={filterEdition}
              onChange={(e) => setFilterEdition(e.target.value)}
              className="px-3 py-2.5 bg-white border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-adasa-mid/30"
            >
              {editionFilterOptions.map((ed) => (
                <option key={ed} value={ed}>
                  {ed === "TODOS" ? "Todas as Premiações" : ed}
                </option>
              ))}
            </select>

            <select
              value={filterCategory}
              onChange={(e) => setFilterCategory(e.target.value)}
              className="px-3 py-2.5 bg-white border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-adasa-mid/30"
            >
              <option value="TODOS">Todas as Categorias</option>
              {CATEGORY_OPTIONS.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>

            <select
              value={filterSource}
              onChange={(e) => setFilterSource(e.target.value)}
              className="px-3 py-2.5 bg-white border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-adasa-mid/30"
            >
              <option value="TODOS">Todas as Fontes</option>
              {ALTERNATIVE_SOURCE_OPTIONS.map((src) => (
                <option key={src} value={src}>
                  {src}
                </option>
              ))}
            </select>

            {companies.length > 0 && (
              <div className="md:col-span-2 lg:col-span-5 flex flex-wrap items-center justify-between gap-2 pt-1">
                <div className="flex items-center gap-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    Empresa Responsável:
                  </span>
                  <select
                    value={filterCompany}
                    onChange={(e) => setFilterCompany(e.target.value)}
                    className="px-3 py-1.5 bg-white border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-adasa-mid/30"
                  >
                    <option value="TODOS">Todas as Empresas</option>
                    {companies.map((c) => (
                      <option key={c.id} value={String(c.id)}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                {(searchQuery ||
                  filterEdition !== "TODOS" ||
                  filterCategory !== "TODOS" ||
                  filterSource !== "TODOS" ||
                  filterCompany !== "TODOS") && (
                  <button
                    onClick={() => {
                      setSearchQuery("");
                      setFilterEdition("TODOS");
                      setFilterCategory("TODOS");
                      setFilterSource("TODOS");
                      setFilterCompany("TODOS");
                    }}
                    className="text-xs font-bold text-adasa-mid hover:underline cursor-pointer"
                  >
                    Limpar filtros
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Table */}
          {isLoading ? (
            <div className="py-16 text-center text-slate-400 text-sm font-semibold">
              Carregando registros do Prêmio Guardião da Água...
            </div>
          ) : sortedAwards.length === 0 ? (
            <div className="py-16 px-6 text-center bg-slate-50/60 rounded-2xl border border-dashed border-slate-300 flex flex-col items-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-white border border-slate-200 flex items-center justify-center text-adasa-mid">
                <Award size={24} />
              </div>
              <div>
                <p className="text-sm font-bold text-slate-700">
                  Nenhum premiado encontrado
                </p>
                <p className="text-xs text-slate-500 mt-1">
                  {awards.length === 0
                    ? 'Clique em "Novo Premiado" para iniciar o cadastro do Prêmio Guardião da Água.'
                    : "Tente ajustar os filtros de busca selecionados."}
                </p>
              </div>
              {awards.length === 0 && (
                <button
                  onClick={handleOpenNewAward}
                  className="mt-1 inline-flex items-center gap-2 bg-adasa-mid hover:bg-adasa-hover text-white px-4 py-2.5 rounded-xl text-xs font-bold cursor-pointer"
                >
                  <Plus size={15} /> Cadastrar Primeiro Premiado
                </button>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto rounded-2xl border border-slate-200">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                    <th className="py-3.5 px-4">
                      <button
                        onClick={() => handleSort("award_year")}
                        className="inline-flex items-center cursor-pointer hover:text-slate-800"
                      >
                        Premiação / Ano {getSortIcon("award_year")}
                      </button>
                    </th>
                    <th className="py-3.5 px-4">
                      <button
                        onClick={() => handleSort("awardee_name")}
                        className="inline-flex items-center cursor-pointer hover:text-slate-800"
                      >
                        Premiado {getSortIcon("awardee_name")}
                      </button>
                    </th>
                    <th className="py-3.5 px-4">
                      <button
                        onClick={() => handleSort("category")}
                        className="inline-flex items-center cursor-pointer hover:text-slate-800"
                      >
                        Categoria {getSortIcon("category")}
                      </button>
                    </th>
                    <th className="py-3.5 px-4">Fonte Alternativa & Usos</th>
                    <th className="py-3.5 px-4">Tecnologia / Implantação</th>
                    <th className="py-3.5 px-4">Empresa Responsável</th>
                    <th className="py-3.5 px-4 text-center">Imagens</th>
                    <th className="py-3.5 px-4 text-right">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {sortedAwards.map((award) => (
                    <tr key={award.id} className="hover:bg-slate-50/80 transition-colors align-top">
                      <td className="py-4 px-4 whitespace-nowrap">
                        <p className="font-bold text-slate-800">{award.award_edition}</p>
                        <p className="text-[11px] font-semibold text-adasa-mid tabular-nums mt-0.5">
                          Ano: {award.award_year ?? "--"}
                        </p>
                      </td>
                      <td className="py-4 px-4 min-w-[200px] max-w-[280px]">
                        <p className="font-bold text-slate-900 leading-snug">{award.awardee_name}</p>
                        {award.system_description && (
                          <p className="text-[11px] text-slate-500 mt-1 line-clamp-2 leading-relaxed">
                            {award.system_description}
                          </p>
                        )}
                      </td>
                      <td className="py-4 px-4 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center px-2.5 py-1 rounded-lg border text-[11px] font-bold ${getCategoryStyle(
                            award.category
                          )}`}
                        >
                          {award.category}
                        </span>
                      </td>
                      <td className="py-4 px-4 min-w-[200px] max-w-[260px]">
                        <div className="space-y-1.5">
                          <div className="flex flex-wrap gap-1">
                            {(award.alternative_sources || []).length > 0 ? (
                              award.alternative_sources.map((src) => (
                                <span
                                  key={src}
                                  className="inline-flex items-center px-2 py-0.5 rounded-md bg-sky-50 text-sky-800 border border-sky-200 text-[10px] font-bold"
                                >
                                  {src}
                                </span>
                              ))
                            ) : (
                              <span className="text-slate-400">Sem fonte informada</span>
                            )}
                          </div>
                          {(award.non_potable_uses || []).length > 0 && (
                            <p className="text-[11px] text-slate-500 leading-snug">
                              <span className="font-semibold text-slate-600">Usos:</span>{" "}
                              {award.non_potable_uses.slice(0, 2).join("; ")}
                              {award.non_potable_uses.length > 2
                                ? ` (+${award.non_potable_uses.length - 2})`
                                : ""}
                            </p>
                          )}
                        </div>
                      </td>
                      <td className="py-4 px-4 min-w-[160px]">
                        <p className="font-semibold text-slate-700">
                          {award.treatment_technology || "--"}
                        </p>
                        <p className="text-[11px] text-slate-500 tabular-nums mt-0.5">
                          Implantação: {formatDateBR(award.implementation_date)}
                        </p>
                      </td>
                      <td className="py-4 px-4 min-w-[160px]">
                        {award.company ? (
                          <div>
                            <p className="font-bold text-slate-800">{award.company.name}</p>
                            {award.company.contact_name && (
                              <p className="text-[11px] text-slate-500 mt-0.5">
                                {award.company.contact_name}
                              </p>
                            )}
                          </div>
                        ) : (
                          <span className="text-slate-400">Não informada</span>
                        )}
                      </td>
                      <td className="py-4 px-4 text-center whitespace-nowrap">
                        {award.images && award.images.length > 0 ? (
                          <button
                            onClick={() => setViewingAward(award)}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-blue-50 text-slate-700 hover:text-adasa-dark font-bold text-[11px] transition-colors cursor-pointer"
                            title="Ver imagens do sistema"
                          >
                            <ImageIcon size={13} />
                            {award.images.length}
                          </button>
                        ) : (
                          <span className="text-slate-300">0</span>
                        )}
                      </td>
                      <td className="py-4 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            onClick={() => setViewingAward(award)}
                            title="Visualizar detalhes"
                            className="p-2 rounded-lg text-slate-500 hover:text-adasa-dark hover:bg-blue-50 transition-colors cursor-pointer"
                          >
                            <Eye size={15} />
                          </button>
                          <button
                            onClick={() => handleOpenEditAward(award)}
                            title="Editar registro"
                            className="p-2 rounded-lg text-slate-500 hover:text-amber-600 hover:bg-amber-50 transition-colors cursor-pointer"
                          >
                            <Edit2 size={15} />
                          </button>
                          <button
                            onClick={() =>
                              setDeleteConfirm({
                                type: "award",
                                id: award.id,
                                label: award.awardee_name,
                              })
                            }
                            title="Excluir registro"
                            className="p-2 rounded-lg text-slate-500 hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : activeSubView === "events" ? (
        /* ==========================================
           SUB-VIEW 2: EVENTOS DE PREMIAÇÃO
           ========================================== */
        <div className="space-y-5">
          {/* Search & Summary Bar */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-50/80 border border-slate-200 rounded-2xl p-4">
            <div className="relative flex-1 max-w-md">
              <Search
                size={15}
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
              />
              <input
                type="text"
                value={eventSearchQuery}
                onChange={(e) => setEventSearchQuery(e.target.value)}
                placeholder="Buscar evento por premiação, local, descrição ou data..."
                className="w-full bg-white border border-slate-200 rounded-xl pl-10 pr-9 py-2 text-xs font-medium text-slate-700 focus:border-adasa-mid focus:outline-none focus:ring-2 focus:ring-adasa-mid/25 transition-all"
              />
              {eventSearchQuery && (
                <button
                  type="button"
                  onClick={() => setEventSearchQuery("")}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  <X size={14} />
                </button>
              )}
            </div>
            <div className="flex items-center gap-3 text-xs font-semibold text-slate-500">
              <span>
                <strong className="text-slate-800">{events.length}</strong>{" "}
                {events.length === 1 ? "evento cadastrado" : "eventos cadastrados"}
              </span>
              <span className="text-slate-300">•</span>
              <span>
                <strong className="text-slate-800">
                  {events.reduce((acc, ev) => acc + (ev.images?.length || 0), 0)}
                </strong>{" "}
                imagem(ns)
              </span>
            </div>
          </div>

          {isLoading ? (
            <div className="py-16 text-center text-slate-400 text-sm font-semibold">
              Carregando eventos de premiação...
            </div>
          ) : filteredEvents.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-2xl px-6 py-16 text-center space-y-3">
              <Calendar size={38} className="mx-auto text-slate-300" />
              <div className="space-y-1">
                <p className="text-sm font-bold text-slate-600">
                  {events.length === 0
                    ? "Nenhum evento de premiação cadastrado ainda."
                    : "Nenhum evento encontrado para o filtro informado."}
                </p>
                <p className="text-xs text-slate-400">
                  {events.length === 0
                    ? 'Clique em "Novo Evento de Premiação" para cadastrar as edições, cerimônias e registros fotográficos do Prêmio Guardião da Água.'
                    : "Tente ajustar os termos da busca."}
                </p>
              </div>
              {events.length === 0 && (
                <button
                  type="button"
                  onClick={() => handleOpenNewEvent(false)}
                  className="inline-flex items-center gap-2 bg-adasa-mid hover:bg-adasa-hover text-white px-5 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider transition-all shadow-sm cursor-pointer"
                >
                  <Plus size={15} />
                  Novo Evento de Premiação
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {filteredEvents.map((ev) => {
                const cover =
                  ev.images?.find((img) => img.is_cover) ||
                  (ev.cover_image_id ? ev.images?.find((img) => img.id === ev.cover_image_id) : null) ||
                  ev.images?.[0] ||
                  null;
                const dateLabel = ev.event_date ? formatDateBR(ev.event_date) : "Data não informada";
                return (
                  <div
                    key={ev.id}
                    className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm hover:border-adasa-mid/40 transition-all flex flex-col"
                  >
                    {cover ? (
                      <div className="relative h-44 w-full bg-slate-100 overflow-hidden">
                        <img
                          src={cover.url}
                          alt={cover.caption || ev.award_edition}
                          className="w-full h-full object-cover cursor-pointer hover:scale-105 transition-transform duration-300"
                          onClick={() =>
                            setLightboxImage({
                              url: cover.url,
                              name: cover.caption || ev.award_edition,
                            })
                          }
                        />
                        <div className="absolute top-3 left-3 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-900/80 text-white text-[11px] font-bold backdrop-blur-xs">
                          <Calendar size={12} />
                          {dateLabel}
                        </div>
                        <div className="absolute top-3 right-3 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/90 text-slate-800 text-[11px] font-bold shadow-xs">
                          <ImageIcon size={12} className="text-adasa-mid" />
                          {ev.images.length}
                        </div>
                      </div>
                    ) : (
                      <div className="px-5 pt-4 flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-blue-50 text-adasa-dark border border-blue-100 text-[11px] font-bold">
                          <Calendar size={12} />
                          {dateLabel}
                        </span>
                        <span className="text-[11px] text-slate-400 font-medium inline-flex items-center gap-1">
                          <ImageIcon size={12} />
                          Sem imagens
                        </span>
                      </div>
                    )}

                    <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                      <div className="space-y-2">
                        <div className="flex items-start justify-between gap-2">
                          <h4 className="text-base font-black text-slate-800 leading-snug">
                            {ev.award_edition}
                          </h4>
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-slate-100 text-slate-700 text-[11px] font-bold shrink-0">
                            <Award size={12} className="text-adasa-mid" />
                            {ev.award_count || 0}
                          </span>
                        </div>
                        {ev.location && (
                          <p className="text-xs font-semibold text-adasa-dark inline-flex items-center gap-1.5">
                            <MapPin size={13} className="shrink-0" />
                            <span>{ev.location}</span>
                          </p>
                        )}
                        {ev.description ? (
                          <p className="text-xs text-slate-600 leading-relaxed line-clamp-3 whitespace-pre-line">
                            {ev.description}
                          </p>
                        ) : (
                          <p className="text-xs text-slate-400 italic">Sem descrição informada.</p>
                        )}
                      </div>

                      {ev.images && ev.images.length > 1 && (
                        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                          {ev.images.slice(0, 5).map((img) => (
                            <button
                              key={img.id}
                              type="button"
                              onClick={() =>
                                setLightboxImage({
                                  url: img.url,
                                  name: img.caption || ev.award_edition,
                                })
                              }
                              className="w-12 h-9 rounded-lg overflow-hidden border border-slate-200 shrink-0 hover:border-adasa-mid transition-colors cursor-pointer"
                            >
                              <img
                                src={img.url}
                                alt={img.caption || img.file_name}
                                className="w-full h-full object-cover"
                              />
                            </button>
                          ))}
                          {ev.images.length > 5 && (
                            <span className="text-[10px] font-bold text-slate-500 px-1.5">
                              +{ev.images.length - 5}
                            </span>
                          )}
                        </div>
                      )}

                      <div className="flex items-center justify-between gap-2 pt-3 border-t border-slate-100">
                        <span className="text-[11px] font-semibold text-slate-500">
                          {ev.award_count || 0}{" "}
                          {(ev.award_count || 0) === 1 ? "premiado vinculado" : "premiados vinculados"}
                        </span>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleOpenEditEvent(ev)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 hover:border-amber-300 hover:bg-amber-50 text-xs font-bold text-slate-700 hover:text-amber-700 transition-colors cursor-pointer"
                          >
                            <Edit2 size={13} />
                            Editar
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setDeleteConfirm({
                                type: "event",
                                id: ev.id,
                                label: ev.award_edition,
                              })
                            }
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 hover:border-red-300 hover:bg-red-50 text-xs font-bold text-slate-700 hover:text-red-700 transition-colors cursor-pointer"
                          >
                            <Trash2 size={13} />
                            Excluir
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : activeSubView === "companies" ? (
        /* ==========================================
           SUB-VIEW 3: EMPRESAS RESPONSÁVEIS DE SISTEMAS NÃO POTÁVEIS
           ========================================== */
        <div className="flex flex-col gap-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-50/80 p-4 rounded-2xl border border-slate-200">
            <div className="relative flex-1 max-w-md">
              <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={companySearchQuery}
                onChange={(e) => setCompanySearchQuery(e.target.value)}
                placeholder="Buscar empresa por nome, contato, telefone, e-mail ou descrição..."
                className="w-full pl-10 pr-9 py-2.5 bg-white border border-slate-200 rounded-xl text-xs font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-adasa-mid/30 focus:border-adasa-mid"
              />
              {companySearchQuery && (
                <button
                  onClick={() => setCompanySearchQuery("")}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  <X size={14} />
                </button>
              )}
            </div>
            <p className="text-xs font-semibold text-slate-500">
              {filteredCompanies.length} empresa(s) encontrada(s)
            </p>
          </div>

          {isLoading ? (
            <div className="py-16 text-center text-slate-400 text-sm font-semibold">
              Carregando empresas responsáveis...
            </div>
          ) : filteredCompanies.length === 0 ? (
            <div className="py-16 px-6 text-center bg-slate-50/60 rounded-2xl border border-dashed border-slate-300 flex flex-col items-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-white border border-slate-200 flex items-center justify-center text-adasa-mid">
                <Building2 size={24} />
              </div>
              <div>
                <p className="text-sm font-bold text-slate-700">
                  Nenhuma empresa responsável cadastrada
                </p>
                <p className="text-xs text-slate-500 mt-1">
                  Cadastre empresas projetistas ou instaladoras de sistemas de água não potável para vinculá-las aos premiados.
                </p>
              </div>
              <button
                onClick={() => handleOpenNewCompany(false)}
                className="mt-1 inline-flex items-center gap-2 bg-adasa-mid hover:bg-adasa-hover text-white px-4 py-2.5 rounded-xl text-xs font-bold cursor-pointer"
              >
                <Plus size={15} /> Nova Empresa Responsável
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredCompanies.map((company) => (
                <div
                  key={company.id}
                  className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex flex-col justify-between gap-4 hover:border-adasa-mid/40 transition-colors"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <h4 className="text-base font-extrabold text-slate-900 leading-snug">
                          {company.name}
                        </h4>
                        <p className="text-[11px] font-semibold text-adasa-mid mt-0.5">
                          {company.award_count || 0} sistema(s) premiado(s) vinculado(s)
                        </p>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          onClick={() => handleOpenEditCompany(company)}
                          title="Editar empresa"
                          className="p-2 rounded-lg text-slate-500 hover:text-amber-600 hover:bg-amber-50 transition-colors cursor-pointer"
                        >
                          <Edit2 size={15} />
                        </button>
                        <button
                          onClick={() =>
                            setDeleteConfirm({
                              type: "company",
                              id: company.id,
                              label: company.name,
                            })
                          }
                          title="Excluir empresa"
                          className="p-2 rounded-lg text-slate-500 hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </div>

                    {company.description && (
                      <p className="text-xs text-slate-600 leading-relaxed whitespace-pre-line">
                        {company.description}
                      </p>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-3 border-t border-slate-100 text-xs text-slate-600">
                    {company.contact_name && (
                      <div className="flex items-center gap-2">
                        <User size={13} className="text-slate-400 shrink-0" />
                        <span className="truncate">{company.contact_name}</span>
                      </div>
                    )}
                    {company.phone && (
                      <div className="flex items-center gap-2">
                        <Phone size={13} className="text-slate-400 shrink-0" />
                        <span className="truncate tabular-nums">{company.phone}</span>
                      </div>
                    )}
                    {company.email && (
                      <div className="flex items-center gap-2">
                        <Mail size={13} className="text-slate-400 shrink-0" />
                        <span className="truncate">{company.email}</span>
                      </div>
                    )}
                    {company.website && isSafeExternalUrl(company.website) && (
                      <div className="flex items-center gap-2">
                        <Globe size={13} className="text-adasa-mid shrink-0" />
                        <a
                          href={company.website}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-adasa-mid hover:underline font-semibold truncate inline-flex items-center gap-1"
                        >
                          <span className="truncate">{company.website.replace(/^https?:\/\//i, "")}</span>
                          <ExternalLink size={11} className="shrink-0" />
                        </a>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        /* ==========================================
           SUB-VIEW 4: DOCUMENTOS (RESOLUÇÕES E PUBLICAÇÕES)
           ========================================== */
        <div className="flex flex-col gap-5">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 bg-slate-50/80 p-4 rounded-2xl border border-slate-200">
            <div className="relative flex-1 max-w-lg">
              <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={docSearchQuery}
                onChange={(e) => setDocSearchQuery(e.target.value)}
                placeholder="Buscar documento por título, número, ementa, descrição, autor ou observação..."
                className="w-full pl-10 pr-9 py-2.5 bg-white border border-slate-200 rounded-xl text-xs font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-adasa-mid/30 focus:border-adasa-mid"
              />
              {docSearchQuery && (
                <button
                  onClick={() => setDocSearchQuery("")}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  <X size={14} />
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex bg-slate-200/70 p-1 rounded-xl gap-1">
                <button
                  type="button"
                  onClick={() => setDocSourceFilter("TODOS")}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    docSourceFilter === "TODOS"
                      ? "bg-white text-adasa-dark shadow-xs"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  Todos ({documents.length})
                </button>
                <button
                  type="button"
                  onClick={() => setDocSourceFilter("resolution")}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    docSourceFilter === "resolution"
                      ? "bg-white text-indigo-700 shadow-xs"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  Resoluções ({documents.filter((d) => d.doc_source === "resolution").length})
                </button>
                <button
                  type="button"
                  onClick={() => setDocSourceFilter("publication")}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    docSourceFilter === "publication"
                      ? "bg-white text-emerald-700 shadow-xs"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  Publicações ({documents.filter((d) => d.doc_source === "publication").length})
                </button>
              </div>
            </div>
          </div>

          {isLoading ? (
            <div className="py-16 text-center text-slate-400 text-sm font-semibold">
              Carregando documentos vinculados...
            </div>
          ) : filteredDocuments.length === 0 ? (
            <div className="py-16 px-6 text-center bg-slate-50/60 rounded-2xl border border-dashed border-slate-300 flex flex-col items-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-white border border-slate-200 flex items-center justify-center text-adasa-mid">
                <FileText size={24} />
              </div>
              <div className="space-y-1 max-w-lg">
                <p className="text-sm font-bold text-slate-700">
                  {documents.length === 0
                    ? "Nenhum documento vinculado ao Prêmio Guardião da Água"
                    : "Nenhum documento encontrado com os filtros atuais"}
                </p>
                <p className="text-xs text-slate-500 leading-relaxed">
                  {documents.length === 0
                    ? "Vincule Resoluções ou Publicações já cadastradas no sistema ou crie novas publicações e resoluções diretamente aqui — elas serão registradas automaticamente em seus respectivos módulos."
                    : "Tente ajustar o termo de busca ou o filtro de origem."}
                </p>
              </div>
              {documents.length === 0 && (
                <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => handleOpenDocumentModal("resolution", "link")}
                    className="inline-flex items-center gap-2 border border-slate-200 bg-white hover:border-adasa-mid text-adasa-dark px-4 py-2.5 rounded-xl text-xs font-bold cursor-pointer"
                  >
                    <FileText size={15} /> Vincular / Cadastrar Resolução
                  </button>
                  <button
                    type="button"
                    onClick={() => handleOpenDocumentModal("publication", "link")}
                    className="inline-flex items-center gap-2 bg-adasa-mid hover:bg-adasa-hover text-white px-4 py-2.5 rounded-xl text-xs font-bold cursor-pointer"
                  >
                    <BookOpen size={15} /> Vincular / Cadastrar Publicação
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="bg-white border border-slate-200 rounded-2xl divide-y divide-slate-100 overflow-hidden shadow-sm">
              {filteredDocuments.map((doc) => {
                const isResolution = doc.doc_source === "resolution" && doc.resolution;
                const isPublication = doc.doc_source === "publication" && doc.publication;

                const title = isResolution
                  ? formatResolutionTitle(doc.resolution!)
                  : isPublication
                  ? doc.publication!.titulo_assunto
                  : "Documento";

                const summaryText = isResolution
                  ? doc.resolution!.ementa
                  : isPublication
                  ? doc.publication!.descricao
                  : "";

                const externalUrl = isResolution
                  ? doc.resolution!.link
                  : isPublication
                  ? doc.publication!.link_acesso
                  : "";
                const hasSafeLink = isSafeExternalUrl(externalUrl);

                const coverImg = isResolution
                  ? doc.resolution!.imagem_capa
                  : isPublication
                  ? doc.publication!.imagem_capa
                  : "";
                const hasSafeCover = isSafeImageSrc(coverImg);
                const coverFormat = isPublication ? doc.publication!.formato_capa || "retrato" : "retrato";

                const dateStr = isResolution
                  ? doc.resolution!.data
                  : isPublication
                  ? doc.publication!.data_publicacao
                  : "";

                const primaryTag = isResolution
                  ? doc.resolution!.situacao
                  : isPublication
                  ? doc.publication!.tipo_documento
                  : "";

                const secondaryMeta = isResolution
                  ? [doc.resolution!.area, doc.resolution!.segmento].filter(Boolean).join(" · ")
                  : isPublication
                  ? doc.publication!.responsavel_autor
                  : "";

                return (
                  <div
                    key={doc.id}
                    className="p-5 flex flex-col sm:flex-row sm:items-start justify-between gap-4 hover:bg-slate-50/70 transition-colors"
                  >
                    <div className="flex items-start gap-4 min-w-0 flex-1">
                      {hasSafeCover ? (
                        <button
                          type="button"
                          onClick={() =>
                            setLightboxImage({
                              url: coverImg!,
                              name: title,
                            })
                          }
                          className={`shrink-0 rounded-xl overflow-hidden border border-slate-200 bg-slate-100 shadow-xs cursor-pointer ${
                            coverFormat === "paisagem" ? "w-28 h-16" : "w-16 h-22"
                          }`}
                          title="Ampliar capa"
                        >
                          <img
                            src={coverImg}
                            alt={title}
                            className="w-full h-full object-cover"
                          />
                        </button>
                      ) : (
                        <span
                          className={`p-3 rounded-xl border shrink-0 mt-0.5 ${
                            isResolution
                              ? "bg-indigo-50 text-indigo-700 border-indigo-100"
                              : "bg-emerald-50 text-emerald-700 border-emerald-100"
                          }`}
                        >
                          {isResolution ? <FileText size={20} /> : <BookOpen size={20} />}
                        </span>
                      )}

                      <div className="min-w-0 flex-1 space-y-1.5">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span
                            className={`px-2 py-0.5 rounded-md text-[10px] font-black uppercase tracking-wider border ${
                              isResolution
                                ? "bg-indigo-50 text-indigo-700 border-indigo-200"
                                : "bg-emerald-50 text-emerald-700 border-emerald-200"
                            }`}
                          >
                            {isResolution ? "Resolução" : "Publicação"}
                          </span>

                          {primaryTag && (
                            <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-slate-100 text-slate-700">
                              {primaryTag}
                            </span>
                          )}

                          {dateStr && (
                            <span className="text-[11px] font-semibold text-slate-500 inline-flex items-center gap-1 tabular-nums">
                              <Calendar size={12} className="text-slate-400" />
                              {dateStr}
                            </span>
                          )}

                          {secondaryMeta && (
                            <span className="text-[11px] font-medium text-slate-500">
                              • {secondaryMeta}
                            </span>
                          )}
                        </div>

                        {hasSafeLink ? (
                          <a
                            href={externalUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-sm font-extrabold text-adasa-dark hover:text-indigo-700 hover:underline inline-flex items-center gap-1.5 leading-snug"
                          >
                            <span>{title}</span>
                            <ExternalLink size={13} className="shrink-0 opacity-75" />
                          </a>
                        ) : (
                          <h4 className="text-sm font-extrabold text-slate-800 leading-snug">
                            {title}
                          </h4>
                        )}

                        {summaryText && (
                          <p className="text-xs text-slate-600 leading-relaxed line-clamp-3">
                            {summaryText}
                          </p>
                        )}

                        {doc.notes && (
                          <p className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-blue-50/70 border border-blue-100 text-[11px] font-semibold text-adasa-dark">
                            <Link2 size={11} className="shrink-0" />
                            <span>{doc.notes}</span>
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0 self-end sm:self-center">
                      {hasSafeLink && (
                        <a
                          href={externalUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-indigo-50 hover:border-indigo-200 text-xs font-bold text-adasa-dark transition-colors"
                          title="Abrir documento externo"
                        >
                          <ExternalLink size={13} />
                          Abrir
                        </a>
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          setEditingDocNote({
                            id: doc.id,
                            title,
                            notes: doc.notes || "",
                          })
                        }
                        className="p-2 rounded-xl text-slate-500 hover:text-amber-600 hover:bg-amber-50 transition-colors cursor-pointer"
                        title="Editar observação do vínculo"
                      >
                        <Edit2 size={15} />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setDeleteConfirm({
                            type: "document",
                            id: doc.id,
                            label: title,
                          })
                        }
                        className="p-2 rounded-xl text-slate-500 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                        title="Desvincular documento do Prêmio Guardião da Água"
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ==========================================
          MODAL: CADASTRAR / EDITAR PREMIADO
         ========================================== */}
      {isAwardModalOpen && (
        <div className="fixed inset-0 z-[1000] bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl shadow-2xl border border-slate-200 w-full max-w-4xl max-h-[92vh] flex flex-col overflow-hidden">
            <div className="px-6 py-5 bg-adasa-dark text-white flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-xl bg-white/10">
                  <Award size={20} className="text-adasa-light" />
                </div>
                <div>
                  <h4 className="text-base font-extrabold tracking-tight">
                    {editingAwardId ? "Editar Registro — Prêmio Guardião da Água" : "Novo Registro — Prêmio Guardião da Água"}
                  </h4>
                  <p className="text-xs text-white/75">
                    Preencha os dados da premiação, características do sistema de água não potável e imagens.
                  </p>
                </div>
              </div>
              <button
                onClick={() => {
                  clearPendingImages();
                  setIsAwardModalOpen(false);
                }}
                className="p-2 rounded-xl hover:bg-white/10 transition-colors cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSubmitAward} className="overflow-y-auto p-6 space-y-6">
              {/* 1. Identificação da Premiação */}
              <div className="bg-slate-50/70 rounded-2xl border border-slate-200 p-5 space-y-4">
                <h5 className="text-xs font-black uppercase tracking-wider text-adasa-dark flex items-center gap-2">
                  <Award size={15} /> 1. Identificação da Premiação
                </h5>

                <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
                  <div className="md:col-span-6">
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="block text-[11px] font-extrabold uppercase tracking-wider text-slate-600">
                        Premiação *
                      </label>
                      <button
                        type="button"
                        onClick={() => handleOpenNewEvent(true)}
                        className="text-[11px] font-bold text-adasa-mid hover:underline inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Plus size={12} /> Novo Evento
                      </button>
                    </div>
                    <select
                      value={
                        formEventId
                          ? formEventId
                          : formAwardEdition
                          ? `legacy:${formAwardEdition}`
                          : ""
                      }
                      onChange={(e) => handleSelectAwardEvent(e.target.value)}
                      required
                      className="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl text-sm font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-adasa-mid/30 focus:border-adasa-mid"
                    >
                      <option value="">
                        {events.length > 0
                          ? "Selecione o evento de premiação..."
                          : "Nenhum evento de premiação cadastrado"}
                      </option>
                      {!formEventId && formAwardEdition && (
                        <option value={`legacy:${formAwardEdition}`}>
                          {formAwardEdition} (registro anterior)
                        </option>
                      )}
                      {events.map((ev) => (
                        <option key={ev.id} value={String(ev.id)}>
                          {ev.award_edition}
                          {ev.event_date ? ` (${formatDateBR(ev.event_date)})` : ""}
                        </option>
                      ))}
                    </select>
                    {events.length === 0 && (
                      <p className="text-[11px] text-amber-700 mt-1.5">
                        Cadastre um Evento de Premiação clicando em &ldquo;+ Novo Evento&rdquo; para selecioná-lo aqui.
                      </p>
                    )}
                  </div>

                  <div className="md:col-span-2">
                    <label className="block text-[11px] font-extrabold uppercase tracking-wider text-slate-600 mb-1.5">
                      Ano
                    </label>
                    <input
                      type="number"
                      min={1990}
                      max={2100}
                      value={formAwardYear}
                      onChange={(e) => setFormAwardYear(e.target.value)}
                      placeholder="2026"
                      className="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl text-sm font-semibold text-slate-800 tabular-nums focus:outline-none focus:ring-2 focus:ring-adasa-mid/30 focus:border-adasa-mid"
                    />
                  </div>

                  <div className="md:col-span-4">
                    <label className="block text-[11px] font-extrabold uppercase tracking-wider text-slate-600 mb-1.5">
                      Categoria *
                    </label>
                    <select
                      value={formCategory}
                      onChange={(e) => setFormCategory(e.target.value)}
                      className="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl text-sm font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-adasa-mid/30 focus:border-adasa-mid"
                    >
                      {CATEGORY_OPTIONS.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="md:col-span-12">
                    <label className="block text-[11px] font-extrabold uppercase tracking-wider text-slate-600 mb-1.5">
                      Premiado (Nome da Instituição Premiada) *
                    </label>
                    <input
                      type="text"
                      value={formAwardeeName}
                      onChange={(e) => setFormAwardeeName(e.target.value)}
                      placeholder="Informe o nome completo da instituição ou empreendimento premiado"
                      required
                      className="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl text-sm font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-adasa-mid/30 focus:border-adasa-mid"
                    />
                  </div>
                </div>
              </div>

              {/* 2. Características do Sistema Não Potável */}
              <div className="bg-slate-50/70 rounded-2xl border border-slate-200 p-5 space-y-4">
                <h5 className="text-xs font-black uppercase tracking-wider text-adasa-dark flex items-center gap-2">
                  <Droplets size={15} /> 2. Características do Sistema Não Potável
                </h5>

                <div>
                  <label className="block text-[11px] font-extrabold uppercase tracking-wider text-slate-600 mb-1.5">
                    Descrição do sistema
                  </label>
                  <textarea
                    rows={4}
                    value={formSystemDescription}
                    onChange={(e) => setFormSystemDescription(e.target.value)}
                    placeholder="Descreva o funcionamento, capacidade de armazenamento, captação e benefícios do sistema..."
                    className="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-adasa-mid/30 focus:border-adasa-mid resize-y"
                  />
                </div>

                {/* Fonte alternativa (multi-select checklist igual a Usos Não Potáveis) */}
                <div>
                  <label className="block text-[11px] font-extrabold uppercase tracking-wider text-slate-600 mb-2">
                    Fonte Alternativa ({formAlternativeSources.length} selecionada{formAlternativeSources.length === 1 ? "" : "s"})
                  </label>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                    {ALTERNATIVE_SOURCE_OPTIONS.map((source) => {
                      const checked = formAlternativeSources.includes(source);
                      return (
                        <button
                          key={source}
                          type="button"
                          onClick={() => toggleAlternativeSource(source)}
                          className={`text-left px-3 py-2.5 rounded-xl border text-xs font-semibold flex items-start gap-2.5 transition-colors cursor-pointer ${
                            checked
                              ? "bg-blue-50/70 border-adasa-mid text-adasa-dark"
                              : "bg-white border-slate-200 text-slate-700 hover:bg-slate-50"
                          }`}
                        >
                          <span
                            className={`mt-0.5 w-4 h-4 rounded border flex items-center justify-center shrink-0 ${
                              checked
                                ? "bg-adasa-mid border-adasa-mid text-white"
                                : "border-slate-300 bg-white"
                            }`}
                          >
                            {checked && <Check size={11} />}
                          </span>
                          <span className="leading-snug">{source}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Uso Não Potáveis (multi-select checklist) */}
                <div>
                  <label className="block text-[11px] font-extrabold uppercase tracking-wider text-slate-600 mb-2">
                    Usos Não Potáveis ({formNonPotableUses.length} selecionado{formNonPotableUses.length === 1 ? "" : "s"})
                  </label>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                    {NON_POTABLE_USE_OPTIONS.map((useOption) => {
                      const checked = formNonPotableUses.includes(useOption);
                      return (
                        <button
                          key={useOption}
                          type="button"
                          onClick={() => toggleNonPotableUse(useOption)}
                          className={`text-left px-3 py-2.5 rounded-xl border text-xs font-semibold flex items-start gap-2.5 transition-colors cursor-pointer ${
                            checked
                              ? "bg-blue-50/70 border-adasa-mid text-adasa-dark"
                              : "bg-white border-slate-200 text-slate-700 hover:bg-slate-50"
                          }`}
                        >
                          <span
                            className={`mt-0.5 w-4 h-4 rounded border flex items-center justify-center shrink-0 ${
                              checked
                                ? "bg-adasa-mid border-adasa-mid text-white"
                                : "border-slate-300 bg-white"
                            }`}
                          >
                            {checked && <Check size={11} />}
                          </span>
                          <span className="leading-snug">{useOption}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Tecnologia, Data de Implantação e Empresa Responsável */}
                <div className="grid grid-cols-1 md:grid-cols-12 gap-4 pt-1">
                  <div className="md:col-span-5">
                    <label className="block text-[11px] font-extrabold uppercase tracking-wider text-slate-600 mb-1.5">
                      Tecnologia de tratamento
                    </label>
                    <input
                      type="text"
                      value={formTreatmentTechnology}
                      onChange={(e) => setFormTreatmentTechnology(e.target.value)}
                      placeholder="Ex.: Filtração, cloração, UV, membrana MBR..."
                      className="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl text-sm font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-adasa-mid/30 focus:border-adasa-mid"
                    />
                  </div>

                  <div className="md:col-span-3">
                    <label className="block text-[11px] font-extrabold uppercase tracking-wider text-slate-600 mb-1.5">
                      Data de Implantação
                    </label>
                    <input
                      type="date"
                      value={formImplementationDate}
                      onChange={(e) => setFormImplementationDate(e.target.value)}
                      className="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl text-sm font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-adasa-mid/30 focus:border-adasa-mid"
                    />
                  </div>

                  <div className="md:col-span-4">
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="block text-[11px] font-extrabold uppercase tracking-wider text-slate-600">
                        Empresa responsável
                      </label>
                      <button
                        type="button"
                        onClick={() => handleOpenNewCompany(true)}
                        className="text-[11px] font-bold text-adasa-mid hover:underline inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Plus size={12} /> Nova Empresa
                      </button>
                    </div>
                    <select
                      value={formCompanyId}
                      onChange={(e) => setFormCompanyId(e.target.value)}
                      className="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl text-sm font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-adasa-mid/30 focus:border-adasa-mid"
                    >
                      <option value="">Selecione a empresa responsável...</option>
                      {companies.map((c) => (
                        <option key={c.id} value={String(c.id)}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              {/* 3. Imagens dos Sistemas */}
              <div className="bg-slate-50/70 rounded-2xl border border-slate-200 p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h5 className="text-xs font-black uppercase tracking-wider text-adasa-dark flex items-center gap-2">
                    <ImageIcon size={15} /> 3. Imagens do Sistema
                  </h5>
                  <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white border border-slate-200 hover:border-adasa-mid text-xs font-bold text-adasa-dark cursor-pointer transition-colors">
                    <Upload size={14} />
                    <span>Adicionar Imagens</span>
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp,image/gif"
                      multiple
                      onChange={handleSelectImages}
                      className="hidden"
                    />
                  </label>
                </div>

                {existingImages.length === 0 && pendingImages.length === 0 ? (
                  <p className="text-xs text-slate-500">
                    Nenhuma imagem adicionada. Você pode anexar uma ou mais fotos do sistema (PNG, JPG, WEBP ou GIF até 15 MB).
                  </p>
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
                              onClick={() =>
                                setLightboxImage({
                                  url: img.url,
                                  name: currentCaption.trim() || img.file_name,
                                })
                              }
                            />
                            <button
                              type="button"
                              onClick={() =>
                                setDeleteConfirm({
                                  type: "image",
                                  id: img.id,
                                  label: currentCaption.trim() || img.file_name,
                                })
                              }
                              title="Remover imagem salva"
                              className="absolute top-2 right-2 p-1.5 rounded-lg bg-red-600/90 text-white opacity-90 hover:opacity-100 cursor-pointer shadow-sm"
                            >
                              <Trash2 size={12} />
                            </button>
                          </div>
                          <div className="p-2.5 space-y-1.5 bg-white flex-1 flex flex-col justify-between">
                            <div className="space-y-1">
                              <div className="flex items-center justify-between gap-2">
                                <label
                                  htmlFor={`guardiao-caption-${img.id}`}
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
                                id={`guardiao-caption-${img.id}`}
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

                    {pendingImages.map((item) => (
                      <div
                        key={item.id}
                        className="relative rounded-xl overflow-hidden border-2 border-dashed border-adasa-mid/50 bg-blue-50/30 flex flex-col"
                      >
                        <div className="relative">
                          <img
                            src={item.previewUrl}
                            alt={item.caption || item.file.name}
                            className="w-full h-32 object-cover"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              URL.revokeObjectURL(item.previewUrl);
                              setPendingImages((prev) => prev.filter((p) => p.id !== item.id));
                            }}
                            title="Cancelar envio desta imagem"
                            className="absolute top-2 right-2 p-1.5 rounded-lg bg-slate-900/80 text-white cursor-pointer"
                          >
                            <X size={12} />
                          </button>
                        </div>
                        <div className="p-2.5 space-y-1.5 bg-white/90 flex-1 flex flex-col justify-between">
                          <div className="space-y-1">
                            <label
                              htmlFor={`guardiao-pending-caption-${item.id}`}
                              className="block text-[10px] font-extrabold uppercase tracking-wider text-adasa-dark"
                            >
                              Legenda (Nova foto)
                            </label>
                            <input
                              id={`guardiao-pending-caption-${item.id}`}
                              type="text"
                              maxLength={300}
                              value={item.caption}
                              onChange={(e) => handlePendingImageCaptionChange(item.id, e.target.value)}
                              placeholder="Adicionar legenda da foto..."
                              className="w-full px-2.5 py-1.5 rounded-lg border border-blue-200 text-xs font-medium text-slate-800 bg-white focus:outline-none focus:ring-2 focus:ring-adasa-mid/30 focus:border-adasa-mid"
                            />
                          </div>
                          <p className="text-[10px] font-semibold text-adasa-mid truncate" title={item.file.name}>
                            Nova: {item.file.name}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Footer Actions */}
              <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => {
                    clearPendingImages();
                    setIsAwardModalOpen(false);
                  }}
                  className="px-5 py-2.5 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 text-xs font-bold uppercase tracking-wider cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isSavingAward}
                  className="px-6 py-2.5 rounded-xl bg-adasa-mid hover:bg-adasa-hover disabled:opacity-60 text-white text-xs font-black uppercase tracking-wider shadow-md cursor-pointer"
                >
                  {isSavingAward
                    ? "Salvando..."
                    : editingAwardId
                    ? "Salvar Alterações"
                    : "Cadastrar Premiado"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==========================================
          MODAL: CADASTRAR / EDITAR EVENTO DE PREMIAÇÃO (MODELO NOVO EVENTO PDI)
         ========================================== */}
      {isEventModalOpen && (
        <div className="fixed inset-0 bg-slate-900/55 backdrop-blur-sm z-[1060] flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl w-full max-w-2xl max-h-[92vh] overflow-y-auto p-6 sm:p-8 shadow-2xl relative">
            <button
              type="button"
              onClick={handleCloseEventModal}
              className="absolute top-6 right-6 text-slate-400 hover:text-slate-600 p-1.5 transition-colors cursor-pointer"
            >
              <X size={20} />
            </button>

            <h3 className="text-xl font-black text-slate-800 mb-1.5 uppercase tracking-tight flex items-center gap-2 pr-8">
              <Calendar size={20} className="text-adasa-mid shrink-0" />
              {editingEventId !== null ? "Editar Evento de Premiação" : "Novo Evento de Premiação"}
            </h3>
            <p className="text-xs text-slate-500 mb-6">
              Cadastre as edições e cerimônias do Prêmio Guardião da Água com data, local, descrição e registros fotográficos. Os eventos cadastrados ficam disponíveis no formulário de premiação.
            </p>

            <form onSubmit={handleSaveEvent} className="space-y-4">
              <div>
                <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1.5">
                  Premiação *
                </label>
                <input
                  type="text"
                  list="guardiao-event-editions-suggestions"
                  required
                  value={eventFormEdition}
                  onChange={(e) => setEventFormEdition(e.target.value)}
                  placeholder="Ex.: Prêmio Guardião da Água 2026"
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-sm font-semibold text-slate-800 focus:border-adasa-mid focus:bg-white outline-none transition-all"
                />
                <datalist id="guardiao-event-editions-suggestions">
                  {AWARD_EDITION_OPTIONS.map((ed) => (
                    <option key={ed} value={ed} />
                  ))}
                </datalist>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1.5">
                    Data da Premiação *
                  </label>
                  <input
                    type="date"
                    required
                    value={eventFormDate}
                    onChange={(e) => setEventFormDate(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-sm font-semibold text-slate-800 focus:border-adasa-mid focus:bg-white outline-none transition-all"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1.5">
                    Local
                  </label>
                  <input
                    type="text"
                    value={eventFormLocation}
                    onChange={(e) => setEventFormLocation(e.target.value)}
                    placeholder="Ex.: Auditório da Sede da Adasa — Brasília/DF"
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-sm font-semibold text-slate-800 focus:border-adasa-mid focus:bg-white outline-none transition-all"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1.5">
                  Descrição
                </label>
                <textarea
                  rows={5}
                  value={eventFormDescription}
                  onChange={(e) => setEventFormDescription(e.target.value)}
                  placeholder="Descreva os destaques da cerimônia de premiação, participantes, instituições homenageadas e resultados..."
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-sm text-slate-700 leading-relaxed focus:border-adasa-mid focus:bg-white outline-none transition-all resize-y"
                />
              </div>

              {/* Imagens do Evento */}
              <div className="bg-slate-50/80 border border-slate-200 rounded-2xl p-4 space-y-3">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div>
                    <label className="text-[10px] font-black text-slate-600 uppercase tracking-widest flex items-center gap-1.5">
                      <ImageIcon size={14} className="text-adasa-mid" />
                      Imagens do Evento ({existingEventImages.length + pendingEventImages.length})
                    </label>
                    {existingEventImages.length + pendingEventImages.length > 0 && (
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        Escolha a foto de capa que representa o evento de premiação.
                      </p>
                    )}
                  </div>
                  <label className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-adasa-dark hover:bg-adasa-hover text-white text-[11px] font-bold transition-colors cursor-pointer">
                    <Upload size={13} />
                    Adicionar Imagens
                    <input
                      type="file"
                      multiple
                      accept="image/png,image/jpeg,image/gif,image/webp,.png,.jpg,.jpeg,.gif,.webp"
                      onChange={handleEventImagesSelect}
                      className="hidden"
                    />
                  </label>
                </div>

                {existingEventImages.length > 0 && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {existingEventImages.map((img) => {
                      const dirty =
                        (img.caption || "").trim() !== (originalEventImageCaptions[img.id] || "").trim();
                      const isCover = selectedEventCoverKey === `existing:${img.id}`;
                      return (
                        <div
                          key={img.id}
                          className={`bg-white rounded-xl overflow-hidden flex flex-col border transition-all ${
                            isCover
                              ? "border-adasa-mid ring-2 ring-adasa-mid/25 shadow-sm"
                              : "border-slate-200"
                          }`}
                        >
                          <div className="relative aspect-video bg-slate-100">
                            <img
                              src={img.url}
                              alt={img.caption || img.file_name}
                              className="w-full h-full object-cover cursor-pointer"
                              onClick={() =>
                                setLightboxImage({
                                  url: img.url,
                                  name: img.caption || img.file_name,
                                })
                              }
                            />
                            <button
                              type="button"
                              onClick={() => setSelectedEventCoverKey(`existing:${img.id}`)}
                              className={`absolute top-2 left-2 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[10px] font-bold transition-colors cursor-pointer shadow-xs ${
                                isCover
                                  ? "bg-amber-500 text-white"
                                  : "bg-slate-900/75 hover:bg-adasa-dark text-white"
                              }`}
                              title={isCover ? "Imagem definida como capa" : "Definir como capa do evento"}
                            >
                              <Star size={11} className={isCover ? "fill-white" : ""} />
                              {isCover ? "Capa do evento" : "Definir como capa"}
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setDeleteConfirm({
                                  type: "event_image",
                                  id: img.id,
                                  label: img.caption || img.file_name,
                                })
                              }
                              className="absolute top-2 right-2 p-1.5 rounded-lg bg-rose-600/90 hover:bg-rose-700 text-white cursor-pointer"
                              title="Remover imagem"
                            >
                              <Trash2 size={12} />
                            </button>
                          </div>
                          <div className="p-2.5 flex items-center gap-1.5">
                            <input
                              type="text"
                              value={img.caption || ""}
                              onChange={(e) =>
                                setExistingEventImages((prev) =>
                                  prev.map((item) =>
                                    item.id === img.id ? { ...item, caption: e.target.value } : item
                                  )
                                )
                              }
                              placeholder="Legenda da imagem (opcional)..."
                              className="flex-1 bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1 text-[11px] text-slate-700 outline-none focus:border-adasa-mid"
                            />
                            {dirty && (
                              <button
                                type="button"
                                disabled={savingEventCaptionId === img.id}
                                onClick={() => handleSaveEventImageCaption(img.id, img.caption || "")}
                                className="p-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer"
                                title="Salvar legenda"
                              >
                                <Check size={12} />
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {pendingEventImages.length > 0 && (
                  <div className="space-y-2">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-adasa-mid">
                      Novas imagens selecionadas (serão enviadas ao salvar)
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {pendingEventImages.map((item) => {
                        const isCover = selectedEventCoverKey === `pending:${item.id}`;
                        return (
                          <div
                            key={item.id}
                            className={`bg-white rounded-xl overflow-hidden flex flex-col border transition-all ${
                              isCover
                                ? "border-adasa-mid ring-2 ring-adasa-mid/25 shadow-sm"
                                : "border-blue-200"
                            }`}
                          >
                            <div className="relative aspect-video bg-slate-100">
                              <img
                                src={item.previewUrl}
                                alt={item.file.name}
                                className="w-full h-full object-cover"
                              />
                              <button
                                type="button"
                                onClick={() => setSelectedEventCoverKey(`pending:${item.id}`)}
                                className={`absolute top-2 left-2 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[10px] font-bold transition-colors cursor-pointer shadow-xs ${
                                  isCover
                                    ? "bg-amber-500 text-white"
                                    : "bg-slate-900/75 hover:bg-adasa-dark text-white"
                                }`}
                                title={isCover ? "Imagem definida como capa" : "Definir como capa do evento"}
                              >
                                <Star size={11} className={isCover ? "fill-white" : ""} />
                                {isCover ? "Capa do evento" : "Definir como capa"}
                              </button>
                              <button
                                type="button"
                                onClick={() => handleRemovePendingEventImage(item.id)}
                                className="absolute top-2 right-2 p-1.5 rounded-lg bg-slate-900/80 hover:bg-rose-600 text-white cursor-pointer"
                                title="Remover seleção"
                              >
                                <X size={12} />
                              </button>
                            </div>
                            <div className="p-2.5">
                              <input
                                type="text"
                                value={item.caption}
                                onChange={(e) =>
                                  setPendingEventImages((prev) =>
                                    prev.map((p) =>
                                      p.id === item.id ? { ...p, caption: e.target.value } : p
                                    )
                                  )
                                }
                                placeholder="Legenda da imagem (opcional)..."
                                className="w-full bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1 text-[11px] text-slate-700 outline-none focus:border-adasa-mid"
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {existingEventImages.length === 0 && pendingEventImages.length === 0 && (
                  <p className="text-xs text-slate-400 text-center py-4">
                    Nenhuma imagem adicionada. Clique em &ldquo;Adicionar Imagens&rdquo; para anexar fotos do evento (PNG, JPG, GIF ou WEBP).
                  </p>
                )}
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={handleCloseEventModal}
                  className="px-4 py-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-bold text-slate-600 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isSavingEvent}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-adasa-mid hover:bg-adasa-hover disabled:opacity-60 text-white text-xs font-black uppercase tracking-wider shadow-md cursor-pointer"
                >
                  <Check size={14} />
                  {isSavingEvent
                    ? "Salvando..."
                    : editingEventId !== null
                    ? "Salvar Alterações"
                    : "Cadastrar Evento"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==========================================
          MODAL: CADASTRAR / EDITAR EMPRESA RESPONSÁVEL
         ========================================== */}
      {isCompanyModalOpen && (
        <div className="fixed inset-0 z-[1050] bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl shadow-2xl border border-slate-200 w-full max-w-2xl overflow-hidden">
            <div className="px-6 py-5 bg-adasa-dark text-white flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-xl bg-white/10">
                  <Building2 size={20} className="text-adasa-light" />
                </div>
                <div>
                  <h4 className="text-base font-extrabold tracking-tight">
                    {editingCompanyId
                      ? "Editar Empresa Responsável"
                      : "Nova Empresa Responsável de Sistemas Não Potáveis"}
                  </h4>
                  <p className="text-xs text-white/75">
                    Cadastro técnico de empresas responsáveis por projeto ou implantação de sistemas.
                  </p>
                </div>
              </div>
              <button
                onClick={() => setIsCompanyModalOpen(false)}
                className="p-2 rounded-xl hover:bg-white/10 transition-colors cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSubmitCompany} className="p-6 space-y-4">
              <div>
                <label className="block text-[11px] font-extrabold uppercase tracking-wider text-slate-600 mb-1.5">
                  Nome da Empresa *
                </label>
                <input
                  type="text"
                  value={companyFormName}
                  onChange={(e) => setCompanyFormName(e.target.value)}
                  placeholder="Razão social ou nome fantasia"
                  required
                  className="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl text-sm font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-adasa-mid/30 focus:border-adasa-mid"
                />
              </div>

              <div>
                <label className="block text-[11px] font-extrabold uppercase tracking-wider text-slate-600 mb-1.5">
                  Descrição da Empresa
                </label>
                <textarea
                  rows={3}
                  value={companyFormDescription}
                  onChange={(e) => setCompanyFormDescription(e.target.value)}
                  placeholder="Especialidades, escopo de atuação e experiência em sistemas não potáveis..."
                  className="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-adasa-mid/30 focus:border-adasa-mid resize-y"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] font-extrabold uppercase tracking-wider text-slate-600 mb-1.5">
                    Site
                  </label>
                  <input
                    type="text"
                    value={companyFormWebsite}
                    onChange={(e) => setCompanyFormWebsite(e.target.value)}
                    placeholder="https://www.empresa.com.br"
                    className="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-adasa-mid/30 focus:border-adasa-mid"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-extrabold uppercase tracking-wider text-slate-600 mb-1.5">
                    Nome do Contato
                  </label>
                  <input
                    type="text"
                    value={companyFormContactName}
                    onChange={(e) => setCompanyFormContactName(e.target.value)}
                    placeholder="Nome do responsável técnico ou comercial"
                    className="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-adasa-mid/30 focus:border-adasa-mid"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] font-extrabold uppercase tracking-wider text-slate-600 mb-1.5">
                    Telefone
                  </label>
                  <input
                    type="text"
                    value={companyFormPhone}
                    onChange={(e) => setCompanyFormPhone(e.target.value)}
                    placeholder="(61) 99999-9999"
                    className="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-adasa-mid/30 focus:border-adasa-mid"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-extrabold uppercase tracking-wider text-slate-600 mb-1.5">
                    Email
                  </label>
                  <input
                    type="email"
                    value={companyFormEmail}
                    onChange={(e) => setCompanyFormEmail(e.target.value)}
                    placeholder="contato@empresa.com.br"
                    className="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-adasa-mid/30 focus:border-adasa-mid"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsCompanyModalOpen(false)}
                  className="px-5 py-2.5 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 text-xs font-bold uppercase tracking-wider cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isSavingCompany}
                  className="px-6 py-2.5 rounded-xl bg-adasa-mid hover:bg-adasa-hover disabled:opacity-60 text-white text-xs font-black uppercase tracking-wider shadow-md cursor-pointer"
                >
                  {isSavingCompany
                    ? "Salvando..."
                    : editingCompanyId
                    ? "Salvar Empresa"
                    : "Cadastrar Empresa"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==========================================
          MODAL: VISUALIZAR DETALHES DO PREMIADO
         ========================================== */}
      {viewingAward && (
        <div className="fixed inset-0 z-[1000] bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl shadow-2xl border border-slate-200 w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden">
            <div className="px-6 py-5 bg-adasa-dark text-white flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-semibold text-adasa-light">
                  {viewingAward.award_edition} · Ano {viewingAward.award_year ?? "--"} · {viewingAward.category}
                </p>
                <h4 className="text-xl font-black tracking-tight mt-1">
                  {viewingAward.awardee_name}
                </h4>
              </div>
              <button
                onClick={() => setViewingAward(null)}
                className="p-2 rounded-xl hover:bg-white/10 transition-colors cursor-pointer shrink-0"
              >
                <X size={18} />
              </button>
            </div>

            <div className="overflow-y-auto p-6 space-y-6">
              {/* Quick metadata strip */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                    <Wrench size={13} /> Tecnologia de Tratamento
                  </p>
                  <p className="text-sm font-bold text-slate-800 mt-1">
                    {viewingAward.treatment_technology || "Não informada"}
                  </p>
                </div>
                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                    <Calendar size={13} /> Data de Implantação
                  </p>
                  <p className="text-sm font-bold text-slate-800 tabular-nums mt-1">
                    {formatDateBR(viewingAward.implementation_date)}
                  </p>
                </div>
                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                    <Building2 size={13} /> Empresa Responsável
                  </p>
                  <p className="text-sm font-bold text-slate-800 mt-1">
                    {viewingAward.company?.name || "Não informada"}
                  </p>
                </div>
              </div>

              {/* Descrição do sistema */}
              {viewingAward.system_description && (
                <div>
                  <h5 className="text-xs font-black uppercase tracking-wider text-slate-500 mb-2">
                    Descrição do Sistema
                  </h5>
                  <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-line bg-slate-50/60 p-4 rounded-2xl border border-slate-200">
                    {viewingAward.system_description}
                  </p>
                </div>
              )}

              {/* Fontes e Usos */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-4 rounded-2xl bg-slate-50/70 border border-slate-200">
                  <h5 className="text-xs font-black uppercase tracking-wider text-slate-500 mb-2.5">
                    Fontes Alternativas
                  </h5>
                  {(viewingAward.alternative_sources || []).length > 0 ? (
                    <div className="flex flex-wrap gap-2">
                      {viewingAward.alternative_sources.map((src) => (
                        <span
                          key={src}
                          className="px-3 py-1 rounded-lg bg-sky-50 text-sky-800 border border-sky-200 text-xs font-bold"
                        >
                          {src}
                        </span>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-slate-400">Nenhuma fonte registrada.</p>
                  )}
                </div>

                <div className="p-4 rounded-2xl bg-slate-50/70 border border-slate-200">
                  <h5 className="text-xs font-black uppercase tracking-wider text-slate-500 mb-2.5">
                    Usos Não Potáveis
                  </h5>
                  {(viewingAward.non_potable_uses || []).length > 0 ? (
                    <ul className="space-y-1.5 text-xs text-slate-700">
                      {viewingAward.non_potable_uses.map((u) => (
                        <li key={u} className="flex items-start gap-2">
                          <Check size={14} className="text-emerald-600 shrink-0 mt-0.5" />
                          <span>{u}</span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-xs text-slate-400">Nenhum uso registrado.</p>
                  )}
                </div>
              </div>

              {/* Dados da Empresa Responsável */}
              {viewingAward.company && (
                <div className="p-4 rounded-2xl bg-slate-50/70 border border-slate-200 space-y-2">
                  <h5 className="text-xs font-black uppercase tracking-wider text-slate-500">
                    Dados da Empresa Responsável
                  </h5>
                  <p className="text-sm font-extrabold text-slate-900">{viewingAward.company.name}</p>
                  {viewingAward.company.description && (
                    <p className="text-xs text-slate-600 leading-relaxed">{viewingAward.company.description}</p>
                  )}
                  <div className="flex flex-wrap gap-4 pt-1 text-xs text-slate-600">
                    {viewingAward.company.contact_name && (
                      <span className="inline-flex items-center gap-1.5">
                        <User size={13} className="text-slate-400" /> {viewingAward.company.contact_name}
                      </span>
                    )}
                    {viewingAward.company.phone && (
                      <span className="inline-flex items-center gap-1.5 tabular-nums">
                        <Phone size={13} className="text-slate-400" /> {viewingAward.company.phone}
                      </span>
                    )}
                    {viewingAward.company.email && (
                      <span className="inline-flex items-center gap-1.5">
                        <Mail size={13} className="text-slate-400" /> {viewingAward.company.email}
                      </span>
                    )}
                    {viewingAward.company.website && isSafeExternalUrl(viewingAward.company.website) && (
                      <a
                        href={viewingAward.company.website}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-adasa-mid hover:underline font-semibold"
                      >
                        <Globe size={13} /> {viewingAward.company.website.replace(/^https?:\/\//i, "")}
                        <ExternalLink size={11} />
                      </a>
                    )}
                  </div>
                </div>
              )}

              {/* Galeria de Imagens */}
              {viewingAward.images && viewingAward.images.length > 0 && (
                <div>
                  <h5 className="text-xs font-black uppercase tracking-wider text-slate-500 mb-3">
                    Imagens do Sistema ({viewingAward.images.length})
                  </h5>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                    {viewingAward.images.map((img) => {
                      const displayLabel = img.caption?.trim() || img.file_name;
                      return (
                        <button
                          key={img.id}
                          type="button"
                          onClick={() => setLightboxImage({ url: img.url, name: displayLabel })}
                          className="group rounded-2xl overflow-hidden border border-slate-200 bg-slate-50 text-left cursor-pointer"
                        >
                          <img
                            src={img.url}
                            alt={displayLabel}
                            className="w-full h-36 object-cover group-hover:scale-105 transition-transform duration-300"
                          />
                          <p className="px-3 py-2 text-[11px] font-semibold text-slate-700 line-clamp-2" title={displayLabel}>
                            {displayLabel}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-2">
              <button
                onClick={() => {
                  const target = viewingAward;
                  setViewingAward(null);
                  handleOpenEditAward(target);
                }}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-adasa-mid hover:bg-adasa-hover text-white text-xs font-bold cursor-pointer"
              >
                <Edit2 size={14} /> Editar Registro
              </button>
              <button
                onClick={() => setViewingAward(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 text-xs font-bold cursor-pointer"
              >
                Fechar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Lightbox Image Modal */}
      {lightboxImage && (
        <div
          className="fixed inset-0 z-[1100] bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setLightboxImage(null)}
        >
          <div
            className="max-w-5xl max-h-[90vh] flex flex-col items-center gap-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-full flex items-center justify-between text-white px-2">
              <p className="text-xs font-bold truncate">{lightboxImage.name}</p>
              <button
                onClick={() => setLightboxImage(null)}
                className="p-2 rounded-xl bg-white/10 hover:bg-white/20 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>
            <img
              src={lightboxImage.url}
              alt={lightboxImage.name}
              className="max-h-[80vh] max-w-full rounded-2xl object-contain shadow-2xl"
            />
          </div>
        </div>
      )}

      {/* ==========================================
          MODAL: VINCULAR / CADASTRAR DOCUMENTO (RESOLUÇÃO OU PUBLICAÇÃO)
         ========================================== */}
      {isDocModalOpen && (
        <div className="fixed inset-0 z-[1060] bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl shadow-2xl border border-slate-200 w-full max-w-3xl max-h-[92vh] flex flex-col overflow-hidden">
            <div className="px-6 py-5 bg-adasa-dark text-white flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-xl bg-white/10">
                  {docFormTarget === "resolution" ? (
                    <FileText size={20} className="text-adasa-light" />
                  ) : (
                    <BookOpen size={20} className="text-adasa-light" />
                  )}
                </div>
                <div>
                  <h4 className="text-base font-extrabold tracking-tight">
                    {docFormAction === "link"
                      ? docFormTarget === "resolution"
                        ? "Vincular Resolução Existente"
                        : "Vincular Publicação Existente"
                      : docFormTarget === "resolution"
                      ? "Cadastrar Nova Resolução e Vincular"
                      : "Cadastrar Nova Publicação e Vincular"}
                  </h4>
                  <p className="text-xs text-white/75">
                    Relacione normas e publicações ao Prêmio Guardião da Água ou cadastre diretamente no módulo correspondente.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsDocModalOpen(false)}
                className="p-2 rounded-xl hover:bg-white/10 transition-colors cursor-pointer shrink-0"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSaveDocumentModal} className="overflow-y-auto p-6 space-y-5">
              {/* Target Module & Action Mode Switchers */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-slate-50 border border-slate-200 rounded-2xl p-3">
                <div className="space-y-1.5">
                  <span className="block text-[10px] font-black uppercase tracking-widest text-slate-500">
                    Tipo de Documento
                  </span>
                  <div className="grid grid-cols-2 gap-1.5 bg-slate-200/70 p-1 rounded-xl">
                    <button
                      type="button"
                      onClick={() => {
                        setDocFormTarget("resolution");
                        setDocSelectedId("");
                        setDocLinkSearch("");
                      }}
                      className={`px-3 py-2 rounded-lg text-xs font-extrabold inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                        docFormTarget === "resolution"
                          ? "bg-white text-indigo-700 shadow-xs"
                          : "text-slate-600 hover:text-slate-900"
                      }`}
                    >
                      <FileText size={13} />
                      Resolução
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setDocFormTarget("publication");
                        setDocSelectedId("");
                        setDocLinkSearch("");
                      }}
                      className={`px-3 py-2 rounded-lg text-xs font-extrabold inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                        docFormTarget === "publication"
                          ? "bg-white text-emerald-700 shadow-xs"
                          : "text-slate-600 hover:text-slate-900"
                      }`}
                    >
                      <BookOpen size={13} />
                      Publicação
                    </button>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <span className="block text-[10px] font-black uppercase tracking-widest text-slate-500">
                    Modo de Inclusão
                  </span>
                  <div className="grid grid-cols-2 gap-1.5 bg-slate-200/70 p-1 rounded-xl">
                    <button
                      type="button"
                      onClick={() => setDocFormAction("link")}
                      className={`px-3 py-2 rounded-lg text-xs font-extrabold inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                        docFormAction === "link"
                          ? "bg-white text-adasa-dark shadow-xs"
                          : "text-slate-600 hover:text-slate-900"
                      }`}
                    >
                      <Link2 size={13} />
                      Vincular Existente
                    </button>
                    <button
                      type="button"
                      onClick={() => setDocFormAction("create")}
                      className={`px-3 py-2 rounded-lg text-xs font-extrabold inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                        docFormAction === "create"
                          ? "bg-white text-adasa-dark shadow-xs"
                          : "text-slate-600 hover:text-slate-900"
                      }`}
                    >
                      <Plus size={13} />
                      Cadastrar Nova
                    </button>
                  </div>
                </div>
              </div>

              {docFormAction === "create" && (
                <div className="px-4 py-3 rounded-xl bg-blue-50/70 border border-blue-200 text-xs text-adasa-dark font-semibold leading-relaxed">
                  {docFormTarget === "publication"
                    ? "Ao salvar, esta Publicação será cadastrada automaticamente no módulo Publicações (ficando disponível em Gerenciar Publicações e no Painel de Publicações) e vinculada a esta aba do Prêmio Guardião da Água."
                    : "Ao salvar, esta Resolução será cadastrada automaticamente no módulo Resoluções (ficando disponível em Gerenciar Resoluções e no Painel de Resoluções) e vinculada a esta aba do Prêmio Guardião da Água."}
                </div>
              )}

              {docFormAction === "link" ? (
                <div className="space-y-4">
                  {/* Linha 1: Filtro */}
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <label className="block text-[10px] font-black uppercase tracking-widest text-slate-500">
                        {docFormTarget === "resolution"
                          ? "Filtrar Resoluções do Sistema"
                          : "Filtrar Publicações do Sistema"}
                      </label>
                      <span className="text-[11px] font-semibold text-slate-400">
                        {docFormTarget === "resolution"
                          ? `${filteredAvailableResolutions.length} de ${availableResolutions.length} disponíveis`
                          : `${filteredAvailablePublications.length} de ${availablePublications.length} disponíveis`}
                      </span>
                    </div>
                    <div className="relative">
                      <Search
                        size={15}
                        className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                      />
                      <input
                        type="text"
                        value={docLinkSearch}
                        onChange={(e) => setDocLinkSearch(e.target.value)}
                        placeholder={
                          docFormTarget === "resolution"
                            ? "Buscar por número, ano, segmento ou ementa..."
                            : "Buscar por título, tipo, autor ou descrição..."
                        }
                        className="w-full pl-10 pr-9 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium text-slate-700 focus:bg-white focus:outline-none focus:ring-2 focus:ring-adasa-mid/20 focus:border-adasa-mid"
                      />
                      {docLinkSearch && (
                        <button
                          type="button"
                          onClick={() => setDocLinkSearch("")}
                          title="Limpar filtro"
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                        >
                          <X size={14} />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Linha 2 (abaixo do filtro): Lista visual selecionável */}
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <label className="block text-[10px] font-black uppercase tracking-widest text-slate-500">
                        {docFormTarget === "resolution"
                          ? `Selecionar Resolução * (${filteredAvailableResolutions.length})`
                          : `Selecionar Publicação * (${filteredAvailablePublications.length})`}
                      </label>
                      {docSelectedId && (
                        <button
                          type="button"
                          onClick={() => setDocSelectedId("")}
                          className="text-[11px] font-bold text-slate-500 hover:text-slate-800 cursor-pointer"
                        >
                          Limpar seleção
                        </button>
                      )}
                    </div>

                    {docFormTarget === "resolution" ? (
                      filteredAvailableResolutions.length === 0 ? (
                        <div className="py-8 px-4 text-center rounded-2xl border border-dashed border-slate-200 bg-slate-50/70 space-y-2">
                          <p className="text-xs font-semibold text-slate-600">
                            Nenhuma resolução encontrada para o filtro informado.
                          </p>
                          {docLinkSearch && (
                            <button
                              type="button"
                              onClick={() => setDocLinkSearch("")}
                              className="text-xs font-bold text-adasa-mid hover:underline cursor-pointer"
                            >
                              Limpar filtro
                            </button>
                          )}
                        </div>
                      ) : (
                        <div className="max-h-72 overflow-y-auto rounded-2xl border border-slate-200 bg-slate-50/60 p-2 space-y-2">
                          {filteredAvailableResolutions.map((r) => {
                            const isSelected = docSelectedId === String(r.id);
                            const alreadyLinked = linkedResolutionIds.has(r.id);
                            return (
                              <button
                                key={r.id}
                                type="button"
                                onClick={() => setDocSelectedId(isSelected ? "" : String(r.id))}
                                aria-pressed={isSelected}
                                className={`w-full text-left flex items-start gap-3 p-3 rounded-xl border transition-all cursor-pointer ${
                                  isSelected
                                    ? "bg-indigo-50/80 border-indigo-400 ring-2 ring-indigo-500/20 shadow-xs"
                                    : "bg-white border-slate-200 hover:border-indigo-300 hover:bg-indigo-50/20"
                                }`}
                              >
                                <span
                                  className={`mt-0.5 w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 transition-colors ${
                                    isSelected
                                      ? "bg-indigo-600 border-indigo-600 text-white"
                                      : "bg-white border-slate-300"
                                  }`}
                                >
                                  {isSelected && <Check size={12} strokeWidth={3} />}
                                </span>

                                <div className="w-9 h-9 rounded-lg bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-600 shrink-0 mt-0.5">
                                  <FileText size={16} />
                                </div>

                                <div className="min-w-0 flex-1 space-y-1">
                                  <div className="flex items-start justify-between gap-2 flex-wrap">
                                    <span className="text-xs font-extrabold text-slate-900 leading-snug">
                                      {formatResolutionTitle(r)}
                                    </span>
                                    <div className="flex items-center gap-1.5 flex-wrap shrink-0">
                                      {alreadyLinked && (
                                        <span className="px-2 py-0.5 rounded-md bg-amber-50 border border-amber-200 text-[10px] font-bold text-amber-700">
                                          Já vinculada
                                        </span>
                                      )}
                                      {r.situacao && (
                                        <span className="px-2 py-0.5 rounded-md bg-slate-100 border border-slate-200 text-[10px] font-bold text-slate-700">
                                          {r.situacao}
                                        </span>
                                      )}
                                    </div>
                                  </div>

                                  {(r.segmento || r.area || r.data) && (
                                    <p className="text-[11px] font-semibold text-slate-500 truncate">
                                      {[r.segmento, r.area, r.data].filter(Boolean).join(" • ")}
                                    </p>
                                  )}

                                  {r.ementa && (
                                    <p className="text-xs text-slate-600 leading-relaxed line-clamp-2">
                                      {r.ementa}
                                    </p>
                                  )}
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      )
                    ) : filteredAvailablePublications.length === 0 ? (
                      <div className="py-8 px-4 text-center rounded-2xl border border-dashed border-slate-200 bg-slate-50/70 space-y-2">
                        <p className="text-xs font-semibold text-slate-600">
                          Nenhuma publicação encontrada para o filtro informado.
                        </p>
                        {docLinkSearch && (
                          <button
                            type="button"
                            onClick={() => setDocLinkSearch("")}
                            className="text-xs font-bold text-adasa-mid hover:underline cursor-pointer"
                          >
                            Limpar filtro
                          </button>
                        )}
                      </div>
                    ) : (
                      <div className="max-h-72 overflow-y-auto rounded-2xl border border-slate-200 bg-slate-50/60 p-2 space-y-2">
                        {filteredAvailablePublications.map((p) => {
                          const isSelected = docSelectedId === String(p.id);
                          const alreadyLinked = linkedPublicationIds.has(p.id);
                          return (
                            <button
                              key={p.id}
                              type="button"
                              onClick={() => setDocSelectedId(isSelected ? "" : String(p.id))}
                              aria-pressed={isSelected}
                              className={`w-full text-left flex items-start gap-3 p-3 rounded-xl border transition-all cursor-pointer ${
                                isSelected
                                  ? "bg-emerald-50/80 border-emerald-500 ring-2 ring-emerald-500/20 shadow-xs"
                                  : "bg-white border-slate-200 hover:border-emerald-300 hover:bg-emerald-50/20"
                              }`}
                            >
                              <span
                                className={`mt-0.5 w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 transition-colors ${
                                  isSelected
                                    ? "bg-emerald-600 border-emerald-600 text-white"
                                    : "bg-white border-slate-300"
                                }`}
                              >
                                {isSelected && <Check size={12} strokeWidth={3} />}
                              </span>

                              {isSafeImageSrc(p.imagem_capa) ? (
                                <img
                                  src={p.imagem_capa}
                                  alt={p.titulo_assunto}
                                  className="w-11 h-14 rounded-lg object-cover border border-slate-200 shrink-0"
                                />
                              ) : (
                                <div className="w-11 h-14 rounded-lg bg-emerald-50 border border-emerald-100 flex items-center justify-center text-emerald-600 shrink-0">
                                  <BookOpen size={18} />
                                </div>
                              )}

                              <div className="min-w-0 flex-1 space-y-1">
                                <div className="flex items-start justify-between gap-2 flex-wrap">
                                  <span className="text-xs font-extrabold text-slate-900 leading-snug">
                                    {p.titulo_assunto}
                                  </span>
                                  <div className="flex items-center gap-1.5 flex-wrap shrink-0">
                                    {alreadyLinked && (
                                      <span className="px-2 py-0.5 rounded-md bg-amber-50 border border-amber-200 text-[10px] font-bold text-amber-700">
                                        Já vinculada
                                      </span>
                                    )}
                                    {p.tipo_documento && (
                                      <span className="px-2 py-0.5 rounded-md bg-emerald-50 border border-emerald-200 text-[10px] font-bold text-emerald-700">
                                        {p.tipo_documento}
                                      </span>
                                    )}
                                  </div>
                                </div>

                                {(p.responsavel_autor || p.data_publicacao) && (
                                  <p className="text-[11px] font-semibold text-slate-500 truncate">
                                    {[p.responsavel_autor, p.data_publicacao]
                                      .filter(Boolean)
                                      .join(" • ")}
                                  </p>
                                )}

                                {p.descricao && (
                                  <p className="text-xs text-slate-600 leading-relaxed line-clamp-2">
                                    {p.descricao}
                                  </p>
                                )}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* Resumo rápido do item selecionado com acesso ao arquivo/link */}
                  {selectedResolutionPreview && (
                    <div className="px-4 py-3 rounded-xl bg-indigo-50/70 border border-indigo-200 flex items-center justify-between gap-3 flex-wrap">
                      <div className="min-w-0 flex-1">
                        <span className="block text-[10px] font-black uppercase tracking-widest text-indigo-600">
                          Resolução Selecionada
                        </span>
                        <span className="block text-xs font-extrabold text-adasa-dark truncate">
                          {formatResolutionTitle(selectedResolutionPreview)}
                        </span>
                      </div>
                      {isSafeExternalUrl(selectedResolutionPreview.link) && (
                        <a
                          href={selectedResolutionPreview.link}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-indigo-200 text-[11px] font-bold text-indigo-700 hover:bg-indigo-50 shrink-0"
                        >
                          <ExternalLink size={12} /> Visualizar documento
                        </a>
                      )}
                    </div>
                  )}

                  {selectedPublicationPreview && (
                    <div className="px-4 py-3 rounded-xl bg-emerald-50/70 border border-emerald-200 flex items-center justify-between gap-3 flex-wrap">
                      <div className="min-w-0 flex-1">
                        <span className="block text-[10px] font-black uppercase tracking-widest text-emerald-700">
                          Publicação Selecionada
                        </span>
                        <span className="block text-xs font-extrabold text-slate-900 truncate">
                          {selectedPublicationPreview.titulo_assunto}
                        </span>
                      </div>
                      {isSafeExternalUrl(selectedPublicationPreview.link_acesso) && (
                        <a
                          href={selectedPublicationPreview.link_acesso}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-emerald-200 text-[11px] font-bold text-emerald-700 hover:bg-emerald-50 shrink-0"
                        >
                          <ExternalLink size={12} /> Visualizar publicação
                        </a>
                      )}
                    </div>
                  )}

                  <div>
                    <label className="block text-[10px] font-black uppercase tracking-widest text-slate-500 mb-1.5">
                      Observação / Contexto do Vínculo (opcional)
                    </label>
                    <input
                      type="text"
                      maxLength={500}
                      value={docLinkNotes}
                      onChange={(e) => setDocLinkNotes(e.target.value)}
                      placeholder="Ex.: Norma regulamentadora do Prêmio Guardião da Água, Cartilha informativa..."
                      className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium text-slate-800 focus:bg-white focus:outline-none focus:border-adasa-mid"
                    />
                  </div>
                </div>
              ) : docFormTarget === "publication" ? (
                /* CREATE NEW PUBLICATION FORM (synced with Publicações module) */
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="md:col-span-2 space-y-1">
                    <label className="block text-xs font-bold text-slate-700">
                      Título / Assunto *
                    </label>
                    <input
                      type="text"
                      required
                      value={pubTitulo}
                      onChange={(e) => setPubTitulo(e.target.value)}
                      placeholder="Ex: Informativo do Prêmio Guardião da Água 2026"
                      className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-adasa-mid/20 text-sm font-semibold text-slate-700"
                    />
                  </div>

                  <div className="md:col-span-2 space-y-1">
                    <label className="block text-xs font-bold text-slate-700">
                      Descrição / Resumo Técnico *
                    </label>
                    <textarea
                      required
                      rows={4}
                      value={pubDescricao}
                      onChange={(e) => setPubDescricao(e.target.value)}
                      placeholder="Descrição institucional detalhada ou resumo executivo da publicação..."
                      className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-adasa-mid/20 text-sm font-medium text-slate-700 leading-relaxed"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="block text-xs font-bold text-slate-700">
                      Tipo de Documento
                    </label>
                    <select
                      value={pubTipoDoc}
                      onChange={(e) => setPubTipoDoc(e.target.value)}
                      className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-adasa-mid/20 text-sm font-bold text-slate-700"
                    >
                      <option value="Relatório de Atividades">Relatório de Atividades</option>
                      <option value="Boletins">Boletins</option>
                      <option value="Informativo">Informativo</option>
                      <option value="Guias Técnicos">Guias Técnicos</option>
                      <option value="Artigos Técnicos">Artigos Técnicos</option>
                      <option value="Dissertações">Dissertações</option>
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className="block text-xs font-bold text-slate-700">
                      Responsável / Autor
                    </label>
                    <input
                      type="text"
                      value={pubAutor}
                      onChange={(e) => setPubAutor(e.target.value)}
                      placeholder="Ex: Superintendência, Regulação..."
                      className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-adasa-mid/20 text-sm font-semibold text-slate-700"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="block text-xs font-bold text-slate-700">
                      Data de Publicação
                    </label>
                    <input
                      type="text"
                      value={pubDataPub}
                      onChange={(e) => setPubDataPub(e.target.value)}
                      placeholder="Ex: 31/12/2026"
                      className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-adasa-mid/20 text-sm font-semibold text-slate-700"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="block text-xs font-bold text-slate-700">
                      Link de Acesso (URL)
                    </label>
                    <input
                      type="url"
                      value={pubLink}
                      onChange={(e) => setPubLink(e.target.value)}
                      placeholder="https://www.adasa.df.gov.br/..."
                      className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-adasa-mid/20 text-sm font-semibold text-slate-700"
                    />
                  </div>

                  {/* Cover Image + Portrait/Landscape */}
                  <div className="space-y-3 md:col-span-2 p-4 bg-slate-50/80 border border-slate-200 rounded-2xl">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <label className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                        <ImageIcon size={15} className="text-adasa-mid" />
                        Imagem da Capa (opcional)
                      </label>
                      <div className="inline-flex bg-slate-200/80 p-1 rounded-xl gap-1 self-start sm:self-auto">
                        <button
                          type="button"
                          onClick={() => setPubFormatoCapa("retrato")}
                          className={`flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                            pubFormatoCapa === "retrato"
                              ? "bg-white text-indigo-700 shadow-xs"
                              : "text-slate-600 hover:text-slate-900"
                          }`}
                        >
                          <Smartphone size={12} />
                          Retrato
                        </button>
                        <button
                          type="button"
                          onClick={() => setPubFormatoCapa("paisagem")}
                          className={`flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                            pubFormatoCapa === "paisagem"
                              ? "bg-white text-indigo-700 shadow-xs"
                              : "text-slate-600 hover:text-slate-900"
                          }`}
                        >
                          <Monitor size={12} />
                          Paisagem
                        </button>
                      </div>
                    </div>

                    <div className="flex flex-col sm:flex-row gap-3">
                      <div className="relative flex-1">
                        <input
                          type="url"
                          value={pubImagemCapa}
                          onChange={(e) => setPubImagemCapa(e.target.value)}
                          placeholder="URL da capa ou carregue arquivo ao lado (https://...)"
                          className="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl focus:outline-none text-xs font-medium text-slate-700 pr-9"
                        />
                        {pubImagemCapa && (
                          <button
                            type="button"
                            onClick={() => setPubImagemCapa("")}
                            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-rose-600 p-1 cursor-pointer"
                          >
                            <X size={14} />
                          </button>
                        )}
                      </div>
                      <label className="relative px-4 py-2.5 bg-adasa-mid hover:bg-adasa-hover text-white font-bold rounded-xl inline-flex items-center justify-center gap-2 cursor-pointer transition-colors text-xs shrink-0">
                        <Upload size={14} />
                        <span>Carregar Arquivo</span>
                        <input
                          type="file"
                          accept="image/png,image/jpeg,image/webp,image/gif"
                          onChange={handlePubCoverUpload}
                          className="hidden"
                        />
                      </label>
                    </div>

                    {isSafeImageSrc(pubImagemCapa) && (
                      <div className="flex items-center gap-3 pt-1">
                        <img
                          src={pubImagemCapa}
                          alt="Prévia da Capa"
                          className={`rounded-lg object-cover border border-slate-200 ${
                            pubFormatoCapa === "paisagem" ? "w-36 h-20" : "w-20 h-28"
                          }`}
                        />
                        <span className="text-[11px] text-slate-500">
                          Prévia da capa ({pubFormatoCapa === "retrato" ? "Vertical 3:4" : "Horizontal 16:9"})
                        </span>
                      </div>
                    )}
                  </div>

                  <div className="space-y-1">
                    <label className="block text-xs font-bold text-slate-700">
                      Observações de Registro (Módulo Publicações)
                    </label>
                    <input
                      type="text"
                      value={pubObservacoes}
                      onChange={(e) => setPubObservacoes(e.target.value)}
                      placeholder="Ex: Edição digital comemorativa..."
                      className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none text-xs font-semibold text-slate-700"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="block text-xs font-bold text-slate-700">
                      Observação do Vínculo no Prêmio (opcional)
                    </label>
                    <input
                      type="text"
                      maxLength={500}
                      value={docLinkNotes}
                      onChange={(e) => setDocLinkNotes(e.target.value)}
                      placeholder="Ex.: Publicação oficial do Prêmio..."
                      className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none text-xs font-semibold text-slate-700"
                    />
                  </div>
                </div>
              ) : (
                /* CREATE NEW RESOLUTION FORM (synced with Resoluções module) */
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest">
                      Espécie Legislativa *
                    </label>
                    <input
                      type="text"
                      required
                      value={resEspecie}
                      onChange={(e) => setResEspecie(e.target.value)}
                      placeholder="Ex: Resolução"
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs font-semibold text-slate-700 focus:bg-white focus:border-adasa-mid outline-none"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest">
                      Número do Ato *
                    </label>
                    <input
                      type="number"
                      min={1}
                      required
                      value={resNumero}
                      onChange={(e) => setResNumero(e.target.value)}
                      placeholder="Ex: 5"
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs font-semibold text-slate-700 focus:bg-white focus:border-adasa-mid outline-none"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest">
                      Ano *
                    </label>
                    <input
                      type="number"
                      min={1900}
                      max={2100}
                      required
                      value={resAno}
                      onChange={(e) => setResAno(e.target.value)}
                      placeholder="Ex: 2026"
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs font-semibold text-slate-700 focus:bg-white focus:border-adasa-mid outline-none"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest">
                      Data de Publicação
                    </label>
                    <input
                      type="text"
                      value={resData}
                      onChange={(e) => setResData(e.target.value)}
                      placeholder="Ex: 09/05/2022"
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs font-semibold text-slate-700 focus:bg-white focus:border-adasa-mid outline-none"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest">
                      Situação de Vigência
                    </label>
                    <select
                      value={resSituacao}
                      onChange={(e) => setResSituacao(e.target.value)}
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs font-semibold text-slate-700 focus:bg-white focus:border-adasa-mid outline-none cursor-pointer"
                    >
                      <option value="Vigente">Vigente</option>
                      <option value="Vigente com alterações">Vigente com alterações</option>
                      <option value="Revogada">Revogada</option>
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest">
                      Tipo da Norma
                    </label>
                    <select
                      value={resTipo}
                      onChange={(e) => setResTipo(e.target.value)}
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs font-semibold text-slate-700 focus:bg-white focus:border-adasa-mid outline-none cursor-pointer"
                    >
                      <option value="Principal">Principal</option>
                      <option value="Acessória">Acessória</option>
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest">
                      Área Temática
                    </label>
                    <input
                      type="text"
                      value={resArea}
                      onChange={(e) => setResArea(e.target.value)}
                      placeholder="Ex: Saneamento Básico"
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs font-semibold text-slate-700 focus:bg-white focus:border-adasa-mid outline-none"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest">
                      Segmento / Assunto
                    </label>
                    <input
                      type="text"
                      value={resSegmento}
                      onChange={(e) => setResSegmento(e.target.value)}
                      placeholder="Ex: Sistemas Não Potáveis"
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs font-semibold text-slate-700 focus:bg-white focus:border-adasa-mid outline-none"
                    />
                  </div>

                  <div className="space-y-1 md:col-span-2">
                    <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest">
                      Link de Acesso Integrado
                    </label>
                    <input
                      type="url"
                      value={resLink}
                      onChange={(e) => setResLink(e.target.value)}
                      placeholder="https://www.adasa.df.gov.br/..."
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs font-semibold text-slate-700 focus:bg-white focus:border-adasa-mid outline-none"
                    />
                  </div>

                  <div className="space-y-2 md:col-span-2">
                    <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest">
                      Imagem de Capa (Upload ou URL)
                    </label>
                    <div className="flex flex-col sm:flex-row gap-3">
                      <div className="relative flex-1">
                        <input
                          type="url"
                          value={resImagemCapa}
                          onChange={(e) => setResImagemCapa(e.target.value)}
                          placeholder="Opcional. Ex: https://exemplo.com/capa.jpg"
                          className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 pr-9 text-xs font-semibold text-slate-700 focus:bg-white focus:border-adasa-mid outline-none"
                        />
                        {resImagemCapa && (
                          <button
                            type="button"
                            onClick={() => setResImagemCapa("")}
                            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-rose-600 p-1 cursor-pointer"
                          >
                            <X size={14} />
                          </button>
                        )}
                      </div>
                      <label className="px-4 py-2.5 bg-blue-50 text-blue-700 border border-blue-200 hover:bg-blue-100 rounded-xl inline-flex items-center justify-center gap-2 cursor-pointer transition-colors text-xs font-bold shrink-0">
                        <Upload size={14} />
                        <span>Fazer Upload</span>
                        <input
                          type="file"
                          accept="image/png,image/jpeg,image/webp,image/gif"
                          onChange={handleResCoverUpload}
                          className="hidden"
                        />
                      </label>
                    </div>
                    {isSafeImageSrc(resImagemCapa) && (
                      <div className="mt-1 border border-slate-200 rounded-xl overflow-hidden bg-slate-50 inline-block p-1">
                        <img
                          src={resImagemCapa}
                          alt="Prévia da Capa"
                          className="h-24 object-contain rounded-lg"
                        />
                      </div>
                    )}
                  </div>

                  <div className="space-y-1 md:col-span-2">
                    <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest">
                      Ementa Reguladora (Descrição Principal) *
                    </label>
                    <textarea
                      required
                      rows={4}
                      value={resEmenta}
                      onChange={(e) => setResEmenta(e.target.value)}
                      placeholder="Insira as diretrizes, atos e detalhes descritivos da resolução..."
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs font-medium text-slate-700 focus:bg-white focus:border-adasa-mid outline-none leading-relaxed"
                    />
                  </div>

                  <div className="space-y-1 md:col-span-2">
                    <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest">
                      Observação do Vínculo no Prêmio (opcional)
                    </label>
                    <input
                      type="text"
                      maxLength={500}
                      value={docLinkNotes}
                      onChange={(e) => setDocLinkNotes(e.target.value)}
                      placeholder="Ex.: Norma instituidora do Prêmio Guardião da Água..."
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs font-medium text-slate-700 focus:bg-white focus:border-adasa-mid outline-none"
                    />
                  </div>
                </div>
              )}

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsDocModalOpen(false)}
                  className="px-5 py-2.5 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 text-xs font-bold uppercase tracking-wider cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isSavingDoc}
                  className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-adasa-mid hover:bg-adasa-hover disabled:opacity-60 text-white text-xs font-black uppercase tracking-wider shadow-md cursor-pointer"
                >
                  <Check size={14} />
                  {isSavingDoc
                    ? "Salvando..."
                    : docFormAction === "link"
                    ? "Vincular Documento"
                    : docFormTarget === "publication"
                    ? "Cadastrar Publicação e Vincular"
                    : "Cadastrar Resolução e Vincular"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==========================================
          MODAL: EDITAR OBSERVAÇÃO DO VÍNCULO DO DOCUMENTO
         ========================================== */}
      {editingDocNote && (
        <div className="fixed inset-0 z-[1080] bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-md p-6 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h4 className="text-base font-extrabold text-slate-900">
                  Observação do Vínculo
                </h4>
                <p className="text-xs text-slate-500 mt-0.5 line-clamp-2">
                  {editingDocNote.title}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingDocNote(null)}
                className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>
            <form onSubmit={handleSaveDocNote} className="space-y-4">
              <div>
                <label className="block text-[10px] font-black uppercase tracking-widest text-slate-500 mb-1.5">
                  Observação / Contexto
                </label>
                <input
                  type="text"
                  maxLength={500}
                  value={editingDocNote.notes}
                  onChange={(e) =>
                    setEditingDocNote((prev) =>
                      prev ? { ...prev, notes: e.target.value } : null
                    )
                  }
                  placeholder="Ex.: Norma de referência, Edital da edição, Informativo..."
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium text-slate-800 focus:bg-white focus:outline-none focus:border-adasa-mid"
                />
              </div>
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingDocNote(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 text-xs font-bold cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isSavingDocNote}
                  className="px-4 py-2 rounded-xl bg-adasa-mid hover:bg-adasa-hover disabled:opacity-60 text-white text-xs font-bold cursor-pointer"
                >
                  {isSavingDocNote ? "Salvando..." : "Salvar"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* In-app Delete Confirmation Modal */}
      {deleteConfirm && (
        <div className="fixed inset-0 z-[1200] bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-md p-6 space-y-4">
            <div className="flex items-start gap-3">
              <div className="p-2.5 rounded-xl bg-red-50 text-red-600 shrink-0">
                <AlertTriangle size={20} />
              </div>
              <div>
                <h4 className="text-base font-extrabold text-slate-900">
                  {deleteConfirm.type === "document"
                    ? "Confirmar desvinculação"
                    : "Confirmar exclusão"}
                </h4>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                  {deleteConfirm.type === "document" ? (
                    <>
                      Deseja desvincular <strong>&ldquo;{deleteConfirm.label}&rdquo;</strong> do Prêmio Guardião da Água? O registro original continuará disponível no módulo correspondente.
                    </>
                  ) : (
                    <>
                      Deseja realmente excluir <strong>&ldquo;{deleteConfirm.label}&rdquo;</strong>? Esta ação não pode ser desfeita.
                    </>
                  )}
                </p>
              </div>
            </div>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                onClick={() => setDeleteConfirm(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50 text-xs font-bold cursor-pointer"
              >
                Cancelar
              </button>
              <button
                onClick={executeConfirmedDelete}
                className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold cursor-pointer"
              >
                {deleteConfirm.type === "document"
                  ? "Confirmar Desvinculação"
                  : "Confirmar Exclusão"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
