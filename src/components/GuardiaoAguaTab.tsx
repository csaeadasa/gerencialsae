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

export function GuardiaoAguaTab({ showToast }: GuardiaoAguaTabProps) {
  const [activeSubView, setActiveSubView] = useState<"awards" | "companies">("awards");

  // Server data
  const [awards, setAwards] = useState<GuardiaoAward[]>([]);
  const [companies, setCompanies] = useState<GuardiaoCompany[]>([]);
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

  // Filters (Companies)
  const [companySearchQuery, setCompanySearchQuery] = useState("");

  // Award Form Modal State
  const [isAwardModalOpen, setIsAwardModalOpen] = useState(false);
  const [editingAwardId, setEditingAwardId] = useState<number | null>(null);
  const [isSavingAward, setIsSavingAward] = useState(false);
  const [formAwardEdition, setFormAwardEdition] = useState<string>(AWARD_EDITION_OPTIONS[4]);
  const [formAwardYear, setFormAwardYear] = useState<string>("2026");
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

  // Detail & Lightbox modals
  const [viewingAward, setViewingAward] = useState<GuardiaoAward | null>(null);
  const [lightboxImage, setLightboxImage] = useState<{ url: string; name: string } | null>(null);

  // In-app Delete Confirmation Modal
  const [deleteConfirm, setDeleteConfirm] = useState<{
    type: "award" | "company" | "image";
    id: number;
    label: string;
  } | null>(null);

  const loadAllData = async () => {
    setIsLoading(true);
    try {
      const [awardsRes, compRes] = await Promise.all([
        fetch("/api/reg/guardiao/awards", { credentials: "same-origin" }),
        fetch("/api/reg/guardiao/companies", { credentials: "same-origin" }),
      ]);
      const [awardsJson, compJson] = await Promise.all([awardsRes.json(), compRes.json()]);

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

  const clearPendingImages = () => {
    pendingImages.forEach((p) => URL.revokeObjectURL(p.previewUrl));
    setPendingImages([]);
  };

  const handleEditionChange = (value: string) => {
    setFormAwardEdition(value);
    const extractedYear = extractYearFromEdition(value);
    if (extractedYear) {
      setFormAwardYear(String(extractedYear));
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
    setFormAwardEdition(AWARD_EDITION_OPTIONS[AWARD_EDITION_OPTIONS.length - 1]);
    setFormAwardYear("2026");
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
    setFormAwardEdition(award.award_edition || AWARD_EDITION_OPTIONS[4]);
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
      }
    } catch {
      showToast("Erro", "Não foi possível concluir a exclusão.", "error");
    }
  };

  // Filter options & filtered lists
  const editionFilterOptions = useMemo(() => {
    const all = Array.from(
      new Set([
        ...AWARD_EDITION_OPTIONS,
        ...awards.map((a) => a.award_edition).filter(Boolean),
      ])
    );
    return ["TODOS", ...all];
  }, [awards]);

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

  const kpiStats = useMemo(() => {
    const total = filteredAwards.length;
    const editionsCount = new Set(filteredAwards.map((a) => a.award_edition).filter(Boolean)).size;
    const totalImages = filteredAwards.reduce((acc, a) => acc + (a.images?.length || 0), 0);
    const multiSourceCount = filteredAwards.filter((a) => (a.alternative_sources?.length || 0) >= 2).length;
    return {
      total,
      editionsCount,
      companiesCount: companies.length,
      totalImages,
      multiSourceCount,
    };
  }, [filteredAwards, companies.length]);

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
                onClick={() => setActiveSubView("companies")}
                className="flex items-center gap-2 border-2 border-slate-200 hover:border-adasa-mid/40 hover:bg-slate-50 text-slate-700 hover:text-adasa-dark px-5 py-3 rounded-xl text-xs font-black uppercase tracking-wider transition-all cursor-pointer"
              >
                <Building2 size={16} /> Empresas Responsáveis
              </button>
              <button
                onClick={handleOpenNewAward}
                className="flex items-center gap-2 bg-adasa-mid hover:bg-adasa-hover text-white px-5 py-3 rounded-xl text-xs font-black uppercase tracking-wider transition-all shadow-md shadow-adasa-dark/20 cursor-pointer"
              >
                <Plus size={16} /> Novo Premiado
              </button>
            </>
          ) : (
            <button
              onClick={() => handleOpenNewCompany(false)}
              className="flex items-center gap-2 bg-adasa-mid hover:bg-adasa-hover text-white px-5 py-3 rounded-xl text-xs font-black uppercase tracking-wider transition-all shadow-md shadow-adasa-dark/20 cursor-pointer"
            >
              <Plus size={16} /> Nova Empresa Responsável
            </button>
          )}
        </div>
      </div>

      {/* Sub-navigation Tabs */}
      <div className="flex items-center gap-2 mb-6 border-b border-slate-200">
        <button
          onClick={() => setActiveSubView("awards")}
          className={`flex items-center gap-2 px-5 py-3 text-xs font-extrabold uppercase tracking-wider border-b-2 transition-colors cursor-pointer ${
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
          className={`flex items-center gap-2 px-5 py-3 text-xs font-extrabold uppercase tracking-wider border-b-2 transition-colors cursor-pointer ${
            activeSubView === "companies"
              ? "border-adasa-mid text-adasa-dark bg-blue-50/40 rounded-t-xl"
              : "border-transparent text-slate-500 hover:text-slate-800"
          }`}
        >
          <Building2 size={15} />
          Empresas Responsáveis de Sistemas Não Potáveis ({companies.length})
        </button>
      </div>

      {/* ==========================================
          SUB-VIEW 1: PREMIADOS
         ========================================== */}
      {activeSubView === "awards" ? (
        <div className="flex flex-col gap-5">
          {/* KPI Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-slate-50/70 rounded-2xl border border-slate-200 p-4 flex items-start justify-between gap-3">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Premiados Filtrados
                </p>
                <p className="text-2xl font-black text-adasa-dark tabular-nums mt-1">
                  {kpiStats.total}
                </p>
                <p className="text-xs text-slate-500 mt-1">
                  {kpiStats.editionsCount} edição(ões) representada(s)
                </p>
              </div>
              <div className="p-2.5 rounded-xl bg-white border border-slate-200 text-adasa-dark">
                <Award size={18} />
              </div>
            </div>

            <div className="bg-slate-50/70 rounded-2xl border border-slate-200 p-4 flex items-start justify-between gap-3">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Sistemas Híbridos (2+ Fontes)
                </p>
                <p className="text-2xl font-black text-sky-700 tabular-nums mt-1">
                  {kpiStats.multiSourceCount}
                </p>
                <p className="text-xs text-slate-500 mt-1">
                  Combinam múltiplas fontes alternativas
                </p>
              </div>
              <div className="p-2.5 rounded-xl bg-white border border-slate-200 text-sky-700">
                <Droplets size={18} />
              </div>
            </div>

            <div className="bg-slate-50/70 rounded-2xl border border-slate-200 p-4 flex items-start justify-between gap-3">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Empresas Responsáveis
                </p>
                <p className="text-2xl font-black text-slate-900 tabular-nums mt-1">
                  {kpiStats.companiesCount}
                </p>
                <p className="text-xs text-slate-500 mt-1">
                  Cadastradas no catálogo de sistemas
                </p>
              </div>
              <div className="p-2.5 rounded-xl bg-white border border-slate-200 text-slate-700">
                <Building2 size={18} />
              </div>
            </div>

            <div className="bg-slate-50/70 rounded-2xl border border-slate-200 p-4 flex items-start justify-between gap-3">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Acervo Fotográfico
                </p>
                <p className="text-2xl font-black text-emerald-700 tabular-nums mt-1">
                  {kpiStats.totalImages}
                </p>
                <p className="text-xs text-slate-500 mt-1">
                  Imagens cadastradas nos sistemas
                </p>
              </div>
              <div className="p-2.5 rounded-xl bg-white border border-slate-200 text-emerald-700">
                <ImageIcon size={18} />
              </div>
            </div>
          </div>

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
      ) : (
        /* ==========================================
           SUB-VIEW 2: EMPRESAS RESPONSÁVEIS DE SISTEMAS NÃO POTÁVEIS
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
                    <label className="block text-[11px] font-extrabold uppercase tracking-wider text-slate-600 mb-1.5">
                      Premiação *
                    </label>
                    <input
                      type="text"
                      list="guardiao-award-editions"
                      value={formAwardEdition}
                      onChange={(e) => handleEditionChange(e.target.value)}
                      placeholder="Ex.: Prêmio Guardião da Água 2025"
                      required
                      className="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl text-sm font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-adasa-mid/30 focus:border-adasa-mid"
                    />
                    <datalist id="guardiao-award-editions">
                      {AWARD_EDITION_OPTIONS.map((ed) => (
                        <option key={ed} value={ed} />
                      ))}
                    </datalist>
                    <div className="flex flex-wrap gap-1.5 mt-2">
                      {AWARD_EDITION_OPTIONS.map((ed) => {
                        const shortYear = extractYearFromEdition(ed);
                        const active = formAwardEdition === ed;
                        return (
                          <button
                            key={ed}
                            type="button"
                            onClick={() => handleEditionChange(ed)}
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer ${
                              active
                                ? "bg-adasa-dark text-white border-adasa-dark"
                                : "bg-white text-slate-600 border-slate-200 hover:border-adasa-mid hover:text-adasa-dark"
                            }`}
                          >
                            {shortYear}
                          </button>
                        );
                      })}
                    </div>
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

      {/* In-app Delete Confirmation Modal */}
      {deleteConfirm && (
        <div className="fixed inset-0 z-[1200] bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-md p-6 space-y-4">
            <div className="flex items-start gap-3">
              <div className="p-2.5 rounded-xl bg-red-50 text-red-600 shrink-0">
                <AlertTriangle size={20} />
              </div>
              <div>
                <h4 className="text-base font-extrabold text-slate-900">Confirmar exclusão</h4>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                  Deseja realmente excluir <strong>"{deleteConfirm.label}"</strong>? Esta ação não pode ser desfeita.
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
                Confirmar Exclusão
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
