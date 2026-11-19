import React, { useState, useEffect, useMemo } from "react";
import { Plus, Tag, Edit3, Trash2, Check, X, FileText, MessageSquare, Save, ArrowLeft, ArrowRight, CornerDownRight, Search, ArrowUpDown, ArrowUp, ArrowDown, Users, Lock, AlertTriangle, AlertCircle, RefreshCw, FileCode, PlusCircle, Wrench, Paperclip, Upload, CheckCircle2, ChevronDown, ChevronUp, CheckCircle, Eye, EyeOff, Columns, Sparkles, BarChart2, PieChart as PieChartIcon, FileSpreadsheet, Download, ScrollText, Copy, Printer, CheckCheck, RotateCcw, Table as TableIcon, FileCheck, Info, Move, List, Ban, Layers, FolderTree, Hash, Mic, Building, Mail, ShieldAlert, ShieldCheck, Book, Link2 } from "lucide-react";
import { ResolutionDetailsModal } from "./ResolutionDetailsModal";
import * as XLSX from "xlsx";
import * as diff from "diff";
import DOMPurify from "dompurify";
import { PieChart, Pie, Cell, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from "recharts";
import { cn } from "../lib/utils";
import { useAuth } from "../lib/auth";
import { RegulatoryTableEditor } from "./RegulatoryTableEditor";
import { RegulatoryArticlesEditor } from "./RegulatoryArticlesEditor";
import { SubjectPickerModal } from "./SubjectPickerModal";
import { RegulatoryTableView } from "./RegulatoryTableView";
import { TableModalPreview } from "./TableModalPreview";
import { RegulatoryTable, isTableJson, parseTableData, serializeTableData, DEFAULT_TABLE_TEMPLATES, formatContentForExport, formatContentForPdf } from "../lib/tableStructure";
import { generateMinutaDocxBlob, generateNotaTecnicaDocxBlob, NotaTecnicaDeviceItem, NotaTecnicaSyntheticDeviceItem, isChapterOrSectionHeader, isChapterSubtitle, parseNormativePrefix } from "../lib/exportMinutaDocx";



export interface DispositivoInfo {
  type: "artigo" | "anexo" | "decimal_item" | "preambulo" | "outro";
  label: string;
  sublabel: string;
  depth: number;
  badgeBg: string;
  badgeText: string;
  badgeBorder: string;
  itemNumber?: string;
  isAnnexOrDecimal: boolean;
}

export function getDispositivoInfo(text: string, defaultIndex: number = 1): DispositivoInfo {
  if (!text) {
    return {
      type: "outro",
      label: `DISPOSITIVO #${defaultIndex}`,
      sublabel: `Dispositivo #${defaultIndex}`,
      depth: 0,
      badgeBg: "bg-slate-800",
      badgeText: "text-white",
      badgeBorder: "border-slate-700",
      isAnnexOrDecimal: false,
    };
  }

  const clean = text.replace(/^["'“\s]+/, "").trim();
  const firstLine = clean.split("\n")[0].trim();

  // 1. Artigo
  const artMatch = firstLine.match(/^Art(?:igo)?\.?\s*([0-9]+(?:[ºª])?(?:[-_]?[A-Za-z]{1,3})?(?:[ºª])?)/i);
  if (artMatch && artMatch[1]) {
    const rawNum = artMatch[1].trim();
    return {
      type: "artigo",
      label: `DISPOSITIVO #${defaultIndex}`,
      sublabel: `Artigo da Norma • Disp. #${defaultIndex}`,
      depth: 0,
      badgeBg: "bg-blue-600",
      badgeText: "text-white",
      badgeBorder: "border-blue-500",
      isAnnexOrDecimal: false,
    };
  }

  // 2. Anexo
  const anexoMatch = firstLine.match(/^(?:ANEXO|Anexo)\s+([IVXLCDM\d]+|ÚNICO|UNICO)/i);
  if (anexoMatch && anexoMatch[1]) {
    const rawAnexo = anexoMatch[1].toUpperCase();
    return {
      type: "anexo",
      label: `DISPOSITIVO #${defaultIndex}`,
      sublabel: `Anexo Técnico • Disp. #${defaultIndex}`,
      depth: 0,
      badgeBg: "bg-purple-700",
      badgeText: "text-white",
      badgeBorder: "border-purple-600",
      isAnnexOrDecimal: true,
    };
  }

  // 3. Decimal hierarchical item (e.g. 1.1.1, 1.1, 1., Item 1.1)
  const decimalMatch = firstLine.match(/^(?:Item\s+)?(\d+(?:\.\d+)*)(?:[\.\-–—\)]|\s+|$)/i);
  if (decimalMatch && decimalMatch[1]) {
    const num = decimalMatch[1];
    const depth = num.split(".").length;
    
    let badgeBg = "bg-teal-800";
    if (depth === 2) badgeBg = "bg-emerald-700";
    else if (depth === 3) badgeBg = "bg-cyan-700";
    else if (depth >= 4) badgeBg = "bg-sky-700";

    return {
      type: "decimal_item",
      label: `DISPOSITIVO #${defaultIndex}`,
      sublabel: `Estrutura Decimal • Nível ${depth} (Anexo/Manual)`,
      depth,
      badgeBg,
      badgeText: "text-white",
      badgeBorder: "border-teal-500",
      itemNumber: num,
      isAnnexOrDecimal: true,
    };
  }

  // 4. Preâmbulo / Ementa
  if (defaultIndex === 1 && (firstLine.toUpperCase().startsWith("RESOLUÇÃO") || firstLine.toUpperCase().startsWith("PORTARIA") || firstLine.toUpperCase().startsWith("A DIRETORIA"))) {
    return {
      type: "preambulo",
      label: `DISPOSITIVO #${defaultIndex}`,
      sublabel: `Dispositivo #${defaultIndex}`,
      depth: 0,
      badgeBg: "bg-indigo-900",
      badgeText: "text-white",
      badgeBorder: "border-indigo-800",
      isAnnexOrDecimal: false,
    };
  }

  return {
    type: "outro",
    label: `DISPOSITIVO #${defaultIndex}`,
    sublabel: `Dispositivo #${defaultIndex}`,
    depth: 0,
    badgeBg: "bg-slate-800",
    badgeText: "text-white",
    badgeBorder: "border-slate-700",
    isAnnexOrDecimal: false,
  };
}

export function formatSuppressedDevice(text: string, defaultIndex: number = 1): string {
  const clean = (text || "").trim();
  const firstLine = clean.split("\n")[0].trim();

  if (/\((?:suprimido|revogado)\)/i.test(clean)) {
    return clean;
  }

  const artMatch = firstLine.match(/^(Art(?:igo)?\.?\s*[0-9]+(?:[ºª])?(?:[-_]?[A-Za-z]{1,3})?(?:[ºª])?)/i);
  if (artMatch && artMatch[1]) {
    return `${artMatch[1].trim()} - (Revogado)`;
  }

  const decimalMatch = firstLine.match(/^(?:Item\s+)?(\d+(?:\.\d+)*)/i);
  if (decimalMatch && decimalMatch[1]) {
    return `${decimalMatch[1]} - (Suprimido)`;
  }

  const parMatch = firstLine.match(/^(§\s*\d+º?|Parágrafo\s+único|[IVXLCDM]+\s*[-–—]|[a-z]\))/i);
  if (parMatch && parMatch[1]) {
    return `${parMatch[1].trim()} - (Revogado)`;
  }

  return `Dispositivo #${defaultIndex} - (Suprimido)`;
}


export const getSmartDiff = (oldText: string, newText: string) => {
  const oText = oldText || "";
  const nText = newText || "";
  if (!oText && !nText) return [];
  if (!oText) return [{ added: true, removed: false, value: nText }];
  if (!nText) return [{ added: false, removed: true, value: oText }];

  const oLines = oText.split('\n');
  const nLines = nText.split('\n');
  
  const lineDiffs = diff.diffArrays(oLines, nLines);
  
  let finalDiff: any[] = [];
  
  for (let i = 0; i < lineDiffs.length; i++) {
    const part = lineDiffs[i];
    const isLastPart = (i === lineDiffs.length - 1);
    
    if (!part.added && !part.removed) {
        finalDiff.push({ added: false, removed: false, value: part.value.join('\n') + (isLastPart ? '' : '\n') });
    } else if (part.removed) {
        if (i + 1 < lineDiffs.length && lineDiffs[i+1].added) {
            const addedPart = lineDiffs[i+1];
            const isNextLastPart = (i + 1 === lineDiffs.length - 1);
            
            const oParas = part.value;
            const nParas = addedPart.value;
            
            const maxParas = Math.max(oParas.length, nParas.length);
            for (let j = 0; j < maxParas; j++) {
                const op = oParas[j] || "";
                const np = nParas[j] || "";
                
                const isLastLineInGroup = (j === maxParas - 1);
                const suffix = (isNextLastPart && isLastLineInGroup) ? '' : '\n';
                
                if (!op && !np) {
                    finalDiff.push({ added: false, removed: false, value: suffix });
                    continue; 
                }
                
                if (!op) {
                     finalDiff.push({ added: true, removed: false, value: np + suffix });
                     continue;
                }
                if (!np) {
                     finalDiff.push({ added: false, removed: true, value: op + suffix });
                     continue;
                }
                
                const wd = diff.diffWords(op, np);
                let ua = 0;
                wd.forEach((p: any) => {
                  if (!p.added && !p.removed) {
                    ua += p.value.replace(/[^a-zA-Z0-9áéíóúâêîôûãõçÁÉÍÓÚÂÊÎÔÛÃÕÇ]/g, '').length;
                  }
                });
                const oa = op.replace(/[^a-zA-Z0-9áéíóúâêîôûãõçÁÉÍÓÚÂÊÎÔÛÃÕÇ]/g, '').length;
                const r = oa > 0 ? ua / oa : 0;
                
                if (oa > 5 && r < 0.35) {
                    finalDiff.push({ added: false, removed: true, value: op + suffix });
                    finalDiff.push({ added: true, removed: false, value: np + suffix });
                } else {
                    if (wd.length > 0) {
                        wd[wd.length - 1].value += suffix;
                    }
                    finalDiff.push(...wd);
                }
            }
            i++;
        } else {
            finalDiff.push({ added: false, removed: true, value: part.value.join('\n') + (isLastPart ? '' : '\n') });
        }
    } else if (part.added) {
        finalDiff.push({ added: true, removed: false, value: part.value.join('\n') + (isLastPart ? '' : '\n') });
    }
  }
  
  return finalDiff;
};

interface TomadaSubsidiosTabProps {
  showToast: (title: string, message: string, type: "success" | "error" | "warning" | "info") => void;
  currentUser?: any;
}

export interface TomadaSubsidio {
  id: string | number;
  numero: string;
  tipoResolucao?: "nova" | "alteracao";
  meioParticipacao?: "Consulta Pública" | "Tomada de Subsídios" | string;
  title: string;
  objeto: string;
  dataInicio: string;
  dataFim: string;
  createdAt: string;
  anexos?: { id: string | number; name: string; url: string; category?: string }[];
  subjects?: { id: string; name: string }[];
}

export interface Article {
  id: string | number;
  tomadaId: string | number;
  order: number;
  contentType?: 'text' | 'table' | 'ementa' | 'considerandos';
  originalText: string;
  proposedText?: string;
  finalText?: string;
  finalJustification?: string;
  subjectIds?: string[];
}

export interface Contribution {
  id: string | number;
  articleId: string | number;
  userId?: string | number | null;
  authorName: string;
  authorEmail?: string;
  authorInstitution?: string;
  originType?: 'online' | 'oral' | 'documental' | 'email' | string;
  protocolNumber?: string;
  registeredById?: string | number | null;
  registeredByName?: string;
  proposedText: string;
  isSuppressing?: boolean;
  justification: string;
  decision?: string;
  complexity?: string;
  technicalJustification?: string;
  notes?: string;
  createdAt: string;
}

export const renderDiffInline = (originalText?: string, proposedText?: string, articleContentType?: 'text' | 'table') => {
  const orig = (originalText || "").trim();
  const prop = (proposedText !== undefined && proposedText !== null ? proposedText : originalText || "").trim();

  // If content is a table or JSON table structure
  if (articleContentType === 'table' || isTableJson(orig) || isTableJson(prop)) {
    return (
      <RegulatoryTableView 
        data={prop || orig} 
        originalData={orig && orig !== prop ? orig : undefined} 
      />
    );
  }

  if (!orig && !prop) return <span className="text-slate-400 italic">Sem texto cadastrado</span>;
  if (orig === prop) return <span className="whitespace-pre-line">{prop}</span>;

  const diffParts = getSmartDiff(originalText || "", (proposedText !== undefined && proposedText !== null ? proposedText : originalText || ""));
  return (
    <span className="whitespace-pre-line leading-relaxed">
      {diffParts.map((part, pIdx) => {
        if (!part.value.trim()) {
          return <span key={pIdx}>{part.value}</span>;
        }
        if (part.added) {
          return (
            <span
              key={pIdx}
              className="text-emerald-700 font-semibold underline decoration-2 decoration-emerald-500/50 underline-offset-2 break-words"
              title="Texto inserido na minuta proposta"
            >
              {part.value}
            </span>
          );
        }
        if (part.removed) {
          return (
            <span
              key={pIdx}
              className="text-rose-500/80 line-through decoration-rose-500/80 font-medium break-words"
              title="Texto excluído da redação vigente"
            >
              {part.value}
            </span>
          );
        }
        return <span key={pIdx}>{part.value}</span>;
      })}
    </span>
  );
};

interface TechnicalAnalysisArticleProps {
  article: Article;
  articleIndex?: number;
  subjects?: { id: string; name: string }[];
  tipoResolucao?: "nova" | "alteracao";
  contributions: Contribution[];
  filters?: {
    complexity: string;
    decision: string;
    participant: string;
    content: string;
  };
  handleUpdateAnalysis: (contributionId: string | number, decision: string, complexity: string, technicalJustification: string, notes?: string) => void;
  handleUpdateFinalAnalysis: (articleId: string | number, finalText: string, finalJustification: string) => void;
  handleDeleteArticle?: (articleId: string | number, hasContributions: boolean) => void;
  showToast: (title: string, message: string, type: "success" | "error" | "warning" | "info") => void;
}

interface ContributionAnalysisItemProps {
  c: Contribution;
  article: Article;
  handleUpdateAnalysis: (contributionId: string | number, decision: string, complexity: string, technicalJustification: string, notes?: string) => void;
  showToast: (title: string, message: string, type: "success" | "error" | "warning" | "info") => void;
}

const sanitizeInternalNotes = (rawHtml?: string): string => {
  if (!rawHtml) return "";
  return DOMPurify.sanitize(rawHtml, {
    ALLOWED_TAGS: ["b", "strong", "u", "ul", "ol", "li", "p", "div", "br"],
    ALLOWED_ATTR: [],
    FORBID_TAGS: ["style", "script", "head", "title", "meta", "xml"],
    FORBID_CONTENTS: ["style", "script", "head", "title", "meta", "xml"],
  }).trim();
};

const ContributionAnalysisItem: React.FC<ContributionAnalysisItemProps> = ({ c, article, handleUpdateAnalysis, showToast }) => {
  const originalText = (article.proposedText !== undefined && article.proposedText !== null ? article.proposedText : article.originalText) || "";
  const isTable = article.contentType === 'table' || isTableJson(c.proposedText) || isTableJson(originalText);
  const diffParts = !isTable ? getSmartDiff(originalText, c.proposedText || "") : [];
  
  const [hideHighlights, setHideHighlights] = useState(false);
  const [isEditingAnalysis, setIsEditingAnalysis] = useState(false);
  const [isGeneratingAI, setIsGeneratingAI] = useState(false);
  const [decision, setDecision] = useState(c.decision || "");
  const [complexity, setComplexity] = useState(c.complexity || "");
  const [technicalJustification, setTechnicalJustification] = useState(c.technicalJustification || "");
  const [notes, setNotes] = useState(sanitizeInternalNotes(c.notes || ""));
  const [isNotesModalOpen, setIsNotesModalOpen] = useState(false);
  const notesEditorRef = React.useRef<HTMLDivElement>(null);

  useEffect(() => {
    setDecision(c.decision || "");
    setComplexity(c.complexity || "");
    setTechnicalJustification(c.technicalJustification || "");
    setNotes(sanitizeInternalNotes(c.notes || ""));
  }, [c]);

  const handleSuggestAI = async () => {
    setIsGeneratingAI(true);
    try {
      const res = await fetch("/api/reg/ai/analyze-contribution", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          originalText,
          proposedText: c.proposedText,
          userJustification: c.justification
        })
      });
      if (res.ok) {
        const data = await res.json();
        setDecision(data.decision || "Retida para Estudos Adicionais");
        setComplexity(data.complexity || "Média");
        setTechnicalJustification(data.technicalJustification || "");
        setIsEditingAnalysis(true);
      } else {
        let msg = "Erro ao gerar análise com IA.";
        try { const errData = await res.json(); if (errData.error) msg = errData.error; } catch(e) {}
        showToast("Falha na IA", msg, "error");
      }
    } catch (e) {
      console.error("AI suggestion failed", e);
      showToast("Falha na IA", "Erro de conexão ou instabilidade no servidor.", "error");
    } finally {
      setIsGeneratingAI(false);
    }
  };

  const handleSave = () => {
    handleUpdateAnalysis(c.id, decision, complexity, technicalJustification, sanitizeInternalNotes(notes));
    setIsEditingAnalysis(false);
  };

  const handleCancel = () => {
    setDecision(c.decision || "");
    setComplexity(c.complexity || "");
    setTechnicalJustification(c.technicalJustification || "");
    setNotes(sanitizeInternalNotes(c.notes || ""));
    setIsEditingAnalysis(false);
  };

  return (
    <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-2xs">
      <div className="bg-slate-50 px-4 py-3 border-b border-slate-200 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-2.5 flex-wrap">
          <div className={cn(
            "w-7 h-7 rounded-full flex items-center justify-center text-[10px] font-black shrink-0",
            c.originType === 'oral' ? "bg-purple-100 text-purple-800" :
            c.originType === 'documental' ? "bg-amber-100 text-amber-800" :
            c.originType === 'email' ? "bg-sky-100 text-sky-800" : "bg-indigo-100 text-indigo-700"
          )}>
            {c.originType === 'oral' ? <Mic size={13} /> : (c.authorName || "P").charAt(0).toUpperCase()}
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs font-bold text-slate-800">{c.authorName}</span>
              {c.originType === 'oral' ? (
                <span className="inline-flex items-center gap-1 text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded bg-purple-100 text-purple-800 border border-purple-200">
                  <Mic size={10} /> Manifestação Oral (Audiência)
                </span>
              ) : c.originType === 'documental' ? (
                <span className="inline-flex items-center gap-1 text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded bg-amber-100 text-amber-800 border border-amber-200">
                  <FileText size={10} /> Ofício / Doc. Presencial
                </span>
              ) : c.originType === 'email' ? (
                <span className="inline-flex items-center gap-1 text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded bg-sky-100 text-sky-800 border border-sky-200">
                  <Mail size={10} /> E-mail / Ouvidoria
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 border border-indigo-200">
                  💻 Portal Online
                </span>
              )}
            </div>
            {(c.authorInstitution || c.protocolNumber || c.registeredByName) && (
              <div className="flex items-center gap-2 text-[10px] text-slate-500 font-medium mt-0.5 flex-wrap">
                {c.authorInstitution && (
                  <span className="flex items-center gap-1"><Building size={10} /> {c.authorInstitution}</span>
                )}
                {c.protocolNumber && (
                  <span className="bg-slate-200/80 px-1.5 py-0.2 rounded text-slate-700 font-bold">Ref: {c.protocolNumber}</span>
                )}
                {c.registeredByName && (
                  <span className="text-slate-400 italic">Cadastrado por: {c.registeredByName}</span>
                )}
              </div>
            )}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-4 flex-1 justify-end">
          <button 
            onClick={() => setIsNotesModalOpen(true)}
            className="flex items-center gap-1.5 px-2 py-1 text-[10px] font-black uppercase tracking-wider text-slate-500 hover:text-slate-800 hover:bg-slate-100 rounded transition-colors"
            title="Anotações com Formatação"
          >
            <FileText size={14} /> Anotações
          </button>
          
          {isEditingAnalysis ? (
            <>
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Complexidade:</span>
                <select
                  value={complexity}
                  onChange={(e) => setComplexity(e.target.value)}
                  className="text-[10px] font-black uppercase tracking-wider px-2 py-1 rounded border outline-none cursor-pointer border-slate-300 text-slate-700 bg-white"
                >
                  <option value="" disabled>Selecionar...</option>
                  <option value="Alta">Alta</option>
                  <option value="Média">Média</option>
                  <option value="Baixa">Baixa</option>
                </select>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Parecer Técnico:</span>
                <select
                  value={decision}
                  onChange={(e) => setDecision(e.target.value)}
                  className="text-[10px] font-black uppercase tracking-wider px-2 py-1 rounded border outline-none cursor-pointer border-slate-300 text-slate-700 bg-white"
                >
                  <option value="" disabled>Selecionar...</option>
                  <option value="Acatada">Acatada</option>
                  <option value="Acatada Parcialmente">Acatada Parcialmente</option>
                  <option value="Não Acatada">Não Acatada</option>
                  <option value="Prejudicada">Prejudicada</option>
                  <option value="Retida para Estudos Adicionais">Retida para Estudos Adicionais</option>
                  <option value="Devolvida para Justificativas Adicionais">Devolvida para Justificativas Adicionais</option>
                  <option value="Pendente Análise da Equipe">Pendente Análise da Equipe</option>
                </select>
              </div>
            </>
          ) : (
            <>
              {c.complexity && (
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Complexidade:</span>
                  <span className="text-[10px] font-bold text-slate-700 uppercase tracking-wider px-2 py-1 bg-slate-100 rounded border border-slate-200">{c.complexity}</span>
                </div>
              )}
              {c.decision && (
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Parecer:</span>
                  <span className={cn(
                    "text-[10px] font-black uppercase tracking-wider px-2 py-1 rounded border",
                    c.decision === "Acatada" ? "bg-emerald-100 text-emerald-800 border-emerald-300" :
                    (c.decision === "Acatada Parcialmente" || c.decision === "Parcialmente Acatada") ? "bg-amber-100 text-amber-800 border-amber-300" :
                    c.decision === "Não Acatada" ? "bg-rose-100 text-rose-800 border-rose-300" :
                    c.decision === "Prejudicada" ? "bg-slate-200 text-slate-700 border-slate-400" :
                    c.decision === "Retida para Estudos Adicionais" ? "bg-indigo-100 text-indigo-800 border-indigo-300" :
                    c.decision === "Devolvida para Justificativas Adicionais" ? "bg-orange-100 text-orange-800 border-orange-300" :
                    "bg-slate-100 text-slate-600 border-slate-300"
                  )}>
                    {c.decision}
                  </span>
                </div>
              )}
            </>
          )}
          
          {isEditingAnalysis ? (
            <div className="flex items-center gap-1">
              <button onClick={handleCancel} className="p-1 text-slate-400 hover:text-slate-600 transition-colors" title="Cancelar">
                <X size={16} />
              </button>
              <button onClick={handleSave} className="p-1 text-emerald-600 hover:text-emerald-800 transition-colors" title="Salvar">
                <Check size={16} />
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <button onClick={handleSuggestAI} disabled={isGeneratingAI} className="p-1.5 text-indigo-500 hover:text-white hover:bg-adasa-mid rounded-lg transition-colors flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider disabled:opacity-50" title="Sugerir Análise com IA">
                <Sparkles size={14} className={isGeneratingAI ? "animate-pulse" : ""} /> {isGeneratingAI ? "Gerando..." : "IA"}
              </button>
              <button onClick={() => setIsEditingAnalysis(true)} className="p-1.5 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider" title="Editar Análise">
                <Edit3 size={14} /> Análise
              </button>
            </div>
          )}
        </div>
      </div>
      
      <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-slate-200">
        <div className="p-4">
          <div className="flex items-center justify-between mb-3">
            <span className="block text-xs font-black text-slate-600 uppercase tracking-wider">
              {isTable ? "Tabela da Contribuição Sugerida (Com destaques)" : "Texto da Contribuição Sugerida (Com destaques)"}
            </span>
            <button 
              type="button" 
              onClick={() => setHideHighlights(prev => !prev)} 
              className="text-[9px] font-bold uppercase tracking-wider text-slate-500 hover:text-indigo-600 bg-slate-100 hover:bg-indigo-50 px-2 py-1.5 rounded-lg transition-colors border border-slate-200 shadow-sm"
            >
              {hideHighlights ? "Mostrar Destaques" : "Ocultar Destaques"}
            </button>
          </div>
          {isTable ? (
            c.isSuppressing || !c.proposedText?.trim() ? (
              <div className="p-4 bg-rose-50 border border-rose-200 rounded-xl space-y-3">
                <div className="flex items-center gap-2 text-rose-700 font-bold text-xs">
                  <span className="px-2 py-0.5 bg-rose-100 border border-rose-300 rounded text-[10px] font-black uppercase tracking-wider">
                    Sugestão de Supressão
                  </span>
                  <span>O participante sugeriu a exclusão integral desta tabela.</span>
                </div>
                <div className="opacity-60">
                  <RegulatoryTableView data={originalText} />
                </div>
              </div>
            ) : (
              <RegulatoryTableView 
                data={(c.proposedText !== undefined && c.proposedText !== null ? c.proposedText : originalText)} 
                originalData={originalText && originalText !== c.proposedText ? originalText : undefined} 
              />
            )
          ) : hideHighlights ? (
            <div className="text-xs text-slate-800 font-medium whitespace-pre-line leading-relaxed">
              {c.proposedText || ""}
            </div>
          ) : (
            <div className="text-xs text-slate-800 font-medium whitespace-pre-line leading-relaxed">
              {diffParts.map((part, pIdx) => {
                if (part.added) {
                  return <span key={pIdx} className="text-emerald-700 font-semibold underline decoration-2 decoration-emerald-500/50 underline-offset-2 break-words">{part.value}</span>;
                }
                if (part.removed) {
                  return <span key={pIdx} className="text-rose-500/80 line-through decoration-rose-500/80 font-medium break-words">{part.value}</span>;
                }
                return <span key={pIdx}>{part.value}</span>;
              })}
            </div>
          )}
        </div>
        <div className="p-4 bg-slate-50 flex flex-col gap-4">
          <div>
            <span className="block text-xs font-black text-slate-600 uppercase tracking-wider mb-3">Justificativa do Participante</span>
            <div className="text-xs text-slate-700 whitespace-pre-line leading-relaxed">
              {c.justification}
            </div>
          </div>
          
          {(isEditingAnalysis || technicalJustification || c.technicalJustification) && (
            <div className="pt-4 border-t border-slate-200">
              <span className="block text-xs font-black text-indigo-600 uppercase tracking-wider mb-3">Justificativa Técnica (Resposta)</span>
              {isEditingAnalysis ? (
                <textarea
                  value={technicalJustification}
                  onChange={(e) => setTechnicalJustification(e.target.value)}
                  rows={6}
                  className="w-full bg-white px-3 py-2 border border-indigo-200 rounded-lg focus:ring-2 focus:ring-indigo-500 text-xs text-slate-800"
                  placeholder="Insira a justificativa técnica para esta contribuição..."
                />
              ) : (
                <div className="text-xs text-slate-700 whitespace-pre-line leading-relaxed bg-white p-3 rounded-lg border border-indigo-100 shadow-sm">
                  {c.technicalJustification}
                </div>
              )}
            </div>
          )}

          {c.notes && !isEditingAnalysis && (
            <div className="pt-4 border-t border-slate-200">
              <div className="flex items-center gap-2 mb-3">
                <FileText size={14} className="text-slate-600" />
                <span className="block text-xs font-black text-slate-600 uppercase tracking-wider">Anotações Internas</span>
              </div>
              <div 
                className="text-xs text-slate-700 font-sans leading-relaxed bg-white p-3 rounded-lg border border-slate-200 shadow-sm [&_ul]:list-disc [&_ul]:pl-5 [&_ul]:my-1 [&_ol]:list-decimal [&_ol]:pl-5 [&_ol]:my-1 [&_li]:my-0.5 [&_p]:my-1 [&_div]:my-0.5 [&_u]:underline [&_b]:font-bold [&_strong]:font-bold"
                dangerouslySetInnerHTML={{ __html: sanitizeInternalNotes(c.notes || "") }}
              />
            </div>
          )}
        </div>
      </div>

      {/* Notes Modal */}
      {isNotesModalOpen && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 z-[99999] animate-fadeIn" style={{ zIndex: 99999 }}>
          <div className="bg-white rounded-2xl shadow-2xl max-w-6xl w-[95vw] h-[90vh] flex flex-col">
            <div className="p-4 border-b border-slate-100 flex items-center justify-between shrink-0">
              <h3 className="text-sm font-black text-slate-800 flex items-center gap-2">
                <FileText size={18} className="text-indigo-600" />
                Anotações Internas - {c.authorName}
              </h3>
              <button onClick={() => setIsNotesModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X size={20} />
              </button>
            </div>
            <div className="p-4 overflow-y-auto flex-1 flex flex-col">
              <div className="flex gap-2 mb-2 bg-slate-100 p-2 rounded-lg border border-slate-200 shrink-0">
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => document.execCommand('bold', false, '')}
                  className="w-8 h-8 flex items-center justify-center text-slate-700 hover:bg-white hover:text-indigo-600 rounded shadow-sm font-sans font-bold text-xs transition-colors"
                  title="Negrito"
                >
                  B
                </button>
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => document.execCommand('underline', false, '')}
                  className="w-8 h-8 flex items-center justify-center text-slate-700 hover:bg-white hover:text-indigo-600 rounded shadow-sm font-sans underline text-xs font-bold transition-colors"
                  title="Sublinhado (traço embaixo do texto)"
                >
                  U
                </button>
                <div className="w-px bg-slate-300 mx-1"></div>
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => document.execCommand('insertUnorderedList', false, '')}
                  className="px-2.5 h-8 flex items-center justify-center text-slate-700 hover:bg-white hover:text-indigo-600 rounded shadow-sm text-xs font-bold transition-colors"
                >
                  Lista (Marcadores)
                </button>
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => document.execCommand('insertOrderedList', false, '')}
                  className="px-2.5 h-8 flex items-center justify-center text-slate-700 hover:bg-white hover:text-indigo-600 rounded shadow-sm text-xs font-bold transition-colors"
                >
                  Numeração
                </button>
              </div>
              <div 
                ref={notesEditorRef}
                contentEditable
                suppressContentEditableWarning
                className="w-full flex-1 overflow-y-auto border border-slate-300 rounded-lg p-4 text-xs text-slate-700 font-sans leading-relaxed focus:outline-indigo-500 bg-white shadow-inner [&_ul]:list-disc [&_ul]:pl-5 [&_ul]:my-1 [&_ol]:list-decimal [&_ol]:pl-5 [&_ol]:my-1 [&_li]:my-0.5 [&_p]:my-1 [&_div]:my-0.5 [&_u]:underline [&_b]:font-bold [&_strong]:font-bold"
                dangerouslySetInnerHTML={{ __html: sanitizeInternalNotes(notes || "") }}
                onKeyDown={(e) => {
                  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'i') {
                    e.preventDefault();
                  }
                }}
                onPaste={(e) => {
                  e.preventDefault();
                  const clipboardHtml = e.clipboardData.getData("text/html");
                  const clipboardText = e.clipboardData.getData("text/plain");
                  if (clipboardHtml) {
                    const cleanHtml = sanitizeInternalNotes(clipboardHtml);
                    document.execCommand("insertHTML", false, cleanHtml);
                  } else if (clipboardText) {
                    document.execCommand("insertText", false, clipboardText);
                  }
                }}
                onBlur={(e) => {
                  const cleaned = sanitizeInternalNotes(e.currentTarget.innerHTML);
                  setNotes(cleaned);
                }}
              />
              <p className="text-[10px] text-slate-500 mt-2 font-medium shrink-0">As anotações internas utilizam a mesma fonte e cor de fundo dos demais campos do aplicativo, permitindo negrito, sublinhado, listas e numeração.</p>
            </div>
            <div className="p-4 border-t border-slate-100 flex justify-end gap-2 bg-slate-50 rounded-b-2xl shrink-0">
              <button onClick={() => { setNotes(sanitizeInternalNotes(c.notes || "")); setIsNotesModalOpen(false); }} className="px-4 py-2 text-xs font-bold text-slate-600 hover:text-slate-800 hover:bg-slate-200 rounded-xl transition-colors">
                Cancelar
              </button>
              <button 
                onClick={() => { 
                  const currentHtml = notesEditorRef.current ? notesEditorRef.current.innerHTML : notes;
                  const cleanedNotes = sanitizeInternalNotes(currentHtml);
                  setNotes(cleanedNotes);
                  handleUpdateAnalysis(c.id, decision, complexity, technicalJustification, cleanedNotes);
                  setIsNotesModalOpen(false);
                }} 
                className="px-4 py-2 bg-adasa-mid hover:bg-adasa-hover text-white rounded-xl text-xs font-black uppercase tracking-wider transition-colors shadow-sm flex items-center gap-2"
              >
                <Check size={16} /> Salvar Anotações
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

const TechnicalAnalysisArticle: React.FC<TechnicalAnalysisArticleProps> = ({ 
  article, 
  articleIndex,
  subjects,
  tipoResolucao, 
  contributions, 
  filters, 
  handleUpdateAnalysis, 
  handleUpdateFinalAnalysis, 
  handleDeleteArticle, 
  showToast 
}) => {
  const [finalText, setFinalText] = useState(article.finalText || "");
  const [finalJustification, setFinalJustification] = useState(article.finalJustification || "");
  const [isEditing, setIsEditing] = useState(false);
  const [isGeneratingAI, setIsGeneratingAI] = useState(false);
  const [repeatProposed, setRepeatProposed] = useState(false);

  const singleContribution = contributions.length === 1 ? contributions[0] : null;
  const singleTechJustification = (singleContribution?.technicalJustification || "").trim();

  const [repeatSingleJustification, setRepeatSingleJustification] = useState<boolean>(() => {
    if (contributions.length !== 1) return false;
    const sJust = (contributions[0]?.technicalJustification || "").trim();
    const fJust = (article.finalJustification || "").trim();
    return Boolean(sJust && fJust === sJust);
  });

  const displayIndex = articleIndex !== undefined ? articleIndex : (article.order !== undefined ? article.order + 1 : 1);
  const dispInfo = getDispositivoInfo((article.proposedText !== undefined && article.proposedText !== null ? article.proposedText : article.originalText) || "", displayIndex);

  const displayedContributions = React.useMemo(() => {
    return contributions.filter(c => {
      if (filters?.complexity && filters.complexity !== "todos" && (c.complexity || "Não Classificado") !== filters.complexity) return false;
      if (filters?.decision && filters.decision !== "todos") {
        const currentDecision = (!c.decision || c.decision === "Pendente") ? "Pendente Análise da Equipe" : c.decision;
        if (filters.decision === "Parcialmente Acatada" || filters.decision === "Acatada Parcialmente") {
          if (currentDecision !== "Parcialmente Acatada" && currentDecision !== "Acatada Parcialmente") return false;
        } else if (currentDecision !== filters.decision) {
          return false;
        }
      }
      if (filters?.participant && filters.participant !== "todos" && c.authorName !== filters.participant) return false;
      if (filters?.content && filters.content.trim()) {
        const search = filters.content.toLowerCase();
        if (!c.proposedText.toLowerCase().includes(search) && !(c.justification && c.justification.toLowerCase().includes(search))) return false;
      }
      return true;
    });
  }, [contributions, filters]);

  const prevContributionsRef = React.useRef<string>("");
  const prevSingleTechJustRef = React.useRef<string>(singleTechJustification);

  const computeAutoFinalText = React.useCallback(() => {
    const acatadas = contributions.filter(c => c.decision === "Acatada");
    const todasNaoAcatadas = contributions.length > 0 && contributions.every(c => 
      c.decision === "Não Acatada" || 
      c.decision === "Prejudicada" || 
      c.decision === "Retida para Estudos Adicionais" ||
      c.decision === "Devolvida para Justificativas Adicionais"
    );

    if (acatadas.length === 1) {
      return acatadas[0].proposedText || "";
    }
    if (acatadas.length > 1) {
      return acatadas.map(c => c.proposedText).filter(Boolean).join("\n\n");
    }
    if (todasNaoAcatadas) {
      return (article.proposedText !== undefined && article.proposedText !== null ? article.proposedText : article.originalText) || "";
    }
    return finalText;
  }, [contributions, article.proposedText, article.originalText, finalText]);

  useEffect(() => {
    // Check if decisions or single contribution technical justification changed to auto-fill final fields
    const currentSnapshot = contributions.map(c => `${c.id}:${c.decision || ""}:${(c.technicalJustification || "").trim()}`).join('|');
    
    if (prevContributionsRef.current !== "" && prevContributionsRef.current !== currentSnapshot) {
      const acatadas = contributions.filter(c => c.decision === "Acatada");
      const todasNaoAcatadas = contributions.length > 0 && contributions.every(c => 
        c.decision === "Não Acatada" || 
        c.decision === "Prejudicada" || 
        c.decision === "Retida para Estudos Adicionais" ||
        c.decision === "Devolvida para Justificativas Adicionais"
      );

      let newFinalText = finalText;
      let shouldUpdateText = false;

      if (acatadas.length === 1) {
        newFinalText = acatadas[0].proposedText || "";
        shouldUpdateText = true;
      } else if (acatadas.length > 1) {
        newFinalText = acatadas.map(c => c.proposedText).filter(Boolean).join("\n\n");
        shouldUpdateText = true;
      } else if (todasNaoAcatadas) {
        newFinalText = (article.proposedText !== undefined && article.proposedText !== null ? article.proposedText : article.originalText) || "";
        shouldUpdateText = true;
      }

      // Sincroniza a Justificativa Técnica Final apenas se a opção (Checkbox) estiver marcada pelo analista
      let newFinalJustification = finalJustification;
      let shouldUpdateJust = false;

      if (contributions.length === 1) {
        const latestSingleJust = (contributions[0]?.technicalJustification || "").trim();
        if (repeatSingleJustification && latestSingleJust) {
          newFinalJustification = contributions[0].technicalJustification || "";
          shouldUpdateJust = newFinalJustification !== finalJustification;
        }
        prevSingleTechJustRef.current = latestSingleJust;
      }

      if ((shouldUpdateText && newFinalText !== finalText) || shouldUpdateJust) {
        const textToSave = shouldUpdateText ? newFinalText : finalText;
        const justToSave = shouldUpdateJust ? newFinalJustification : finalJustification;
        setFinalText(textToSave);
        setFinalJustification(justToSave);
        handleUpdateFinalAnalysis(article.id, textToSave, justToSave);
      }
    }
    
    prevContributionsRef.current = currentSnapshot;
  }, [contributions, article.id, article.proposedText, article.originalText, finalJustification, handleUpdateFinalAnalysis, finalText, repeatSingleJustification]);

  useEffect(() => {
    const fText = article.finalText || "";
    const fJust = article.finalJustification || "";
    setFinalText(fText);
    setFinalJustification(fJust);
    setRepeatProposed(false);
    if (contributions.length === 1) {
      const sJust = (contributions[0]?.technicalJustification || "").trim();
      setRepeatSingleJustification(Boolean(sJust && fJust.trim() === sJust));
    } else {
      setRepeatSingleJustification(false);
    }
  }, [article.finalText, article.finalJustification, contributions]);

  const handleToggleRepeatSingleJustification = (checked: boolean, saveImmediately: boolean) => {
    if (checked && !singleTechJustification) {
      showToast("Aviso", "Preencha e salve primeiro a Justificativa Técnica (Resposta) da contribuição acima.", "warning");
      setRepeatSingleJustification(false);
      return;
    }
    setRepeatSingleJustification(checked);
    if (checked) {
      const copiedJust = singleContribution?.technicalJustification || "";
      setFinalJustification(copiedJust);
      if (saveImmediately) {
        const textToSave = (article.finalText && article.finalText.trim()) ? article.finalText : computeAutoFinalText();
        setFinalText(textToSave);
        handleUpdateFinalAnalysis(article.id, textToSave, copiedJust);
      }
    } else {
      setFinalJustification("");
      if (saveImmediately) {
        handleUpdateFinalAnalysis(article.id, article.finalText || finalText, "");
      }
    }
  };

  const handleSuggestAI = async () => {
    setIsGeneratingAI(true);
    try {
      const res = await fetch("/api/reg/ai/analyze-article", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          originalText: (article.proposedText !== undefined && article.proposedText !== null ? article.proposedText : article.originalText) || "",
          contributions
        })
      });
      if (res.ok) {
        const data = await res.json();
        setFinalText(data.finalText || "");
        setFinalJustification(data.finalJustification || "");
        setIsEditing(true);
      } else {
        let msg = "Erro ao gerar consolidação com IA.";
        try { const errData = await res.json(); if (errData.error) msg = errData.error; } catch(e) {}
        showToast("Falha na IA", msg, "error");
      }
    } catch (e) {
      console.error("AI article suggestion failed", e);
      showToast("Falha na IA", "Erro de conexão ou instabilidade no servidor.", "error");
    } finally {
      setIsGeneratingAI(false);
    }
  };

  const onSave = () => {
    handleUpdateFinalAnalysis(article.id, finalText, finalJustification);
    setIsEditing(false);
  };

  const isFullyAnalyzed = contributions.length > 0 && contributions.every(c => c.decision);

  return (
    <div className={cn("bg-white rounded-2xl border shadow-sm overflow-hidden mb-6 transition-all", isFullyAnalyzed ? "border-emerald-400 ring-2 ring-emerald-400/20" : "border-slate-200")}>
      {/* Cabeçalho do Dispositivo */}
      <div className={cn("border-b p-4 flex flex-col md:flex-row md:items-start justify-between gap-4", isFullyAnalyzed ? "bg-emerald-50/50 border-emerald-100" : "bg-slate-50 border-slate-200")}>
        <div className="flex-1 space-y-4">
          {/* Box de Identificação e Assunto do Dispositivo com Suporte Hierárquico e Anexos */}
          <div className="bg-adasa-dark text-white px-4 py-3 rounded-xl shadow-xs flex flex-wrap items-center justify-between gap-2 border border-white/10">
            <div className="flex items-center gap-2 flex-wrap text-xs sm:text-sm font-black">
              <div className="flex items-center gap-1.5 bg-white/15 border border-white/25 px-2.5 py-1 rounded-lg shadow-2xs">
                {dispInfo.isAnnexOrDecimal ? (
                  <FolderTree size={14} className="text-teal-300" />
                ) : (
                  <FileText size={14} className="text-blue-300" />
                )}
                <span className="tracking-wide uppercase text-white font-black">
                  {article.contentType === 'table' ? `TABELA #${displayIndex}` : article.contentType === 'ementa' ? 'Ementa' : article.contentType === 'considerandos' ? 'Considerandos' : dispInfo.label}
                </span>
              </div>

              {dispInfo.isAnnexOrDecimal && (
                <span className={cn(
                  "text-[11px] font-bold px-2 py-0.5 rounded-md border shadow-2xs",
                  dispInfo.depth > 1 ? "bg-teal-500/30 text-teal-200 border-teal-400/40" : "bg-purple-500/30 text-purple-200 border-purple-400/40"
                )}>
                  {dispInfo.sublabel}
                </span>
              )}

              {article.subjectIds && article.subjectIds.length > 0 && subjects && (
                <>
                  <span className="text-white/40 font-bold">•</span>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="uppercase text-white font-black text-xs">ASSUNTO:</span>
                    {article.subjectIds.map(sid => {
                      const s = subjects?.find(sub => sub.id === sid);
                      return s ? (
                        <span key={sid} className="text-xs font-semibold bg-white/15 border border-white/20 text-white px-2.5 py-0.5 rounded-md flex items-center gap-1 shadow-2xs backdrop-blur-xs">
                          <Tag size={11} className="text-white/80" />
                          {s.name}
                        </span>
                      ) : null;
                    })}
                  </div>
                </>
              )}
            </div>
            <div className="flex items-center gap-2">
              {/\((?:suprimido|revogado)\)/i.test(article.finalText || "") && (
                <span className="inline-flex items-center gap-1 bg-rose-500/30 text-rose-200 border border-rose-400/30 text-[10px] sm:text-xs font-bold uppercase tracking-wider px-2.5 py-1 rounded-lg">
                  <Ban size={12} /> Suprimido/Revogado
                </span>
              )}
              {isFullyAnalyzed && (
                <span className="inline-flex items-center gap-1 bg-emerald-500/30 text-emerald-200 border border-emerald-400/30 text-[10px] sm:text-xs font-bold uppercase tracking-wider px-2.5 py-1 rounded-lg">
                  <CheckCircle2 size={12} /> Totalmente Analisado
                </span>
              )}
            </div>
          </div>

          {tipoResolucao === "alteracao" && article.originalText && (
            <div>
              <div className="flex items-center gap-2 mb-3">
                <span className="text-xs font-black uppercase tracking-widest text-slate-500 bg-slate-200/70 px-3.5 py-2 rounded-lg">
                  {article.contentType === 'table' || isTableJson(article.originalText) ? "Tabela Atual (Vigente)" : "Texto Atual (Vigente)"}
                </span>
              </div>
              {article.contentType === 'table' || isTableJson(article.originalText) ? (
                <RegulatoryTableView data={article.originalText} />
              ) : (
                <div className="text-xs text-slate-500 font-medium whitespace-pre-line leading-relaxed bg-slate-100 p-3 rounded-xl border border-slate-200">
                  {article.originalText}
                </div>
              )}
            </div>
          )}
          <div>
            <div className="flex items-center gap-2 mb-3">
              <span className="text-xs font-black uppercase tracking-widest text-slate-500 bg-slate-200/70 px-3.5 py-2 rounded-lg">
                {article.contentType === 'table' || isTableJson((article.proposedText !== undefined && article.proposedText !== null ? article.proposedText : article.originalText)) ? "Tabela Proposta em Consulta (Minuta)" : "Texto Proposto em Consulta (Minuta)"}
              </span>
              {tipoResolucao === "alteracao" && article.originalText && (article.proposedText === undefined || article.proposedText === null || article.originalText === article.proposedText) && (
                <span className="inline-flex items-center gap-1.5 bg-yellow-100 text-yellow-800 border border-yellow-300 text-[10px] font-black uppercase tracking-wider px-2 py-1 rounded">
                  <AlertTriangle size={12} className="shrink-0" /> Texto proposto é igual ao texto atual
                </span>
              )}
              {tipoResolucao === "alteracao" && !article.originalText && (
                <span className="inline-flex items-center gap-1.5 bg-indigo-100 text-indigo-800 border border-indigo-300 text-[10px] font-black uppercase tracking-wider px-2 py-1 rounded">
                  <Plus size={12} className="shrink-0" /> Novo Dispositivo
                </span>
              )}
              {tipoResolucao === "alteracao" && article.originalText && article.proposedText === "" && (
                <span className="inline-flex items-center gap-1.5 bg-rose-100 text-rose-800 border border-rose-300 text-[10px] font-black uppercase tracking-wider px-2 py-1 rounded">
                  Revogação do Dispositivo Proposta
                </span>
              )}
              {isFullyAnalyzed && (
                <span className="inline-flex items-center gap-1 bg-emerald-100 text-emerald-800 text-xs font-black uppercase tracking-wider px-3 py-1.5 rounded-full">
                  <CheckCircle2 size={12} /> Totalmente Analisado
                </span>
              )}
            </div>
            {article.contentType === 'table' || isTableJson((article.proposedText !== undefined && article.proposedText !== null ? article.proposedText : article.originalText)) ? (
              <RegulatoryTableView
                data={article.proposedText !== undefined ? article.proposedText : article.originalText}
                originalData={tipoResolucao === "alteracao" && article.originalText ? article.originalText : undefined}
              />
            ) : (
              <div className="text-xs text-slate-700 font-medium whitespace-pre-line leading-relaxed bg-white p-3 rounded-xl border border-slate-200 shadow-2xs">
                {tipoResolucao === "alteracao" && article.originalText
                  ? renderDiffInline(article.originalText, article.proposedText, article.contentType)
                  : (article.proposedText !== undefined ? article.proposedText : article.originalText)}
              </div>
            )}
          </div>
        </div>
        {handleDeleteArticle && (
          <div className="shrink-0 flex self-start mt-2 md:mt-0">
            <button
              onClick={() => handleDeleteArticle(article.id, contributions.length > 0)}
              className="text-slate-400 hover:text-rose-600 hover:bg-rose-50 p-2 rounded-lg transition-colors flex items-center gap-1.5 border border-transparent hover:border-rose-200 shadow-sm"
              title="Excluir dispositivo e contribuições associadas"
            >
              <Trash2 size={16} /> <span className="text-[10px] font-bold uppercase tracking-wider hidden sm:block">Excluir</span>
            </button>
          </div>
        )}
      </div>

      {/* Lista de Contribuições */}
      <div className="p-4 space-y-4">
        <div className="inline-flex items-center mb-1 bg-slate-200/70 px-3.5 py-2 rounded-lg">
          <h5 className="text-xs font-black text-slate-500 uppercase tracking-widest mb-0">Contribuições ({displayedContributions.length}{contributions.length !== displayedContributions.length ? ` de ${contributions.length}` : ""})</h5>
        </div>
        
        {displayedContributions.length === 0 ? (
          <div className="text-center p-6 bg-slate-50 rounded-xl border border-dashed border-slate-200 text-xs text-slate-500 italic">
            Nenhuma contribuição encontrada com os filtros atuais.
          </div>
        ) : (
          displayedContributions.map(c => (
            <ContributionAnalysisItem 
              key={c.id} 
              c={c} 
              article={article} 
              handleUpdateAnalysis={handleUpdateAnalysis} 
              showToast={showToast}
            />
          ))
        )}
      </div>

      {/* Parecer Final do Dispositivo */}
      <div className="bg-indigo-50/50 border-t border-indigo-100 p-4 space-y-4">
        <div className="flex items-center justify-between">
          <div className="inline-flex items-center bg-indigo-100 px-3.5 py-2 rounded-lg">
            <h5 className="text-xs font-black text-indigo-900 uppercase tracking-widest flex items-center gap-2 mb-0">
              <CheckCircle2 size={16} className="text-indigo-600" /> Redação Final Após Análise
            </h5>
          </div>
          {!isEditing && (
            <div className="flex items-center gap-2">
              <button onClick={handleSuggestAI} disabled={isGeneratingAI} className="p-1 text-[10px] font-bold uppercase tracking-wider text-indigo-50 hover:text-white bg-indigo-500 rounded hover:bg-adasa-mid transition-colors flex items-center gap-1 disabled:opacity-50">
                <Sparkles size={12} className={isGeneratingAI ? "animate-pulse" : ""} /> {isGeneratingAI ? "Gerando..." : "IA"}
              </button>
              <button
                onClick={() => {
                  if (!finalText.trim()) {
                    const suggestedText = computeAutoFinalText();
                    if (suggestedText) setFinalText(suggestedText);
                  }
                  setIsEditing(true);
                }}
                className="text-[10px] font-bold uppercase tracking-wider text-indigo-600 hover:text-indigo-800 px-2 py-1 rounded hover:bg-indigo-100 transition-colors"
              >
                {article.finalText || article.finalJustification ? "Editar Parecer" : "Adicionar Parecer"}
              </button>
            </div>
          )}
        </div>

        {isEditing ? (
          <div className="space-y-3 bg-white p-4 rounded-xl border border-indigo-200 shadow-2xs">
            <div className="flex flex-wrap items-center gap-6 mb-2 pb-2 border-b border-indigo-100/60">
              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  id={`repeat-${article.id}`}
                  checked={repeatProposed}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    setRepeatProposed(checked);
                    if (checked) {
                      setFinalText(article.proposedText !== undefined ? article.proposedText : (article.originalText || ""));
                      if (contributions.length === 0) {
                        setFinalJustification(
                          article.contentType === 'table' || isTableJson((article.proposedText !== undefined && article.proposedText !== null ? article.proposedText : article.originalText))
                            ? "Tabela Final do Dispositivo mantida conforme Proposta em Consulta. Sem alterações acatadas."
                            : "Texto Final do Dispositivo igual ao Texto Proposto em Consulta. Sem contribuições recebidas"
                        );
                      }
                    } else {
                      setFinalText(article.finalText || "");
                      if (contributions.length === 0) {
                        setFinalJustification(article.finalJustification || "");
                      }
                    }
                  }}
                  className="w-4 h-4 text-indigo-600 rounded border-slate-300 focus:ring-indigo-600 cursor-pointer"
                />
                <label htmlFor={`repeat-${article.id}`} className="text-[11px] font-bold text-slate-700 cursor-pointer select-none">
                  {article.contentType === 'table' || isTableJson((article.proposedText !== undefined && article.proposedText !== null ? article.proposedText : article.originalText))
                    ? "Repetir Tabela Proposta como Tabela Final?"
                    : "Repetir Texto Proposto como Texto Final?"}
                </label>
              </div>
            </div>
            <div>
              <div className="flex items-center justify-between gap-2 flex-wrap mb-2">
                <label className="block text-xs font-black text-slate-800 uppercase tracking-widest">
                  {article.contentType === 'table' || isTableJson(finalText || (article.proposedText !== undefined && article.proposedText !== null ? article.proposedText : article.originalText))
                    ? "Tabela Final do Dispositivo"
                    : "Texto Final do Dispositivo"}
                </label>
                <button
                  type="button"
                  onClick={() => {
                    const base = (article.proposedText !== undefined && article.proposedText !== null ? article.proposedText : article.originalText) || "";
                    const suppressedText = formatSuppressedDevice(base, displayIndex);
                    setFinalText(suppressedText);
                    setFinalJustification("Dispositivo suprimido/revogado conforme análise técnica das contribuições recebidas. Mantida a numeração original com indicação expressa de supressão (Opção 2 - Preservação da Sequência).");
                  }}
                  className="px-2.5 py-1 text-[11px] font-bold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer shadow-2xs"
                  title="Marcar dispositivo com (Suprimido) ou (Revogado) mantendo a numeração original"
                >
                  <Ban size={12} className="text-rose-600" /> Marcar como (Suprimido) / (Revogado)
                </button>
              </div>
              {article.contentType === 'table' || isTableJson(finalText || (article.proposedText !== undefined && article.proposedText !== null ? article.proposedText : article.originalText)) ? (
                <div className="border border-indigo-100 rounded-xl p-3 bg-indigo-50/20">
                  <RegulatoryTableEditor 
                    initialData={parseTableData(finalText || (article.proposedText !== undefined && article.proposedText !== null ? article.proposedText : article.originalText) || "")}
                    originalData={parseTableData((article.proposedText !== undefined && article.proposedText !== null ? article.proposedText : article.originalText) || "")}
                    onChange={(table) => {
                      setFinalText(serializeTableData(table));
                    }}
                  />
                </div>
              ) : (
                <textarea
                  value={finalText}
                  onChange={(e) => setFinalText(e.target.value)}
                  rows={10}
                  className="w-full bg-white px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 text-xs text-slate-800 font-medium"
                  placeholder="Insira como ficará o texto final..."
                />
              )}
            </div>
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                <label className="block text-xs font-black text-slate-800 uppercase tracking-widest">Justificativa Técnica Final</label>
                {contributions.length === 1 && (
                  <label
                    htmlFor={`repeat-single-just-edit-${article.id}`}
                    className="inline-flex items-center gap-2 px-2.5 py-1 rounded-lg bg-indigo-50 border border-indigo-200 text-[11px] font-bold text-indigo-800 cursor-pointer select-none hover:bg-indigo-100 transition-colors"
                  >
                    <input
                      type="checkbox"
                      id={`repeat-single-just-edit-${article.id}`}
                      checked={repeatSingleJustification}
                      onChange={(e) => handleToggleRepeatSingleJustification(e.target.checked, false)}
                      className="w-3.5 h-3.5 text-indigo-600 rounded border-indigo-300 focus:ring-indigo-600 cursor-pointer"
                    />
                    <span>Repetir Justificativa Técnica (Resposta) da única contribuição?</span>
                  </label>
                )}
              </div>
              <textarea
                value={finalJustification}
                onChange={(e) => {
                  const val = e.target.value;
                  setFinalJustification(val);
                  if (contributions.length === 1) {
                    setRepeatSingleJustification(Boolean(singleTechJustification && val.trim() === singleTechJustification));
                  }
                }}
                rows={6}
                className="w-full bg-white px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 text-xs text-slate-800"
                placeholder="Insira as considerações técnicas da ADASA sobre o aceite ou não das contribuições..."
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button onClick={() => { setIsEditing(false); setFinalText(article.finalText || ""); setFinalJustification(article.finalJustification || ""); }} className="px-3 py-1.5 text-xs font-bold text-slate-500 hover:text-slate-800">
                Cancelar
              </button>
              <button onClick={onSave} className="px-4 py-1.5 bg-adasa-mid text-white text-xs font-bold rounded-lg shadow-sm hover:bg-indigo-700 flex items-center gap-2">
                <Save size={14} /> Salvar Parecer
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <span className="block text-[10px] font-bold text-indigo-400 uppercase tracking-wider mb-1">
                {article.contentType === 'table' || isTableJson(article.finalText) ? "Tabela Final do Dispositivo" : "Texto Final do Dispositivo"}
              </span>
              {article.finalText ? (
                article.contentType === 'table' || isTableJson(article.finalText) ? (
                  <RegulatoryTableView 
                    data={article.finalText}
                    originalData={(article.proposedText !== undefined && article.proposedText !== null ? article.proposedText : article.originalText)}
                  />
                ) : (
                  <div className={cn(
                    "p-3 rounded-xl border text-xs font-medium whitespace-pre-line shadow-2xs",
                    /\((?:suprimido|revogado)\)/i.test(article.finalText) 
                      ? "bg-rose-50/70 border-rose-200 text-rose-900 font-bold" 
                      : "bg-white border-indigo-100 text-indigo-950"
                  )}>
                    {/\((?:suprimido|revogado)\)/i.test(article.finalText) && (
                      <div className="mb-1.5 inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-black uppercase bg-rose-200/80 text-rose-800 border border-rose-300">
                        <Ban size={11} className="text-rose-600" /> Dispositivo com Supressão Indicada (Opção 2)
                      </div>
                    )}
                    <div>{article.finalText}</div>
                  </div>
                )
              ) : (
                <div className="text-xs text-slate-400 italic">Pendente...</div>
              )}
            </div>
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                <span className="block text-[10px] font-bold text-indigo-400 uppercase tracking-wider">Justificativa Técnica Final</span>
                {contributions.length === 1 && (
                  <label
                    htmlFor={`repeat-single-just-view-${article.id}`}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-white border border-indigo-200 text-[10px] font-bold text-indigo-700 cursor-pointer select-none hover:bg-indigo-50 transition-colors shadow-2xs"
                    title="Marque para repetir a Justificativa Técnica (Resposta) da única contribuição como Justificativa Técnica Final"
                  >
                    <input
                      type="checkbox"
                      id={`repeat-single-just-view-${article.id}`}
                      checked={Boolean(singleTechJustification && article.finalJustification && article.finalJustification.trim() === singleTechJustification)}
                      onChange={(e) => handleToggleRepeatSingleJustification(e.target.checked, true)}
                      className="w-3.5 h-3.5 text-indigo-600 rounded border-indigo-300 focus:ring-indigo-600 cursor-pointer"
                    />
                    <span>Repetir Justificativa Técnica (Resposta) da única contribuição?</span>
                  </label>
                )}
              </div>
              {article.finalJustification ? (
                <div className="bg-white p-3 rounded-xl border border-indigo-100 text-xs text-slate-700 whitespace-pre-line shadow-2xs">
                  {article.finalJustification}
                </div>
              ) : (
                <div className="text-xs text-slate-400 italic">Pendente...</div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

const renderCustomizedPieLabel = ({ cx, cy, midAngle, innerRadius, outerRadius, percent, value }: any) => {
  const RADIAN = Math.PI / 180;
  // Position outside the pie chart
  const radius = innerRadius + (outerRadius - innerRadius) * 0.5 + 45; 
  const x = cx + radius * Math.cos(-midAngle * RADIAN);
  const y = cy + radius * Math.sin(-midAngle * RADIAN);

  return (
    <text x={x} y={y} fill="#475569" textAnchor={x > cx ? 'start' : 'end'} dominantBaseline="central" fontSize="11" fontWeight="bold">
      {value} ({(percent * 100).toFixed(1).replace(/\.0$/, '')}%)
    </text>
  );
};

export const TomadaSubsidiosTab: React.FC<TomadaSubsidiosTabProps> = ({ showToast, currentUser }) => {
  const auth = useAuth();
  const effectiveUser = currentUser || auth?.currentUser;

  const canCreateSubsidios = auth?.checkPermission ? auth.checkPermission("reg_subsidios", "create") : true;
  const canEditSubsidios = auth?.checkPermission ? auth.checkPermission("reg_subsidios", "edit") : true;
  const canDeleteSubsidios = auth?.checkPermission ? auth.checkPermission("reg_subsidios", "delete") : true;
  const canViewPainel = auth?.checkPermission ? auth.checkPermission("reg_subsidios_painel", "view") : true;
  const canViewAnalise = auth?.checkPermission ? auth.checkPermission("reg_subsidios_analise", "view") : true;
  const canEditAnalise = auth?.checkPermission ? auth.checkPermission("reg_subsidios_analise", "edit") : true;
  const canViewMinuta = auth?.checkPermission ? auth.checkPermission("reg_subsidios_minuta", "view") : true;
  const canViewPortal = auth?.checkPermission ? auth.checkPermission("reg_subsidios_portal", "view") : true;
  const canContribute = auth?.checkPermission ? auth.checkPermission("reg_subsidios_portal", "create") : true;
  const canRegisterOral = auth?.checkPermission ? (auth.checkPermission("reg_subsidios_oral", "create") || auth.checkPermission("reg_subsidios_oral", "edit")) : true;

  const [tomadas, setTomadas] = useState<TomadaSubsidio[]>([]);
  const [articles, setArticles] = useState<Article[]>([]);
  const [contributions, setContributions] = useState<Contribution[]>([]);

    
  const [activeView, setActiveView] = useState<"list" | "create_step1" | "create_step2" | "public_view" | "public_contribute" | "public_contributions" | "technical_analysis">("list");
  const [publicTab, setPublicTab] = useState<"contribuir" | "ver">("contribuir");
  const [analysisTab, setAnalysisTab] = useState<"contribuicoes" | "painel" | "nota_tecnica" | "minuta">("contribuicoes");
  const [expandedRowArtId, setExpandedRowArtId] = useState<string | number | null>(null);
  const [selectedResolutionForModal, setSelectedResolutionForModal] = useState<any>(null);
  const [selectedTomada, setSelectedTomada] = useState<TomadaSubsidio | null>(null);
  const [participantRankingViewMode, setParticipantRankingViewMode] = useState<"chart" | "bento">("bento");
  const [rankingMetricType, setRankingMetricType] = useState<"participantes" | "assuntos">("participantes");


  // Minuta da Norma State
  const minutaModel = selectedTomada?.tipoResolucao === "alteracao" ? "alteracao" : "nova";
  const [minutaTipoAto, setMinutaTipoAto] = useState<string>("RESOLUÇÃO");
  const [minutaNumero, setMinutaNumero] = useState<string>("65");
  const [minutaData, setMinutaData] = useState<string>(() => {
    const today = new Date();
    const meses = ["JANEIRO", "FEVEREIRO", "MARÇO", "ABRIL", "MAIO", "JUNHO", "JULHO", "AGOSTO", "SETEMBRO", "OUTUBRO", "NOVEMBRO", "DEZEMBRO"];
    const dia = String(today.getDate()).padStart(2, "0");
    const mes = meses[today.getMonth()];
    const ano = today.getFullYear();
    return `${dia} DE ${mes} DE ${ano}`;
  });
  const [minutaEmenta, setMinutaEmenta] = useState<string>("");
  const [minutaProcessoSEI, setMinutaProcessoSEI] = useState<string>("00197-00000724/2025-51");
  const [minutaResolucoesAlteradas, setMinutaResolucoesAlteradas] = useState<string>("Resolução nº 03, de 13 de abril de 2012");
  const [minutaConsiderandos, setMinutaConsiderandos] = useState<string>(
    "Considerando os dispositivos da Lei nº 11.445, de 5 de janeiro de 2007 que estabelece as diretrizes nacionais para o saneamento básico;\nConsiderando a competência regulatória e fiscalizatória atribuída a esta Agência Reguladora nos termos da Lei Distrital nº 4.285, de 26 de dezembro de 2008;\nConsiderando as contribuições recebidas e acatadas no âmbito da Consulta Pública / Tomada de Subsídios;"
  );
  const [minutaVigencia, setMinutaVigencia] = useState<string>("Esta Resolução entra em vigor na data de sua publicação.");
  const [minutaAssinante, setMinutaAssinante] = useState<string>("RAIMUNDO RIBEIRO");
  const [minutaCopied, setMinutaCopied] = useState<boolean>(false);
  const [isExportingWord, setIsExportingWord] = useState<boolean>(false);

  // Nota Técnica State (Parâmetros de Entrada)
  const [ntSuperintendencia, setNtSuperintendencia] = useState<string>("Superintendência de Abastecimento de Água e Esgoto");
  const [ntCoordenacao, setNtCoordenacao] = useState<string>("Coordenação de Regulação e Outorga da Superintendência de Abastecimento de Água e Esgoto");
  const [ntNumero, setNtNumero] = useState<string>("14/2025");
  const [ntSiglaUnidade, setNtSiglaUnidade] = useState<string>("ADASA/SAE/CORA");
  const [ntLocalData, setNtLocalData] = useState<string>(() => {
    const today = new Date();
    const meses = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
    return `Brasília-DF, ${today.getDate()} de ${meses[today.getMonth()]} de ${today.getFullYear()}.`;
  });
  const [ntDestinatario, setNtDestinatario] = useState<string>("À DIR,");
  const [ntProcessoSEI, setNtProcessoSEI] = useState<string>("00197-00001589/2025-61");
  const [ntDocSEI, setNtDocSEI] = useState<string>("178590419");
  const [ntAssunto, setNtAssunto] = useState<string>("");
  const [ntObjeto, setNtObjeto] = useState<string>("");
  const [ntFatos, setNtFatos] = useState<string>("");
  const [ntFundamentacao, setNtFundamentacao] = useState<string>(
    "Lei Distrital nº 4.285, de 26 de dezembro de 2008, que reestrutura a Agência Reguladora de Águas e Saneamento do Distrito Federal – ADASA/DF, dispõe sobre recursos hídricos e serviços públicos no Distrito Federal e dá outras providências;\nLei Federal nº 11.445, de 5 de janeiro de 2007, que estabelece as diretrizes nacionais para o saneamento básico; cria o Comitê Interministerial de Saneamento Básico; altera as Leis nos 6.766, de 19 de dezembro de 1979, 8.666, de 21 de junho de 1993, e 8.987, de 13 de fevereiro de 1995; e revoga a Lei nº 6.528, de 11 de maio de 1978; e\nDecreto nº 7.217, de 21 de junho de 2010, regulamenta a Lei nº 11.445, de 5 de janeiro de 2007, que estabelece diretrizes nacionais para o saneamento básico, e dá outras providências."
  );
  const [ntConclusao, setNtConclusao] = useState<string>("");
  const [ntSignatarios, setNtSignatarios] = useState<string>(
    "RAFAEL MACHADO MELLO | 0127459-7 | Superintendente de Abastecimento de Água e Esgoto da ADASA\nFABIO SOUZA DINIZ | 0193166-0 | Regulador(a) de Serviços Públicos\nLEANDRO ANTONIO DINIZ OLIVEIRA | 0265256-0 | Coordenador(a) de Regulação e Outorga"
  );
  const [ntAnaliseFiltro, setNtAnaliseFiltro] = useState<"todos" | "com_contribuicoes" | "analisados">("todos");
  const [ntCopied, setNtCopied] = useState<boolean>(false);
  const [isExportingNotaWord, setIsExportingNotaWord] = useState<boolean>(false);

  const [customTemplateFile, setCustomTemplateFile] = useState<{ name: string; buffer: ArrayBuffer } | null>(() => {
    try {
      const savedName = localStorage.getItem("minuta_custom_template_name");
      const savedBase64 = localStorage.getItem("minuta_custom_template_base64");
      if (savedName && savedBase64) {
        const binaryString = window.atob(savedBase64);
        const len = binaryString.length;
        const bytes = new Uint8Array(len);
        for (let i = 0; i < len; i++) {
          bytes[i] = binaryString.charCodeAt(i);
        }
        return { name: savedName, buffer: bytes.buffer };
      }
    } catch (e) {
      console.warn("Could not load stored word template:", e);
    }
    return null;
  });
  const [showTemplateHelp, setShowTemplateHelp] = useState<boolean>(false);
  const [minutaClassificationOverrides, setMinutaClassificationOverrides] = useState<Record<string | number, "acrescido" | "alterado">>({});
  const [minutaSubunitOverrides, setMinutaSubunitOverrides] = useState<Record<string, "acrescido" | "alterado" | "ignorar">>({});
  const [showGranularBreakdown, setShowGranularBreakdown] = useState<boolean>(true);

  // Create Form State
  const [formData, setFormData] = useState<{
    numero: string;
    tipoResolucao: "nova" | "alteracao";
    meioParticipacao: string;
    title: string;
    objeto: string;
    dataInicio: string;
    dataFim: string;
    rawText: string;
    anexos: { file?: File; name: string; category: string; url?: string }[];
    subjects: { id: string; name: string }[];
  }>({
    numero: "",
    tipoResolucao: "nova",
    meioParticipacao: "Consulta Pública",
    title: "",
    objeto: "",
    dataInicio: "",
    dataFim: "",
    rawText: "",
    anexos: [],
    subjects: []
  });
  const [previewArticles, setPreviewArticles] = useState<Article[]>();
  
  const [extractedArticles, setExtractedArticles] = useState<string[]>([]);
  const [selectedExtractedArticles, setSelectedExtractedArticles] = useState<boolean[]>([]);
  const [isExtractingText, setIsExtractingText] = useState(false);
  const [inputMode, setInputMode] = useState<"text" | "spreadsheet">("text");
  const [isExtractingSpreadsheet, setIsExtractingSpreadsheet] = useState(false);
  const [spreadsheetFileName, setSpreadsheetFileName] = useState("");

  const handleExtractText = async (file: File) => {
    setIsExtractingText(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      
      const res = await fetch("/api/extract-text", {
        method: "POST",
        body: formData
      });
      
      if (!res.ok) {
        throw new Error(`Erro do servidor: ${res.status}`);
      }

      const contentType = res.headers.get("content-type");
      if (!contentType || !contentType.includes("application/json")) {
        throw new Error("Resposta inválida do servidor.");
      }

      const data = await res.json();
      if (data.success && data.text) {
        const text = data.text as string;
        
        // Regex to identify articles (Art. 1, Art 1º, etc.)
        const articleRegex = /(?:^|\n)(Art\.\s*[\d]+[ºo]?\.*?[\s\S]*?)(?=\nArt\.\s*[\d]+[ºo]?\.?|$)/gi;
        const matches = [...text.matchAll(articleRegex)];
        
        if (matches.length > 0) {
          const articles = matches.map(m => m[1].trim());
          setExtractedArticles(articles);
          setSelectedExtractedArticles(articles.map(() => true)); // Select all by default
          showToast("Extração Concluída", `Foram identificados ${articles.length} artigos no documento.`, "success");
        } else {
          showToast("Nenhum Artigo", "Nenhum artigo encontrado no documento. O texto completo foi carregado.", "info");
          setFormData(prev => ({ ...prev, rawText: text }));
        }
      } else {
        showToast("Erro na Extração", data.error || "Erro ao extrair texto", "error");
      }
    } catch (e) {
      console.error(e);
      showToast("Erro", "Erro ao processar documento", "error");
    } finally {
      setIsExtractingText(false);
    }
  };

  const handleLoadSelectedArticles = () => {
    const selectedText = extractedArticles.filter((_, i) => selectedExtractedArticles[i]).join("\n\n");
    setFormData(prev => ({ ...prev, rawText: prev.rawText ? prev.rawText + "\n\n" + selectedText : selectedText }));
    setExtractedArticles([]);
    setSelectedExtractedArticles([]);
    showToast("Sucesso", "Artigos carregados na minuta.", "success");
  };

  const handleExtractSpreadsheet = async (file: File) => {
    setIsExtractingSpreadsheet(true);
    setSpreadsheetFileName(file.name);
    try {
      const arrayBuffer = await file.arrayBuffer();
      const workbook = XLSX.read(arrayBuffer, { type: 'array' });
      const firstSheetName = workbook.SheetNames[0];
      const worksheet = workbook.Sheets[firstSheetName];
      const json: any[] = XLSX.utils.sheet_to_json(worksheet, { defval: "" });

      const newArticles: Article[] = [];
      let order = 1;

      for (const row of json) {
        const keys = Object.keys(row);
        let origKey = keys.find(k => k.toLowerCase().replace(/[^a-z0-9]/g, '').includes('textooriginal'));
        let propKey = keys.find(k => k.toLowerCase().replace(/[^a-z0-9]/g, '').includes('textoproposto'));
        
        // If exact keywords not found, fallback to columns 0 and 1 if alteracao
        if (!origKey && keys.length >= 2) origKey = keys[0];
        if (!propKey && keys.length >= 2) propKey = keys[1];
        if (!propKey && keys.length === 1) propKey = keys[0];

        const origVal = origKey ? row[origKey] : '';
        const propVal = propKey ? row[propKey] : '';

        if (String(origVal).trim() || String(propVal).trim()) {
          newArticles.push({
            id: crypto.randomUUID(),
            tomadaId: "",
            order: order++,
            originalText: origVal ? String(origVal).trim() : "",
            proposedText: propVal ? String(propVal).trim() : ""
          });
        }
      }

      if (newArticles.length === 0) {
        showToast("Erro", "Nenhuma linha válida encontrada na planilha.", "error");
        setPreviewArticles([]);
      } else {
        setPreviewArticles(newArticles);
        showToast("Planilha Carregada", `${newArticles.length} artigos carregados com sucesso.`, "success");
      }
    } catch (err) {
      console.error(err);
      showToast("Erro", "Erro ao processar a planilha.", "error");
    } finally {
      setIsExtractingSpreadsheet(false);
    }
  };

  useEffect(() => {
    fetchTomadas();
  }, []);

  useEffect(() => {
    if (selectedTomada && selectedTomada.id) {
      fetchTomadaDetails(String(selectedTomada.id));
    }
  }, [selectedTomada?.id]);

  const normalizeTomada = (t: any): TomadaSubsidio => {
    const dInicio = t.dataInicio || t.datainicio || t.data_inicio || "";
    const dFim = t.dataFim || t.datafim || t.data_fim || "";
    const cAt = t.createdAt || t.createdat || t.created_at || "";
    return {
      ...t,
      id: t.id,
      numero: t.numero || "",
      tipoResolucao: t.tipoResolucao || t.tipo_resolucao || "nova",
      meioParticipacao: t.meioParticipacao || t.meio_participacao || "Consulta Pública",
      title: t.title || "",
      objeto: t.objeto || "",
      dataInicio: typeof dInicio === "string" ? dInicio.split("T")[0] : "",
      dataFim: typeof dFim === "string" ? dFim.split("T")[0] : "",
      createdAt: typeof cAt === "string" ? cAt : "",
      anexos: t.anexos || []
    };
  };

  const formatDateBr = (dateStr?: string): string => {
    if (!dateStr || dateStr.trim() === "") return "-";
    const clean = dateStr.split("T")[0];
    const parts = clean.split("-");
    if (parts.length === 3) {
      const [y, m, d] = parts;
      if (y && m && d && !isNaN(Number(y)) && !isNaN(Number(m)) && !isNaN(Number(d))) {
        return `${d.padStart(2, "0")}/${m.padStart(2, "0")}/${y}`;
      }
    }
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return "-";
    return d.toLocaleDateString("pt-BR");
  };

  const fetchTomadas = async () => {
    try {
      const res = await fetch('/api/reg/tomadas');
      if (res.ok) {
        const data = await res.json();
        const normalized = Array.isArray(data) ? data.map(normalizeTomada) : [];
        setTomadas(normalized);
      }
    } catch (e) {
      console.error(e);
    }
  };

  const fetchTomadaDetails = async (id: string) => {
    try {
      const [artRes, contRes] = await Promise.all([
        fetch(`/api/reg/tomadas/${id}/articles`),
        fetch(`/api/reg/tomadas/${id}/contributions`)
      ]);
      
      if (artRes.ok && contRes.ok) {
        const arts = await artRes.json();
        const conts = await contRes.json();
        setArticles(arts);
        setContributions(conts);
      }
    } catch (e) {
      console.error(e);
    }
  };


  const getNextSequentialNumber = (meio: string, list: TomadaSubsidio[] = tomadas): string => {
    const currentYear = new Date().getFullYear();
    const isTS = meio === "Tomada de Subsídios" || meio === "TS";
    const prefix = isTS ? "TS" : "CP";
    
    let maxNumber = 0;
    
    list.forEach(t => {
      const isTargetType = isTS 
        ? (t.numero && t.numero.trim().toUpperCase().startsWith("TS"))
        : (t.numero && t.numero.trim().toUpperCase().startsWith("CP"));
      
      if (isTargetType && t.numero) {
        const match = t.numero.match(/(?:CP|TS)?\s*(\d+)\s*\/\s*(\d{4})/i);
        if (match) {
          const num = parseInt(match[1], 10);
          const year = parseInt(match[2], 10);
          if (year === currentYear && !isNaN(num) && num > maxNumber) {
            maxNumber = num;
          }
        }
      }
    });

    const nextSeq = maxNumber + 1;
    return `${prefix} ${nextSeq}/${currentYear}`;
  };

  const handleOpenCreate = () => {
    const defaultMeio = "Consulta Pública";
    const autoNumero = getNextSequentialNumber(defaultMeio, tomadas);
    setFormData({
      numero: autoNumero,
      meioParticipacao: defaultMeio,
      title: "",
      objeto: "",
      dataInicio: new Date().toISOString().split('T')[0],
      dataFim: "",
      rawText: "",
      anexos: [],
    subjects: []
    });
    setPreviewArticles([]);
    setInputMode("text");
    setSpreadsheetFileName("");
    setIsExtractingSpreadsheet(false);
    setActiveView("create_step1");
  };

  // Contribution State
  const [contributingArticleId, setContributingArticleId] = useState<string | null>(null);
  const [editingContributionId, setEditingContributionId] = useState<string | number | null>(null);
  const [contribOriginType, setContribOriginType] = useState<'online' | 'oral' | 'documental' | 'email'>('online');
  const [contribAuthorName, setContribAuthorName] = useState<string>('');
  const [contribAuthorInstitution, setContribAuthorInstitution] = useState<string>('');
  const [contribAuthorEmail, setContribAuthorEmail] = useState<string>('');
  const [contribProtocolNumber, setContribProtocolNumber] = useState<string>('');
    const [participantFilter, setParticipantFilter] = useState<string>("all");
  const [publicContributionsView, setPublicContributionsView] = useState<"minhas" | "todas">("minhas");
  const [contributionsSortConfig, setContributionsSortConfig] = useState<{ key: string; direction: 'asc' | 'desc' } | null>(null);

  // Column Resizing Configurations & State
  const DEFAULT_CONTRIBUTIONS_COL_WIDTHS: Record<string, number> = {
    data: 110,
    texto_atual: 260,
    dispositivo: 280,
    texto_contribuicao: 280,
    justificativa: 240,
    participante: 180,
    parecer: 150,
    justificativa_tecnica: 260,
    texto_final: 280,
  };

  const DEFAULT_CONSOLIDADO_COL_WIDTHS: Record<string, number> = {
    num: 60,
    texto_atual: 260,
    minuta: 300,
    texto_final: 320,
    justificativa: 280,
    contribuicoes: 140,
  };

  const [contributionsColWidths, setContributionsColWidths] = useState<Record<string, number>>(() => {
    try {
      const saved = localStorage.getItem("adasa_contributions_col_widths");
      if (saved) return { ...DEFAULT_CONTRIBUTIONS_COL_WIDTHS, ...JSON.parse(saved) };
    } catch (e) {}
    return DEFAULT_CONTRIBUTIONS_COL_WIDTHS;
  });

  const [consolidadoColWidths, setConsolidadoColWidths] = useState<Record<string, number>>(() => {
    try {
      const saved = localStorage.getItem("adasa_consolidado_col_widths");
      if (saved) return { ...DEFAULT_CONSOLIDADO_COL_WIDTHS, ...JSON.parse(saved) };
    } catch (e) {}
    return DEFAULT_CONSOLIDADO_COL_WIDTHS;
  });

  // Column Visibility Configurations & State
  const [contributionsHiddenCols, setContributionsHiddenCols] = useState<Record<string, boolean>>(() => {
    try {
      const saved = localStorage.getItem("adasa_contributions_hidden_cols");
      if (saved) return JSON.parse(saved);
    } catch (e) {}
    return {};
  });

  const [consolidadoHiddenCols, setConsolidadoHiddenCols] = useState<Record<string, boolean>>(() => {
    try {
      const saved = localStorage.getItem("adasa_consolidado_hidden_cols");
      if (saved) return JSON.parse(saved);
    } catch (e) {}
    return {};
  });

  const [openColMenu, setOpenColMenu] = useState<"contributions" | "consolidado" | null>(null);

  const toggleContributionCol = (colKey: string) => {
    setContributionsHiddenCols(prev => {
      const updated = { ...prev, [colKey]: !prev[colKey] };
      try {
        localStorage.setItem("adasa_contributions_hidden_cols", JSON.stringify(updated));
      } catch (e) {}
      return updated;
    });
  };

  const toggleConsolidadoCol = (colKey: string) => {
    setConsolidadoHiddenCols(prev => {
      const updated = { ...prev, [colKey]: !prev[colKey] };
      try {
        localStorage.setItem("adasa_consolidado_hidden_cols", JSON.stringify(updated));
      } catch (e) {}
      return updated;
    });
  };

  const showAllCols = (table: "contributions" | "consolidado") => {
    if (table === "contributions") {
      setContributionsHiddenCols({});
      try {
        localStorage.removeItem("adasa_contributions_hidden_cols");
      } catch (e) {}
    } else {
      setConsolidadoHiddenCols({});
      try {
        localStorage.removeItem("adasa_consolidado_hidden_cols");
      } catch (e) {}
    }
  };

  const handleColResizeStart = (
    e: React.MouseEvent,
    table: "contributions" | "consolidado",
    colKey: string,
    minWidth = 70
  ) => {
    e.preventDefault();
    e.stopPropagation();

    const startX = e.clientX;
    const currentMap = table === "contributions" ? contributionsColWidths : consolidadoColWidths;
    const defaultMap = table === "contributions" ? DEFAULT_CONTRIBUTIONS_COL_WIDTHS : DEFAULT_CONSOLIDADO_COL_WIDTHS;
    const startWidth = currentMap[colKey] || defaultMap[colKey] || 150;

    const originalCursor = document.body.style.cursor;
    const originalUserSelect = document.body.style.userSelect;
    document.body.style.cursor = "col-resize";
    document.body.style.userSelect = "none";

    let latestWidth = startWidth;

    const onMouseMove = (moveEvent: MouseEvent) => {
      const delta = moveEvent.clientX - startX;
      latestWidth = Math.max(minWidth, Math.round(startWidth + delta));
      if (table === "contributions") {
        setContributionsColWidths(prev => ({ ...prev, [colKey]: latestWidth }));
      } else {
        setConsolidadoColWidths(prev => ({ ...prev, [colKey]: latestWidth }));
      }
    };

    const onMouseUp = () => {
      document.removeEventListener("mousemove", onMouseMove);
      document.removeEventListener("mouseup", onMouseUp);
      document.body.style.cursor = originalCursor;
      document.body.style.userSelect = originalUserSelect;

      try {
        if (table === "contributions") {
          setContributionsColWidths(prev => {
            const updated = { ...prev, [colKey]: latestWidth };
            localStorage.setItem("adasa_contributions_col_widths", JSON.stringify(updated));
            return updated;
          });
        } else {
          setConsolidadoColWidths(prev => {
            const updated = { ...prev, [colKey]: latestWidth };
            localStorage.setItem("adasa_consolidado_col_widths", JSON.stringify(updated));
            return updated;
          });
        }
      } catch (err) {}
    };

    document.addEventListener("mousemove", onMouseMove);
    document.addEventListener("mouseup", onMouseUp);
  };

  const handleResetColWidths = (table: "contributions" | "consolidado") => {
    if (table === "contributions") {
      setContributionsColWidths(DEFAULT_CONTRIBUTIONS_COL_WIDTHS);
      try {
        localStorage.removeItem("adasa_contributions_col_widths");
      } catch (e) {}
    } else {
      setConsolidadoColWidths(DEFAULT_CONSOLIDADO_COL_WIDTHS);
      try {
        localStorage.removeItem("adasa_consolidado_col_widths");
      } catch (e) {}
    }
  };

  const totalContributionsTableWidth = useMemo(() => {
    const isAlteracao = selectedTomada?.tipoResolucao === "alteracao";
    let total = 0;
    if (!contributionsHiddenCols.data) total += contributionsColWidths.data || DEFAULT_CONTRIBUTIONS_COL_WIDTHS.data;
    if (isAlteracao && !contributionsHiddenCols.texto_atual) {
      total += contributionsColWidths.texto_atual || DEFAULT_CONTRIBUTIONS_COL_WIDTHS.texto_atual;
    }
    if (!contributionsHiddenCols.dispositivo) total += contributionsColWidths.dispositivo || DEFAULT_CONTRIBUTIONS_COL_WIDTHS.dispositivo;
    if (!contributionsHiddenCols.texto_contribuicao) total += contributionsColWidths.texto_contribuicao || DEFAULT_CONTRIBUTIONS_COL_WIDTHS.texto_contribuicao;
    if (!contributionsHiddenCols.justificativa) total += contributionsColWidths.justificativa || DEFAULT_CONTRIBUTIONS_COL_WIDTHS.justificativa;
    if (!contributionsHiddenCols.participante) total += contributionsColWidths.participante || DEFAULT_CONTRIBUTIONS_COL_WIDTHS.participante;
    if (!contributionsHiddenCols.parecer) total += contributionsColWidths.parecer || DEFAULT_CONTRIBUTIONS_COL_WIDTHS.parecer;
    if (!contributionsHiddenCols.justificativa_tecnica) total += contributionsColWidths.justificativa_tecnica || DEFAULT_CONTRIBUTIONS_COL_WIDTHS.justificativa_tecnica;
    if (!contributionsHiddenCols.texto_final) total += contributionsColWidths.texto_final || DEFAULT_CONTRIBUTIONS_COL_WIDTHS.texto_final;
    return Math.max(total, 500);
  }, [contributionsColWidths, contributionsHiddenCols, selectedTomada?.tipoResolucao]);

  const totalConsolidadoTableWidth = useMemo(() => {
    const isAlteracao = selectedTomada?.tipoResolucao === "alteracao";
    let total = 0;
    if (!consolidadoHiddenCols.num) total += consolidadoColWidths.num || DEFAULT_CONSOLIDADO_COL_WIDTHS.num;
    if (isAlteracao && !consolidadoHiddenCols.texto_atual) {
      total += consolidadoColWidths.texto_atual || DEFAULT_CONSOLIDADO_COL_WIDTHS.texto_atual;
    }
    if (!consolidadoHiddenCols.minuta) total += consolidadoColWidths.minuta || DEFAULT_CONSOLIDADO_COL_WIDTHS.minuta;
    if (!consolidadoHiddenCols.texto_final) total += consolidadoColWidths.texto_final || DEFAULT_CONSOLIDADO_COL_WIDTHS.texto_final;
    if (!consolidadoHiddenCols.justificativa) total += consolidadoColWidths.justificativa || DEFAULT_CONSOLIDADO_COL_WIDTHS.justificativa;
    if (!consolidadoHiddenCols.contribuicoes) total += consolidadoColWidths.contribuicoes || DEFAULT_CONSOLIDADO_COL_WIDTHS.contribuicoes;
    return Math.max(total, 500);
  }, [consolidadoColWidths, consolidadoHiddenCols, selectedTomada?.tipoResolucao]);
  const [proposedText, setProposedText] = useState("");
  const [isSuppressing, setIsSuppressing] = useState(false);
  const [justification, setJustification] = useState("");
  const [contributeArticleFilter, setContributeArticleFilter] = useState<"todos" | "com_contribuicao" | "sem_contribuicao">("todos");
  const [analysisArticleFilter, setAnalysisArticleFilter] = useState<"todos" | "analisados" | "pendentes">("todos");
  const [analysisDeviceFilter, setAnalysisDeviceFilter] = useState<string>("todos");
  const [analysisSubjectFilter, setAnalysisSubjectFilter] = useState<string>("todos");
  const [analysisComplexityFilter, setAnalysisComplexityFilter] = useState<string>("todos");
  const [analysisDecisionFilter, setAnalysisDecisionFilter] = useState<string>("todos");
  const [analysisParticipantFilter, setAnalysisParticipantFilter] = useState<string>("todos");
    const [analysisContentFilter, setAnalysisContentFilter] = useState<string>("");
  const [expandedUserContribs, setExpandedUserContribs] = useState<Record<string, boolean>>({});
  const [sessionContribArticleIds, setSessionContribArticleIds] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem("sgi_session_contributions");
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const getUserContributionsForArticle = (articleId: string | number): Contribution[] => {
    const sId = String(articleId);
    const currentUserId = effectiveUser?.id ? String(effectiveUser.id) : null;
    const authorName = (effectiveUser?.name || effectiveUser?.email || "").toLowerCase().trim();
    return contributions.filter(c => {
      if (String(c.articleId) !== sId) return false;
      
      if (currentUserId && c.registeredById !== undefined && c.registeredById !== null && String(c.registeredById) === currentUserId) return true;
      if (currentUserId && c.userId !== undefined && c.userId !== null && String(c.userId) === currentUserId) return true;
      if (authorName && (c.authorName || "").toLowerCase().trim() === authorName) return true;
      if (!currentUserId && !authorName && sessionContribArticleIds.includes(sId) && (!c.userId || c.authorName === "Usuário")) return true;
      
      return false;
    });
  };

  const getUserContributionForArticle = (articleId: string | number): Contribution | null => {
    const list = getUserContributionsForArticle(articleId);
    return list.length > 0 ? list[0] : null;
  };

  const isUserContributedArticle = (articleId: string | number): boolean => {
    return getUserContributionsForArticle(articleId).length > 0;
  };

  const toggleExpandUserContrib = (articleId: string | number) => {
    const sId = String(articleId);
    setExpandedUserContribs(prev => ({ ...prev, [sId]: !prev[sId] }));
  };

  // Edit Modal State
  const [editingTomada, setEditingTomada] = useState<TomadaSubsidio | null>(null);
  const [editModalTab, setEditModalTab] = useState<"geral" | "minuta" | "anexos">("geral");
    const [editFormData, setEditFormData] = useState({
    id: "" as string | number,
    subjects: [] as { id: string; name: string }[],
    numero: "",
    tipoResolucao: "nova" as "nova" | "alteracao",
    meioParticipacao: "Consulta Pública",
    title: "",
    objeto: "",
    dataInicio: "",
    dataFim: ""
  });
  const [editArticles, setEditArticles] = useState<Article[]>([]);
  const [selectedArticlesToMove, setSelectedArticlesToMove] = useState<(string | number)[]>([]);
    const [targetTomadaIdToMove, setTargetTomadaIdToMove] = useState<string>("");
    const [editAnexos, setEditAnexos] = useState<{ id?: string | number; file?: File; name: string; url?: string; category: string }[]>([]);
  const [isSubmittingEdit, setIsSubmittingEdit] = useState(false);

  // Duplicate Modal State
  const [duplicateModalTomada, setDuplicateModalTomada] = useState<TomadaSubsidio | null>(null);
  const [duplicateArticles, setDuplicateArticles] = useState<Article[]>([]);
  const [duplicateSelectedArticles, setDuplicateSelectedArticles] = useState<string[]>([]);
    const [duplicateMode, setDuplicateMode] = useState<"proposed" | "final" | "none">("proposed");
  const [duplicateCopyAnexos, setDuplicateCopyAnexos] = useState<boolean>(true);
  const [duplicateCopySubjects, setDuplicateCopySubjects] = useState<boolean>(true);
  
  // Delete Confirmation Modal State (Safe for Sandboxed iFrames)
  const [deletingTomada, setDeletingTomada] = useState<TomadaSubsidio | null>(null);
  const [deletingCounts, setDeletingCounts] = useState<{articles: number, contributions: number} | null>(null);
  const [isFetchingDeleteCounts, setIsFetchingDeleteCounts] = useState(false);
  const [deletingArticle, setDeletingArticle] = useState<{ id: string | number, hasContributions: boolean, count?: number, indexToRemove?: number } | null>(null);
  const [deletingContribution, setDeletingContribution] = useState<{ contribId: string | number, articleId: string | number } | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [pickerModalIndex, setPickerModalIndex] = useState<number | null>(null);
  const [pickerModalType, setPickerModalType] = useState<"edit" | "create" | null>(null);
  const [isMoveModalOpen, setIsMoveModalOpen] = useState(false);
  const [isMovingArticles, setIsMovingArticles] = useState(false);
  const [isDuplicating, setIsDuplicating] = useState(false);
  const [showOrientacoesModal, setShowOrientacoesModal] = useState(false);
  const [hideHighlightsSet, setHideHighlightsSet] = useState<Set<string | number>>(new Set());

  const toggleHighlight = (id: string | number) => {
    setHideHighlightsSet(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };


  // Filter & Sort State
  const [searchQuery, setSearchQuery] = useState("");
  const [filterMeio, setFilterMeio] = useState("TODOS");
  const [filterStatus, setFilterStatus] = useState("TODOS");
  const [sortConfig, setSortConfig] = useState<{ key: keyof TomadaSubsidio | "status"; direction: "asc" | "desc" }>({ key: "dataInicio", direction: "desc" });
  const [collapsedStatusGroups, setCollapsedStatusGroups] = useState<{ abertas: boolean; fechadas: boolean }>({
    abertas: false,
    fechadas: false,
  });
  const [copiedDirectLink, setCopiedDirectLink] = useState(false);

  const handleCopyDirectAccessLink = () => {
    const directUrl = "https://gerencialsae.vercel.app/?redirect=reg_subsidios";
    try {
      sessionStorage.setItem("adasa_post_login_redirect_tab", "reg_subsidios");
      localStorage.setItem("adasa_post_login_redirect_tab", "reg_subsidios");
      window.history.replaceState({}, "", "/?redirect=reg_subsidios");
    } catch {
      // ignore storage/history errors
    }
    const onSuccess = () => {
      setCopiedDirectLink(true);
      setTimeout(() => setCopiedDirectLink(false), 2500);
      showToast(
        "Link Externo Copiado!",
        "Link copiado (https://gerencialsae.vercel.app/?redirect=reg_subsidios). Caso o usuário não esteja logado ou cadastrado, poderá entrar ou se cadastrar como Participante (EXTERNA/EX) e será direcionado diretamente para Participação Social.",
        "success"
      );
    };
    const fallbackCopy = () => {
      const input = document.createElement("input");
      input.value = directUrl;
      document.body.appendChild(input);
      input.select();
      document.execCommand("copy");
      document.body.removeChild(input);
      onSuccess();
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(directUrl).then(onSuccess).catch(fallbackCopy);
    } else {
      fallbackCopy();
    }
  };

  const getStatus = (dataInicio?: string, dataFim?: string) => {
    if (!dataInicio || !dataFim) return "Fechada";
    const today = new Date().toISOString().split('T')[0];
    const start = dataInicio.split("T")[0];
    const end = dataFim.split("T")[0];
    if (today >= start && today <= end) return "Aberta (Contribuir)";
    return "Fechada";
  };

  const filteredTomadas = useMemo(() => {
    return tomadas.filter(tomada => {
      const term = searchQuery.toLowerCase();
      const tipoLabel = tomada.tipoResolucao === "alteracao" ? "alteração de norma" : "nova norma";
      const matchSearch = 
        tomada.numero.toLowerCase().includes(term) ||
        (tomada.meioParticipacao || "").toLowerCase().includes(term) ||
        (tomada.tipoResolucao || "").toLowerCase().includes(term) ||
        tipoLabel.includes(term) ||
        tomada.title.toLowerCase().includes(term) ||
        tomada.objeto.toLowerCase().includes(term);
      const status = getStatus(tomada.dataInicio, tomada.dataFim);
      const matchStatus = filterStatus === "TODOS" || status === filterStatus;
      const matchMeio = filterMeio === "TODOS" || (tomada.meioParticipacao || "Tomada de Subsídios") === filterMeio;
      return matchSearch && matchStatus && matchMeio;
    });
  }, [tomadas, searchQuery, filterStatus, filterMeio]);

  const sortedFilteredTomadas = useMemo(() => {
    return [...filteredTomadas].sort((a, b) => {
      const { key, direction } = sortConfig;
      const dirMultiplier = direction === "asc" ? 1 : -1;
      
      let valA = "";
      let valB = "";
      
      if (key === "status") {
        valA = getStatus(a.dataInicio, a.dataFim);
        valB = getStatus(b.dataInicio, b.dataFim);
      } else if (key === "dataInicio" || key === "dataFim" || key === "createdAt") {
        valA = (a[key as keyof TomadaSubsidio] || "").toString();
        valB = (b[key as keyof TomadaSubsidio] || "").toString();
        if (valA && valB) {
          const timeA = new Date(valA).getTime();
          const timeB = new Date(valB).getTime();
          if (!isNaN(timeA) && !isNaN(timeB)) {
            return (timeA - timeB) * dirMultiplier;
          }
        }
      } else {
        valA = (a[key as keyof TomadaSubsidio] || "").toString().toLowerCase();
        valB = (b[key as keyof TomadaSubsidio] || "").toString().toLowerCase();
      }

      if (valA < valB) return -1 * dirMultiplier;
      if (valA > valB) return 1 * dirMultiplier;
      return 0;
    });
  }, [filteredTomadas, sortConfig]);

  const groupedTomadas = useMemo(() => {
    const abertas: TomadaSubsidio[] = [];
    const fechadas: TomadaSubsidio[] = [];
    sortedFilteredTomadas.forEach((tomada) => {
      if (getStatus(tomada.dataInicio, tomada.dataFim).startsWith("Aberta")) {
        abertas.push(tomada);
      } else {
        fechadas.push(tomada);
      }
    });
    return [
      {
        key: "abertas" as const,
        label: "Participações Sociais Abertas (Recebendo Contribuições)",
        items: abertas,
        isAberta: true,
      },
      {
        key: "fechadas" as const,
        label: "Participações Sociais Fechadas / Encerradas",
        items: fechadas,
        isAberta: false,
      },
    ].filter((group) => group.items.length > 0);
  }, [sortedFilteredTomadas]);

  const handleSort = (key: keyof TomadaSubsidio | "status") => {
    setSortConfig(prev => {
      if (prev.key === key) {
        return { key, direction: prev.direction === "asc" ? "desc" : "asc" };
      }
      return { key, direction: "desc" };
    });
  };

  const getSortIcon = (key: keyof TomadaSubsidio | "status") => {
    if (sortConfig.key !== key) return <ArrowUpDown size={12} className="text-slate-300 ml-1" />;
    return sortConfig.direction === "asc" ? <ArrowUp size={12} className="text-indigo-600 ml-1" /> : <ArrowDown size={12} className="text-indigo-600 ml-1" />;
  };

  // Unified Parsing Logic: Splits text into granular contribution blocks (Articles, Annexes, and Hierarchical Decimal Items)
  const parseRawTextToArticles = (text: string) => {
    if (!text || !text.trim()) return [];

    // Helper to determine if a line starts a new contribution block boundary
    const getLineBoundaryType = (line: string): "artigo" | "anexo" | "decimal_subitem" | "decimal_item" | null => {
      const trimmed = line.trim();
      if (!trimmed) return null;

      // 1. Artigo: Art. 1º, Artigo 1º, Art. 1A, etc.
      if (/^(?:Art\.\s*\d+º?|Artigo\s*\d+º?)\b/i.test(trimmed)) {
        return "artigo";
      }

      // 2. Anexo Header: ANEXO I, ANEXO ÚNICO, etc.
      if (/^(?:ANEXO|Anexo)\s+(?:[IVXLCDM\d]+|ÚNICO|UNICO|\b)/i.test(trimmed)) {
        return "anexo";
      }

      // 3. Decimal hierarchical subitem (e.g. 1.1, 1.1.1, 1.1.1.1, 2.3.4)
      if (/^(?:Item\s+)?\d+(?:\.\d+)+(?:[\.\-–—\)]|\s+)/i.test(trimmed)) {
        return "decimal_subitem";
      }

      // 4. Decimal top-level item (e.g. 1. DIRETRIZES, 1 - DO OBJETO, 2. DAS OBRIGAÇÕES, Item 1.)
      if (/^(?:Item\s+)?\d+[\.\-–—\)]\s+[A-ZÁÉÍÓÚÂÊÔÃÕÇ0-9]/i.test(trimmed)) {
        return "decimal_item";
      }

      return null;
    };

    // Helper to extract trailing structural headers (TÍTULO, CAPÍTULO, SEÇÃO, ANEXO) at the end of a block
    const extractHeadersFromEnd = (textBlock: string) => {
      const lines = textBlock.split("\n");
      const headerLines: string[] = [];
      let i = lines.length - 1;
      while (i >= 0 && !lines[i].trim()) {
        i--;
      }

      while (i >= 0) {
        const lineStr = lines[i].trim();
        if (
          /^(TÍTULO|CAPÍTULO|SEÇÃO|SECAO|SUBSEÇÃO|SUBSECAO|LIVRO)\s+[IVXLCDM\dÚNICO]+/i.test(lineStr) ||
          /^(DO|DA|DOS|DAS|DE|DISPOSIÇÕES|DISPOSIÇÃO)\s+[A-ZÁÉÍÓÚÂÊÔÃÕÇ\s]+$/i.test(lineStr)
        ) {
          headerLines.unshift(lines[i]);
          i--;
        } else {
          break;
        }
      }

      if (headerLines.length > 0 && i >= 0) {
        return {
          remainingText: lines.slice(0, i + 1).join("\n"),
          headers: headerLines.join("\n"),
        };
      }
      return { remainingText: textBlock, headers: "" };
    };

    const lines = text.split("\n");
    const rawBlocks: string[] = [];
    let currentLines: string[] = [];

    for (const line of lines) {
      const bType = getLineBoundaryType(line);
      if (bType && currentLines.length > 0) {
        const blockStr = currentLines.join("\n").trim();
        if (blockStr) {
          rawBlocks.push(blockStr);
        }
        currentLines = [line];
      } else {
        currentLines.push(line);
      }
    }

    if (currentLines.length > 0) {
      const blockStr = currentLines.join("\n").trim();
      if (blockStr) {
        rawBlocks.push(blockStr);
      }
    }

    const newArticles: Article[] = [];
    let order = 1;
    let pendingHeaders = "";

    for (let i = 0; i < rawBlocks.length; i++) {
      const trimmedB = rawBlocks[i].trim();
      if (!trimmedB) continue;

      const extracted = extractHeadersFromEnd(trimmedB);
      const mainContent = extracted.remainingText.trimEnd();

      let fullText = mainContent;
      if (pendingHeaders) {
        fullText = pendingHeaders + "\n\n" + fullText;
      }

      if (fullText.trim()) {
        newArticles.push({
          id: crypto.randomUUID(),
          tomadaId: "",
          order: order++,
          originalText: "",
          proposedText: fullText.trim(),
        });
      }

      pendingHeaders = extracted.headers.trim();
    }

    if (pendingHeaders && newArticles.length > 0) {
      newArticles[newArticles.length - 1].proposedText += "\n\n" + pendingHeaders;
    }

    return newArticles;
  };

  const movePreviewArticle = (index: number, direction: number) => {
    if (!previewArticles) return;
    const newArts = [...previewArticles];
    if (index + direction >= 0 && index + direction < newArts.length) {
      const temp = newArts[index];
      newArts[index] = newArts[index + direction];
      newArts[index + direction] = temp;
      newArts.forEach((art, idx) => { art.order = idx + 1; });
      setPreviewArticles(newArts);
    }
  };

  const insertPreviewArticle = (index: number) => {
    if (!previewArticles) return;
    const newArts = [...previewArticles];
    const newArticle = {
      id: Date.now().toString() + Math.random().toString(36).substr(2, 5),
      tomadaId: 0,
      originalText: "",
      proposedText: "",
      order: index + 2,
    };
    newArts.splice(index + 1, 0, newArticle as any);
    newArts.forEach((art, idx) => { art.order = idx + 1; });
    setPreviewArticles(newArts);
  };
  
  const removePreviewArticle = (index: number) => {
    if (!previewArticles) return;
    const newArts = [...previewArticles];
    newArts.splice(index, 1);
    newArts.forEach((art, idx) => { art.order = idx + 1; });
    setPreviewArticles(newArts);
  };

  const handleRepeatProposedAsOriginal = () => {
    if (!previewArticles || previewArticles.length === 0) return;
    const updated = previewArticles.map(art => {
      const textToCopy = (art.proposedText !== undefined && art.proposedText !== null && art.proposedText !== "")
        ? art.proposedText
        : (art.originalText || "");
      return {
        ...art,
        originalText: textToCopy
      };
    });
    setPreviewArticles(updated);
    showToast("Texto Replicado", "O texto proposto foi replicado como texto original vigente em todos os dispositivos.", "success");
  };

  const handleProcessText = () => {
    if (!formData.title.trim()) {
      showToast("Aviso", "Preencha o título da Participação Social.", "warning");
      return;
    }
    
    if (inputMode === "text") {
      if (!formData.rawText.trim()) {
        showToast("Aviso", "Cole o texto da minuta para processar.", "warning");
        return;
      }
      const parsed = parseRawTextToArticles(formData.rawText);
      setPreviewArticles(parsed);
    } else {
      if (!previewArticles || previewArticles.length === 0) {
        showToast("Aviso", "Carregue uma planilha com os artigos para processar.", "warning");
        return;
      }
      // If we are altering a norm, ensure at least one article has original text
      if (formData.tipoResolucao === "alteracao") {
        const hasOriginalText = previewArticles.some(art => art.originalText?.trim());
        if (!hasOriginalText) {
           showToast("Aviso", "Para Alteração de Norma, a planilha deve conter o Texto Original.", "warning");
           return;
        }
      } else {
        // If it is a new norm, ensure at least one article has proposed text
        const hasProposedText = previewArticles.some(art => art.proposedText?.trim());
        if (!hasProposedText) {
           showToast("Aviso", "Para Nova Norma, a planilha deve conter o Texto Proposto.", "warning");
           return;
        }
      }
    }
    
    setActiveView("create_step2");
  };

  const handleSaveTomada = async () => {
    if (formData.tipoResolucao === "alteracao") {
      const emptyOriginalArticles = (previewArticles || []).filter(
        art => !art.originalText || !art.originalText.trim()
      );
      if (emptyOriginalArticles.length > 0) {
        showToast(
          "Campo Obrigatório",
          `No modelo de Alteração de Norma Existente, é obrigatório preencher o Texto Atual Vigente da Resolução em todos os dispositivos (${emptyOriginalArticles.length} pendente(s)). Utilize o botão "Repetir Texto Proposto como Texto Original" no topo caso deseje preencher automaticamente.`,
          "warning"
        );
        return;
      }
    }

    const anexosMapped = formData.anexos.map(a => ({
      id: crypto.randomUUID(),
      name: a.name || (a.file ? a.file.name : "Documento"),
      category: a.category || "Documentos preliminares",
      url: a.file ? URL.createObjectURL(a.file) : (a.url || "")
    }));

    const autoNumero = formData.numero || getNextSequentialNumber(formData.meioParticipacao || "Consulta Pública", tomadas);

    const newTomada = {
      id: crypto.randomUUID(),
      numero: autoNumero,
      tipoResolucao: formData.tipoResolucao,
      meioParticipacao: formData.meioParticipacao || "Consulta Pública",
      title: formData.title,
      objeto: formData.objeto,
      dataInicio: formData.dataInicio || new Date().toISOString().split('T')[0],
      dataFim: formData.dataFim || new Date().toISOString().split('T')[0],
      createdAt: new Date().toISOString(),
      subjects: formData.subjects || [],
      anexos: anexosMapped,
      articles: previewArticles?.map(a => ({ ...a, tomadaId: "" })) || []
    };
    
    newTomada.articles = newTomada.articles.map((a: any) => ({ ...a, tomadaId: newTomada.id }));

    try {
      const res = await fetch('/api/reg/tomadas', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newTomada)
      });
      
      if (res.ok) {
        setFormData({
          numero: "",
          meioParticipacao: "Consulta Pública",
          title: "",
          objeto: "",
          dataInicio: "",
          dataFim: "",
          rawText: "",
          anexos: [],
    subjects: []
        });
        setPreviewArticles([]);
        setActiveView("list");
        showToast("Sucesso", "Participação Social publicada com sucesso!", "success");
        fetchTomadas();
      } else {
        showToast("Erro", "Falha ao publicar", "error");
      }
    } catch (e) {
      showToast("Erro", "Erro no servidor", "error");
    }
  };

  const handleOpenEdit = async (tomada: TomadaSubsidio, e?: React.MouseEvent, defaultTab: "geral" | "minuta" | "anexos" = "geral") => {
    if (e) e.stopPropagation();
    setEditingTomada(tomada);
    setEditModalTab(defaultTab);
    setEditFormData({
      id: tomada.id,
      numero: tomada.numero || "",
      tipoResolucao: (tomada.tipoResolucao === "alteracao" ? "alteracao" : "nova"),
      meioParticipacao: tomada.meioParticipacao || "Consulta Pública",
      title: tomada.title || "",
      objeto: tomada.objeto || "",
      subjects: tomada.subjects ? [...tomada.subjects] : [],
      dataInicio: tomada.dataInicio ? tomada.dataInicio.split("T")[0] : "",
      dataFim: tomada.dataFim ? tomada.dataFim.split("T")[0] : ""
    });
    setEditAnexos(tomada.anexos ? tomada.anexos.map(a => ({...a, category: a.category || "Documentos preliminares"})) : []);

    // Fetch articles for editing
    try {
      const res = await fetch(`/api/reg/participations/${tomada.id}/articles`);
      if (res.ok) {
        const data = await res.json();
        setEditArticles(data);
      } else {
        const local = articles.filter(a => String(a.tomadaId) === String(tomada.id));
        setEditArticles(local);
      }
    } catch (err) {
      const local = articles.filter(a => String(a.tomadaId) === String(tomada.id));
      setEditArticles(local);
    }
  };

  const handleSaveEdit = async () => {
    if (!editFormData.title.trim()) {
      showToast("Aviso", "Preencha o título da Participação Social.", "warning");
      return;
    }
    if (!editFormData.objeto.trim()) {
      showToast("Aviso", "Preencha o objeto da Participação Social.", "warning");
      return;
    }
    if (!editFormData.dataInicio || !editFormData.dataFim) {
      showToast("Aviso", "Preencha as datas de início e fim do período.", "warning");
      return;
    }

    try {
      setIsSubmittingEdit(true);
      // 1. Update basic info and attachments
      const res = await fetch(`/api/reg/participations/${editFormData.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...editFormData,
          anexos: editAnexos.map(a => ({
            id: a.id,
            name: a.name,
            category: a.category || "Documentos preliminares",
            url: a.file ? URL.createObjectURL(a.file) : a.url
          }))
        })
      });

      // 2. Update articles
      if (editArticles && editArticles.length > 0) {
        // Guarantee order reflects the current array state
        const articlesToSave = editArticles.map((art, idx) => ({
          ...art,
          order: idx + 1
        }));
        
        await fetch(`/api/reg/participations/${editFormData.id}/articles`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ articles: articlesToSave })
        });
      }

      if (res.ok) {
        showToast("Sucesso", "Participação Social, Minuta e Anexos atualizados com sucesso!", "success");
        setEditingTomada(null);
        await fetchTomadas();
        if (selectedTomada && String(selectedTomada.id) === String(editFormData.id)) {
          await fetchTomadaDetails(String(editFormData.id));
        }
      } else {
        showToast("Erro", "Falha ao atualizar o registro.", "error");
      }
    } catch (err) {
      console.error(err);
      showToast("Erro", "Erro ao conectar ao servidor.", "error");
    } finally {
      setIsSubmittingEdit(false);
    }
  };

  const handleMoveArticles = async () => {
    if (!targetTomadaIdToMove || selectedArticlesToMove.length === 0) {
      showToast("Aviso", "Selecione a participação de destino e ao menos um dispositivo.", "warning");
      return;
    }

    setIsMovingArticles(true);
    try {
      const response = await fetch('/api/reg/articles/move', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          articleIds: selectedArticlesToMove,
          targetTomadaId: targetTomadaIdToMove
        })
      });

      if (!response.ok) {
        throw new Error('Falha ao mover dispositivos');
      }

      const data = await response.json();
      if (data.success) {
        showToast("Sucesso", "Dispositivos movidos com sucesso.", "success");
        // Remove moved articles from editArticles
        setEditArticles(prev => prev.filter(a => !selectedArticlesToMove.includes(a.id as string | number)));
        setSelectedArticlesToMove([]);
        setIsMoveModalOpen(false);
        setTargetTomadaIdToMove("");
      } else {
        throw new Error(data.message || 'Falha ao mover dispositivos');
      }
    } catch (error) {
      console.error(error);
      showToast("Erro", "Erro ao tentar mover os dispositivos.", "error");
    } finally {
      setIsMovingArticles(false);
    }
  };

  const handleOpenDeleteConfirm = async (tomada: TomadaSubsidio, e: React.MouseEvent) => {
    e.stopPropagation();
    setDeletingTomada(tomada);
    setIsFetchingDeleteCounts(true);
    setDeletingCounts(null);
    try {
      const [artRes, contRes] = await Promise.all([
        fetch(`/api/reg/tomadas/${tomada.id}/articles`),
        fetch(`/api/reg/tomadas/${tomada.id}/contributions`)
      ]);
      if (artRes.ok && contRes.ok) {
        const arts = await artRes.json();
        const conts = await contRes.json();
        setDeletingCounts({
          articles: arts.length,
          contributions: conts.length
        });
      }
    } catch (e) {
      console.error(e);
      setDeletingCounts({ articles: 0, contributions: 0 });
    } finally {
      setIsFetchingDeleteCounts(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingTomada) return;
    try {
      setIsDeleting(true);
      const res = await fetch(`/api/reg/participations/${deletingTomada.id}`, { method: 'DELETE' });
      if (res.ok) {
        const deletedId = deletingTomada.id;
        setTomadas(prev => prev.filter(t => String(t.id) !== String(deletedId)));
        setArticles(prev => prev.filter(a => String(a.tomadaId) !== String(deletedId)));
        setContributions(prev => prev.filter(c => {
          const art = articles.find(a => String(a.id) === String(c.articleId));
          return art && String(art.tomadaId) !== String(deletedId);
        }));
        showToast("Sucesso", "Registro de Participação Social excluído com sucesso.", "success");
        setDeletingTomada(null);
        if (selectedTomada && String(selectedTomada.id) === String(deletedId)) {
          setSelectedTomada(null);
          setActiveView("list");
        }
        fetchTomadas();
      } else {
        showToast("Erro", "Falha ao excluir registro.", "error");
      }
    } catch (err) {
      console.error(err);
      showToast("Erro", "Erro ao conectar ao servidor.", "error");
    } finally {
      setIsDeleting(false);
    }
  };

  const handleOpenPublicView = async (tomada: TomadaSubsidio) => {
    await fetchTomadaDetails(String(tomada.id));
    setSelectedTomada(tomada);
    
    const isAberta = getStatus(tomada.dataInicio, tomada.dataFim).startsWith("Aberta");
    setPublicTab(isAberta ? "contribuir" : "ver");
    setPublicContributionsView("minhas");
    
    setActiveView("public_view");
  };

  const handleOpenDuplicate = async (tomada: TomadaSubsidio, e: React.MouseEvent) => {
    e.stopPropagation();
    setDuplicateModalTomada(tomada);
    setDuplicateMode("proposed");
    try {
      const res = await fetch(`/api/reg/participations/${tomada.id}/articles`);
      if (res.ok) {
        const data = await res.json();
        setDuplicateArticles(data);
        setDuplicateSelectedArticles(data.map((a: Article) => String(a.id)));
      } else {
        const local = articles.filter(a => String(a.tomadaId) === String(tomada.id));
        setDuplicateArticles(local);
        setDuplicateSelectedArticles(local.map((a: Article) => String(a.id)));
      }
    } catch (err) {
      const local = articles.filter(a => String(a.tomadaId) === String(tomada.id));
      setDuplicateArticles(local);
      setDuplicateSelectedArticles(local.map((a: Article) => String(a.id)));
    }
  };

    const handleConfirmDuplicate = async () => {
    if (!duplicateModalTomada) return;
    setIsDuplicating(true);
    
    const autoNumero = getNextSequentialNumber(duplicateModalTomada.meioParticipacao || "Consulta Pública", tomadas);
    
    let duplicateArticlesData = [];
    if (duplicateMode !== "none") {
      duplicateArticlesData = duplicateArticles
        .filter(a => duplicateSelectedArticles.includes(String(a.id)))
        .map(a => {
          let newProposedText = a.proposedText;
          
          if (duplicateMode === "proposed") {
             // "Minuta com Propostas Finais": o texto final vira o novo texto proposto
             newProposedText = a.finalText ? a.finalText : a.proposedText;
          } else if (duplicateMode === "final") {
             // "Minuta Original (Base)": mantém o texto proposto que já existia (foca na base)
             newProposedText = a.proposedText;
          }

          return {
            ...a,
            id: crypto.randomUUID(),
            tomadaId: "",
            proposedText: newProposedText,
            finalText: "", 
            contributions: [], 
          };
        });
    }

    const newTomada = {
      id: crypto.randomUUID(),
      numero: autoNumero,
      tipoResolucao: duplicateModalTomada.tipoResolucao,
      meioParticipacao: duplicateModalTomada.meioParticipacao,
      title: duplicateModalTomada.title + " (Cópia)",
      objeto: duplicateModalTomada.objeto,
      dataInicio: new Date().toISOString().split('T')[0],
      dataFim: new Date().toISOString().split('T')[0],
      createdAt: new Date().toISOString(),
      subjects: duplicateCopySubjects ? (duplicateModalTomada.subjects || []) : [],
      anexos: (duplicateCopyAnexos && duplicateModalTomada.anexos) ? [...duplicateModalTomada.anexos] : [],
      articles: duplicateArticlesData
    };

    newTomada.articles = newTomada.articles.map((a: any) => ({ ...a, tomadaId: newTomada.id }));
    try {
      const res = await fetch('/api/reg/tomadas', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newTomada)
      });
        
      if (res.ok) {
        setDuplicateModalTomada(null);
        showToast("Sucesso", "Participação Social duplicada com sucesso!", "success");
        fetchTomadas();
      } else {
        showToast("Erro", "Falha ao duplicar registro.", "error");
      }
    } catch (e) {
      showToast("Erro", "Erro no servidor", "error");
    } finally {
      setIsDuplicating(false);
    }
  };

  const handleAddContribution = (article: Article, initialOrigin: 'online' | 'oral' | 'documental' | 'email' = 'online') => {
    if (!effectiveUser) {
      showToast("Autenticação Necessária", "Você precisa estar conectado à sua conta para propor alterações.", "warning");
      return;
    }
    setContributingArticleId(String(article.id));
    setEditingContributionId(null);
    setContribOriginType(initialOrigin);
    if (initialOrigin === 'online') {
      setContribAuthorName(effectiveUser?.name || "");
      setContribAuthorEmail(effectiveUser?.email || "");
      setContribAuthorInstitution("");
      setContribProtocolNumber("");
    } else {
      setContribAuthorName("");
      setContribAuthorEmail("");
      setContribAuthorInstitution("");
      setContribProtocolNumber("");
    }
    const baseText = (article.proposedText !== undefined && article.proposedText !== null && article.proposedText.trim() !== "")
      ? article.proposedText
      : (article.originalText || "");
    setProposedText(baseText);
    setIsSuppressing(false);
    setJustification("");
  };

  const handleStartEditContribution = (article: Article, contrib: Contribution) => {
    if (!effectiveUser) {
      showToast("Autenticação Necessária", "Você precisa estar conectado para editar propostas.", "warning");
      return;
    }
    setContributingArticleId(String(article.id));
    setEditingContributionId(contrib.id);
    setContribOriginType((contrib.originType as any) || 'online');
    setContribAuthorName(contrib.authorName || "");
    setContribAuthorEmail(contrib.authorEmail || "");
    setContribAuthorInstitution(contrib.authorInstitution || "");
    setContribProtocolNumber(contrib.protocolNumber || "");
    setProposedText(contrib.proposedText || "");
    setIsSuppressing(!contrib.proposedText || contrib.proposedText.trim() === "");
    setJustification(contrib.justification || "");
  };

  const handleDeleteUserContribution = (contribId: string | number, articleId: string | number) => {
    setDeletingContribution({ contribId, articleId });
  };

  const handleConfirmDeleteContribution = async () => {
    if (!deletingContribution) return;
    setIsDeleting(true);
    try {
      const res = await fetch(`/api/reg/contributions/${deletingContribution.contribId}`, {
        method: "DELETE"
      });
      if (res.ok) {
        setContributions(prev => prev.filter(c => String(c.id) !== String(deletingContribution.contribId)));
        const sArtId = String(deletingContribution.articleId);
        setSessionContribArticleIds(prev => {
          const next = prev.filter(id => id !== sArtId);
          try { localStorage.setItem("sgi_session_contributions", JSON.stringify(next)); } catch {}
          return next;
        });
        
        if (contributingArticleId === sArtId) {
          setContributingArticleId(null);
          setEditingContributionId(null);
        }
        showToast("Sucesso", "Proposta de contribuição excluída com sucesso.", "info");
        setDeletingContribution(null);
        if (selectedTomada) {
          await fetchTomadaDetails(String(selectedTomada.id));
        }
      } else {
        showToast("Erro", "Falha ao excluir contribuição.", "error");
      }
    } catch (err) {
      console.error(err);
      showToast("Erro", "Erro ao conectar ao servidor.", "error");
    } finally {
      setIsDeleting(false);
      setDeletingContribution(null);
    }
  };

  const handleSaveContribution = async () => {
    if (!contributingArticleId) return;
    if (!effectiveUser) {
      showToast("Autenticação Necessária", "Você precisa estar logado para enviar uma contribuição.", "warning");
      return;
    }
    if ((!isSuppressing && !proposedText.trim()) || !justification.trim()) {
      showToast("Aviso", "Preencha a proposta de alteração (ou marque a opção de supressão) e a justificativa técnica.", "warning");
      return;
    }

    const isExternal = contribOriginType !== 'online';
    if (isExternal && !contribAuthorName.trim()) {
      showToast("Identificação Necessária", "Informe o nome do participante ou entidade manifestante.", "warning");
      return;
    }
    if (isExternal && !canRegisterOral) {
      showToast("Acesso Restrito", "Seu perfil não possui permissão para cadastrar manifestações orais ou presenciais.", "error");
      return;
    }

    const currentArtIdStr = String(contributingArticleId);
    const currentUserId = effectiveUser?.id ? Number(effectiveUser.id) : null;
    const authorSignature = (isExternal ? contribAuthorName : (effectiveUser?.name || effectiveUser?.email || "Usuário")).trim();
    const authorEmail = (isExternal ? contribAuthorEmail : (effectiveUser?.email || "")).trim();
    const authorInstitution = contribAuthorInstitution.trim();
    const protocolNumber = contribProtocolNumber.trim();
    const registeredById = currentUserId;
    const registeredByName = (effectiveUser?.name || effectiveUser?.email || "Técnico(a)").trim();

    const currentArt = articles.find(a => String(a.id) === currentArtIdStr);
    let finalProposedText = proposedText;

    if (currentArt && !isSuppressing && currentArt.contentType !== 'table' && !isTableJson(proposedText)) {
      const originalTextForArt = currentArt.originalText || "";
      const baseMatch = originalTextForArt.match(/(?:^|\n)\s*(?:Art\.|Artigo)\s*(\d+)/i);
      if (baseMatch) {
        const baseNum = baseMatch[1];
        let letterIndex = 0;
        let formatApplied = false;

        finalProposedText = proposedText.replace(/(^|\n)(\s*)(Art\.|Artigo)(\s+)(\d+)(?:\s*-\s*)?([A-Za-z])?(º|°|o|-)?/gi, (match, prefix, spaces, artWord, spaces2, num, existingLetter, suffix) => {
          if (existingLetter || num === baseNum) return match;
          formatApplied = true;
          const letter = String.fromCharCode(65 + letterIndex);
          letterIndex++;
          return `${prefix}${spaces}${artWord}${spaces2}${baseNum}${letter}${suffix || 'º'}`;
        });

        if (formatApplied) {
          showToast("Formatação Automática", "A numeração de novos artigos foi ajustada para letras maiúsculas (padrão de técnica legislativa).", "info");
        }
      }
    }

    try {
      if (editingContributionId) {
        // Edit existing contribution
        const res = await fetch(`/api/reg/contributions/${editingContributionId}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            proposedText: isSuppressing ? "" : finalProposedText,
            justification,
            authorName: authorSignature,
            authorEmail,
            authorInstitution,
            originType: contribOriginType,
            protocolNumber,
            registeredById,
            registeredByName,
            userId: currentUserId
          })
        });

        if (res.ok) {
          setContributions(prev => prev.map(c => {
            if (String(c.id) === String(editingContributionId)) {
              return {
                ...c,
                userId: currentUserId,
                proposedText: isSuppressing ? "" : finalProposedText,
                justification,
                authorName: authorSignature,
                authorEmail,
                authorInstitution,
                originType: contribOriginType,
                protocolNumber,
                registeredById,
                registeredByName,
                createdAt: new Date().toISOString()
              };
            }
            return c;
          }));

          setExpandedUserContribs(prev => ({ ...prev, [currentArtIdStr]: true }));
          showToast("Sucesso", "A proposta de alteração foi atualizada com sucesso!", "success");
          setProposedText("");
          setIsSuppressing(false);
          setJustification("");
          setContributingArticleId(null);
          setEditingContributionId(null);

          if (selectedTomada) {
            await fetchTomadaDetails(String(selectedTomada.id));
          }
        } else {
          showToast("Erro", "Falha ao atualizar contribuição.", "error");
        }
      } else {
        // Create new contribution
        const newContrib = {
          articleId: Number(contributingArticleId),
          userId: currentUserId,
          authorName: authorSignature,
          authorEmail,
          authorInstitution,
          originType: contribOriginType,
          protocolNumber,
          registeredById,
          registeredByName,
          proposedText: isSuppressing ? "" : finalProposedText,
          justification,
          createdAt: new Date().toISOString()
        };

        const res = await fetch('/api/reg/contributions', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(newContrib)
        });
        
        if (res.ok) {
          const data = await res.json();
          const createdId = data.id;

          setContributions(prev => [
            {
              id: createdId,
              articleId: Number(contributingArticleId),
              userId: currentUserId,
              authorName: authorSignature,
              authorEmail,
              authorInstitution,
              originType: contribOriginType,
              protocolNumber,
              registeredById,
              registeredByName,
              proposedText: isSuppressing ? "" : finalProposedText,
              justification,
              createdAt: newContrib.createdAt
            },
            ...prev.filter(c => {
              if (contribOriginType === 'online') {
                return !(String(c.articleId) === currentArtIdStr && String(c.userId) === String(currentUserId) && (c.originType === 'online' || !c.originType));
              }
              return true;
            })
          ]);

          // Record session contributed id
          setSessionContribArticleIds(prev => {
            const next = Array.from(new Set([...prev, currentArtIdStr]));
            try { localStorage.setItem("sgi_session_contributions", JSON.stringify(next)); } catch {}
            return next;
          });

          // Automatically expand the user contribution view on that article
          setExpandedUserContribs(prev => ({ ...prev, [currentArtIdStr]: true }));

          showToast(
            "Sucesso",
            contribOriginType === 'oral'
              ? `Manifestação oral de "${authorSignature}" registrada com sucesso!`
              : contribOriginType === 'documental'
              ? `Contribuição documental de "${authorSignature}" registrada com sucesso!`
              : "Contribuição cadastrada com sucesso!",
            "success"
          );
          setProposedText("");
          setJustification("");
          setContributingArticleId(null);
          setEditingContributionId(null);

          if (selectedTomada) {
            await fetchTomadaDetails(String(selectedTomada.id));
          }
        } else {
          showToast("Erro", "Falha ao enviar contribuição.", "error");
        }
      }
    } catch (error) {
      console.error("Error saving contribution:", error);
      showToast("Erro", "Erro ao conectar com o servidor.", "error");
    }
  };

  const handleUpdateAnalysis = async (contributionId: string | number, decision: string, complexity: string, technicalJustification: string, notes?: string) => {
    try {
      const res = await fetch(`/api/reg/contributions/${contributionId}/analysis`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ decision, complexity, technicalJustification, notes })
      });
      if (res.ok) {
        setContributions(prev => prev.map(c => String(c.id) === String(contributionId) ? { ...c, decision, complexity, technicalJustification, notes: notes !== undefined ? notes : c.notes } : c));
        showToast("Sucesso", "Análise atualizada com sucesso.", "success");
      } else {
        showToast("Erro", "Falha ao atualizar análise.", "error");
      }
    } catch (e) {
      console.error(e);
      showToast("Erro", "Erro ao conectar com o servidor.", "error");
    }
  };



  const handleConfirmDeleteArticle = async (id?: string | number, hasContributions = false, indexToRemove?: number) => {
    const target = id === undefined ? deletingArticle : { id, hasContributions, indexToRemove };
    if (!target) return;
    if (id !== undefined && !window.confirm("Deseja realmente remover este dispositivo?")) return;
    setIsDeleting(true);
    try {
      const res = await fetch(`/api/reg/articles/${target.id}`, {
        method: 'DELETE'
      });
      if (res.ok) {
        setArticles(prev => prev.filter(a => String(a.id) !== String(target.id)));
        setContributions(prev => prev.filter(c => String(c.articleId) !== String(target.id)));
        if (target.indexToRemove !== undefined) {
          setEditArticles(prev => prev.filter((_, i) => i !== target.indexToRemove));
        }
        showToast("Sucesso", "Dispositivo excluído com sucesso.", "success");
        setDeletingArticle(null);
      } else {
        showToast("Erro", "Falha ao excluir o dispositivo.", "error");
      }
    } catch (e) {
      console.error(e);
      showToast("Erro", "Erro ao conectar com o servidor.", "error");
    } finally {
      setIsDeleting(false);
    }
  };

  const handleUpdateFinalAnalysis = async (articleId: string | number, finalText: string, finalJustification: string) => {
    try {
      const res = await fetch(`/api/reg/articles/${articleId}/final-analysis`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ finalText, finalJustification })
      });
      if (res.ok) {
        setArticles(prev => prev.map(a => a.id === articleId ? { ...a, finalText, finalJustification } : a));
        showToast("Sucesso", "Análise final salva com sucesso.", "success");
      } else {
        showToast("Erro", "Falha ao salvar análise final.", "error");
      }
    } catch (e) {
      console.error(e);
      showToast("Erro", "Erro ao conectar com o servidor.", "error");
    }
  };

  const ComparativeViewer: React.FC<{
  baseText: string;
  suggestedText: string;
  contentType?: 'text' | 'table' | 'ementa' | 'considerandos';
}> = ({ baseText, suggestedText, contentType }) => {
  const [hideHighlights, setHideHighlights] = useState(false);
  const isTable = contentType === 'table' || isTableJson(baseText) || isTableJson(suggestedText);

  if (isTable) {
    return (
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-100/90 px-3.5 py-2.5 rounded-xl border border-slate-200">
          <div className="flex items-center gap-2">
            <TableIcon size={15} className="text-emerald-700 shrink-0" />
            <span className="text-xs font-black uppercase tracking-wider text-slate-800">
              Comparativo: Tabela da Minuta × Proposta de Alteração
            </span>
          </div>
          <span className="text-[10px] font-bold text-slate-500">
            Células modificadas pelo cidadão são destacadas em verde
          </span>
        </div>
        <RegulatoryTableView
          data={suggestedText || baseText}
          originalData={baseText}
        />
      </div>
    );
  }

  const diffParts = getSmartDiff(baseText || "", suggestedText || "");
  const hasAdded = diffParts.some(p => p.added);
  const hasRemoved = diffParts.some(p => p.removed);
  const isIdentical = !hasAdded && !hasRemoved;

  return (
    <div className="space-y-3">
      {/* Header com Legenda Clara */}
      <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-100/90 px-3.5 py-2.5 rounded-xl border border-slate-200">
        <div className="flex items-center gap-2">
          <Sparkles size={15} className="text-emerald-700 shrink-0" />
          <span className="text-xs font-black uppercase tracking-wider text-slate-800">
            Comparativo: Texto Proposto em Consulta (Minuta) × Texto da Contribuição Sugerida
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-4 text-xs font-bold text-slate-600">
          <span className="text-emerald-700 underline decoration-2 decoration-emerald-500/50 underline-offset-2">
            [+ Texto Inserido]
          </span>
          <span className="text-rose-500/80 line-through decoration-rose-500/80">
            [- Texto Excluído]
          </span>
        </div>
      </div>

      {/* Grade Comparativa de 2 Colunas */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Painel 1: Texto Proposto da Minuta */}
        <div className="mb-4">
          <div className="flex items-center gap-2 mb-3">
            <span className="text-xs font-black uppercase tracking-widest text-slate-500 bg-slate-200/70 px-3.5 py-2 rounded-lg">
              1. Texto Proposto em Consulta (Minuta)
            </span>
          </div>
          <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-2xs h-full">
            <div className="text-sm text-slate-700 font-medium leading-relaxed break-words">
              {baseText || <span className="text-slate-400 italic">Nenhum texto base definido.</span>}
            </div>
          </div>
        </div>

        {/* Painel 2: Contribuição Sugerida com Destaque de Inserções e Exclusões */}
        <div className="mb-4">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <div className="flex items-center gap-2">
              <span className="text-xs font-black uppercase tracking-widest text-slate-500 bg-slate-200/70 px-3.5 py-2 rounded-lg">
                2. Texto da Contribuição Sugerida (Com destaques)
              </span>
            </div>
            <button 
              type="button" 
              onClick={(e) => { e.preventDefault(); e.stopPropagation(); setHideHighlights(!hideHighlights); }} 
              className="text-[9px] font-bold uppercase tracking-wider text-slate-500 hover:text-emerald-700 bg-slate-100 hover:bg-emerald-50 px-2 py-1.5 rounded-lg transition-colors border border-slate-200 shadow-sm"
            >
              {hideHighlights ? "Mostrar Destaques" : "Ocultar Destaques"}
            </button>
          </div>
          <div className="bg-white rounded-xl border border-emerald-300 p-4 shadow-2xs ring-2 ring-emerald-500/20 h-full">
            {isIdentical ? (
              <div className="text-sm text-slate-500 italic p-3 bg-slate-50 rounded-lg border border-slate-200">
                Redação idêntica ao texto proposto da minuta (nenhuma alteração textual detectada).
              </div>
            ) : hideHighlights ? (
              <div className="text-sm text-slate-800 font-medium leading-relaxed break-words">
                {suggestedText || ""}
              </div>
            ) : (
              <div className="text-sm text-slate-800 font-medium leading-relaxed break-words">
                {diffParts.map((part, pIdx) => {
                  if (part.added) {
                    return (
                      <span
                        key={pIdx}
                        className="text-emerald-700 font-semibold underline decoration-2 decoration-emerald-500/50 underline-offset-2"
                        title="Texto inserido na sua proposta"
                      >
                        {part.value}
                      </span>
                    )
                  }
                  if (part.removed) {
                    return (
                      <span
                        key={pIdx}
                        className="text-rose-500/80 line-through decoration-rose-500/80 font-medium"
                        title="Texto excluído na sua proposta"
                      >
                        {part.value}
                      </span>
                    )
                  }
                  return <span key={pIdx}>{part.value}</span>;
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};;

  const renderArticleDiff = (original: string, proposed: string, contentType?: 'text' | 'table' | 'ementa' | 'considerandos') => {
    if (contentType === 'table' || isTableJson(original) || isTableJson(proposed)) {
      return (
        <div className="mt-4">
          <RegulatoryTableView data={proposed || original} originalData={original && original !== proposed ? original : undefined} />
        </div>
      );
    }

    const diffResult = getSmartDiff(original, proposed);

    return (
      <div className="text-sm mt-4 grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-slate-50 border border-slate-200 rounded-lg p-4">
          <strong className="text-slate-500 block mb-2 text-[10px] uppercase tracking-wider">Texto Atual (Vigente)</strong>
          <div className="text-slate-500 whitespace-pre-line">{original}</div>
        </div>
        <div className="bg-blue-50/50 border border-blue-100 rounded-lg p-4">
          <strong className="text-indigo-600 block mb-2 text-[10px] uppercase tracking-wider">Proposta da Área Técnica</strong>
          <div className="text-slate-800 font-medium whitespace-pre-line">
            {diffResult.map((part, index) => {
              if (part.removed) {
                return (
                  <span key={index} className="text-rose-600 line-through bg-rose-50/50">
                    {part.value}
                  </span>
                );
              }
              if (part.added) {
                return (
                  <span key={index} className="text-emerald-700 font-semibold underline decoration-2 decoration-emerald-500/50 underline-offset-2 break-words">
                    {part.value}
                  </span>
                );
              }
              return <span key={index}>{part.value}</span>;
            })}
          </div>
        </div>
      </div>
    );
  };

  const renderDiff = (original: string, proposed: string, contentType?: 'text' | 'table' | 'ementa' | 'considerandos') => {
    if (contentType === 'table' || isTableJson(original) || isTableJson(proposed)) {
      return (
        <div className="mt-2">
          <RegulatoryTableView data={proposed || original} originalData={original && original !== proposed ? original : undefined} />
        </div>
      );
    }

    const diffResult = getSmartDiff(original, proposed);

    return (
      <div className="text-sm bg-slate-50 border border-slate-200 rounded-lg p-3 mt-2 grid grid-cols-2 gap-4">
        <div>
          <strong className="text-rose-600 block mb-1 text-xs">Texto Original:</strong>
          <div className="text-slate-500 whitespace-pre-line">{original}</div>
        </div>
        <div>
          <strong className="text-emerald-600 block mb-1 text-xs">Texto da Contribuição:</strong>
          <div className="text-slate-800 font-medium whitespace-pre-line">
            {diffResult.map((part, index) => {
              if (part.removed) {
                return (
                  <span key={index} className="text-rose-600 line-through">
                    {part.value}
                  </span>
                );
              }
              if (part.added) {
                return (
                  <span key={index} className="text-emerald-700 font-semibold underline decoration-2 decoration-emerald-500/50 underline-offset-2 break-words">
                    {part.value}
                  </span>
                );
              }
              return <span key={index}>{part.value}</span>;
            })}
          </div>
        </div>
      </div>
    );
  };


  const renderMainContent = () => {
    if (activeView === "create_step1") {
    return (
      <div className="space-y-6">
        <div className="flex items-center gap-4 border-b border-slate-200 pb-4">
          <button onClick={() => setActiveView("list")} className="p-2 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors">
            <ArrowLeft size={18} className="text-slate-600" />
          </button>
          <h2 className="text-xl font-black text-slate-800 uppercase tracking-tighter">Nova Participação Social - Passo 1</h2>
        </div>
        
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">Tipo de Norma</label>
              <select
                className="w-full px-4 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-600 focus:border-indigo-700 transition-all font-medium text-slate-700 cursor-pointer"
                value={formData.tipoResolucao}
                onChange={e => setFormData({ ...formData, tipoResolucao: e.target.value as "nova" | "alteracao" })}
              >
                <option value="nova">Nova Norma</option>
                <option value="alteracao">Alteração de Norma Existente</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">Meio de Participação</label>
              <select
                className="w-full px-4 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-600 focus:border-indigo-700 transition-all font-medium text-slate-700 cursor-pointer"
                value={formData.meioParticipacao}
                onChange={e => {
                  const newMeio = e.target.value;
                  const newNumero = getNextSequentialNumber(newMeio, tomadas);
                  setFormData({ ...formData, meioParticipacao: newMeio, numero: newNumero });
                }}
              >
                <option value="Consulta Pública">Consulta Pública (CP)</option>
                <option value="Tomada de Subsídios">Tomada de Subsídios (TS)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1 flex items-center justify-between">
                <span className="flex items-center gap-1.5">
                  <Lock size={12} className="text-slate-400" />
                  Número
                </span>
                <span className="text-[10px] text-indigo-600 bg-indigo-50 font-bold px-2 py-0.5 rounded uppercase tracking-normal">
                  Automático
                </span>
              </label>
              <input 
                type="text" 
                readOnly
                disabled
                placeholder="Ex: CP 1/2026"
                className="w-full px-4 py-2 bg-slate-100 border border-slate-200 rounded-xl font-bold text-slate-700 cursor-not-allowed select-none transition-all shadow-inner"
                value={formData.numero || getNextSequentialNumber(formData.meioParticipacao, tomadas)}
              />
              <p className="text-[10px] text-slate-400 mt-1">
                Sequencial anual gerado automaticamente pelo banco de dados.
              </p>
            </div>
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">Título</label>
            <input 
              type="text" 
              placeholder="Ex: Revisão Tarifária"
              className="w-full px-4 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-600 focus:border-indigo-700 transition-all"
              value={formData.title}
              onChange={e => setFormData({ ...formData, title: e.target.value })}
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">Objeto</label>
            <textarea 
              rows={3}
              className="w-full px-4 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-600 focus:border-indigo-700 transition-all resize-y"
              value={formData.objeto}
              onChange={e => setFormData({ ...formData, objeto: e.target.value })}
            />
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">Data Início</label>
              <input 
                type="date" 
                className="w-full px-4 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-600 focus:border-indigo-700 transition-all text-slate-700"
                value={formData.dataInicio}
                onChange={e => setFormData({ ...formData, dataInicio: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">Data Fim</label>
              <input 
                type="date" 
                className="w-full px-4 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-600 focus:border-indigo-700 transition-all text-slate-700"
                value={formData.dataFim}
                onChange={e => setFormData({ ...formData, dataFim: e.target.value })}
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">Documentos</label>
            <input 
              type="file" 
              multiple
              className="w-full px-4 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-600 focus:border-indigo-700 transition-all text-sm text-slate-600 file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-xs file:font-bold file:bg-indigo-50 file:text-indigo-700 hover:file:bg-indigo-100"
              onChange={e => {
                if (e.target.files) {
                  const newFiles = Array.from(e.target.files as FileList).map((f: File) => ({
                    file: f,
                    name: f.name,
                    category: "Documentos preliminares" as const
                  }));
                  setFormData({ ...formData, anexos: [...formData.anexos, ...newFiles] });
                }
              }}
            />
            {formData.anexos.length > 0 && (
              <ul className="mt-3 space-y-3">
                {formData.anexos.map((anexo, i) => (
                  <li key={i} className="text-xs font-medium text-slate-700 flex flex-col gap-2 bg-slate-100 px-4 py-3 rounded-lg border border-slate-200">
                    <div className="flex items-center justify-between">
                      <span className="truncate flex items-center gap-2">
                        <FileText size={14} className="text-indigo-500"/> {anexo.file ? anexo.file.name : anexo.name}
                      </span>
                      <button 
                        onClick={() => setFormData({...formData, anexos: formData.anexos.filter((_, idx) => idx !== i)})} 
                        className="text-slate-400 hover:text-rose-500 transition-colors p-1"
                        title="Remover documento"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                    <div className="flex gap-2">
                      <input 
                        type="text" 
                        placeholder="Nome do documento" 
                        className="flex-1 px-3 py-1.5 border border-slate-200 rounded-md focus:ring-indigo-500 focus:border-indigo-500"
                        value={anexo.name}
                        onChange={(e) => {
                          const newAnexos = [...formData.anexos];
                          newAnexos[i].name = e.target.value;
                          setFormData({ ...formData, anexos: newAnexos });
                        }}
                      />
                      <select 
                        className="px-3 py-1.5 border border-slate-200 rounded-md focus:ring-indigo-500 focus:border-indigo-500"
                        value={anexo.category}
                        onChange={(e) => {
                          const newAnexos = [...formData.anexos];
                          newAnexos[i].category = e.target.value as "Documentos preliminares" | "Documentos finais";
                          setFormData({ ...formData, anexos: newAnexos });
                        }}
                      >
                        <option value="Documentos preliminares">Documentos preliminares</option>
                        <option value="Documentos finais">Documentos finais</option>
                      </select>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div className="pt-4 border-t border-slate-200">
            <label className="block text-xs font-black text-slate-800 uppercase tracking-wider mb-3">Modo de Inserção da Minuta</label>
            <div className="flex items-center gap-4 mb-6">
              <label className="flex items-center gap-2 cursor-pointer">
                <input 
                  type="radio" 
                  name="inputMode" 
                  value="text" 
                  checked={inputMode === "text"} 
                  onChange={() => setInputMode("text")} 
                  className="text-indigo-600 focus:ring-indigo-600 w-4 h-4"
                />
                <span className="text-sm font-bold text-slate-700">Texto Livre / Word / PDF</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input 
                  type="radio" 
                  name="inputMode" 
                  value="spreadsheet" 
                  checked={inputMode === "spreadsheet"} 
                  onChange={() => setInputMode("spreadsheet")} 
                  className="text-indigo-600 focus:ring-indigo-600 w-4 h-4"
                />
                <span className="text-sm font-bold text-slate-700">Planilha (Excel / CSV)</span>
              </label>
            </div>

            {inputMode === "spreadsheet" && (
              <div className="bg-indigo-50/50 p-4 rounded-xl border border-indigo-100">
                <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">Importar de Planilha (Excel/CSV)</label>
                <p className="text-xs text-slate-500 mb-3 leading-relaxed">
                  Carregue uma planilha contendo as colunas <strong className="text-indigo-700">Texto Original</strong> e <strong className="text-indigo-700">Texto Proposto</strong>. 
                  Para Nova Norma, o Texto Proposto é obrigatório. Para Alteração, o Texto Original é obrigatório.
                </p>
                <div className="flex items-center gap-3">
                  <input 
                    type="file" 
                    accept=".xlsx,.xls,.csv"
                    className="flex-1 px-4 py-2 bg-white border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-600 transition-all text-sm text-slate-600 file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-xs file:font-bold file:bg-indigo-100 file:text-indigo-800 hover:file:bg-indigo-200 cursor-pointer"
                    onChange={e => {
                      if (e.target.files && e.target.files.length > 0) {
                        handleExtractSpreadsheet(e.target.files[0]);
                      }
                    }}
                  />
                  {isExtractingSpreadsheet && (
                    <span className="text-xs text-indigo-600 font-bold animate-pulse flex items-center gap-2">
                      <div className="w-4 h-4 border-2 border-indigo-600 border-t-transparent rounded-full animate-spin"></div> Processando...
                    </span>
                  )}
                </div>
                {spreadsheetFileName && !isExtractingSpreadsheet && (
                  <p className="text-xs text-emerald-600 font-bold mt-2 flex items-center gap-1">
                    <Check size={14} /> Planilha {spreadsheetFileName} processada ({previewArticles.length} artigos extraídos).
                  </p>
                )}
              </div>
            )}

            {inputMode === "text" && (
              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">Importar de Arquivo (Word/PDF)</label>
                  <p className="text-xs text-slate-400 mb-2">Selecione um arquivo Word ou PDF para extrair os artigos automaticamente antes de carregar na minuta.</p>
                  <div className="flex items-center gap-3 mb-4">
                    <input 
                      type="file" 
                      accept=".docx,.pdf"
                      className="flex-1 px-4 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-600 focus:border-indigo-700 transition-all text-sm text-slate-600 file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-xs file:font-bold file:bg-indigo-50 file:text-indigo-700 hover:file:bg-indigo-100 cursor-pointer"
                      onChange={e => {
                        if (e.target.files && e.target.files.length > 0) {
                          handleExtractText(e.target.files[0]);
                          e.target.value = ''; // Reset input
                        }
                      }}
                    />
                    {isExtractingText && <span className="text-xs text-indigo-600 font-bold animate-pulse flex items-center gap-2"><div className="w-4 h-4 border-2 border-indigo-600 border-t-transparent rounded-full animate-spin"></div> Extraindo...</span>}
                  </div>

                  {extractedArticles.length > 0 && (
                    <div className="mb-6 p-4 bg-white border border-indigo-100 rounded-xl shadow-sm">
                      <div className="flex items-center justify-between mb-3 border-b border-indigo-50 pb-2">
                        <h4 className="text-sm font-bold text-indigo-900 flex items-center gap-2">
                          <FileText size={16} className="text-indigo-600"/> Artigos Identificados ({extractedArticles.length})
                        </h4>
                        <div className="flex items-center gap-4">
                          <label className="flex items-center gap-2 text-xs font-bold text-slate-600 cursor-pointer">
                            <input 
                              type="checkbox" 
                              className="w-4 h-4 text-indigo-600 rounded border-slate-300 focus:ring-indigo-600 cursor-pointer"
                              checked={selectedExtractedArticles.every(Boolean)}
                              onChange={e => setSelectedExtractedArticles(extractedArticles.map(() => e.target.checked))}
                            />
                            Selecionar Todos
                          </label>
                          <button 
                            onClick={handleLoadSelectedArticles}
                            disabled={!selectedExtractedArticles.some(Boolean)}
                            className="px-4 py-1.5 bg-adasa-mid text-white text-xs font-bold rounded-lg hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                          >
                            Carregar Selecionados
                          </button>
                        </div>
                      </div>
                      <div className="max-h-64 overflow-y-auto space-y-2 pr-2 custom-scrollbar">
                        {extractedArticles.map((article, i) => (
                          <label key={i} className="flex items-start gap-3 p-3 bg-slate-50 hover:bg-indigo-50/50 rounded-lg border border-slate-200 cursor-pointer transition-colors">
                            <input 
                              type="checkbox" 
                              className="mt-1 w-4 h-4 text-indigo-600 rounded border-slate-300 focus:ring-indigo-600 cursor-pointer"
                              checked={selectedExtractedArticles[i] || false}
                              onChange={e => {
                                const newSelected = [...selectedExtractedArticles];
                                newSelected[i] = e.target.checked;
                                setSelectedExtractedArticles(newSelected);
                              }}
                            />
                            <div className="text-xs text-slate-700 line-clamp-3 leading-relaxed">
                              <span className="font-bold text-slate-900 mr-2">{article.split('\n')[0]}</span>
                              {article.substring(article.indexOf('\n') + 1)}
                            </div>
                          </label>
                        ))}
                      </div>
                    </div>
                  )}

                  <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">Minuta da Resolução (Cole o texto completo)</label>
                  <p className="text-xs text-slate-400 mb-2">Cole o texto do SEI ou do Word, ou carregue do arquivo acima. O sistema identificará os artigos automaticamente.</p>
                  <textarea 
                    rows={15}
                    className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-600 focus:border-indigo-700 transition-all whitespace-pre-line"
                    placeholder="Art. 1º Esta Norma de Referência estabelece..."
                    value={formData.rawText}
                    onChange={e => setFormData({ ...formData, rawText: e.target.value })}
                  />
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="flex justify-end gap-3">
          <button onClick={() => handleProcessText()} className="px-6 py-3 bg-adasa-mid text-white text-sm font-bold rounded-xl shadow-lg hover:shadow-xl hover:-translate-y-0.5 hover:bg-indigo-700 transition-all flex items-center gap-2">
            Processar Minuta <ArrowRight size={18} />
          </button>
        </div>
      </div>
    );
  }

    if (activeView === "create_step2") {
      const isAlteracao = formData.tipoResolucao === "alteracao";
      const totalArticles = (previewArticles || []).length;
      const missingOriginalCount = (previewArticles || []).filter(a => !a.originalText || !a.originalText.trim()).length;

      return (
        <div className="space-y-6">
          <div className="flex items-center justify-between border-b border-slate-200 pb-4">
            <div className="flex items-center gap-4">
              <button onClick={() => setActiveView("create_step1")} className="p-2 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors">
                <ArrowLeft size={18} className="text-slate-600" />
              </button>
              <div>
                <h2 className="text-xl font-black text-slate-800 uppercase tracking-tighter">Revisão de Artigos - Passo 2</h2>
                <p className="text-xs text-slate-500 font-medium">Confira e ajuste os dispositivos antes de publicar a Participação Social.</p>
              </div>
            </div>


          </div>
          
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4">
            <div className={cn(
              "flex flex-col md:flex-row md:items-center justify-between gap-3 p-4 rounded-xl border",
              isAlteracao 
                ? (missingOriginalCount > 0 ? "bg-amber-50/70 border-amber-200 text-amber-900" : "bg-emerald-50/70 border-emerald-200 text-emerald-900")
                : "bg-slate-50 border-slate-200 text-slate-700"
            )}>
              <div>
                <p className="text-sm font-medium">
                  O sistema identificou <strong>{totalArticles}</strong> dispositivo(s) estrutural(is).
                </p>
                {isAlteracao && (
                  <p className="text-xs mt-1 font-semibold flex items-center gap-1.5">
                    {missingOriginalCount > 0 ? (
                      <>
                        <AlertTriangle size={14} className="text-amber-600 shrink-0" />
                        <span>
                          <strong>Alteração de Norma Existente:</strong> O preenchimento do <strong>Texto Atual Vigente da Resolução</strong> é obrigatório em todos os dispositivos ({missingOriginalCount} pendente(s)).
                        </span>
                      </>
                    ) : (
                      <>
                        <CheckCircle2 size={14} className="text-emerald-600 shrink-0" />
                        <span>Todos os textos originais vigentes foram devidamente preenchidos.</span>
                      </>
                    )}
                  </p>
                )}
              </div>


            </div>
            
            <div className="space-y-4 max-h-[60vh] overflow-y-auto pr-2 pb-4">
              <div className="flex justify-center opacity-0 hover:opacity-100 transition-opacity">
                <button type="button" onClick={() => insertPreviewArticle(-1)} className="flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-bold text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 border border-slate-200 hover:border-indigo-200 rounded-lg transition-all shadow-sm bg-white">
                  <Plus size={13} /> Inserir Dispositivo no Topo
                </button>
              </div>
              {(previewArticles || []).map((art, i) => {
                const isMissingOriginal = isAlteracao && (!art.originalText || !art.originalText.trim());
                const dInfo = getDispositivoInfo((art.proposedText !== undefined && art.proposedText !== null ? art.proposedText : art.originalText) || "", i + 1);

                return (
                  <div 
                    key={art.id} 
                    className={cn(
                      "p-4 rounded-xl relative group transition-all border",
                      dInfo.depth === 2 && "sm:ml-4 border-l-4 border-l-teal-500",
                      dInfo.depth === 3 && "sm:ml-8 border-l-4 border-l-cyan-500",
                      dInfo.depth >= 4 && "sm:ml-12 border-l-4 border-l-sky-500",
                      isMissingOriginal ? "bg-amber-50/30 border-amber-300 ring-1 ring-amber-200" : "bg-slate-50 border-slate-200"
                    )}
                  >
                    <div className="absolute -left-3 top-4 bg-adasa-mid text-white text-[10px] font-black px-2 py-0.5 rounded-full z-10 shadow-sm">
                      #{i+1}
                    </div>
                    <div className="mb-3 pl-3 pr-20 flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-black uppercase text-indigo-900 bg-white px-2.5 py-1 rounded-lg border border-indigo-100 shadow-xs flex items-center gap-1.5">
                        {dInfo.isAnnexOrDecimal ? <FolderTree size={12} className="text-teal-600" /> : <FileText size={12} className="text-indigo-600" />}
                        {dInfo.label}
                      </span>
                      {dInfo.isAnnexOrDecimal && (
                        <span className="text-[10px] font-bold bg-teal-50 text-teal-700 border border-teal-200 px-2 py-0.5 rounded-md">
                          {dInfo.sublabel}
                        </span>
                      )}
                      <button type="button" onClick={() => { setPickerModalType("create"); setPickerModalIndex(i); }} className="text-[10px] font-bold text-indigo-600 bg-indigo-50/80 hover:bg-indigo-100 border border-indigo-100 px-2 py-1 rounded-md transition-colors flex items-center gap-1 shrink-0 shadow-2xs active:scale-95">
                        <Tag size={12} /> Vincular Assunto
                      </button>
                      <div className="flex flex-wrap items-center gap-1">
                        {(art.subjectIds || []).map(sid => {
                          const s = (formData.subjects || []).find(sub => sub.id === sid);
                          return s ? (
                            <span key={sid} className="inline-flex items-center gap-1 text-[9px] font-medium bg-slate-100 border border-slate-200 text-slate-700 px-1.5 py-0.5 rounded shadow-2xs">
                              <span className="truncate max-w-[140px]" title={s.name}>{s.name}</span>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setPreviewArticles(prev => prev?.map((a, idx) => idx === i ? { ...a, subjectIds: (a.subjectIds || []).filter(id => id !== sid) } : a));
                                }}
                                className="text-slate-400 hover:text-rose-600 rounded-full transition-colors"
                                title="Desvincular assunto"
                              >
                                <X size={10} />
                              </button>
                            </span>
                          ) : null;
                        })}
                      </div>
                    </div>
                    
                    <div className="absolute top-2 right-2 flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity z-20 bg-white/90 backdrop-blur-sm rounded-lg shadow-sm border border-slate-100 p-0.5">
                      <button type="button" onClick={() => movePreviewArticle(i, -1)} disabled={i === 0} className="p-1.5 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-md disabled:opacity-30 disabled:hover:bg-transparent" title="Mover para cima">
                        <ArrowUp size={14} />
                      </button>
                      <button type="button" onClick={() => movePreviewArticle(i, 1)} disabled={i === (previewArticles?.length || 0) - 1} className="p-1.5 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-md disabled:opacity-30 disabled:hover:bg-transparent" title="Mover para baixo">
                        <ArrowDown size={14} />
                      </button>
                      <button type="button" onClick={() => removePreviewArticle(i)} className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-md" title="Excluir dispositivo">
                        <Trash2 size={14} />
                      </button>
                    </div>

                    <div className="flex items-center justify-between gap-2 mb-3 pb-2 border-b border-slate-200/60">
                      <div className="flex items-center gap-2">
                        <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                          Formato do Dispositivo:
                        </span>
                        <div className="inline-flex rounded-lg p-0.5 bg-slate-200/70 border border-slate-300/60">
                          <button
                            type="button"
                            onClick={() => {
                              const newArts = [...(previewArticles || [])];
                              newArts[i].contentType = 'text';
                              setPreviewArticles(newArts);
                            }}
                            className={cn(
                              "px-2.5 py-1 text-[11px] font-bold rounded-md transition-all flex items-center gap-1.5",
                              art.contentType !== 'table'
                                ? "bg-white text-indigo-700 shadow-xs"
                                : "text-slate-600 hover:text-slate-900"
                            )}
                          >
                            <FileText size={12} /> Texto Normativo
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              const newArts = [...(previewArticles || [])];
                              newArts[i].contentType = 'table';
                              if (!isTableJson((art.proposedText !== undefined && art.proposedText !== null ? art.proposedText : art.originalText))) {
                                const parsedT = parseTableData((art.proposedText !== undefined && art.proposedText !== null ? art.proposedText : art.originalText) || "Item\tDescrição\tValor\n1\tTarifa Base\t100,00");
                                newArts[i].proposedText = serializeTableData(parsedT);
                              }
                              setPreviewArticles(newArts);
                            }}
                            className={cn(
                              "px-2.5 py-1 text-[11px] font-bold rounded-md transition-all flex items-center gap-1.5",
                              art.contentType === 'table'
                                ? "bg-adasa-mid text-white shadow-xs"
                                : "text-slate-600 hover:text-slate-900"
                            )}
                          >
                            <TableIcon size={12} /> Tabela
                          </button>
                        </div>
                      </div>
                    </div>

                    {art.contentType === 'table' ? (
                      <div className="space-y-4">
                        {isAlteracao && (
                          <div className="space-y-1.5">
                            <label className="block text-[10px] font-bold text-slate-600 uppercase tracking-wider">
                              Tabela Atual Vigente da Resolução <span className="text-rose-500 font-black">*</span>
                            </label>
                            <RegulatoryTableEditor
                              initialData={parseTableData(art.originalText || "")}
                              onChange={(table) => {
                                const newArts = [...(previewArticles || [])];
                                newArts[i].originalText = serializeTableData(table);
                                setPreviewArticles(newArts);
                              }}
                            />
                          </div>
                        )}
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between mb-1">
                            <label className="block text-[10px] font-bold text-indigo-600 uppercase tracking-wider">
                              Tabela Proposta (Área Técnica)
                            </label>
                            {isAlteracao && (
                              <button
                                type="button"
                                onClick={() => {
                                  const newArts = [...(previewArticles || [])];
                                  newArts[i].proposedText = art.originalText || "";
                                  setPreviewArticles(newArts);
                                }}
                                className="text-[10px] text-indigo-600 hover:text-indigo-800 font-bold flex items-center gap-1 hover:underline cursor-pointer bg-indigo-50 px-2 py-0.5 rounded-md border border-indigo-200"
                                title="Copiar estrutura e dados da tabela atual vigente para a tabela proposta"
                              >
                                <Copy size={11} /> Copiar Tabela Atual para Tabela Proposta
                              </button>
                            )}
                          </div>
                          <RegulatoryTableEditor
                            initialData={parseTableData((art.proposedText !== undefined && art.proposedText !== null ? art.proposedText : art.originalText) || "")}
                            originalData={isAlteracao && art.originalText ? parseTableData(art.originalText) : undefined}
                            onChange={(table) => {
                              const newArts = [...(previewArticles || [])];
                              newArts[i].proposedText = serializeTableData(table);
                              setPreviewArticles(newArts);
                            }}
                          />
                        </div>
                      </div>
                    ) : (
                      <div className={cn("grid gap-4", isAlteracao ? "grid-cols-1 md:grid-cols-2" : "grid-cols-1")}>
                        {isAlteracao && (
                          <div>
                            <div className="flex items-center justify-between mb-1">
                              <label className="block text-[10px] font-bold text-slate-600 uppercase tracking-wider">
                                Texto Atual Vigente da Resolução <span className="text-rose-500 font-black">*</span>
                              </label>
                              <button
                                type="button"
                                onClick={() => {
                                  const newArts = [...(previewArticles || [])];
                                  const textToCopy = (art.proposedText !== undefined && art.proposedText !== null && art.proposedText !== "")
                                    ? art.proposedText
                                    : (art.originalText || "");
                                  newArts[i].originalText = textToCopy;
                                  setPreviewArticles(newArts);
                                }}
                                className="text-[10px] text-indigo-600 hover:text-indigo-800 font-bold flex items-center gap-1 hover:underline"
                                title="Copiar texto proposto deste dispositivo para o texto original vigente"
                              >
                                <Copy size={11} /> Repetir proposto
                              </button>
                            </div>
                            <textarea 
                              className={cn(
                                "w-full bg-white border rounded-lg p-3 resize-y text-sm font-medium whitespace-pre-line transition-all outline-none",
                                isMissingOriginal 
                                  ? "border-amber-400 focus:ring-2 focus:ring-amber-300 text-slate-700 bg-amber-50/20" 
                                  : "border-slate-200 focus:ring-2 focus:ring-slate-400 text-slate-600"
                              )}
                              value={art.originalText || ""}
                              onChange={e => {
                                const newArts = [...(previewArticles || [])];
                                newArts[i].originalText = e.target.value;
                                setPreviewArticles(newArts);
                              }}
                              rows={Math.max(12, ((art.proposedText !== undefined && art.proposedText !== null ? art.proposedText : art.originalText) || "").split('\n').length)}
                              placeholder="Insira o texto atual vigente deste dispositivo (obrigatório)..."
                            />
                            {isMissingOriginal && (
                              <p className="text-[10px] text-amber-700 font-bold mt-1">
                                * Campo obrigatório para alteração de norma.
                              </p>
                            )}
                          </div>
                        )}
                        <div>
                          <label className="block text-[10px] font-bold text-indigo-600 uppercase tracking-wider mb-1">Texto Proposto (Área Técnica)</label>
                          <textarea 
                            className="w-full bg-white border border-indigo-200 rounded-lg p-3 resize-y focus:ring-2 focus:ring-indigo-600 text-sm font-medium text-slate-800 whitespace-pre-line outline-none"
                            value={art.proposedText !== undefined && art.proposedText !== null ? art.proposedText : (art.originalText || "")}
                            onChange={e => {
                              const newArts = [...(previewArticles || [])];
                              newArts[i].proposedText = e.target.value;
                              setPreviewArticles(newArts);
                            }}
                            rows={Math.max(12, ((art.proposedText !== undefined && art.proposedText !== null ? art.proposedText : art.originalText) || "").split('\n').length)}
                          />
                        </div>
                      </div>
                    )}

                    <div className="mt-4 pt-4 border-t border-slate-200/60 flex justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                      <button type="button" onClick={() => insertPreviewArticle(i)} className="flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-bold text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 border border-slate-200 hover:border-indigo-200 rounded-lg transition-all shadow-sm bg-white">
                        <Plus size={13} /> Inserir Dispositivo Aqui
                      </button>
                    </div>

                  </div>
                );
              })}
            </div>
          </div>
  
          <div className="flex justify-between items-center gap-3">

            <button onClick={handleSaveTomada} className="ml-auto px-6 py-3 bg-adasa-mid text-white text-sm font-bold rounded-xl shadow-lg shadow-adasa-dark/20 hover:shadow-xl hover:-translate-y-0.5 hover:bg-indigo-700 transition-all flex items-center gap-2">
              Confirmar e Publicar <Check size={18} />
            </button>
          </div>
        </div>
      );
    }

  if (["public_view", "public_contribute", "public_contributions", "technical_analysis"].includes(activeView) && selectedTomada) {
    const currentArticles = articles.filter(a => String(a.tomadaId) === String(selectedTomada.id)).sort((a,b) => a.order - b.order);
    const tomadaStatus = getStatus(selectedTomada.dataInicio, selectedTomada.dataFim);
    const isTomadaAberta = tomadaStatus.startsWith("Aberta");
    
    // Calculate stats
    const tomadaContributions = contributions.filter(c => currentArticles.some(a => String(a.id) === String(c.articleId)));
    const uniqueParticipants = new Set(tomadaContributions.map(c => c.authorName)).size;
    const userContributedCount = currentArticles.filter(a => isUserContributedArticle(a.id)).length;

    const filteredContributeArticles = currentArticles.filter(art => {
      if (contributeArticleFilter === "com_contribuicao") return isUserContributedArticle(art.id);
      if (contributeArticleFilter === "sem_contribuicao") return !isUserContributedArticle(art.id);
      return true;
    });

    const handleExportConsolidadoExcel = () => {
      try {
        // Sheet 1: Quadro Consolidado
        const consolidadoRows = currentArticles.map((art, idx) => {
          const isOriginalTable = art.contentType === 'table' || isTableJson(art.originalText);
          const isPropostaTable = art.contentType === 'table' || isTableJson((art.proposedText !== undefined && art.proposedText !== null ? art.proposedText : art.originalText));
          const isTableFinal = art.contentType === 'table' || isTableJson(art.finalText);
          const cArt = tomadaContributions.filter(c => String(c.articleId) === String(art.id));
          const a = cArt.filter(c => c.decision === "Acatada" || c.decision === "Acatada Parcialmente" || c.decision === "Parcialmente Acatada").length;
          const na = cArt.filter(c => c.decision === "Não Acatada" || c.decision === "Prejudicada" || c.decision === "Retida para Estudos Adicionais" || c.decision === "Devolvida para Justificativas Adicionais").length;
          const pend = cArt.filter(c => !c.decision || c.decision === "Pendente" || c.decision === "Pendente Análise da Equipe").length;
          const origText = (art.proposedText !== undefined && art.proposedText !== null ? art.proposedText : art.originalText) || "";
          const fText = art.finalText || origText;
          const isAlterada = fText.trim() !== origText.trim();

          const row: any = {
            "Nº Dispositivo": idx + 1,
          };
          if (selectedTomada.tipoResolucao === "alteracao") {
            row["Texto Atual (Vigente)"] = formatContentForExport(art.originalText, false, isOriginalTable) || "Sem texto original cadastrado";
          }
          row["Texto Proposto em Consulta (Minuta)"] = formatContentForExport(origText, false, isPropostaTable);
          row["Texto Final do Dispositivo"] = formatContentForExport(fText, false, isTableFinal);
          row["Status da Redação"] = isAlterada ? "Alterada pós-contribuições" : "Inalterada (Texto Original Mantido)";
          row["Justificativa Técnica Final"] = art.finalJustification || "Sem justificativa final cadastrada";
          row["Total de Contribuições"] = cArt.length;
          row["Acatadas / Parciais"] = a;
          row["Não Acatadas / Outras"] = na;
          row["Aguardando Parecer"] = pend;
          
          return row;
        });

        // Sheet 2: Detalhamento de Contribuições
        const contribuicoesRows: any[] = [];
        currentArticles.forEach((art, idx) => {
          const isOriginalTable = art.contentType === 'table' || isTableJson(art.originalText);
          const isPropostaTable = art.contentType === 'table' || isTableJson((art.proposedText !== undefined && art.proposedText !== null ? art.proposedText : art.originalText));
          const origText = (art.proposedText !== undefined && art.proposedText !== null ? art.proposedText : art.originalText) || "";
          const cArt = tomadaContributions.filter(c => String(c.articleId) === String(art.id));
          cArt.forEach(c => {
            const isTableContrib = art.contentType === 'table' || isTableJson(c.proposedText) || isTableJson(origText);
            const isSuppressingContrib = c.isSuppressing || !c.proposedText?.trim();
            const row: any = {
              "Nº Dispositivo": idx + 1,
            };
            if (selectedTomada.tipoResolucao === "alteracao") {
              row["Texto Atual (Vigente)"] = formatContentForExport(art.originalText, false, isOriginalTable) || "Sem texto original cadastrado";
            }
            row["Texto Proposto em Consulta (Minuta)"] = formatContentForExport((art.proposedText !== undefined && art.proposedText !== null ? art.proposedText : art.originalText) || "", false, isPropostaTable);
            row["Participante"] = c.authorName;
            row["E-mail do Participante"] = c.authorEmail || "";
            row["Data da Contribuição"] = formatDateBr(c.createdAt);
            row["Texto Proposto pelo Participante"] = formatContentForExport(c.proposedText, isSuppressingContrib, isTableContrib);
            row["Justificativa do Participante"] = c.justification;
            row["Parecer Técnico"] = c.decision || "Aguardando Análise";
            row["Complexidade"] = c.complexity || "";
            row["Justificativa Técnica"] = c.technicalJustification || "";
            contribuicoesRows.push(row);
          });
        });

        const wb = XLSX.utils.book_new();

        const wsConsolidado = XLSX.utils.json_to_sheet(consolidadoRows);
        wsConsolidado["!cols"] = [
          { wch: 15 },
          { wch: 45 },
          { wch: 45 },
          { wch: 30 },
          { wch: 40 },
          { wch: 20 },
          { wch: 20 },
          { wch: 20 },
          { wch: 20 },
        ];
        XLSX.utils.book_append_sheet(wb, wsConsolidado, "Quadro Consolidado");

        if (contribuicoesRows.length > 0) {
          const wsContrib = XLSX.utils.json_to_sheet(contribuicoesRows);
          wsContrib["!cols"] = [
            { wch: 15 },
            { wch: 35 },
            { wch: 25 },
            { wch: 25 },
            { wch: 18 },
            { wch: 35 },
            { wch: 35 },
            { wch: 20 },
            { wch: 15 },
            { wch: 35 },
          ];
          XLSX.utils.book_append_sheet(wb, wsContrib, "Contribuições Recebidas");
        }

        const safeNumero = (selectedTomada.numero || "participacao_social").replace(/[^a-zA-Z0-9_-]/g, "_");
        const filename = `Quadro_Consolidado_Redacao_Final_${safeNumero}.xlsx`;

        XLSX.writeFile(wb, filename);
        showToast("Exportação Concluída", "O arquivo Excel do Quadro Consolidado foi gerado com sucesso!", "success");
      } catch (error: any) {
        console.error("Erro ao exportar Excel:", error);
        showToast("Erro na Exportação", "Não foi possível gerar o arquivo Excel.", "error");
      }
    };

    
  const renderDiffForPdf = (oldText: string, newText: string, isTableContext: boolean) => {
    if (isTableContext || isTableJson(oldText) || isTableJson(newText)) {
      return formatContentForPdf(newText, false, true, oldText);
    }
    const diffParts = getSmartDiff(oldText || "", newText || "");
    const escapeHtml = (unsafe: string) => {
      return (unsafe || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#039;");
    };
    return `<div style="white-space: pre-wrap; font-family: inherit; font-size: 11px; line-height: 1.4;">` +
      diffParts.map(part => {
        if (part.added) return `<span style="color: #047857; font-weight: 600; text-decoration: underline; text-decoration-color: rgba(16, 185, 129, 0.5); text-decoration-thickness: 2px;">${escapeHtml(part.value)}</span>`;
        if (part.removed) return `<span style="color: rgba(244, 63, 94, 0.8); font-weight: 500; text-decoration: line-through; text-decoration-color: rgba(244, 63, 94, 0.8);">${escapeHtml(part.value)}</span>`;
        return escapeHtml(part.value);
      }).join('') +
    `</div>`;
  };

  const handleExportConsolidadoPDF = () => {
      try {
        const printWindow = window.open('', '_blank');
        if (!printWindow) {
          showToast("Erro", "O bloqueador de pop-ups impediu a geração do PDF.", "error");
          return;
        }

        const safeNumero = (selectedTomada.numero || "participacao").replace(/[^a-zA-Z0-9_-]/g, "_");
        const title = `Quadro Consolidado da Redação Final - ${selectedTomada.numero || "N/A"}`;
        
        const escapeHtml = (unsafe: string) => {
          return (unsafe || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#039;");
        };

        let html = `
          <!DOCTYPE html>
          <html>
          <head>
            <title>${title}</title>
            <style>
              body { font-family: sans-serif; font-size: 11px; margin: 20px; color: #333; }
              h1 { font-size: 16px; text-align: center; margin-bottom: 20px; text-transform: uppercase; color: #111; }
              table { width: 100%; border-collapse: collapse; margin-bottom: 20px; page-break-inside: auto; }
              tr { page-break-inside: avoid; page-break-after: auto; }
              th, td { border: 1px solid #ccc; padding: 8px; text-align: left; vertical-align: top; }
              th { background-color: #f8fafc; font-weight: bold; color: #475569; text-transform: uppercase; font-size: 10px; }
              .text-red { color: #e11d48; }
              .text-green { color: #059669; }
              pre { white-space: pre-wrap; font-family: inherit; margin: 0; font-size: 11px; }
              @media print {
                @page { margin: 1.5cm; size: landscape; }
                body { margin: 0; }
              }
            </style>
          </head>
          <body>
            <h1>${title}</h1>
            <table>
              <thead>
                <tr>
                  <th style="width: 40px;">Nº</th>
                  ${selectedTomada.tipoResolucao === "alteracao" ? '<th style="width: 20%;">Texto Atual (Vigente)</th>' : ''}
                  <th style="width: 25%;">Texto Proposto em Consulta (Minuta)</th>
                  <th style="width: 25%;">Texto Final do Dispositivo</th>
                  <th style="width: 20%;">Justificativa Técnica</th>
                  <th style="width: 120px;">Contribuições</th>
                </tr>
              </thead>
              <tbody>
        `;

        currentArticles.forEach((art, idx) => {
          const isOriginalTable = art.contentType === 'table' || isTableJson(art.originalText);
          const isPropostaTable = art.contentType === 'table' || isTableJson((art.proposedText !== undefined && art.proposedText !== null ? art.proposedText : art.originalText));
          const isTableFinal = art.contentType === 'table' || isTableJson(art.finalText);
          const origText = (art.proposedText !== undefined && art.proposedText !== null ? art.proposedText : art.originalText) || "";
          const fText = art.finalText || origText;

          const cArt = tomadaContributions.filter(c => String(c.articleId) === String(art.id));
          const a = cArt.filter(c => c.decision === "Acatada" || c.decision === "Acatada Parcialmente").length;
          const na = cArt.filter(c => c.decision === "Não Acatada" || c.decision === "Prejudicada" || c.decision === "Retida para Estudos Adicionais").length;
          const pend = cArt.filter(c => !c.decision).length;
          
          const origTextHtml = selectedTomada.tipoResolucao === "alteracao" ? renderDiffForPdf(art.originalText || "", origText, isPropostaTable) : formatContentForPdf(origText, false, isPropostaTable);
          const origTextVigenteHtml = formatContentForPdf(art.originalText || "Sem texto original cadastrado", false, isOriginalTable);
          const fTextHtml = renderDiffForPdf(origText, fText, isTableFinal);
          const fJust = escapeHtml(art.finalJustification || "-");
          
          html += `
            <tr>
              <td>${idx + 1}</td>
              ${selectedTomada.tipoResolucao === "alteracao" ? `<td>${origTextVigenteHtml}</td>` : ''}
              <td>${origTextHtml}</td>
              <td>${fTextHtml}</td>
              <td><pre>${fJust}</pre></td>
              <td>
                Total: <b>${cArt.length}</b><br>
                <span class="text-green">Acatadas/Parc: ${a}</span><br>
                <span class="text-red">Não Acat/Outras: ${na}</span><br>
                Pendentes: ${pend}
              </td>
            </tr>
          `;
        });

        html += `
              </tbody>
            </table>
          </body>
          </html>
        `;

        printWindow.document.write(html);
        printWindow.document.close();
        
        // Timeout para garantir que o CSS seja renderizado antes de chamar print()
        setTimeout(() => {
          printWindow.print();
        }, 500);

      } catch (error: any) {
        console.error("Erro ao gerar PDF:", error);
        showToast("Erro na Exportação", "Não foi possível gerar o arquivo PDF.", "error");
      }
    };

    return (
      <div className="space-y-6">
        <div className="flex items-center gap-4 border-b border-slate-200 pb-4">
          <button onClick={() => { setActiveView("list"); setSelectedTomada(null); }} className="p-2 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors">
            <ArrowLeft size={18} className="text-slate-600" />
          </button>
          <div>
            <h2 className="text-xl font-black text-slate-800 uppercase tracking-tighter">{selectedTomada.title}</h2>
            <p className="text-xs font-medium text-slate-500">{selectedTomada.meioParticipacao || "Participação Social"} Pública</p>
          </div>
        </div>
        
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 w-full space-y-5">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div>
              <span className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Número</span>
              <span className="text-sm font-bold text-slate-800">{selectedTomada.numero}</span>
            </div>
            <div>
              <span className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Meio de Participação</span>
              <span className="inline-block px-2.5 py-1 rounded-lg text-xs font-bold bg-indigo-50 text-indigo-700 border border-indigo-100/80">
                {selectedTomada.meioParticipacao || "Tomada de Subsídios"}
              </span>
            </div>
            <div>
              <span className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Período</span>
              <span className="text-sm font-bold text-slate-800">{formatDateBr(selectedTomada.dataInicio)} até {formatDateBr(selectedTomada.dataFim)}</span>
            </div>
            <div>
              <span className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Status</span>
              <span className={cn(
                  "inline-block px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-widest mt-0.5",
                  getStatus(selectedTomada.dataInicio, selectedTomada.dataFim).startsWith("Aberta") ? "bg-emerald-100 text-emerald-700" : "bg-slate-100 text-slate-600"
                )}>
                {getStatus(selectedTomada.dataInicio, selectedTomada.dataFim)}
              </span>
            </div>
          </div>
          
          <div>
            <span className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Objeto</span>
            <p className="text-sm font-medium text-slate-700 whitespace-pre-line">{selectedTomada.objeto}</p>
          </div>

          {selectedTomada.anexos && selectedTomada.anexos.length > 0 && (
            <div className="pt-2 border-t border-slate-100 space-y-4">
              {["Documentos preliminares", "Documentos finais"].map(cat => {
                const catAnexos = selectedTomada.anexos!.filter((a: any) => (a.category || "Documentos preliminares") === cat);
                if (catAnexos.length === 0) return null;
                return (
                  <div key={cat}>
                    <span className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-3">{cat}</span>
                    <div className="flex flex-wrap gap-2">
                      {catAnexos.map((anexo: any) => (
                        <a key={anexo.id} href={anexo.url} download={anexo.name} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 px-3 py-2 bg-indigo-50 text-indigo-700 border border-indigo-100 rounded-lg hover:bg-indigo-100 hover:border-indigo-200 transition-colors text-xs font-bold shadow-sm">
                          <FileText size={14} /> {anexo.name}
                        </a>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {selectedTomada.resolutions && selectedTomada.resolutions.length > 0 && (
            <div className="pt-4 mt-2 border-t border-slate-100">
              <span className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-3">Resoluções Relacionadas</span>
              <div className="flex flex-wrap gap-2">
                {selectedTomada.resolutions.map((res: any) => (
                  <button 
                    key={res.id} 
                    onClick={() => setSelectedResolutionForModal(res)}
                    className="inline-flex items-center gap-2 px-3 py-2 bg-slate-50 text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-100 transition-colors text-xs font-bold shadow-sm"
                  >
                    <Book size={14} className="text-indigo-600" />
                    {res.especie} {res.numero}/{res.ano}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {activeView === "public_view" && (
          <div className="w-full space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="bg-white rounded-2xl border border-slate-200 p-6 flex items-center gap-4 shadow-sm">
                <div className="w-12 h-12 rounded-full bg-indigo-100 flex items-center justify-center text-indigo-600">
                  <MessageSquare size={24} />
                </div>
                <div>
                  <h4 className="text-[10px] font-black uppercase text-slate-400 tracking-wider">Contribuições Recebidas</h4>
                  <p className="text-2xl font-bold text-slate-800">{tomadaContributions.length}</p>
                </div>
              </div>
              <div className="bg-white rounded-2xl border border-slate-200 p-6 flex items-center gap-4 shadow-sm">
                <div className="w-12 h-12 rounded-full bg-emerald-100 flex items-center justify-center text-emerald-600">
                  <Users size={24} />
                </div>
                <div>
                  <h4 className="text-[10px] font-black uppercase text-slate-400 tracking-wider">Participantes</h4>
                  <p className="text-2xl font-bold text-slate-800">{uniqueParticipants}</p>
                </div>
              </div>
            </div>

            {userContributedCount > 0 && (
              <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-4 flex items-center gap-3 shadow-xs">
                <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                <p className="text-xs text-emerald-800 font-medium">
                  Você já registrou contribuições em <strong className="font-bold text-emerald-950">{userContributedCount}</strong> {userContributedCount === 1 ? 'dispositivo' : 'dispositivos'} desta minuta.
                </p>
              </div>
            )}
            
            <div className="flex gap-4 mb-2 p-1.5 bg-slate-100 rounded-2xl w-fit border border-slate-200/60 shadow-inner overflow-x-auto">
              <button
                onClick={() => isTomadaAberta && setPublicTab("contribuir")}
                disabled={!isTomadaAberta}
                className={cn(
                  "px-6 py-3 text-xs sm:text-sm font-black uppercase tracking-wider transition-all flex items-center gap-2 rounded-xl outline-none whitespace-nowrap",
                  publicTab === "contribuir" 
                    ? "bg-white text-indigo-700 shadow-sm border border-slate-200/60" 
                    : "text-slate-500 hover:text-slate-700 hover:bg-slate-200/50",
                  !isTomadaAberta && "opacity-50 cursor-not-allowed text-slate-400 hover:bg-transparent hover:text-slate-500"
                )}
              >
                <Edit3 size={18} /> {userContributedCount > 0 ? "GERENCIAR CONTRIBUIÇÕES" : "CONTRIBUIR"}
                {!isTomadaAberta && <Lock size={14} className="ml-1" />}
              </button>
              <button
                onClick={() => {
                  setPublicTab("ver");
                  setPublicContributionsView("minhas");
                }}
                className={cn(
                  "px-6 py-3 text-xs sm:text-sm font-black uppercase tracking-wider transition-all flex items-center gap-2 rounded-xl outline-none whitespace-nowrap",
                  publicTab === "ver" 
                    ? "bg-white text-indigo-700 shadow-sm border border-slate-200/60" 
                    : "text-slate-500 hover:text-slate-700 hover:bg-slate-200/50"
                )}
              >
                <FileText size={18} /> TABELA DE CONTRIBUIÇÕES
              </button>
            </div>
          </div>
        )}

        {activeView === "public_view" && publicTab === "contribuir" && (
          <div className="space-y-6 w-full">

            {/* Painel de Destaque e Filtro dos Dispositivos Contribuídos */}
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-black uppercase tracking-wider text-slate-500">Minhas Contribuições</span>
                    {userContributedCount > 0 ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black bg-emerald-100 text-emerald-800 uppercase tracking-wider border border-emerald-200">
                        <CheckCircle2 size={12} className="text-emerald-600" /> {userContributedCount} {userContributedCount === 1 ? 'dispositivo com proposta' : 'dispositivos com proposta'}
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-600">
                        Nenhuma proposta enviada ainda
                      </span>
                    )}
                  </div>
                  <p className="text-sm text-slate-600 font-medium mt-1">
                    Você enviou contribuições em <strong className="text-emerald-700 font-bold">{userContributedCount}</strong> de <strong className="text-slate-900 font-bold">{currentArticles.length}</strong> dispositivos da minuta.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 bg-slate-100 p-1.5 rounded-xl shrink-0">
                  <button
                    onClick={() => setContributeArticleFilter("todos")}
                    className={cn(
                      "px-3 py-1.5 rounded-lg text-xs font-bold transition-all",
                      contributeArticleFilter === "todos"
                        ? "bg-white text-slate-900 shadow-sm"
                        : "text-slate-600 hover:text-slate-900"
                    )}
                  >
                    Todos ({currentArticles.length})
                  </button>
                  <button
                    onClick={() => setContributeArticleFilter("com_contribuicao")}
                    className={cn(
                      "px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5",
                      contributeArticleFilter === "com_contribuicao"
                        ? "bg-emerald-600 text-white shadow-sm"
                        : "text-emerald-700 hover:bg-emerald-50"
                    )}
                  >
                    <CheckCircle2 size={13} />
                    Com Minhas Propostas ({userContributedCount})
                  </button>
                  <button
                    onClick={() => setContributeArticleFilter("sem_contribuicao")}
                    className={cn(
                      "px-3 py-1.5 rounded-lg text-xs font-bold transition-all",
                      contributeArticleFilter === "sem_contribuicao"
                        ? "bg-white text-slate-900 shadow-sm"
                        : "text-slate-600 hover:text-slate-900"
                    )}
                  >
                    Pendentes ({currentArticles.length - userContributedCount})
                  </button>
                </div>
              </div>
            </div>

            {filteredContributeArticles.map((art, artIdx) => {
              const isContributing = String(contributingArticleId) === String(art.id);
              const userArticleContribs = getUserContributionsForArticle(art.id);
              const hasUserContributed = userArticleContribs.length > 0;
              const isExpanded = !!expandedUserContribs[String(art.id)];
              const actualArtIdx = currentArticles.findIndex(a => String(a.id) === String(art.id));
              const displayIdx = actualArtIdx >= 0 ? actualArtIdx + 1 : artIdx + 1;
              const dispInfo = getDispositivoInfo((art.proposedText !== undefined && art.proposedText !== null ? art.proposedText : art.originalText) || "", displayIdx);

              return (
                <div 
                  key={art.id} 
                  className={cn(
                    "rounded-2xl border shadow-sm overflow-hidden transition-all",
                    dispInfo.depth === 2 && "sm:ml-4 border-l-4 border-l-teal-500",
                    dispInfo.depth === 3 && "sm:ml-8 border-l-4 border-l-cyan-500",
                    dispInfo.depth >= 4 && "sm:ml-12 border-l-4 border-l-sky-500",
                    hasUserContributed 
                      ? "bg-emerald-50/20 border-emerald-300 ring-2 ring-emerald-500/20" 
                      : "bg-white border-slate-200"
                  )}
                >
                  <div className="p-6">
                    {/* Box / Barra Horizontal Azul com Dispositivo, Identificação Hierárquica e Assuntos */}
                    <div className="bg-adasa-dark text-white px-4 py-3 rounded-xl shadow-xs flex flex-wrap items-center justify-between gap-2 border border-white/10 mb-4 w-full">
                      <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm font-black">
                        <div className="flex items-center gap-1.5 bg-white/15 border border-white/25 px-2.5 py-1 rounded-lg shadow-2xs">
                          {dispInfo.isAnnexOrDecimal ? (
                            <FolderTree size={14} className="text-teal-300" />
                          ) : (
                            <FileText size={14} className="text-blue-300" />
                          )}
                          <span className="tracking-wide uppercase text-white font-black">
                            {art.contentType === 'table' ? `TABELA #${displayIdx}` : art.contentType === 'ementa' ? 'Ementa' : art.contentType === 'considerandos' ? 'Considerandos' : dispInfo.label}
                          </span>
                        </div>

                        {dispInfo.isAnnexOrDecimal && (
                          <span className={cn(
                            "text-[11px] font-bold px-2.5 py-0.5 rounded-md border shadow-2xs",
                            dispInfo.depth > 1 ? "bg-teal-500/30 text-teal-200 border-teal-400/40" : "bg-purple-500/30 text-purple-200 border-purple-400/40"
                          )}>
                            {dispInfo.sublabel}
                          </span>
                        )}

                        {art.subjectIds && art.subjectIds.length > 0 && selectedTomada?.subjects && (
                          <>
                            <span className="text-white/40 font-bold">•</span>
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="uppercase text-white font-black text-xs">ASSUNTO:</span>
                              {art.subjectIds.map(sid => {
                                const s = selectedTomada.subjects?.find(sub => sub.id === sid);
                                return s ? (
                                  <span key={sid} className="text-xs font-semibold bg-white/15 border border-white/20 text-white px-2.5 py-0.5 rounded-md flex items-center gap-1 shadow-2xs backdrop-blur-xs">
                                    <Tag size={11} className="text-white/80" />
                                    {s.name}
                                  </span>
                                ) : null;
                              })}
                            </div>
                          </>
                        )}
                      </div>

                      <div className="flex items-center gap-2">
                        {hasUserContributed && (
                          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-black bg-emerald-500/25 text-emerald-200 border border-emerald-400/30 shadow-2xs">
                            <CheckCircle2 size={13} className="text-emerald-300" />
                            Contribuição Cadastrada
                          </span>
                        )}

                        {hasUserContributed && (
                          <button
                            onClick={() => toggleExpandUserContrib(art.id)}
                            className="text-xs font-bold text-white hover:text-white bg-white/15 hover:bg-white/25 px-3 py-1.5 rounded-lg transition-colors flex items-center gap-1.5 border border-white/20 shadow-2xs"
                          >
                            {isExpanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                            {isExpanded ? "Ocultar comparativo" : "Ver comparativo da proposta"}
                          </button>
                        )}
                      </div>
                    </div>

                    {selectedTomada.tipoResolucao === "alteracao" && art.originalText && (
                      <div className="mb-4">
                        <div className="flex items-center gap-2 mb-3">
                          <span className="text-xs font-black uppercase tracking-widest text-slate-500 bg-slate-200/70 px-3.5 py-2 rounded-lg">
                            {art.contentType === 'table' || isTableJson(art.originalText) ? "Tabela Atual (Vigente)" : "Texto Atual (Vigente)"}
                          </span>
                        </div>
                        {art.contentType === 'table' || isTableJson(art.originalText) ? (
                          <RegulatoryTableView data={art.originalText} />
                        ) : (
                          <div className="bg-slate-100 border border-slate-200 rounded-xl p-4 shadow-2xs">
                            <div className="text-sm font-medium text-slate-600 whitespace-pre-line leading-relaxed">
                              {art.originalText}
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                    
                    <div className="mb-4 mt-4">
                      <div className="flex items-center gap-2 mb-3">
                        <span className="text-xs font-black uppercase tracking-widest text-slate-500 bg-slate-200/70 px-3.5 py-2 rounded-lg">
                          {art.contentType === 'table' || isTableJson((art.proposedText !== undefined && art.proposedText !== null ? art.proposedText : art.originalText)) ? "Tabela Proposta em Consulta (Minuta)" : "Texto Proposto em Consulta (Minuta)"}
                        </span>
                        {selectedTomada.tipoResolucao === "alteracao" && art.originalText && (art.proposedText === undefined || art.proposedText === null || art.originalText === art.proposedText) && (
                          <span className="inline-flex items-center gap-1.5 bg-yellow-100 text-yellow-800 border border-yellow-300 text-[10px] font-black uppercase tracking-wider px-2 py-1 rounded">
                            <AlertTriangle size={12} className="shrink-0" /> Texto proposto é igual ao texto atual
                          </span>
                        )}
                        {selectedTomada.tipoResolucao === "alteracao" && !art.originalText && (
                          <span className="inline-flex items-center gap-1.5 bg-indigo-100 text-indigo-800 border border-indigo-300 text-[10px] font-black uppercase tracking-wider px-2 py-1 rounded">
                            <Plus size={12} className="shrink-0" /> Novo Dispositivo
                          </span>
                        )}
                        {selectedTomada.tipoResolucao === "alteracao" && art.originalText && art.proposedText === "" && (
                          <span className="inline-flex items-center gap-1.5 bg-rose-100 text-rose-800 border border-rose-300 text-[10px] font-black uppercase tracking-wider px-2 py-1 rounded">
                            Revogação do Dispositivo Proposta
                          </span>
                        )}
                      </div>
                      {art.contentType === 'table' || isTableJson((art.proposedText !== undefined && art.proposedText !== null ? art.proposedText : art.originalText)) ? (
                        <RegulatoryTableView 
                          data={(art.proposedText !== undefined && art.proposedText !== null ? art.proposedText : art.originalText)}
                          originalData={selectedTomada.tipoResolucao === "alteracao" && art.originalText ? art.originalText : undefined}
                        />
                      ) : (
                        <div className="bg-slate-50/80 border border-slate-200 rounded-xl p-4 shadow-2xs">
                          <div className="text-sm font-medium text-slate-800 whitespace-pre-line leading-relaxed">
                            {selectedTomada.tipoResolucao === "alteracao" && art.originalText
                              ? renderDiffInline(art.originalText, art.proposedText, art.contentType)
                              : (art.proposedText !== undefined ? art.proposedText : art.originalText)}
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Comparativo Texto Proposto X Contribuição Sugerida */}
                    {hasUserContributed && isExpanded && (
                      <div className="mt-5 pt-4 border-t border-emerald-200/80 space-y-4">
                        {userArticleContribs.map((uContrib) => {
                          const isOral = uContrib.originType === 'oral';
                          const isDoc = uContrib.originType === 'documental';
                          const isEmail = uContrib.originType === 'email';

                          return (
                            <div key={uContrib.id} className="bg-slate-50/70 rounded-2xl border border-slate-200 p-4 space-y-4 shadow-2xs">
                              <div className="flex items-center justify-between flex-wrap gap-2 pb-3 border-b border-slate-200">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <span className={cn(
                                    "inline-flex items-center gap-1 text-[10px] font-black uppercase tracking-wider px-2.5 py-1 rounded-lg border shadow-2xs",
                                    isOral ? "bg-purple-100 text-purple-800 border-purple-200" :
                                    isDoc ? "bg-amber-100 text-amber-800 border-amber-200" :
                                    isEmail ? "bg-sky-100 text-sky-800 border-sky-200" : "bg-emerald-100 text-emerald-800 border-emerald-200"
                                  )}>
                                    {isOral ? <><Mic size={12} /> Manifestação Oral</> :
                                     isDoc ? <><FileText size={12} /> Ofício / Doc. Presencial</> :
                                     isEmail ? <><Mail size={12} /> E-mail</> : <><CheckCircle2 size={12} /> Minha Proposta Online</>}
                                  </span>
                                  <span className="text-xs font-black text-slate-800">
                                    {uContrib.authorName}
                                  </span>
                                  {uContrib.authorInstitution && (
                                    <span className="text-[11px] text-slate-600 font-medium flex items-center gap-1">
                                      <Building size={11} /> {uContrib.authorInstitution}
                                    </span>
                                  )}
                                  {uContrib.protocolNumber && (
                                    <span className="text-[10px] bg-slate-200 px-2 py-0.5 rounded text-slate-700 font-bold">
                                      {uContrib.protocolNumber}
                                    </span>
                                  )}
                                </div>

                                <div className="flex items-center gap-2">
                                  <span className="text-[10px] text-slate-400 font-medium">
                                    Registrada em {formatDateBr(uContrib.createdAt)}
                                    {uContrib.registeredByName && ` • Cadastrado por: ${uContrib.registeredByName}`}
                                  </span>
                                </div>
                              </div>

                              <ComparativeViewer 
                                baseText={(art.proposedText !== undefined && art.proposedText !== null && art.proposedText.trim() !== "") ? art.proposedText : (art.originalText || "")} 
                                suggestedText={uContrib.proposedText} 
                                contentType={art.contentType} 
                              />

                              <div>
                                <span className="text-[11px] font-black uppercase tracking-widest text-slate-500 block mb-1.5">
                                  Justificativa Técnica / Motivação
                                </span>
                                <div className="bg-white rounded-xl border border-slate-200 p-3 shadow-2xs">
                                  <p className="text-xs text-slate-700 italic whitespace-pre-line leading-relaxed">
                                    "{uContrib.justification}"
                                  </p>
                                </div>
                              </div>

                              {!isContributing && isTomadaAberta && (
                                <div className="flex justify-end items-center gap-2 pt-2 border-t border-slate-200/80">
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.preventDefault();
                                      e.stopPropagation();
                                      handleDeleteUserContribution(uContrib.id, art.id);
                                    }}
                                    className="px-3 py-1.5 text-xs font-bold text-rose-600 hover:text-rose-800 hover:bg-rose-50 border border-rose-200 rounded-lg transition-colors flex items-center gap-1.5 shadow-2xs"
                                  >
                                    <Trash2 size={13} /> Excluir Proposta
                                  </button>
                                  <button
                                    onClick={() => handleStartEditContribution(art, uContrib)}
                                    className="px-4 py-1.5 text-xs font-bold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg transition-colors flex items-center gap-1.5 shadow-sm"
                                  >
                                    <Edit3 size={13} /> Editar Proposta
                                  </button>
                                </div>
                              )}
                            </div>
                          )
                        })}
                      </div>
                    )}
                  </div>
                  
                  <div className={cn(
                    "px-6 py-3 border-t flex flex-wrap items-center justify-between gap-2",
                    hasUserContributed ? "bg-emerald-50/40 border-emerald-200" : "bg-slate-50 border-slate-200"
                  )}>
                    <div className="text-xs font-medium">
                      {hasUserContributed ? (
                        <span className="text-emerald-800 font-bold flex items-center gap-1.5">
                          <CheckCircle2 size={14} className="text-emerald-600" />
                          {userArticleContribs.length === 1
                            ? "1 proposta registrada por você neste dispositivo"
                            : `${userArticleContribs.length} propostas/manifestações registradas neste dispositivo`}
                        </span>
                      ) : (
                        <span className="text-slate-400">Nenhuma proposta enviada por você neste dispositivo</span>
                      )}
                    </div>

                    {!isContributing && (
                      <div className="flex items-center gap-2 flex-wrap">
                        {isTomadaAberta ? (
                          <>
                            {!userArticleContribs.some(c => c.originType === 'online' || !c.originType) && (
                              <button 
                                onClick={() => handleAddContribution(art, 'online')}
                                className="text-xs font-bold uppercase tracking-wider px-4 py-2 rounded-lg transition-all shadow-sm flex items-center gap-2 bg-white text-slate-700 border border-slate-200 hover:border-indigo-700 hover:text-indigo-700"
                              >
                                <MessageSquare size={14} className="text-indigo-600" /> Propor Alteração
                              </button>
                            )}
                            {canRegisterOral && (
                              <button 
                                onClick={() => handleAddContribution(art, 'oral')}
                                className="text-xs font-bold uppercase tracking-wider px-3.5 py-2 rounded-lg transition-all shadow-sm flex items-center gap-1.5 bg-purple-50 text-purple-800 border border-purple-200 hover:bg-purple-100 hover:border-purple-300"
                                title="Cadastrar contribuição feita de forma oral durante a audiência pública, ou via ofício e e-mail"
                              >
                                <Mic size={14} className="text-purple-600" /> + Manifestação Oral
                              </button>
                            )}
                            <button 
                              onClick={() => setShowOrientacoesModal(true)}
                              className="text-xs font-bold uppercase tracking-wider px-3 py-2 rounded-lg transition-all shadow-sm flex items-center gap-1.5 bg-white text-slate-700 border border-slate-200 hover:border-slate-800 hover:text-slate-800"
                              title="Orientações sobre como propor alterações"
                            >
                              <AlertTriangle size={14} className="text-amber-500" /> Orientações
                            </button>
                          </>
                        ) : (
                          <button 
                            disabled
                            className="text-xs font-bold uppercase tracking-wider px-4 py-2 bg-slate-100 text-slate-400 border border-slate-200 rounded-lg shadow-none cursor-not-allowed flex items-center gap-2 select-none"
                            title="Contribuições encerradas para esta participação."
                          >
                            <Lock size={13} className="text-slate-400" /> Contribuições Encerradas
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                  
                  {/* Formulário de Criação / Edição de Proposta */}
                  {isContributing && (
                    <div className="p-6 border-t-2 border-emerald-600 bg-emerald-50/20">
                      <div className="flex items-center justify-between mb-3">
                        <div>
                          <h4 className="text-sm font-black text-slate-800 flex items-center gap-2">
                            <Edit3 size={16} className={contribOriginType === 'online' ? "text-indigo-700" : "text-purple-700"} /> 
                            {editingContributionId 
                              ? (contribOriginType === 'online' ? `Editar Proposta Online - Dispositivo #${displayIdx}` : `Editar Manifestação Externa/Oral - Dispositivo #${displayIdx}`)
                              : (contribOriginType === 'online' ? `Propor Alteração Online - Dispositivo #${displayIdx}` : `Nova Manifestação Oral / Ofício - Dispositivo #${displayIdx}`)
                            }
                          </h4>
                          <p className="text-xs text-slate-500 font-medium mt-0.5">
                            {contribOriginType === 'online' 
                              ? 'Proposta online vinculada exclusivamente ao seu usuário autenticado.' 
                              : 'Registro técnico de contribuição externa (audiência pública, ofício ou e-mail) com identificação do manifestante e auditoria pelo seu login técnico.'}
                          </p>
                        </div>
                      </div>

                      {/* Exibição condicional: 'online' (canal fixo do usuário autenticado) VS 'oral/documental/email' (canais de manifestação externa) */}
                      {contribOriginType === 'online' ? (
                        <div className="mb-4 bg-indigo-50/70 border border-indigo-200 rounded-2xl p-4 shadow-2xs">
                          <div className="flex items-center justify-between gap-3 flex-wrap">
                            <div className="flex items-center gap-3">
                              <div className="w-10 h-10 rounded-xl bg-adasa-mid text-white flex items-center justify-center font-black text-base shadow-xs shrink-0">
                                💻
                              </div>
                              <div>
                                <div className="flex items-center gap-2">
                                  <span className="text-xs font-black uppercase tracking-wider text-indigo-950">
                                    Proposta Online (Usuário Autenticado)
                                  </span>
                                  <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded bg-indigo-100 text-indigo-800 border border-indigo-200">
                                    Canal Direto Online
                                  </span>
                                </div>
                                <p className="text-xs text-indigo-900/80 font-medium mt-0.5">
                                  Autor(a): <strong className="text-indigo-950">{effectiveUser?.name || "Usuário"}</strong> ({effectiveUser?.email || "E-mail não informado"})
                                </p>
                              </div>
                            </div>
                            <div className="text-[11px] text-indigo-800 font-semibold flex items-center gap-1.5 bg-white/90 px-3 py-1.5 rounded-lg border border-indigo-200">
                              <ShieldCheck size={14} className="text-indigo-600 shrink-0" />
                              Autoria Direta do Usuário
                            </div>
                          </div>
                        </div>
                      ) : (
                        <div className="mb-4 bg-purple-50/40 border border-purple-200 rounded-2xl p-4 shadow-2xs">
                          <div className="flex items-center justify-between mb-2">
                            <span className="text-xs font-black uppercase tracking-widest text-slate-700 flex items-center gap-1.5">
                              Canal / Origem da Manifestação
                            </span>
                            <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded bg-purple-100 text-purple-800 border border-purple-200">
                              Cadastro Técnico / Audiência
                            </span>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 mb-3">
                            <button
                              type="button"
                              onClick={() => setContribOriginType('oral')}
                              className={cn(
                                "p-3 rounded-xl border text-left transition-all flex flex-col gap-1",
                                contribOriginType === 'oral'
                                  ? "bg-purple-50 border-purple-600 ring-2 ring-purple-500/20 text-purple-950 shadow-xs"
                                  : "bg-white/80 border-slate-200 text-slate-600 hover:bg-white hover:border-slate-300"
                              )}
                            >
                              <div className="flex items-center justify-between">
                                <span className="text-xs font-bold flex items-center gap-1.5 text-purple-900">
                                  <Mic size={14} className="text-purple-600" /> Manifestação Oral
                                </span>
                                {contribOriginType === 'oral' && <CheckCircle2 size={14} className="text-purple-600" />}
                              </div>
                              <p className="text-[11px] text-slate-400 font-medium">
                                Audiência presencial / remota
                              </p>
                            </button>

                            <button
                              type="button"
                              onClick={() => setContribOriginType('documental')}
                              className={cn(
                                "p-3 rounded-xl border text-left transition-all flex flex-col gap-1",
                                contribOriginType === 'documental'
                                  ? "bg-amber-50 border-amber-600 ring-2 ring-amber-500/20 text-amber-950 shadow-xs"
                                  : "bg-white/80 border-slate-200 text-slate-600 hover:bg-white hover:border-slate-300"
                              )}
                            >
                              <div className="flex items-center justify-between">
                                <span className="text-xs font-bold flex items-center gap-1.5 text-amber-900">
                                  <FileText size={14} className="text-amber-600" /> Ofício / Doc. Presencial
                                </span>
                                {contribOriginType === 'documental' && <CheckCircle2 size={14} className="text-amber-600" />}
                              </div>
                              <p className="text-[11px] text-slate-400 font-medium">
                                Protocolo SEI, ofício em mesa
                              </p>
                            </button>

                            <button
                              type="button"
                              onClick={() => setContribOriginType('email')}
                              className={cn(
                                "p-3 rounded-xl border text-left transition-all flex flex-col gap-1",
                                contribOriginType === 'email'
                                  ? "bg-sky-50 border-sky-600 ring-2 ring-sky-500/20 text-sky-950 shadow-xs"
                                  : "bg-white/80 border-slate-200 text-slate-600 hover:bg-white hover:border-slate-300"
                              )}
                            >
                              <div className="flex items-center justify-between">
                                <span className="text-xs font-bold flex items-center gap-1.5 text-sky-900">
                                  <Mail size={14} className="text-sky-600" /> E-mail / Ouvidoria
                                </span>
                                {contribOriginType === 'email' && <CheckCircle2 size={14} className="text-sky-600" />}
                              </div>
                              <p className="text-[11px] text-slate-400 font-medium">
                                Canais institucionais
                              </p>
                            </button>
                          </div>

                          <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-3 shadow-2xs">
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                              <div>
                                <label className="block text-[11px] font-black uppercase tracking-wider text-slate-700 mb-1">
                                  Nome do Manifestante / Participante <span className="text-rose-500">*</span>
                                </label>
                                <input
                                  type="text"
                                  placeholder="Ex: Carlos Alberto de Souza ou Representante ABCON"
                                  value={contribAuthorName}
                                  onChange={e => setContribAuthorName(e.target.value)}
                                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:ring-2 focus:ring-purple-600 text-slate-800 font-medium"
                                />
                              </div>

                              <div>
                                <label className="block text-[11px] font-black uppercase tracking-wider text-slate-700 mb-1">
                                  Instituição / Órgão / Entidade Representada
                                </label>
                                <input
                                  type="text"
                                  placeholder="Ex: ABCON, CAESB, Federação, Cidadão(ã)..."
                                  value={contribAuthorInstitution}
                                  onChange={e => setContribAuthorInstitution(e.target.value)}
                                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:ring-2 focus:ring-purple-600 text-slate-800 font-medium"
                                />
                              </div>

                              <div>
                                <label className="block text-[11px] font-black uppercase tracking-wider text-slate-700 mb-1">
                                  Nº da Manifestação / Protocolo / Gravação
                                </label>
                                <input
                                  type="text"
                                  placeholder="Ex: Manifestação Oral nº 04 - Audiência Pública ou Processo SEI..."
                                  value={contribProtocolNumber}
                                  onChange={e => setContribProtocolNumber(e.target.value)}
                                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:ring-2 focus:ring-purple-600 text-slate-800 font-medium"
                                />
                              </div>

                              <div>
                                <label className="block text-[11px] font-black uppercase tracking-wider text-slate-700 mb-1">
                                  E-mail de Contato do Manifestante (Opcional)
                                </label>
                                <input
                                  type="email"
                                  placeholder="Ex: participante@entidade.org.br"
                                  value={contribAuthorEmail}
                                  onChange={e => setContribAuthorEmail(e.target.value)}
                                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:ring-2 focus:ring-purple-600 text-slate-800 font-medium"
                                />
                              </div>
                            </div>

                            <div className="flex items-center gap-2 p-2.5 bg-slate-50 border border-slate-200 rounded-lg text-[11px] text-slate-600">
                              <ShieldCheck size={16} className="text-purple-600 shrink-0" />
                              <div>
                                <span className="font-bold text-slate-800">Rastreabilidade e Transparência:</span> A manifestação será registrada em nome do autor acima e auditada sob a matrícula/login técnico de <strong className="text-slate-900">{effectiveUser?.name || effectiveUser?.email || "Técnico"}</strong>.
                              </div>
                            </div>
                          </div>
                        </div>
                      )}
                      
                      <div className="space-y-6">
                        <div>
                          <div className="flex items-center justify-between gap-4 flex-wrap mb-3">
                            <div className="flex items-center gap-2">
                              <span className="text-xs font-black uppercase tracking-widest text-slate-500 bg-slate-200/70 px-3.5 py-2 rounded-lg">
                                {art.contentType === 'table' || isTableJson((art.proposedText !== undefined && art.proposedText !== null ? art.proposedText : art.originalText)) ? "Matriz da Contribuição Sugerida" : "Texto da Contribuição Sugerida"}
                              </span>
                            </div>
                            <div className="flex items-center gap-2 bg-rose-50 px-3 py-1.5 rounded-lg border border-rose-200 shadow-sm">
                              <input
                                type="checkbox"
                                id={`suppress-${art.id}`}
                                checked={isSuppressing}
                                onChange={(e) => {
                                  setIsSuppressing(e.target.checked);
                                  if (e.target.checked) setProposedText("");
                                }}
                                className="w-4 h-4 text-rose-600 rounded border-rose-300 focus:ring-rose-600 cursor-pointer"
                              />
                              <label htmlFor={`suppress-${art.id}`} className="text-xs font-bold text-rose-800 cursor-pointer select-none">
                                Propor supressão (exclusão) integral deste dispositivo
                              </label>
                            </div>
                          </div>

                          {art.contentType === 'table' || isTableJson((art.proposedText !== undefined && art.proposedText !== null ? art.proposedText : art.originalText)) ? (
                            isSuppressing ? (
                              <div className="p-4 bg-slate-100 border border-slate-200 rounded-xl text-xs text-slate-400 italic">
                                Tabela suprimida integralmente na proposta.
                              </div>
                            ) : (
                              <RegulatoryTableEditor
                                initialData={parseTableData(proposedText || (art.proposedText !== undefined && art.proposedText !== null ? art.proposedText : art.originalText) || "")}
                                originalData={parseTableData((art.proposedText !== undefined && art.proposedText !== null ? art.proposedText : art.originalText) || "")}
                                isContributionMode={true}
                                onChange={(table) => {
                                  setProposedText(serializeTableData(table));
                                }}
                              />
                            )
                          ) : (
                            <textarea 
                              className={cn(
                                "w-full px-4 py-3 border rounded-xl text-sm font-medium shadow-2xs transition-all",
                                isSuppressing ? "bg-slate-100 text-slate-400 cursor-not-allowed border-slate-200" : "bg-white border-slate-300 focus:ring-2 focus:ring-emerald-600 text-slate-800"
                              )}
                              rows={10}
                              value={proposedText}
                              onChange={e => setProposedText(e.target.value)}
                              disabled={isSuppressing}
                              placeholder={isSuppressing ? "Dispositivo será excluído integralmente." : "Insira a redação que você propõe para este dispositivo..."}
                            />
                          )}
                        </div>

                        <div>
                          <div className="flex items-center gap-2 mb-3">
                            <span className="text-xs font-black uppercase tracking-widest text-slate-500 bg-slate-200/70 px-3.5 py-2 rounded-lg">
                              Justificativa Técnica / Motivação
                            </span>
                          </div>
                          <textarea 
                            className="w-full bg-white px-4 py-3 border border-slate-300 rounded-xl focus:ring-2 focus:ring-emerald-600 text-sm shadow-2xs"
                            rows={6}
                            placeholder="Explique os motivos técnicos, operacionais ou jurídicos da alteração solicitada..."
                            value={justification}
                            onChange={e => setJustification(e.target.value)}
                          />
                        </div>

                        {/* Pré-visualização ao vivo do comparativo */}
                        {proposedText.trim() && (
                          <div className="pt-2">
                            <ComparativeViewer 
                              baseText={(art.proposedText !== undefined && art.proposedText !== null && art.proposedText.trim() !== "") ? art.proposedText : (art.originalText || "")} 
                              suggestedText={proposedText} 
                              contentType={art.contentType} 
                            />
                          </div>
                        )}

                        <div className="flex justify-end gap-3 mt-4 pt-3 border-t border-emerald-200/50">
                          <button 
                            onClick={() => {
                              setContributingArticleId(null);
                              setEditingContributionId(null);
                            }} 
                            className="px-4 py-2 text-xs font-bold text-slate-600 hover:text-slate-900 transition-colors"
                          >
                            Cancelar
                          </button>
                          <button 
                            onClick={handleSaveContribution} 
                            className="px-6 py-2.5 text-xs font-bold text-white bg-emerald-700 rounded-xl hover:bg-emerald-800 transition-colors shadow-md flex items-center gap-2"
                          >
                            <Save size={14} /> {editingContributionId ? "Salvar Alterações da Proposta" : "Gravar Proposta"}
                          </button>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}

            {filteredContributeArticles.length === 0 && (
              <div className="p-12 text-center text-slate-400 italic bg-white rounded-2xl border border-slate-200">
                {currentArticles.length === 0 
                  ? "Nenhum artigo encontrado nesta minuta."
                  : "Nenhum dispositivo encontrado para o filtro selecionado."}
              </div>
            )}
          </div>
        )}

        {activeView === "public_view" && publicTab === "ver" && (
          <div className="space-y-6 w-full">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-2">
              <div className="flex bg-slate-100 p-1 rounded-xl shadow-inner border border-slate-200/60 overflow-hidden">
                <button 
                  onClick={() => setPublicContributionsView("minhas")}
                  className={cn(
                    "px-4 py-2 rounded-lg text-[10px] sm:text-xs font-black uppercase tracking-wider transition-all flex items-center gap-2 outline-none",
                    publicContributionsView === "minhas" ? "bg-white text-indigo-700 shadow-sm border border-slate-200/60" : "text-slate-500 hover:text-slate-700"
                  )}
                >
                  Minhas Contribuições
                </button>
                <button 
                  onClick={() => setPublicContributionsView("todas")}
                  className={cn(
                    "px-4 py-2 rounded-lg text-[10px] sm:text-xs font-black uppercase tracking-wider transition-all flex items-center gap-2 outline-none",
                    publicContributionsView === "todas" ? "bg-white text-indigo-700 shadow-sm border border-slate-200/60" : "text-slate-500 hover:text-slate-700"
                  )}
                >
                  Todas as Contribuições
                </button>
              </div>
              {tomadaContributions.length > 0 && publicContributionsView === "todas" && (
                <div className="flex items-center gap-2 bg-white px-4 py-2 rounded-xl border border-slate-200 shadow-sm">
                  <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Filtrar por:</span>
                  <select 
                    value={participantFilter}
                    onChange={(e) => setParticipantFilter(e.target.value)}
                    className="bg-transparent text-sm font-bold text-slate-700 focus:outline-none cursor-pointer"
                  >
                    <option value="all">Todos os Participantes</option>
                    {Array.from(new Set(tomadaContributions.map(c => c.authorName))).sort().map(name => (
                      <option key={name} value={name}>{name}</option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            {(() => {
              const baseList = publicContributionsView === "minhas" 
                ? tomadaContributions.filter(c => String(c.userId) === String(effectiveUser?.id))
                : tomadaContributions.filter(c => participantFilter === "all" || c.authorName === participantFilter);

              if (baseList.length === 0) {
                 return (
                   <div className="bg-white rounded-3xl border border-slate-200 p-12 text-center shadow-sm max-w-4xl mx-auto mt-6">
                     <MessageSquare className="w-12 h-12 text-slate-200 mx-auto mb-4" />
                     <h3 className="text-lg font-black text-slate-700">Nenhuma contribuição encontrada</h3>
                     <p className="text-slate-500 text-sm mt-2 max-w-md mx-auto">
                       Não há contribuições correspondentes para este filtro ou categoria.
                     </p>
                   </div>
                 );
              }

              const handleSort = (key: string) => {
                let direction: 'asc' | 'desc' = 'asc';
                if (contributionsSortConfig && contributionsSortConfig.key === key && contributionsSortConfig.direction === 'asc') {
                  direction = 'desc';
                }
                setContributionsSortConfig({ key, direction });
              };

              const getSortIcon = (key: string) => {
                if (!contributionsSortConfig || contributionsSortConfig.key !== key) return <span className="ml-1 text-slate-300">↕</span>;
                return contributionsSortConfig.direction === 'asc' ? <span className="ml-1 text-indigo-600">↑</span> : <span className="ml-1 text-indigo-600">↓</span>;
              };

              const sortedContributions = [...baseList].sort((a, b) => {
                if (contributionsSortConfig) {
                  if (contributionsSortConfig.key === 'data') {
                     const aVal = new Date(a.createdAt || 0).getTime();
                     const bVal = new Date(b.createdAt || 0).getTime();
                     return contributionsSortConfig.direction === 'asc' ? aVal - bVal : bVal - aVal;
                  }
                  if (contributionsSortConfig.key === 'participante') {
                     const aVal = (a.authorName || "").toLowerCase();
                     const bVal = (b.authorName || "").toLowerCase();
                     if (aVal < bVal) return contributionsSortConfig.direction === 'asc' ? -1 : 1;
                     if (aVal > bVal) return contributionsSortConfig.direction === 'asc' ? 1 : -1;
                     return 0;
                  }
                  if (contributionsSortConfig.key === 'parecer') {
                     const aVal = (a.decision || "").toLowerCase();
                     const bVal = (b.decision || "").toLowerCase();
                     if (aVal < bVal) return contributionsSortConfig.direction === 'asc' ? -1 : 1;
                     if (aVal > bVal) return contributionsSortConfig.direction === 'asc' ? 1 : -1;
                     return 0;
                  }
                  if (contributionsSortConfig.key === 'dispositivo') {
                     const artAIndex = currentArticles.findIndex(art => String(art.id) === String(a.articleId));
                     const artBIndex = currentArticles.findIndex(art => String(art.id) === String(b.articleId));
                     const orderA = artAIndex !== -1 ? artAIndex : 999999;
                     const orderB = artBIndex !== -1 ? artBIndex : 999999;
                     return contributionsSortConfig.direction === 'asc' ? orderA - orderB : orderB - orderA;
                  }
                  if (['texto_atual', 'texto_contribuicao', 'justificativa', 'justificativa_tecnica', 'texto_final'].includes(contributionsSortConfig.key)) {
                    const getArt = (c: any) => currentArticles.find(art => String(art.id) === String(c.articleId));
                    let aVal = "";
                    let bVal = "";
                    const artA = getArt(a);
                    const artB = getArt(b);
                    if (contributionsSortConfig.key === 'texto_atual') {
                      aVal = artA?.originalText || "";
                      bVal = artB?.originalText || "";
                    } else if (contributionsSortConfig.key === 'texto_contribuicao') {
                      aVal = a.proposedText || "";
                      bVal = b.proposedText || "";
                    } else if (contributionsSortConfig.key === 'justificativa') {
                      aVal = a.justification || "";
                      bVal = b.justification || "";
                    } else if (contributionsSortConfig.key === 'justificativa_tecnica') {
                      aVal = a.technicalJustification || artA?.finalJustification || "";
                      bVal = b.technicalJustification || artB?.finalJustification || "";
                    } else if (contributionsSortConfig.key === 'texto_final') {
                      aVal = artA?.finalText || artA?.proposedText || artA?.originalText || "";
                      bVal = artB?.finalText || artB?.proposedText || artB?.originalText || "";
                    }
                    aVal = aVal.toLowerCase();
                    bVal = bVal.toLowerCase();
                    if (aVal < bVal) return contributionsSortConfig.direction === 'asc' ? -1 : 1;
                    if (aVal > bVal) return contributionsSortConfig.direction === 'asc' ? 1 : -1;
                    return 0;
                  }
                }
                // Default sort (device order then date)
                const artAIndex = currentArticles.findIndex(art => String(art.id) === String(a.articleId));
                const artBIndex = currentArticles.findIndex(art => String(art.id) === String(b.articleId));
                const orderA = artAIndex !== -1 ? artAIndex : 999999;
                const orderB = artBIndex !== -1 ? artBIndex : 999999;
                if (orderA !== orderB) return orderA - orderB;
                return new Date(a.createdAt || 0).getTime() - new Date(b.createdAt || 0).getTime();
              });

              const handleExportContributionsExcel = () => {
                  try {
                      const rows = sortedContributions.map((c) => {
                          const artIndex = currentArticles.findIndex(a => String(a.id) === String(c.articleId));
                          const originalArticle = artIndex !== -1 ? currentArticles[artIndex] : undefined;
                          const originalText = originalArticle ? (originalArticle.proposedText !== undefined ? originalArticle.proposedText : originalArticle.originalText) : "";
                          const isOriginalTable = originalArticle?.contentType === 'table' || isTableJson(originalArticle?.originalText);
                          const isPropostaTable = originalArticle?.contentType === 'table' || isTableJson(originalText);
                          const isTableFinal = originalArticle?.contentType === 'table' || isTableJson(originalArticle?.finalText);
                          const isTableContrib = originalArticle?.contentType === 'table' || isTableJson(c.proposedText) || isTableJson(originalText);
                          const isSuppressingContrib = c.isSuppressing || !c.proposedText?.trim();
                          
                          const row: any = {
                              "Data": formatDateBr(c.createdAt),
                          };
                          if (selectedTomada?.tipoResolucao === "alteracao") {
                              row["Texto Atual (Vigente)"] = formatContentForExport(originalArticle?.originalText, false, isOriginalTable) || "Sem texto original cadastrado";
                          }
                          row["Texto Proposto em Consulta (Minuta)"] = formatContentForExport(originalArticle?.proposedText !== undefined ? originalArticle.proposedText : (originalArticle?.originalText || ""), false, isPropostaTable);
                          row["Texto da Contribuição Sugerida"] = formatContentForExport(c.proposedText, isSuppressingContrib, isTableContrib);
                          row["Justificativa da Contribuição"] = c.justification || "";
                          row["Canal / Origem"] = c.originType === 'oral' ? 'Manifestação Oral (Audiência)' : c.originType === 'documental' ? 'Ofício / Doc. Presencial' : c.originType === 'email' ? 'E-mail / Ouvidoria' : 'Portal Online';
                          row["Participante / Manifestante"] = c.authorName || "";
                          row["Instituição / Entidade"] = c.authorInstitution || "-";
                          row["Nº Ref / Protocolo"] = c.protocolNumber || "-";
                          row["Técnico Cadastrador"] = c.registeredByName || "-";
                          row["Parecer"] = c.decision || "Aguardando Análise";
                          row["Justificativa Técnica"] = c.technicalJustification || originalArticle?.finalJustification || "";
                          row["Texto Final do Dispositivo"] = formatContentForExport(originalArticle?.finalText || (originalArticle?.proposedText !== undefined && originalArticle?.proposedText !== null ? originalArticle.proposedText : originalArticle?.originalText) || "", false, isTableFinal);
                          return row;
                      });

                      const wb = XLSX.utils.book_new();
                      const ws = XLSX.utils.json_to_sheet(rows);
                      ws["!cols"] = [
                          { wch: 15 },
                          ...(selectedTomada?.tipoResolucao === "alteracao" ? [{ wch: 35 }] : []),
                          { wch: 35 },
                          { wch: 35 },
                          { wch: 35 },
                          { wch: 20 },
                          { wch: 20 },
                          { wch: 35 },
                          { wch: 35 },
                      ];
                      XLSX.utils.book_append_sheet(wb, ws, "Contribuições");

                      const viewType = publicContributionsView === "minhas" ? "Minhas" : "Todas";
                      const safeNumero = (selectedTomada?.numero || "participacao").replace(/[^a-zA-Z0-9_-]/g, "_");
                      XLSX.writeFile(wb, `Contribuicoes_${viewType}_${safeNumero}.xlsx`);
                      showToast("Exportação Concluída", "O arquivo Excel foi gerado com sucesso!", "success");
                  } catch (error) {
                      console.error(error);
                      showToast("Erro na Exportação", "Não foi possível gerar o arquivo Excel.", "error");
                  }
              };

              const handleExportContributionsPDF = () => {
                  try {
                      const printWindow = window.open('', '_blank');
                      if (!printWindow) {
                          showToast("Erro", "O bloqueador de pop-ups impediu a geração do PDF.", "error");
                          return;
                      }

                      const viewType = publicContributionsView === "minhas" ? "Minhas Contribuições" : "Todas as Contribuições";
                      const title = `${viewType} - ${selectedTomada?.numero || "N/A"}`;
                      
                      const escapeHtml = (unsafe: string) => {
                          return (unsafe || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#039;");
                      };

                      let html = `
                        <!DOCTYPE html>
                        <html>
                        <head>
                          <title>${title}</title>
                          <style>
                            body { font-family: sans-serif; font-size: 11px; margin: 20px; color: #333; }
                            h1 { font-size: 16px; text-align: center; margin-bottom: 20px; text-transform: uppercase; color: #111; }
                            table { width: 100%; border-collapse: collapse; margin-bottom: 20px; page-break-inside: auto; }
                            tr { page-break-inside: avoid; page-break-after: auto; }
                            th, td { border: 1px solid #ccc; padding: 8px; text-align: left; vertical-align: top; }
                            th { background-color: #f8fafc; font-weight: bold; color: #475569; text-transform: uppercase; font-size: 10px; }
                            pre { white-space: pre-wrap; font-family: inherit; margin: 0; font-size: 11px; }
                            @media print {
                              @page { margin: 1.5cm; size: landscape; }
                              body { margin: 0; }
                            }
                          </style>
                        </head>
                        <body>
                          <h1>${title}</h1>
                          <table>
                            <thead>
                              <tr>
                                <th style="width: 80px;">Data</th>
                                ${selectedTomada?.tipoResolucao === "alteracao" ? '<th style="width: 15%;">Texto Atual (Vigente)</th>' : ''}
                                <th style="width: 15%;">Minuta</th>
                                <th style="width: 15%;">Contribuição Sugerida</th>
                                <th style="width: 15%;">Justificativa Participante</th>
                                <th style="width: 100px;">Participante</th>
                                <th style="width: 80px;">Parecer</th>
                                <th style="width: 15%;">Justificativa Técnica</th>
                                <th style="width: 15%;">Texto Final</th>
                              </tr>
                            </thead>
                            <tbody>
                      `;

                      sortedContributions.forEach((c) => {
                          const artIndex = currentArticles.findIndex(a => String(a.id) === String(c.articleId));
                          const originalArticle = artIndex !== -1 ? currentArticles[artIndex] : undefined;
                          const originalText = originalArticle ? (originalArticle.proposedText !== undefined ? originalArticle.proposedText : originalArticle.originalText) : "";
                          const isOriginalTable = originalArticle?.contentType === 'table' || isTableJson(originalArticle?.originalText);
                          const isPropostaTable = originalArticle?.contentType === 'table' || isTableJson(originalText);
                          const isTableFinal = originalArticle?.contentType === 'table' || isTableJson(originalArticle?.finalText);
                          const isTableContrib = originalArticle?.contentType === 'table' || isTableJson(c.proposedText) || isTableJson(originalText);
                          const isSuppressingContrib = c.isSuppressing || !c.proposedText?.trim();
                          
                          const dataStr = escapeHtml(formatDateBr(c.createdAt));
                          const vigStr = formatContentForPdf(originalArticle?.originalText || "Sem texto original cadastrado", false, isOriginalTable);
                          const minStr = selectedTomada?.tipoResolucao === "alteracao" ? renderDiffForPdf(originalArticle?.originalText || "", originalArticle?.proposedText !== undefined ? originalArticle.proposedText : (originalArticle?.originalText || ""), isPropostaTable) : formatContentForPdf(originalArticle?.proposedText !== undefined ? originalArticle.proposedText : (originalArticle?.originalText || ""), false, isPropostaTable);
                          
                          let sugStr = "";
                          if (isTableContrib) {
                            sugStr = formatContentForPdf((c.proposedText !== undefined && c.proposedText !== null ? c.proposedText : originalText), isSuppressingContrib, true, originalText);
                          } else if (isSuppressingContrib) {
                            sugStr = formatContentForPdf("", true, false, originalText);
                          } else {
                            const diffParts = getSmartDiff(originalText, c.proposedText || "");
                            sugStr = `<div style="white-space: pre-wrap; font-family: inherit; font-size: 11px; line-height: 1.4;">` +
                              diffParts.map(part => {
                                if (part.added) {
                                  return `<span style="color: #047857; font-weight: 600; text-decoration: underline; text-decoration-color: rgba(16, 185, 129, 0.5); text-decoration-thickness: 2px;">${escapeHtml(part.value)}</span>`;
                                }
                                if (part.removed) {
                                  return `<span style="background-color: #ffe4e6; color: #881337; text-decoration: line-through; padding: 1px 4px; border-radius: 3px; border: 1px solid #fda4af; margin: 0 1px;">${escapeHtml(part.value)}</span>`;
                                }
                                return escapeHtml(part.value);
                              }).join('') +
                            `</div>`;
                          }

                          const justStr = escapeHtml(c.justification || "");
                          const partStr = escapeHtml(c.authorName || "");
                          const parStr = escapeHtml(c.decision || "Aguardando Análise");
                          const jTechStr = escapeHtml(c.technicalJustification || originalArticle?.finalJustification || "");
                          const finStr = renderDiffForPdf(originalArticle?.proposedText !== undefined ? originalArticle.proposedText : (originalArticle?.originalText || ""), originalArticle?.finalText || (originalArticle?.proposedText !== undefined && originalArticle?.proposedText !== null ? originalArticle.proposedText : originalArticle?.originalText) || "", isTableFinal);

                          html += `
                          <tr>
                            <td>${dataStr}</td>
                            ${selectedTomada?.tipoResolucao === "alteracao" ? `<td>${vigStr}</td>` : ''}
                            <td>${minStr}</td>
                            <td>${sugStr}</td>
                            <td><pre>${justStr}</pre></td>
                            <td>${partStr}</td>
                            <td>${parStr}</td>
                            <td><pre>${jTechStr}</pre></td>
                            <td>${finStr}</td>
                          </tr>
                          `;
                      });

                      html += `
                            </tbody>
                          </table>
                        </body>
                        </html>
                      `;

                      printWindow.document.write(html);
                      printWindow.document.close();
                      
                      setTimeout(() => {
                        printWindow.print();
                      }, 500);

                  } catch (error: any) {
                      console.error("Erro ao gerar PDF:", error);
                      showToast("Erro na Exportação", "Não foi possível gerar o arquivo PDF.", "error");
                  }
              };

              return (
                <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden mt-6">
                  <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 bg-slate-50 flex-wrap gap-3">
                    <h3 className="text-sm font-black text-slate-800 uppercase tracking-tight flex items-center gap-2">
                      <FileText size={18} className="text-indigo-600" />
                      {publicContributionsView === "minhas" ? "Minhas Contribuições" : "Todas as Contribuições"}
                    </h3>
                    <div className="flex items-center gap-2 flex-wrap">
                      {/* Column Visibility Popover */}
                      <div className="relative">
                        <button
                          onClick={() => setOpenColMenu(openColMenu === "contributions" ? null : "contributions")}
                          className={cn(
                            "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold shadow-xs hover:shadow transition-all group",
                            Object.values(contributionsHiddenCols).filter(Boolean).length > 0
                              ? "border-indigo-300 bg-indigo-50 text-indigo-700 hover:bg-indigo-100"
                              : "border-slate-200 bg-white hover:bg-slate-100 text-slate-700"
                          )}
                          title="Gerenciar visibilidade das colunas"
                        >
                          <Columns size={13} className={Object.values(contributionsHiddenCols).filter(Boolean).length > 0 ? "text-indigo-600" : "text-slate-500"} />
                          <span>Colunas</span>
                          {Object.values(contributionsHiddenCols).filter(Boolean).length > 0 && (
                            <span className="ml-0.5 px-1.5 py-0.5 bg-adasa-mid text-white rounded-full text-[10px] font-black leading-none">
                              {Object.values(contributionsHiddenCols).filter(Boolean).length} oculta{Object.values(contributionsHiddenCols).filter(Boolean).length > 1 ? "s" : ""}
                            </span>
                          )}
                        </button>

                        {openColMenu === "contributions" && (
                          <>
                            <div 
                              className="fixed inset-0 z-20 cursor-default" 
                              onClick={() => setOpenColMenu(null)} 
                            />
                            <div className="absolute right-0 mt-2 w-72 bg-white rounded-2xl shadow-xl border border-slate-200 z-30 p-3 animate-in fade-in zoom-in-95 duration-100">
                              <div className="flex items-center justify-between pb-2 mb-2 border-b border-slate-100">
                                <div className="flex items-center gap-1.5 text-xs font-black text-slate-800 uppercase tracking-tight">
                                  <Columns size={14} className="text-indigo-600" />
                                  <span>Exibir/Ocultar Colunas</span>
                                </div>
                                {Object.values(contributionsHiddenCols).filter(Boolean).length > 0 && (
                                  <button
                                    onClick={() => showAllCols("contributions")}
                                    className="text-[11px] font-bold text-indigo-600 hover:text-indigo-800 hover:underline"
                                  >
                                    Mostrar Todas
                                  </button>
                                )}
                              </div>
                              <div className="space-y-1 max-h-64 overflow-y-auto pr-1">
                                {[
                                  { key: "data", label: "Data" },
                                  ...(selectedTomada?.tipoResolucao === "alteracao" ? [{ key: "texto_atual", label: "Texto Atual (Vigente)" }] : []),
                                  { key: "dispositivo", label: "Texto Proposto (Minuta)" },
                                  { key: "texto_contribuicao", label: "Texto da Contribuição" },
                                  { key: "justificativa", label: "Justificativa da Contribuição" },
                                  { key: "participante", label: "Participante" },
                                  { key: "parecer", label: "Parecer" },
                                  { key: "justificativa_tecnica", label: "Justificativa Técnica" },
                                  { key: "texto_final", label: "Texto Final do Dispositivo" },
                                ].map(col => {
                                  const isHidden = !!contributionsHiddenCols[col.key];
                                  return (
                                    <button
                                      key={col.key}
                                      type="button"
                                      onClick={() => toggleContributionCol(col.key)}
                                      className={cn(
                                        "w-full flex items-center justify-between px-2.5 py-1.5 rounded-xl text-xs font-semibold transition-colors text-left",
                                        isHidden 
                                          ? "text-slate-400 bg-slate-50 hover:bg-slate-100" 
                                          : "text-slate-700 hover:bg-indigo-50/60 hover:text-indigo-900"
                                      )}
                                    >
                                      <div className="flex items-center gap-2 min-w-0 pr-2">
                                        <div className={cn(
                                          "w-4 h-4 rounded-md border flex items-center justify-center transition-colors shrink-0",
                                          !isHidden ? "bg-indigo-600 border-indigo-600 text-white" : "border-slate-300 bg-white"
                                        )}>
                                          {!isHidden && <Check size={11} strokeWidth={3} />}
                                        </div>
                                        <span className={cn("truncate", isHidden && "line-through opacity-75")}>
                                          {col.label}
                                        </span>
                                      </div>
                                      {isHidden ? (
                                        <EyeOff size={13} className="text-slate-400 shrink-0" />
                                      ) : (
                                        <Eye size={13} className="text-indigo-500 shrink-0" />
                                      )}
                                    </button>
                                  )
                                })}
                              </div>
                            </div>
                          </>
                        )}
                      </div>
                      <button
                        onClick={() => handleResetColWidths("contributions")}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 text-xs font-bold shadow-xs hover:shadow transition-all group"
                        title="Restaurar a largura padrão das colunas"
                      >
                        <RotateCcw size={13} className="text-slate-500 group-hover:rotate-[-45deg] transition-transform" />
                        <span>Redefinir Colunas</span>
                      </button>
                      <button
                        onClick={handleExportContributionsPDF}
                        className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-adasa-mid hover:bg-adasa-hover text-white text-xs font-bold shadow-sm hover:shadow transition-all group"
                        title="Exportar para PDF"
                      >
                        <Printer size={14} className="group-hover:scale-110 transition-transform" />
                        <span>Exportar PDF</span>
                      </button>
                      <button
                        onClick={handleExportContributionsExcel}
                        className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-sm hover:shadow transition-all group"
                        title="Exportar para Excel"
                      >
                        <FileSpreadsheet size={14} className="group-hover:scale-110 transition-transform" />
                        <span>Exportar Excel</span>
                      </button>
                    </div>
                  </div>
                  <div className="overflow-x-auto">
                    <table 
                      className="divide-y divide-slate-200 text-left border-collapse"
                      style={{ tableLayout: "fixed", width: `${totalContributionsTableWidth}px`, minWidth: "100%" }}
                    >
                      <thead className="bg-slate-50">
                        <tr>
                          {!contributionsHiddenCols.data && (
                            <th 
                              scope="col" 
                              onClick={() => handleSort('data')} 
                              style={{ width: `${contributionsColWidths.data}px`, minWidth: `${contributionsColWidths.data}px` }}
                              className="relative group cursor-pointer hover:bg-slate-100 transition-colors px-4 py-4 text-[10px] font-black text-slate-500 uppercase tracking-wider select-none"
                            >
                              <div className="flex items-center justify-between pr-2">
                                <div className="flex items-center gap-1 min-w-0">
                                  <span className="truncate">Data</span>
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      toggleContributionCol('data');
                                    }}
                                    title="Ocultar coluna Data"
                                    className="opacity-0 group-hover:opacity-100 p-0.5 hover:bg-slate-200/80 rounded text-slate-400 hover:text-slate-700 transition-all"
                                  >
                                    <EyeOff size={11} />
                                  </button>
                                </div>
                                {getSortIcon('data')}
                              </div>
                              <div
                                onMouseDown={(e) => handleColResizeStart(e, 'contributions', 'data', 70)}
                                onClick={(e) => e.stopPropagation()}
                                onDoubleClick={(e) => {
                                  e.stopPropagation();
                                  setContributionsColWidths(prev => ({ ...prev, data: DEFAULT_CONTRIBUTIONS_COL_WIDTHS.data }));
                                }}
                                title="Arraste para redimensionar (duplo clique para restaurar)"
                                className="absolute right-0 top-0 bottom-0 w-3 cursor-col-resize select-none flex items-center justify-center hover:bg-indigo-100/70 active:bg-indigo-300 z-10"
                              >
                                <div className="w-[1.5px] h-4 bg-slate-300 group-hover:bg-indigo-500 rounded-full transition-colors" />
                              </div>
                            </th>
                          )}
                          {selectedTomada?.tipoResolucao === "alteracao" && !contributionsHiddenCols.texto_atual && (
                            <th 
                              scope="col" 
                              onClick={() => handleSort('texto_atual')} 
                              style={{ width: `${contributionsColWidths.texto_atual}px`, minWidth: `${contributionsColWidths.texto_atual}px` }}
                              className="relative group cursor-pointer hover:bg-slate-100 transition-colors px-4 py-4 text-[10px] font-black text-slate-500 uppercase tracking-wider select-none"
                            >
                              <div className="flex items-center justify-between pr-2">
                                <div className="flex items-center gap-1 min-w-0">
                                  <span className="truncate">Texto Atual (Vigente)</span>
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      toggleContributionCol('texto_atual');
                                    }}
                                    title="Ocultar coluna Texto Atual"
                                    className="opacity-0 group-hover:opacity-100 p-0.5 hover:bg-slate-200/80 rounded text-slate-400 hover:text-slate-700 transition-all"
                                  >
                                    <EyeOff size={11} />
                                  </button>
                                </div>
                                {getSortIcon('texto_atual')}
                              </div>
                              <div
                                onMouseDown={(e) => handleColResizeStart(e, 'contributions', 'texto_atual', 120)}
                                onClick={(e) => e.stopPropagation()}
                                onDoubleClick={(e) => {
                                  e.stopPropagation();
                                  setContributionsColWidths(prev => ({ ...prev, texto_atual: DEFAULT_CONTRIBUTIONS_COL_WIDTHS.texto_atual }));
                                }}
                                title="Arraste para redimensionar (duplo clique para restaurar)"
                                className="absolute right-0 top-0 bottom-0 w-3 cursor-col-resize select-none flex items-center justify-center hover:bg-indigo-100/70 active:bg-indigo-300 z-10"
                              >
                                <div className="w-[1.5px] h-4 bg-slate-300 group-hover:bg-indigo-500 rounded-full transition-colors" />
                              </div>
                            </th>
                          )}
                          {!contributionsHiddenCols.dispositivo && (
                            <th 
                              scope="col" 
                              onClick={() => handleSort('dispositivo')} 
                              style={{ width: `${contributionsColWidths.dispositivo}px`, minWidth: `${contributionsColWidths.dispositivo}px` }}
                              className="relative group cursor-pointer hover:bg-slate-100 transition-colors px-4 py-4 text-[10px] font-black text-slate-500 uppercase tracking-wider select-none"
                            >
                              <div className="flex items-center justify-between pr-2">
                                <div className="flex items-center gap-1 min-w-0">
                                  <span className="truncate">Texto Proposto em Consulta (Minuta)</span>
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      toggleContributionCol('dispositivo');
                                    }}
                                    title="Ocultar coluna Texto Proposto"
                                    className="opacity-0 group-hover:opacity-100 p-0.5 hover:bg-slate-200/80 rounded text-slate-400 hover:text-slate-700 transition-all"
                                  >
                                    <EyeOff size={11} />
                                  </button>
                                </div>
                                {getSortIcon('dispositivo')}
                              </div>
                              <div
                                onMouseDown={(e) => handleColResizeStart(e, 'contributions', 'dispositivo', 120)}
                                onClick={(e) => e.stopPropagation()}
                                onDoubleClick={(e) => {
                                  e.stopPropagation();
                                  setContributionsColWidths(prev => ({ ...prev, dispositivo: DEFAULT_CONTRIBUTIONS_COL_WIDTHS.dispositivo }));
                                }}
                                title="Arraste para redimensionar (duplo clique para restaurar)"
                                className="absolute right-0 top-0 bottom-0 w-3 cursor-col-resize select-none flex items-center justify-center hover:bg-indigo-100/70 active:bg-indigo-300 z-10"
                              >
                                <div className="w-[1.5px] h-4 bg-slate-300 group-hover:bg-indigo-500 rounded-full transition-colors" />
                              </div>
                            </th>
                          )}
                          {!contributionsHiddenCols.texto_contribuicao && (
                            <th 
                              scope="col" 
                              onClick={() => handleSort('texto_contribuicao')} 
                              style={{ width: `${contributionsColWidths.texto_contribuicao}px`, minWidth: `${contributionsColWidths.texto_contribuicao}px` }}
                              className="relative group cursor-pointer hover:bg-slate-100 transition-colors px-4 py-4 text-[10px] font-black text-slate-500 uppercase tracking-wider select-none"
                            >
                              <div className="flex items-center justify-between pr-2">
                                <div className="flex items-center gap-1 min-w-0">
                                  <span className="truncate">Texto da Contribuição Sugerida</span>
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      toggleContributionCol('texto_contribuicao');
                                    }}
                                    title="Ocultar coluna Texto da Contribuição"
                                    className="opacity-0 group-hover:opacity-100 p-0.5 hover:bg-slate-200/80 rounded text-slate-400 hover:text-slate-700 transition-all"
                                  >
                                    <EyeOff size={11} />
                                  </button>
                                </div>
                                {getSortIcon('texto_contribuicao')}
                              </div>
                              <div
                                onMouseDown={(e) => handleColResizeStart(e, 'contributions', 'texto_contribuicao', 120)}
                                onClick={(e) => e.stopPropagation()}
                                onDoubleClick={(e) => {
                                  e.stopPropagation();
                                  setContributionsColWidths(prev => ({ ...prev, texto_contribuicao: DEFAULT_CONTRIBUTIONS_COL_WIDTHS.texto_contribuicao }));
                                }}
                                title="Arraste para redimensionar (duplo clique para restaurar)"
                                className="absolute right-0 top-0 bottom-0 w-3 cursor-col-resize select-none flex items-center justify-center hover:bg-indigo-100/70 active:bg-indigo-300 z-10"
                              >
                                <div className="w-[1.5px] h-4 bg-slate-300 group-hover:bg-indigo-500 rounded-full transition-colors" />
                              </div>
                            </th>
                          )}
                          {!contributionsHiddenCols.justificativa && (
                            <th 
                              scope="col" 
                              onClick={() => handleSort('justificativa')} 
                              style={{ width: `${contributionsColWidths.justificativa}px`, minWidth: `${contributionsColWidths.justificativa}px` }}
                              className="relative group cursor-pointer hover:bg-slate-100 transition-colors px-4 py-4 text-[10px] font-black text-slate-500 uppercase tracking-wider select-none"
                            >
                              <div className="flex items-center justify-between pr-2">
                                <div className="flex items-center gap-1 min-w-0">
                                  <span className="truncate">Justificativa da Contribuição</span>
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      toggleContributionCol('justificativa');
                                    }}
                                    title="Ocultar coluna Justificativa da Contribuição"
                                    className="opacity-0 group-hover:opacity-100 p-0.5 hover:bg-slate-200/80 rounded text-slate-400 hover:text-slate-700 transition-all"
                                  >
                                    <EyeOff size={11} />
                                  </button>
                                </div>
                                {getSortIcon('justificativa')}
                              </div>
                              <div
                                onMouseDown={(e) => handleColResizeStart(e, 'contributions', 'justificativa', 120)}
                                onClick={(e) => e.stopPropagation()}
                                onDoubleClick={(e) => {
                                  e.stopPropagation();
                                  setContributionsColWidths(prev => ({ ...prev, justificativa: DEFAULT_CONTRIBUTIONS_COL_WIDTHS.justificativa }));
                                }}
                                title="Arraste para redimensionar (duplo clique para restaurar)"
                                className="absolute right-0 top-0 bottom-0 w-3 cursor-col-resize select-none flex items-center justify-center hover:bg-indigo-100/70 active:bg-indigo-300 z-10"
                              >
                                <div className="w-[1.5px] h-4 bg-slate-300 group-hover:bg-indigo-500 rounded-full transition-colors" />
                              </div>
                            </th>
                          )}
                          {!contributionsHiddenCols.participante && (
                            <th 
                              scope="col" 
                              onClick={() => handleSort('participante')} 
                              style={{ width: `${contributionsColWidths.participante}px`, minWidth: `${contributionsColWidths.participante}px` }}
                              className="relative group cursor-pointer hover:bg-slate-100 transition-colors px-4 py-4 text-[10px] font-black text-slate-500 uppercase tracking-wider select-none"
                            >
                              <div className="flex items-center justify-between pr-2">
                                <div className="flex items-center gap-1 min-w-0">
                                  <span className="truncate">Participante</span>
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      toggleContributionCol('participante');
                                    }}
                                    title="Ocultar coluna Participante"
                                    className="opacity-0 group-hover:opacity-100 p-0.5 hover:bg-slate-200/80 rounded text-slate-400 hover:text-slate-700 transition-all"
                                  >
                                    <EyeOff size={11} />
                                  </button>
                                </div>
                                {getSortIcon('participante')}
                              </div>
                              <div
                                onMouseDown={(e) => handleColResizeStart(e, 'contributions', 'participante', 100)}
                                onClick={(e) => e.stopPropagation()}
                                onDoubleClick={(e) => {
                                  e.stopPropagation();
                                  setContributionsColWidths(prev => ({ ...prev, participante: DEFAULT_CONTRIBUTIONS_COL_WIDTHS.participante }));
                                }}
                                title="Arraste para redimensionar (duplo clique para restaurar)"
                                className="absolute right-0 top-0 bottom-0 w-3 cursor-col-resize select-none flex items-center justify-center hover:bg-indigo-100/70 active:bg-indigo-300 z-10"
                              >
                                <div className="w-[1.5px] h-4 bg-slate-300 group-hover:bg-indigo-500 rounded-full transition-colors" />
                              </div>
                            </th>
                          )}
                          {!contributionsHiddenCols.parecer && (
                            <th 
                              scope="col" 
                              onClick={() => handleSort('parecer')} 
                              style={{ width: `${contributionsColWidths.parecer}px`, minWidth: `${contributionsColWidths.parecer}px` }}
                              className="relative group cursor-pointer hover:bg-slate-100 transition-colors px-4 py-4 text-[10px] font-black text-slate-500 uppercase tracking-wider select-none"
                            >
                              <div className="flex items-center justify-between pr-2">
                                <div className="flex items-center gap-1 min-w-0">
                                  <span className="truncate">Parecer</span>
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      toggleContributionCol('parecer');
                                    }}
                                    title="Ocultar coluna Parecer"
                                    className="opacity-0 group-hover:opacity-100 p-0.5 hover:bg-slate-200/80 rounded text-slate-400 hover:text-slate-700 transition-all"
                                  >
                                    <EyeOff size={11} />
                                  </button>
                                </div>
                                {getSortIcon('parecer')}
                              </div>
                              <div
                                onMouseDown={(e) => handleColResizeStart(e, 'contributions', 'parecer', 90)}
                                onClick={(e) => e.stopPropagation()}
                                onDoubleClick={(e) => {
                                  e.stopPropagation();
                                  setContributionsColWidths(prev => ({ ...prev, parecer: DEFAULT_CONTRIBUTIONS_COL_WIDTHS.parecer }));
                                }}
                                title="Arraste para redimensionar (duplo clique para restaurar)"
                                className="absolute right-0 top-0 bottom-0 w-3 cursor-col-resize select-none flex items-center justify-center hover:bg-indigo-100/70 active:bg-indigo-300 z-10"
                              >
                                <div className="w-[1.5px] h-4 bg-slate-300 group-hover:bg-indigo-500 rounded-full transition-colors" />
                              </div>
                            </th>
                          )}
                          {!contributionsHiddenCols.justificativa_tecnica && (
                            <th 
                              scope="col" 
                              onClick={() => handleSort('justificativa_tecnica')} 
                              style={{ width: `${contributionsColWidths.justificativa_tecnica}px`, minWidth: `${contributionsColWidths.justificativa_tecnica}px` }}
                              className="relative group cursor-pointer hover:bg-slate-100 transition-colors px-4 py-4 text-[10px] font-black text-slate-500 uppercase tracking-wider select-none"
                            >
                              <div className="flex items-center justify-between pr-2">
                                <div className="flex items-center gap-1 min-w-0">
                                  <span className="truncate">Justificativa Técnica</span>
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      toggleContributionCol('justificativa_tecnica');
                                    }}
                                    title="Ocultar coluna Justificativa Técnica"
                                    className="opacity-0 group-hover:opacity-100 p-0.5 hover:bg-slate-200/80 rounded text-slate-400 hover:text-slate-700 transition-all"
                                  >
                                    <EyeOff size={11} />
                                  </button>
                                </div>
                                {getSortIcon('justificativa_tecnica')}
                              </div>
                              <div
                                onMouseDown={(e) => handleColResizeStart(e, 'contributions', 'justificativa_tecnica', 120)}
                                onClick={(e) => e.stopPropagation()}
                                onDoubleClick={(e) => {
                                  e.stopPropagation();
                                  setContributionsColWidths(prev => ({ ...prev, justificativa_tecnica: DEFAULT_CONTRIBUTIONS_COL_WIDTHS.justificativa_tecnica }));
                                }}
                                title="Arraste para redimensionar (duplo clique para restaurar)"
                                className="absolute right-0 top-0 bottom-0 w-3 cursor-col-resize select-none flex items-center justify-center hover:bg-indigo-100/70 active:bg-indigo-300 z-10"
                              >
                                <div className="w-[1.5px] h-4 bg-slate-300 group-hover:bg-indigo-500 rounded-full transition-colors" />
                              </div>
                            </th>
                          )}
                          {!contributionsHiddenCols.texto_final && (
                            <th 
                              scope="col" 
                              onClick={() => handleSort('texto_final')} 
                              style={{ width: `${contributionsColWidths.texto_final}px`, minWidth: `${contributionsColWidths.texto_final}px` }}
                              className="relative group cursor-pointer hover:bg-slate-100 transition-colors px-4 py-4 text-[10px] font-black text-slate-500 uppercase tracking-wider select-none"
                            >
                              <div className="flex items-center justify-between pr-2">
                                <div className="flex items-center gap-1 min-w-0">
                                  <span className="truncate">Texto Final do Dispositivo</span>
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      toggleContributionCol('texto_final');
                                    }}
                                    title="Ocultar coluna Texto Final"
                                    className="opacity-0 group-hover:opacity-100 p-0.5 hover:bg-slate-200/80 rounded text-slate-400 hover:text-slate-700 transition-all"
                                  >
                                    <EyeOff size={11} />
                                  </button>
                                </div>
                                {getSortIcon('texto_final')}
                              </div>
                              <div
                                onMouseDown={(e) => handleColResizeStart(e, 'contributions', 'texto_final', 120)}
                                onClick={(e) => e.stopPropagation()}
                                onDoubleClick={(e) => {
                                  e.stopPropagation();
                                  setContributionsColWidths(prev => ({ ...prev, texto_final: DEFAULT_CONTRIBUTIONS_COL_WIDTHS.texto_final }));
                                }}
                                title="Arraste para redimensionar (duplo clique para restaurar)"
                                className="absolute right-0 top-0 bottom-0 w-3 cursor-col-resize select-none flex items-center justify-center hover:bg-indigo-100/70 active:bg-indigo-300 z-10"
                              >
                                <div className="w-[1.5px] h-4 bg-slate-300 group-hover:bg-indigo-500 rounded-full transition-colors" />
                              </div>
                            </th>
                          )}
                        </tr>
                      </thead>
                      <tbody className="bg-white divide-y divide-slate-200">
                        {sortedContributions.map(c => {
                          const artIndex = currentArticles.findIndex(a => String(a.id) === String(c.articleId));
                          const originalArticle = artIndex !== -1 ? currentArticles[artIndex] : undefined;
                          const originalText = originalArticle ? (originalArticle.proposedText !== undefined ? originalArticle.proposedText : originalArticle.originalText) : "Artigo não encontrado";
                          const isTableContrib = originalArticle?.contentType === 'table' || isTableJson(c.proposedText) || isTableJson(originalText);
                          
                          const diffResult = !isTableContrib ? getSmartDiff(originalText, c.proposedText || "") : [];
                          const fText = originalArticle?.finalText || originalText;
                          const isTableFinal = originalArticle?.contentType === 'table' || isTableJson(originalArticle?.finalText);
                          const finalDiffParts = !isTableFinal ? getSmartDiff(originalText, fText) : [];
                          
                          const isOriginalTable = originalArticle?.contentType === 'table' || isTableJson(originalArticle?.originalText);
                          const isPropostaTable = originalArticle?.contentType === 'table' || isTableJson(originalText);
                          const isSuppressingContrib = c.isSuppressing || !c.proposedText?.trim();

                          return (
                            <tr key={c.id} className="hover:bg-slate-50/40 transition-colors align-top">
                              {!contributionsHiddenCols.data && (
                                <td className="px-4 py-4 whitespace-nowrap text-xs text-slate-500 font-medium">
                                  {formatDateBr(c.createdAt)}
                                </td>
                              )}
                              {selectedTomada?.tipoResolucao === "alteracao" && !contributionsHiddenCols.texto_atual && (
                                <td className="px-4 py-4 text-xs text-slate-600 leading-relaxed font-normal">
                                  {isOriginalTable ? (
                                    <TableModalPreview 
                                      data={originalArticle?.originalText}
                                      variant="vigente"
                                      badgeLabel="Vigente"
                                      title={parseTableData(originalArticle?.originalText).title || `Tabela Vigente - Disp. #${artIndex !== -1 ? artIndex + 1 : "?"}`}
                                      buttonText="Ver Tabela Atual"
                                    />
                                  ) : (
                                    <div className="whitespace-pre-line">
                                      {originalArticle?.originalText || <span className="text-slate-400 italic">Sem texto original cadastrado</span>}
                                    </div>
                                  )}
                                </td>
                              )}
                              {!contributionsHiddenCols.dispositivo && (
                                <td className="px-4 py-4 text-xs">
                                  <div className="mb-1.5">
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-black bg-slate-100 text-slate-700 border border-slate-200 uppercase tracking-wider">
                                      Dispositivo #{artIndex !== -1 ? artIndex + 1 : "?"}
                                    </span>
                                  </div>
                                  {isPropostaTable ? (
                                    <TableModalPreview 
                                      data={originalArticle?.proposedText !== undefined ? originalArticle.proposedText : originalText}
                                      originalData={selectedTomada?.tipoResolucao === "alteracao" && originalArticle?.originalText ? originalArticle.originalText : undefined}
                                      variant="proposta"
                                      badgeLabel="Minuta"
                                      title={parseTableData(originalArticle?.proposedText || originalText).title || `Tabela Minuta - Disp. #${artIndex !== -1 ? artIndex + 1 : "?"}`}
                                      buttonText="Ver Tabela da Minuta"
                                    />
                                  ) : (
                                    <div className="text-slate-700 whitespace-pre-line leading-relaxed font-normal">
                                      {selectedTomada?.tipoResolucao === "alteracao" && originalArticle?.originalText
                                        ? renderDiffInline(originalArticle.originalText, originalArticle.proposedText, originalArticle?.contentType)
                                        : originalText}
                                    </div>
                                  )}
                                </td>
                              )}
                              {!contributionsHiddenCols.texto_contribuicao && (
                                <td className="px-4 py-4 text-xs">
                                  {isTableContrib ? (
                                    isSuppressingContrib ? (
                                      <div className="p-2.5 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-700 font-bold flex items-center gap-1.5">
                                        <X size={14} className="text-rose-600 shrink-0" />
                                        <span>Supressão Integral da Tabela</span>
                                      </div>
                                    ) : (
                                      <TableModalPreview 
                                        data={(c.proposedText !== undefined && c.proposedText !== null ? c.proposedText : originalText)}
                                        originalData={originalText && originalText !== c.proposedText ? originalText : undefined}
                                        variant="contribuicao"
                                        badgeLabel="Sugestão"
                                        title={parseTableData((c.proposedText !== undefined && c.proposedText !== null ? c.proposedText : originalText)).title || `Sugestão de Tabela - Disp. #${artIndex !== -1 ? artIndex + 1 : "?"}`}
                                        buttonText="Ver Sugestão & Destaques"
                                      />
                                    )
                                  ) : (
                                    <div className="text-slate-800 font-medium whitespace-pre-line leading-relaxed">
                                      {diffResult.map((part, index) => {
                                        if (part.added) {
                                          return (
                                            <span key={index} className="text-emerald-700 font-semibold underline decoration-2 decoration-emerald-500/50 underline-offset-2 break-words">
                                              {part.value}
                                            </span>
                                          )
                                        }
                                        if (part.removed) {
                                          return (
                                            <span key={index} className="text-rose-950 bg-rose-100 border border-rose-300 px-1 py-0.5 rounded line-through decoration-rose-600  inline-block font-medium">
                                              {part.value}
                                            </span>
                                          )
                                        }
                                        return <span key={index}>{part.value}</span>;
                                      })}
                                    </div>
                                  )}
                                </td>
                              )}
                              {!contributionsHiddenCols.justificativa && (
                                <td className="px-4 py-4 text-xs text-slate-700 whitespace-pre-line leading-relaxed">
                                  {c.justification}
                                </td>
                              )}
                              {!contributionsHiddenCols.participante && (
                                <td className="px-4 py-4 text-xs font-bold text-slate-800">
                                  <div className="flex items-start gap-2.5">
                                    <div className={cn(
                                      "w-7 h-7 rounded-full flex items-center justify-center text-[10px] font-black shrink-0 mt-0.5",
                                      c.originType === 'oral' ? "bg-purple-100 text-purple-800" :
                                      c.originType === 'documental' ? "bg-amber-100 text-amber-800" :
                                      c.originType === 'email' ? "bg-sky-100 text-sky-800" : "bg-slate-100 text-slate-700"
                                    )}>
                                      {c.originType === 'oral' ? <Mic size={13} /> : (c.authorName || "P").charAt(0).toUpperCase()}
                                    </div>
                                    <div className="min-w-0 space-y-1">
                                      <div className="line-clamp-1 text-slate-900 font-bold">{c.authorName}</div>
                                      <div>
                                        {c.originType === 'oral' ? (
                                          <span className="inline-flex items-center gap-1 text-[9px] font-black uppercase tracking-wider px-1.5 py-0.5 rounded bg-purple-100 text-purple-800 border border-purple-200">
                                            <Mic size={9} /> Oral (Audiência)
                                          </span>
                                        ) : c.originType === 'documental' ? (
                                          <span className="inline-flex items-center gap-1 text-[9px] font-black uppercase tracking-wider px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 border border-amber-200">
                                            <FileText size={9} /> Ofício / Doc.
                                          </span>
                                        ) : c.originType === 'email' ? (
                                          <span className="inline-flex items-center gap-1 text-[9px] font-black uppercase tracking-wider px-1.5 py-0.5 rounded bg-sky-100 text-sky-800 border border-sky-200">
                                            <Mail size={9} /> E-mail
                                          </span>
                                        ) : (
                                          <span className="inline-flex items-center gap-1 text-[9px] font-black uppercase tracking-wider px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-700 border border-indigo-200">
                                            💻 Online
                                          </span>
                                        )}
                                      </div>
                                      {c.authorInstitution && (
                                        <div className="text-[10px] text-slate-600 font-medium truncate flex items-center gap-1">
                                          <Building size={10} /> {c.authorInstitution}
                                        </div>
                                      )}
                                      {c.protocolNumber && (
                                        <div className="text-[9px] text-slate-500 font-bold truncate">Ref: {c.protocolNumber}</div>
                                      )}
                                      {c.registeredByName && (
                                        <div className="text-[9px] text-slate-400 italic truncate">Cadastrado por: {c.registeredByName}</div>
                                      )}
                                    </div>
                                  </div>
                                </td>
                              )}
                              {!contributionsHiddenCols.parecer && (
                                <td className="px-4 py-4 text-xs">
                                  {c.decision ? (
                                    <span className={cn(
                                      "inline-flex items-center gap-1 text-[10px] font-black uppercase tracking-wider px-2.5 py-1 rounded-lg border whitespace-nowrap",
                                      c.decision === "Acatada" ? "bg-emerald-50 text-emerald-700 border-emerald-200" :
                                      (c.decision === "Acatada Parcialmente" || c.decision === "Parcialmente Acatada") ? "bg-amber-50 text-amber-700 border-amber-200" :
                                      c.decision === "Não Acatada" ? "bg-rose-50 text-rose-700 border-rose-200" :
                                      c.decision === "Prejudicada" ? "bg-slate-100 text-slate-700 border-slate-300" :
                                      c.decision === "Retida para Estudos Adicionais" ? "bg-indigo-50 text-indigo-700 border-indigo-200" :
                                      c.decision === "Devolvida para Justificativas Adicionais" ? "bg-orange-50 text-orange-700 border-orange-200" :
                                      "bg-slate-100 text-slate-600 border-slate-200"
                                    )}>
                                      {c.decision === "Acatada" || c.decision === "Acatada Parcialmente" ? (
                                        <CheckCircle2 size={12} className="text-emerald-600 shrink-0" />
                                      ) : c.decision === "Não Acatada" ? (
                                        <X size={12} className="text-rose-600 shrink-0" />
                                      ) : null}
                                      {c.decision}
                                    </span>
                                  ) : (
                                    <span className="inline-flex items-center gap-1 text-[10px] font-bold text-slate-400 italic bg-slate-50 px-2 py-1 rounded-lg border border-slate-200 whitespace-nowrap">
                                      Aguardando Análise
                                    </span>
                                  )}
                                </td>
                              )}
                              {!contributionsHiddenCols.justificativa_tecnica && (
                                <td className="px-4 py-4 text-xs">
                                  {(c.technicalJustification || originalArticle?.finalJustification) ? (
                                    <div className="text-slate-700 whitespace-pre-line leading-relaxed">
                                      {c.technicalJustification || originalArticle?.finalJustification}
                                    </div>
                                  ) : (
                                    <span className="text-slate-400 italic text-[11px]">Pendente de justificativa técnica</span>
                                  )}
                                </td>
                              )}
                              {!contributionsHiddenCols.texto_final && (
                                <td className="px-4 py-4 text-xs">
                                  {originalArticle?.finalText ? (
                                    isTableFinal ? (
                                      <TableModalPreview 
                                        data={originalArticle.finalText}
                                        originalData={originalText}
                                        variant="final"
                                        badgeLabel="Texto Final"
                                        title={parseTableData(originalArticle.finalText).title || `Tabela Final - Disp. #${artIndex !== -1 ? artIndex + 1 : "?"}`}
                                        buttonText="Ver Tabela Final"
                                      />
                                    ) : (
                                      <div className="text-slate-800 font-medium whitespace-pre-line leading-relaxed bg-indigo-50/30 p-2.5 rounded-lg border border-indigo-100/60">
                                        {finalDiffParts.map((part, pIdx) => {
                                          if (part.added) {
                                            return <span key={pIdx} className="text-emerald-700 font-semibold underline decoration-2 decoration-emerald-500/50 underline-offset-2 break-words">{part.value}</span>;
                                          }
                                          if (part.removed) {
                                            return <span key={pIdx} className="text-rose-500/80 line-through decoration-rose-500/80 font-medium break-words">{part.value}</span>;
                                          }
                                          return <span key={pIdx}>{part.value}</span>;
                                        })}
                                      </div>
                                    )
                                  ) : (
                                    <span className="text-slate-400 italic text-[11px] font-normal">Aguardando revisão final</span>
                                  )}
                                </td>
                              )}
                            </tr>
                          )
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              );
            })()}
          </div>
        )}

        {activeView === "technical_analysis" && (
          <div className="space-y-6 w-full">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-6">
              <div className="flex items-center gap-4">
                <button onClick={() => { setActiveView("list"); setSelectedTomada(null); }} className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl transition-all flex items-center gap-2 text-sm shadow-sm">
                  <ArrowLeft size={16} /> Voltar
                </button>
                <h3 className="text-lg font-black text-slate-800 uppercase tracking-tight flex items-center gap-2">
                  <CheckCircle2 className="text-emerald-600" size={20} />
                  Análise Técnica das Contribuições
                </h3>
              </div>
              <div className="flex bg-slate-100 p-1 rounded-xl shadow-inner border border-slate-200/60 overflow-hidden">
                {canViewAnalise && (
                  <button 
                    onClick={() => setAnalysisTab("contribuicoes")}
                    className={cn(
                      "px-4 py-2 rounded-lg text-[10px] sm:text-xs font-black uppercase tracking-wider transition-all flex items-center gap-2 outline-none",
                      analysisTab === "contribuicoes" ? "bg-white text-indigo-700 shadow-sm border border-slate-200/60" : "text-slate-500 hover:text-slate-700"
                    )}
                  >
                    <MessageSquare size={14} /> Contribuições
                  </button>
                )}
                {canViewPainel && (
                  <button 
                    onClick={() => setAnalysisTab("painel")}
                    className={cn(
                      "px-4 py-2 rounded-lg text-[10px] sm:text-xs font-black uppercase tracking-wider transition-all flex items-center gap-2 outline-none",
                      analysisTab === "painel" ? "bg-white text-indigo-700 shadow-sm border border-slate-200/60" : "text-slate-500 hover:text-slate-700"
                    )}
                  >
                    <BarChart2 size={14} /> Painel das Contribuições
                  </button>
                )}
                {canViewMinuta && (
                  <>
                    <button 
                      onClick={() => setAnalysisTab("nota_tecnica")}
                      className={cn(
                        "px-4 py-2 rounded-lg text-[10px] sm:text-xs font-black uppercase tracking-wider transition-all flex items-center gap-2 outline-none",
                        analysisTab === "nota_tecnica" ? "bg-white text-indigo-700 shadow-sm border border-slate-200/60" : "text-slate-500 hover:text-slate-700"
                      )}
                    >
                      <FileText size={14} /> Nota Técnica
                    </button>
                    <button 
                      onClick={() => setAnalysisTab("minuta")}
                      className={cn(
                        "px-4 py-2 rounded-lg text-[10px] sm:text-xs font-black uppercase tracking-wider transition-all flex items-center gap-2 outline-none",
                        analysisTab === "minuta" ? "bg-white text-indigo-700 shadow-sm border border-slate-200/60" : "text-slate-500 hover:text-slate-700"
                      )}
                    >
                      <ScrollText size={14} /> Minuta da Resolução
                    </button>
                  </>
                )}
              </div>
            </div>

            {analysisTab === "contribuicoes" && (() => {
              const articlesWithContributions = currentArticles.filter(art => {
                const artsContribs = tomadaContributions.filter(c => String(c.articleId) === String(art.id));
                return artsContribs.length > 0;
              });
              const fullyAnalyzedCount = articlesWithContributions.filter(art => {
                const artsContribs = tomadaContributions.filter(c => String(c.articleId) === String(art.id));
                return artsContribs.every(c => c.decision);
              }).length;
              const totalWithContributions = articlesWithContributions.length;

              const finalizedTextCount = currentArticles.filter(art => Boolean(art.finalText && art.finalText.trim().length > 0)).length;
              const totalArticlesCount = currentArticles.length;

              const filteredAnalysisArticles = currentArticles.filter(art => {
                const artsContribs = tomadaContributions.filter(c => String(c.articleId) === String(art.id));
                
                // Filtro de Dispositivo
                if (analysisDeviceFilter !== "todos" && String(art.id) !== analysisDeviceFilter) return false;

                // Filtro de Assunto
                if (analysisSubjectFilter !== "todos") {
                  if (analysisSubjectFilter === "sem_assunto") {
                    if (art.subjectIds && art.subjectIds.length > 0) return false;
                  } else {
                    if (!art.subjectIds || !art.subjectIds.includes(analysisSubjectFilter)) return false;
                  }
                }

                // Filtros avançados nas contribuições
                const matchesAdvancedFilters = artsContribs.some(c => {
                  if (analysisComplexityFilter !== "todos" && (c.complexity || "Não Classificado") !== analysisComplexityFilter) return false;
                  if (analysisDecisionFilter !== "todos") {
                    const currentDecision = (!c.decision || c.decision === "Pendente") ? "Pendente Análise da Equipe" : c.decision;
                    if (analysisDecisionFilter === "Parcialmente Acatada" || analysisDecisionFilter === "Acatada Parcialmente") {
                      if (currentDecision !== "Parcialmente Acatada" && currentDecision !== "Acatada Parcialmente") return false;
                    } else if (currentDecision !== analysisDecisionFilter) {
                      return false;
                    }
                  }
                  if (analysisParticipantFilter !== "todos" && c.authorName !== analysisParticipantFilter) return false;
                  if (analysisContentFilter.trim()) {
                    const search = analysisContentFilter.toLowerCase();
                    if (!c.proposedText.toLowerCase().includes(search) && !(c.justification && c.justification.toLowerCase().includes(search))) return false;
                  }
                  return true;
                });

                const hasAdvancedFilters = analysisComplexityFilter !== "todos" || analysisDecisionFilter !== "todos" || analysisParticipantFilter !== "todos" || analysisContentFilter.trim() !== "";
                
                if (hasAdvancedFilters && !matchesAdvancedFilters) return false;

                if (analysisArticleFilter !== "todos") {
                  if (artsContribs.length === 0) return false;
                  const isFullyAnalyzed = artsContribs.every(c => c.decision);
                  if (analysisArticleFilter === "analisados" && !isFullyAnalyzed) return false;
                  if (analysisArticleFilter === "pendentes" && isFullyAnalyzed) return false;
                }
                
                return true;
              });

              return (
                <div className="space-y-6">
                  {/* Painel de Destaque e Filtro dos Dispositivos Analisados */}
                  <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-black uppercase tracking-wider text-slate-500">CONTRIBUIÇÕES ANALISADAS</span>
                          {fullyAnalyzedCount > 0 ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black bg-emerald-100 text-emerald-800 uppercase tracking-wider border border-emerald-200">
                              <CheckCircle2 size={12} className="text-emerald-600" /> {fullyAnalyzedCount} {fullyAnalyzedCount === 1 ? 'dispositivo analisado' : 'dispositivos analisados'}
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-600">
                              Nenhuma análise concluída ainda
                            </span>
                          )}
                        </div>
                        <p className="text-sm text-slate-600 font-medium mt-1">
                          Você analisou contribuições em <strong className="text-emerald-700 font-bold">{fullyAnalyzedCount}</strong> de <strong className="text-slate-900 font-bold">{totalWithContributions}</strong> dispositivos com contribuições.
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5 bg-slate-100 p-1.5 rounded-xl shrink-0">
                        <button
                          onClick={() => setAnalysisArticleFilter("todos")}
                          className={cn(
                            "px-3 py-1.5 rounded-lg text-xs font-bold transition-all",
                            analysisArticleFilter === "todos"
                              ? "bg-white text-slate-900 shadow-sm"
                              : "text-slate-600 hover:text-slate-900"
                          )}
                        >
                          Todos ({currentArticles.length})
                        </button>
                        <button
                          onClick={() => setAnalysisArticleFilter("analisados")}
                          className={cn(
                            "px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1",
                            analysisArticleFilter === "analisados"
                              ? "bg-white text-emerald-700 shadow-sm"
                              : "text-slate-600 hover:text-emerald-600"
                          )}
                        >
                          <CheckCircle2 size={14} /> Analisados ({fullyAnalyzedCount})
                        </button>
                        <button
                          onClick={() => setAnalysisArticleFilter("pendentes")}
                          className={cn(
                            "px-3 py-1.5 rounded-lg text-xs font-bold transition-all",
                            analysisArticleFilter === "pendentes"
                              ? "bg-white text-rose-700 shadow-sm"
                              : "text-slate-600 hover:text-rose-600"
                          )}
                        >
                          Pendentes ({totalWithContributions - fullyAnalyzedCount})
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Painel de Destaque dos Dispositivos com Texto Final */}
                  <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-black uppercase tracking-wider text-slate-500">TEXTO FINAL CONCLUÍDO</span>
                          {finalizedTextCount > 0 ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black bg-indigo-100 text-indigo-800 uppercase tracking-wider border border-indigo-200">
                              <CheckCircle2 size={12} className="text-indigo-600" /> {finalizedTextCount} {finalizedTextCount === 1 ? 'redação finalizada' : 'redações finalizadas'}
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-600">
                              Nenhuma redação finalizada ainda
                            </span>
                          )}
                        </div>
                        <p className="text-sm text-slate-600 font-medium mt-1">
                          Você redigiu o texto final de <strong className="text-indigo-700 font-bold">{finalizedTextCount}</strong> de <strong className="text-slate-900 font-bold">{totalArticlesCount}</strong> dispositivos da norma.
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Filtros Avançados */}
                  <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <div className="flex items-center gap-2">
                        <Search size={16} className="text-slate-400" />
                        <span className="text-xs font-black uppercase tracking-wider text-slate-500">Filtros Avançados das Contribuições</span>
                      </div>
                      {(analysisDeviceFilter !== "todos" || analysisSubjectFilter !== "todos" || analysisComplexityFilter !== "todos" || analysisDecisionFilter !== "todos" || analysisParticipantFilter !== "todos" || analysisContentFilter.trim() !== "") && (
                        <button
                          type="button"
                          onClick={() => {
                            setAnalysisDeviceFilter("todos");
                            setAnalysisSubjectFilter("todos");
                            setAnalysisContentFilter("");
                            setAnalysisComplexityFilter("todos");
                            setAnalysisDecisionFilter("todos");
                            setAnalysisParticipantFilter("todos");
                          }}
                          className="text-xs font-bold text-indigo-600 hover:text-indigo-800 hover:underline transition-colors"
                        >
                          Limpar filtros
                        </button>
                      )}
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                      {/* Linha 1 - Campo 1: Dispositivo */}
                      <div>
                        <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">Dispositivo</label>
                        <select 
                          value={analysisDeviceFilter}
                          onChange={(e) => setAnalysisDeviceFilter(e.target.value)}
                          className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-600 transition-all text-xs text-slate-700"
                        >
                          <option value="todos">Todos</option>
                          {currentArticles.map((art, idx) => {
                            return <option key={art.id} value={art.id}>{art.contentType === 'table' ? `Tabela #${idx + 1}` : `Dispositivo #${idx + 1}`}</option>;
                          })}
                        </select>
                      </div>

                      {/* Linha 1 - Campo 2: Assunto */}
                      <div>
                        <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">Assunto</label>
                        <select 
                          value={analysisSubjectFilter}
                          onChange={(e) => setAnalysisSubjectFilter(e.target.value)}
                          className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-600 transition-all text-xs text-slate-700"
                        >
                          <option value="todos">Todos</option>
                          {(selectedTomada?.subjects || []).map((s) => (
                            <option key={s.id} value={s.id}>{s.name}</option>
                          ))}
                          <option value="sem_assunto">Sem Assunto Vinculado</option>
                        </select>
                      </div>

                      {/* Linha 1 - Campo 3: Conteúdo */}
                      <div>
                        <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">Conteúdo</label>
                        <input 
                          type="text" 
                          placeholder="Buscar termo..."
                          value={analysisContentFilter}
                          onChange={(e) => setAnalysisContentFilter(e.target.value)}
                          className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-600 transition-all text-xs text-slate-700"
                        />
                      </div>

                      {/* Linha 2 - Campo 4: Complexidade */}
                      <div>
                        <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">Complexidade</label>
                        <select 
                          value={analysisComplexityFilter}
                          onChange={(e) => setAnalysisComplexityFilter(e.target.value)}
                          className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-600 transition-all text-xs text-slate-700"
                        >
                          <option value="todos">Todas</option>
                          <option value="Baixa">Baixa</option>
                          <option value="Média">Média</option>
                          <option value="Alta">Alta</option>
                        </select>
                      </div>

                      {/* Linha 2 - Campo 5: Parecer */}
                      <div>
                        <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">Parecer</label>
                        <select 
                          value={analysisDecisionFilter}
                          onChange={(e) => setAnalysisDecisionFilter(e.target.value)}
                          className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-600 transition-all text-xs text-slate-700"
                        >
                          <option value="todos">Todos</option>
                          <option value="Acatada">Acatada</option>
                          <option value="Parcialmente Acatada">Parcialmente Acatada</option>
                          <option value="Não Acatada">Não Acatada</option>
                          <option value="Prejudicada">Prejudicada</option>
                          <option value="Retida para Estudos Adicionais">Retida para Estudos Adicionais</option>
                          <option value="Devolvida para Justificativas Adicionais">Devolvida para Justificativas Adicionais</option>
                          <option value="Pendente Análise da Equipe">Pendente Análise da Equipe</option>
                        </select>
                      </div>

                      {/* Linha 2 - Campo 6: Participante */}
                      <div>
                        <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">Participante</label>
                        <select 
                          value={analysisParticipantFilter}
                          onChange={(e) => setAnalysisParticipantFilter(e.target.value)}
                          className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-600 transition-all text-xs text-slate-700"
                        >
                          <option value="todos">Todos</option>
                          {Array.from(new Set(tomadaContributions.map(c => c.authorName))).map(name => (
                            <option key={name} value={name}>{name}</option>
                          ))}
                        </select>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-2">
                    {filteredAnalysisArticles.map((art, index) => {
                      const artsContribs = tomadaContributions.filter(c => String(c.articleId) === String(art.id));
                      const actualArtIdx = currentArticles.findIndex(a => String(a.id) === String(art.id));
                      return (
                        <div key={art.id}>
                          <TechnicalAnalysisArticle
                            article={art}
                            articleIndex={actualArtIdx + 1}
                            subjects={selectedTomada?.subjects || []}
                            tipoResolucao={selectedTomada?.tipoResolucao}
                            contributions={artsContribs}
                            filters={{
                              complexity: analysisComplexityFilter,
                              decision: analysisDecisionFilter,
                              participant: analysisParticipantFilter,
                              content: analysisContentFilter
                            }}
                            handleUpdateAnalysis={handleUpdateAnalysis}
                            handleUpdateFinalAnalysis={handleUpdateFinalAnalysis}
      
                            showToast={showToast}
                          />
                        </div>
                      )
                    })}

                    {filteredAnalysisArticles.length === 0 && currentArticles.length > 0 && (
                      <div className="bg-white rounded-3xl border border-slate-200 p-12 text-center shadow-sm max-w-4xl mx-auto">
                        <CheckCircle2 className="w-12 h-12 text-slate-200 mx-auto mb-4" />
                        <h3 className="text-lg font-black text-slate-700">Nenhum dispositivo encontrado para este filtro</h3>
                        <p className="text-slate-500 text-sm mt-2 max-w-md mx-auto">
                          Altere o filtro acima para ver mais dispositivos.
                        </p>
                      </div>
                    )}

                    {currentArticles.length === 0 && (
                      <div className="bg-white rounded-3xl border border-slate-200 p-12 text-center shadow-sm max-w-4xl mx-auto">
                        <FileText className="w-12 h-12 text-slate-200 mx-auto mb-4" />
                        <h3 className="text-lg font-black text-slate-700">Minuta Vazia</h3>
                        <p className="text-slate-500 text-sm mt-2 max-w-md mx-auto">
                          Nenhum dispositivo encontrado nesta Participação Social.
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              );
            })()}

            {analysisTab === "painel" && (() => {
              // Dashboard logic
              const totalContribs = tomadaContributions.length;
              const acatadas = tomadaContributions.filter(c => c.decision === "Acatada" || c.decision === "Acatada Parcialmente" || c.decision === "Parcialmente Acatada").length;
              const naoAcatadas = tomadaContributions.filter(c => c.decision === "Não Acatada" || c.decision === "Prejudicada" || c.decision === "Retida para Estudos Adicionais" || c.decision === "Devolvida para Justificativas Adicionais").length;
              const aguardando = tomadaContributions.filter(c => !c.decision || c.decision === "Pendente" || c.decision === "Pendente Análise da Equipe").length;

              const pieData = [
                { name: "Acatadas", value: acatadas, color: "#10b981" },
                { name: "Não Acatadas", value: naoAcatadas, color: "#f43f5e" },
                { name: "Aguardando", value: aguardando, color: "#cbd5e1" }
              ].filter(d => d.value > 0);

              const barData = currentArticles.map((art, i) => {
                const count = tomadaContributions.filter(c => String(c.articleId) === String(art.id)).length;
                return {
                  name: `Disp. #${i + 1}`,
                  value: count
                };
              }).filter(d => d.value > 0).sort((a,b) => b.value - a.value).slice(0, 10); // top 10

              // 1. Complexity Distribution
              const compAlta = tomadaContributions.filter(c => c.complexity === "Alta").length;
              const compMedia = tomadaContributions.filter(c => c.complexity === "Média").length;
              const compBaixa = tomadaContributions.filter(c => c.complexity === "Baixa").length;
              const compNaoDef = tomadaContributions.filter(c => !c.complexity).length;

              const complexityPieData = [
                { name: "Alta", value: compAlta, color: "#f43f5e" },
                { name: "Média", value: compMedia, color: "#f59e0b" },
                { name: "Baixa", value: compBaixa, color: "#10b981" },
                { name: "Não Classificada", value: compNaoDef, color: "#94a3b8" }
              ].filter(d => d.value > 0);

              // 2. Participant Ranking
              const participantMap = new Map<string, { count: number; acatadas: number; email: string }>();
              tomadaContributions.forEach(c => {
                const name = c.authorName || "Participante Anônimo";
                const current = participantMap.get(name) || { count: 0, acatadas: 0, email: c.authorEmail || "" };
                current.count += 1;
                if (c.decision === "Acatada" || c.decision === "Acatada Parcialmente") {
                  current.acatadas += 1;
                }
                if (!current.email && c.authorEmail) {
                  current.email = c.authorEmail;
                }
                participantMap.set(name, current);
              });

              const participantRankingData = Array.from(participantMap.entries())
                .map(([name, data]) => ({
                  id: name,
                  name,
                  email: data.email || "",
                  value: data.count,
                  acatadas: data.acatadas,
                  devicesCount: 0
                }))
                .sort((a, b) => b.value - a.value);

              // 3. Subject Ranking (Ranking por Assunto)
              const subjectMap = new Map<string, { id: string; name: string; count: number; acatadas: number; devicesCount: number }>();
              (selectedTomada?.subjects || []).forEach(s => {
                subjectMap.set(s.id, { id: s.id, name: s.name, count: 0, acatadas: 0, devicesCount: 0 });
              });

              let unassignedCount = 0;
              let unassignedAcatadas = 0;
              let unassignedDevicesCount = 0;

              currentArticles.forEach(art => {
                const artContribs = tomadaContributions.filter(c => String(c.articleId) === String(art.id));
                const artAcatadas = artContribs.filter(c => c.decision === "Acatada" || c.decision === "Acatada Parcialmente").length;
                
                if (art.subjectIds && art.subjectIds.length > 0) {
                  art.subjectIds.forEach(sid => {
                    const cur = subjectMap.get(sid);
                    if (cur) {
                      cur.devicesCount += 1;
                      cur.count += artContribs.length;
                      cur.acatadas += artAcatadas;
                    }
                  });
                } else {
                  unassignedDevicesCount += 1;
                  unassignedCount += artContribs.length;
                  unassignedAcatadas += artAcatadas;
                }
              });

              const subjectRankingData = Array.from(subjectMap.values())
                .map(data => ({
                  id: data.id,
                  name: data.name,
                  email: "",
                  value: data.count,
                  acatadas: data.acatadas,
                  devicesCount: data.devicesCount
                }));

              if (unassignedCount > 0 || unassignedDevicesCount > 0) {
                subjectRankingData.push({
                  id: "sem_assunto",
                  name: "Sem Assunto Vinculado",
                  email: "",
                  value: unassignedCount,
                  acatadas: unassignedAcatadas,
                  devicesCount: unassignedDevicesCount
                });
              }

              subjectRankingData.sort((a, b) => b.value - a.value);

              const currentRankingData = rankingMetricType === "participantes" ? participantRankingData : subjectRankingData;

              return (
                <div className="space-y-6">
                  {/* KPI Cards */}
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm flex flex-col justify-center">
                      <div className="flex items-center gap-2 text-slate-500 mb-2">
                        <MessageSquare size={16} /> <span className="text-[10px] font-bold uppercase tracking-wider">Total Contribuições</span>
                      </div>
                      <span className="text-2xl font-black text-slate-800">{totalContribs}</span>
                    </div>
                    <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm flex flex-col justify-center">
                      <div className="flex items-center gap-2 text-slate-500 mb-2">
                        <AlertTriangle size={16} className="text-amber-500" /> <span className="text-[10px] font-bold uppercase tracking-wider">Aguardando Parecer</span>
                      </div>
                      <span className="text-2xl font-black text-amber-600">{aguardando}</span>
                    </div>
                    <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm flex flex-col justify-center">
                      <div className="flex items-center gap-2 text-slate-500 mb-2">
                        <CheckCircle2 size={16} className="text-emerald-500" /> <span className="text-[10px] font-bold uppercase tracking-wider">Acatadas / Parciais</span>
                      </div>
                      <span className="text-2xl font-black text-emerald-600">{acatadas}</span>
                    </div>
                    <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm flex flex-col justify-center">
                      <div className="flex items-center gap-2 text-slate-500 mb-2">
                        <X size={16} className="text-rose-500" /> <span className="text-[10px] font-bold uppercase tracking-wider">Não Acatadas / Outras</span>
                      </div>
                      <span className="text-2xl font-black text-rose-600">{naoAcatadas}</span>
                    </div>
                  </div>

                  {/* Row 1 Charts: Pareceres e Top Dispositivos */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
                      <h4 className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-6 flex items-center justify-between">
                        <span>Distribuição de Pareceres</span>
                        <span className="text-[10px] font-normal text-slate-400">Decisões técnicas</span>
                      </h4>
                      {pieData.length > 0 ? (
                        <div className="h-64">
                          <ResponsiveContainer width="100%" height="100%">
                            <PieChart>
                              <Pie data={pieData} dataKey="value" nameKey="name" cx="50%" cy="50%" innerRadius={55} outerRadius={78} stroke="none" label={renderCustomizedPieLabel} labelLine={false}>
                                {pieData.map((entry, index) => (
                                  <Cell key={`cell-${index}`} fill={entry.color} />
                                ))}
                              </Pie>
                              <Tooltip contentStyle={{ borderRadius: '8px', border: '1px solid #e2e8f0', fontSize: '12px' }} />
                              <Legend wrapperStyle={{ fontSize: '12px', fontWeight: 600 }} />
                            </PieChart>
                          </ResponsiveContainer>
                        </div>
                      ) : (
                        <div className="h-64 flex items-center justify-center text-slate-400 text-sm font-medium">Nenhum parecer emitido ainda</div>
                      )}
                    </div>
                    
                    <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
                      <h4 className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-6 flex items-center justify-between">
                        <span>Top 10 Dispositivos c/ Contribuições</span>
                        <span className="text-[10px] font-normal text-slate-400">Volume por dispositivo</span>
                      </h4>
                      {barData.length > 0 ? (
                        <div className="h-64">
                          <ResponsiveContainer width="100%" height="100%">
                            <BarChart data={barData}>
                              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                              <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 10, fontWeight: 600, fill: '#64748b' }} />
                              <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 10, fontWeight: 600, fill: '#64748b' }} allowDecimals={false} />
                              <Tooltip cursor={{ fill: '#f8fafc' }} contentStyle={{ borderRadius: '8px', border: '1px solid #e2e8f0', fontSize: '12px' }} />
                              <Bar dataKey="value" name="Contribuições" fill="#6366f1" radius={[4, 4, 0, 0]} barSize={32} />
                            </BarChart>
                          </ResponsiveContainer>
                        </div>
                      ) : (
                        <div className="h-64 flex items-center justify-center text-slate-400 text-sm font-medium">Nenhum dado disponível</div>
                      )}
                    </div>
                  </div>

                  {/* Row 2 Charts: Complexidade e Ranking por Participante */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    {/* Gráfico 3: Complexidade */}
                    <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
                      <h4 className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-6 flex items-center justify-between">
                        <span>Complexidade das Contribuições</span>
                        <span className="text-[10px] font-normal text-slate-400">Impacto regulatório</span>
                      </h4>
                      {complexityPieData.length > 0 ? (
                        <div className="h-64">
                          <ResponsiveContainer width="100%" height="100%">
                            <PieChart>
                              <Pie data={complexityPieData} dataKey="value" nameKey="name" cx="50%" cy="50%" innerRadius={55} outerRadius={78} stroke="none" label={renderCustomizedPieLabel} labelLine={false}>
                                {complexityPieData.map((entry, index) => (
                                  <Cell key={`comp-cell-${index}`} fill={entry.color} />
                                ))}
                              </Pie>
                              <Tooltip contentStyle={{ borderRadius: '8px', border: '1px solid #e2e8f0', fontSize: '12px' }} />
                              <Legend wrapperStyle={{ fontSize: '12px', fontWeight: 600 }} />
                            </PieChart>
                          </ResponsiveContainer>
                        </div>
                      ) : (
                        <div className="h-64 flex items-center justify-center text-slate-400 text-sm font-medium">Nenhuma complexidade classificada ainda</div>
                      )}
                    </div>

                    {/* Gráfico 4: Ranking de Participantes / Assuntos */}
                    <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm flex flex-col justify-between">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
                        <div>
                          <h4 className="text-xs font-bold text-slate-500 uppercase tracking-widest flex items-center gap-1.5">
                            {rankingMetricType === "participantes" ? (
                              <>
                                <Users size={14} className="text-indigo-600" />
                                <span>Ranking de Participação Social</span>
                              </>
                            ) : (
                              <>
                                <Tag size={14} className="text-indigo-600" />
                                <span>Ranking de Contribuições por Assunto</span>
                              </>
                            )}
                          </h4>
                          <span className="text-[10px] text-slate-400">
                            {rankingMetricType === "participantes"
                              ? `${participantRankingData.length} participante(s) identificados`
                              : `${subjectRankingData.length} assunto(s) mapeados`}
                          </span>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          {/* Alternar Métrica: Participantes vs Assuntos */}
                          <div className="flex bg-slate-100 p-1 rounded-lg border border-slate-200 text-xs">
                            <button
                              type="button"
                              onClick={() => setRankingMetricType("participantes")}
                              className={cn(
                                "px-2.5 py-1 rounded text-[11px] font-bold transition-all flex items-center gap-1",
                                rankingMetricType === "participantes"
                                  ? "bg-white text-indigo-700 shadow-xs"
                                  : "text-slate-500 hover:text-slate-800"
                              )}
                              title="Ranking por participante/autor"
                            >
                              <Users size={12} />
                              Participantes
                            </button>
                            <button
                              type="button"
                              onClick={() => setRankingMetricType("assuntos")}
                              className={cn(
                                "px-2.5 py-1 rounded text-[11px] font-bold transition-all flex items-center gap-1",
                                rankingMetricType === "assuntos"
                                  ? "bg-white text-indigo-700 shadow-xs"
                                  : "text-slate-500 hover:text-slate-800"
                              )}
                              title="Ranking por assunto temático"
                            >
                              <Tag size={12} />
                              Por Assunto
                            </button>
                          </div>

                          {/* Alternar Formato: Lista vs Gráfico */}
                          <div className="flex bg-slate-100 p-1 rounded-lg border border-slate-200 text-xs">
                            <button
                              type="button"
                              onClick={() => setParticipantRankingViewMode("bento")}
                              className={cn(
                                "px-2.5 py-1 rounded text-[11px] font-bold transition-all flex items-center gap-1",
                                participantRankingViewMode === "bento"
                                  ? "bg-white text-indigo-700 shadow-xs"
                                  : "text-slate-500 hover:text-slate-800"
                              )}
                              title="Visualizar em formato de lista"
                            >
                              <List size={12} />
                              Lista
                            </button>
                            <button
                              type="button"
                              onClick={() => setParticipantRankingViewMode("chart")}
                              className={cn(
                                "px-2.5 py-1 rounded text-[11px] font-bold transition-all flex items-center gap-1",
                                participantRankingViewMode === "chart"
                                  ? "bg-white text-indigo-700 shadow-xs"
                                  : "text-slate-500 hover:text-slate-800"
                              )}
                              title="Visualizar em formato de gráfico"
                            >
                              <BarChart2 size={12} />
                              Gráfico
                            </button>
                          </div>
                        </div>
                      </div>

                      {currentRankingData.length > 0 ? (
                        participantRankingViewMode === "chart" ? (
                          <div className="h-64">
                            <ResponsiveContainer width="100%" height="100%">
                              <BarChart
                                layout="vertical"
                                data={currentRankingData.slice(0, 7)}
                                margin={{ left: 20, right: 20, top: 10, bottom: 10 }}
                              >
                                <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#e2e8f0" />
                                <XAxis type="number" allowDecimals={false} tick={{ fontSize: 10, fill: '#64748b' }} />
                                <YAxis
                                  type="category"
                                  dataKey="name"
                                  tick={{ fontSize: 10, fontWeight: 600, fill: '#475569' }}
                                  width={120}
                                  tickFormatter={(val) => val.length > 16 ? `${val.slice(0, 14)}...` : val}
                                />
                                <Tooltip
                                  cursor={{ fill: '#f8fafc' }}
                                  contentStyle={{ borderRadius: '8px', border: '1px solid #e2e8f0', fontSize: '12px' }}
                                />
                                <Bar
                                  dataKey="value"
                                  name="Contribuições"
                                  fill={rankingMetricType === "participantes" ? "#0ea5e9" : "#6366f1"}
                                  radius={[0, 4, 4, 0]}
                                  barSize={20}
                                />
                              </BarChart>
                            </ResponsiveContainer>
                          </div>
                        ) : (
                          <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                            {rankingMetricType === "participantes" ? (
                              participantRankingData.map((part, idx) => (
                                <div
                                  key={part.name}
                                  className="flex items-center justify-between p-2.5 bg-slate-50/80 rounded-xl border border-slate-100 hover:border-slate-200 transition-colors"
                                >
                                  <div className="flex items-center gap-2.5 min-w-0">
                                    <span className={cn(
                                      "w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-black shrink-0",
                                      idx === 0 ? "bg-amber-100 text-amber-700" :
                                      idx === 1 ? "bg-slate-200 text-slate-700" :
                                      idx === 2 ? "bg-amber-800/10 text-amber-900" : "bg-slate-100 text-slate-500"
                                    )}>
                                      {idx + 1}
                                    </span>
                                    <div className="min-w-0">
                                      <div className="text-xs font-bold text-slate-800 truncate" title={part.name}>
                                        {part.name}
                                      </div>
                                      {part.email && (
                                        <div className="text-[10px] text-slate-400 truncate" title={part.email}>
                                          {part.email}
                                        </div>
                                      )}
                                    </div>
                                  </div>
                                  <div className="flex items-center gap-2 shrink-0">
                                    {part.acatadas > 0 && (
                                      <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-emerald-100 text-emerald-700">
                                        {part.acatadas} acatada(s)
                                      </span>
                                    )}
                                    <span className="px-2 py-0.5 rounded-full text-xs font-black bg-indigo-50 text-indigo-700 border border-indigo-100">
                                      {part.value} {part.value === 1 ? 'prop.' : 'prop.'}
                                    </span>
                                  </div>
                                </div>
                              ))
                            ) : (
                              subjectRankingData.map((sub, idx) => (
                                <div
                                  key={sub.id}
                                  className="flex items-center justify-between p-2.5 bg-slate-50/80 rounded-xl border border-slate-100 hover:border-slate-200 transition-colors"
                                >
                                  <div className="flex items-center gap-2.5 min-w-0">
                                    <span className={cn(
                                      "w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-black shrink-0",
                                      idx === 0 ? "bg-amber-100 text-amber-700" :
                                      idx === 1 ? "bg-slate-200 text-slate-700" :
                                      idx === 2 ? "bg-amber-800/10 text-amber-900" : "bg-slate-100 text-slate-500"
                                    )}>
                                      {idx + 1}
                                    </span>
                                    <div className="min-w-0">
                                      <div className="text-xs font-bold text-slate-800 truncate flex items-center gap-1.5" title={sub.name}>
                                        <Tag size={11} className="text-indigo-500 shrink-0" />
                                        <span>{sub.name}</span>
                                      </div>
                                      <div className="text-[10px] text-slate-400">
                                        {sub.devicesCount} {sub.devicesCount === 1 ? 'dispositivo vinculado' : 'dispositivos vinculados'}
                                      </div>
                                    </div>
                                  </div>
                                  <div className="flex items-center gap-2 shrink-0">
                                    {sub.acatadas > 0 && (
                                      <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-emerald-100 text-emerald-700">
                                        {sub.acatadas} acatada(s)
                                      </span>
                                    )}
                                    <span className="px-2 py-0.5 rounded-full text-xs font-black bg-indigo-50 text-indigo-700 border border-indigo-100">
                                      {sub.value} {sub.value === 1 ? 'contrib.' : 'contrib.'}
                                    </span>
                                  </div>
                                </div>
                              ))
                            )}
                          </div>
                        )
                      ) : (
                        <div className="h-64 flex items-center justify-center text-slate-400 text-sm font-medium">
                          {rankingMetricType === "participantes"
                            ? "Nenhum participante registrado ainda"
                            : "Nenhum assunto com contribuições ainda"}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Consolidado Table */}
                  <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden flex flex-col">
                    <div className="px-6 py-4 border-b border-slate-200 bg-slate-50 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                      <div>
                        <h4 className="text-sm font-black text-slate-800 tracking-tight flex items-center gap-2">
                          <FileCode size={18} className="text-indigo-600" /> 
                          Quadro Consolidado da Redação Final
                        </h4>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          Comparativo detalhado entre a minuta em consulta e o texto final aprovado.
                        </p>
                      </div>
                      <div className="flex items-center gap-2 flex-wrap">
                        {/* Popover de Personalizar Colunas */}
                        <div className="relative">
                          <button
                            type="button"
                            onClick={() => setOpenColMenu(openColMenu === "consolidado" ? null : "consolidado")}
                            className={cn(
                              "inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-bold shadow-xs hover:shadow transition-all group shrink-0",
                              Object.values(consolidadoHiddenCols).filter(Boolean).length > 0
                                ? "bg-amber-50 border-amber-300 text-amber-900 hover:bg-amber-100"
                                : "bg-white border-slate-200 text-slate-700 hover:bg-slate-100"
                            )}
                            title="Personalizar visibilidade das colunas"
                          >
                            <Columns size={13} className={Object.values(consolidadoHiddenCols).filter(Boolean).length > 0 ? "text-amber-600" : "text-slate-500"} />
                            <span>Colunas</span>
                            {Object.values(consolidadoHiddenCols).filter(Boolean).length > 0 && (
                              <span className="w-4 h-4 rounded-full bg-amber-500 text-white text-[9px] font-black flex items-center justify-center">
                                {Object.values(consolidadoHiddenCols).filter(Boolean).length}
                              </span>
                            )}
                          </button>

                          {openColMenu === "consolidado" && (
                            <>
                              <div 
                                className="fixed inset-0 z-40" 
                                onClick={() => setOpenColMenu(null)} 
                              />
                              <div className="absolute right-0 top-full mt-2 w-64 bg-white rounded-2xl shadow-xl border border-slate-200 p-3 z-50 animate-in fade-in zoom-in-95 duration-150">
                                <div className="flex items-center justify-between pb-2 mb-2 border-b border-slate-100">
                                  <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                                    <Columns size={13} className="text-indigo-600" />
                                    Exibir/Ocultar Colunas
                                  </span>
                                  {Object.values(consolidadoHiddenCols).filter(Boolean).length > 0 && (
                                    <button
                                      type="button"
                                      onClick={() => showAllCols("consolidado")}
                                      className="text-[10px] font-bold text-indigo-600 hover:text-indigo-800 hover:underline"
                                    >
                                      Exibir Todas
                                    </button>
                                  )}
                                </div>
                                <div className="space-y-1 max-h-60 overflow-y-auto pr-0.5">
                                  {[
                                    { key: "num", label: "Nº do Dispositivo" },
                                    ...(selectedTomada?.tipoResolucao === "alteracao" ? [{ key: "texto_atual", label: "Texto Atual (Vigente)" }] : []),
                                    { key: "minuta", label: "Texto Proposto (Minuta)" },
                                    { key: "texto_final", label: "Texto Final do Dispositivo" },
                                    { key: "justificativa", label: "Justificativa Técnica" },
                                    { key: "contribuicoes", label: "Contribuições Recebidas" },
                                  ].map(col => {
                                    const isHidden = !!consolidadoHiddenCols[col.key];
                                    return (
                                      <button
                                        key={col.key}
                                        type="button"
                                        onClick={() => toggleConsolidadoCol(col.key)}
                                        className={cn(
                                          "w-full flex items-center justify-between px-2.5 py-1.5 rounded-xl text-xs font-semibold transition-colors text-left",
                                          isHidden 
                                            ? "text-slate-400 bg-slate-50 hover:bg-slate-100" 
                                            : "text-slate-700 hover:bg-indigo-50/60 hover:text-indigo-900"
                                        )}
                                      >
                                        <div className="flex items-center gap-2 min-w-0 pr-2">
                                          <div className={cn(
                                            "w-4 h-4 rounded-md border flex items-center justify-center transition-colors shrink-0",
                                            !isHidden ? "bg-indigo-600 border-indigo-600 text-white" : "border-slate-300 bg-white"
                                          )}>
                                            {!isHidden && <Check size={11} strokeWidth={3} />}
                                          </div>
                                          <span className={cn("truncate", isHidden && "line-through opacity-75")}>
                                            {col.label}
                                          </span>
                                        </div>
                                        {isHidden ? (
                                          <EyeOff size={13} className="text-slate-400 shrink-0" />
                                        ) : (
                                          <Eye size={13} className="text-indigo-500 shrink-0" />
                                        )}
                                      </button>
                                    )
                                  })}
                                </div>
                              </div>
                            </>
                          )}
                        </div>

                        <button
                          onClick={() => handleResetColWidths("consolidado")}
                          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 text-xs font-bold shadow-xs hover:shadow transition-all group shrink-0"
                          title="Restaurar a largura padrão das colunas"
                        >
                          <RotateCcw size={13} className="text-slate-500 group-hover:rotate-[-45deg] transition-transform" />
                          <span>Redefinir Colunas</span>
                        </button>
                        <button
                          onClick={handleExportConsolidadoPDF}
                          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-adasa-mid hover:bg-adasa-hover active:bg-indigo-800 text-white text-xs font-bold shadow-sm hover:shadow transition-all group shrink-0"
                          title="Imprimir ou Exportar para PDF"
                        >
                          <Printer size={15} className="group-hover:scale-110 transition-transform" />
                          <span>Exportar PDF</span>
                        </button>
                        <button
                          onClick={handleExportConsolidadoExcel}
                          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white text-xs font-bold shadow-sm hover:shadow transition-all group shrink-0"
                          title="Exportar tabela consolidada e contribuições para Excel (.xlsx)"
                        >
                          <FileSpreadsheet size={15} className="group-hover:scale-110 transition-transform" />
                          <span>Exportar Excel</span>
                        </button>
                      </div>
                    </div>
                    <div className="overflow-x-auto">
                      <table 
                        className="text-left border-collapse"
                        style={{ tableLayout: "fixed", width: `${totalConsolidadoTableWidth}px`, minWidth: "100%" }}
                      >
                        <thead>
                          <tr className="bg-white border-b border-slate-200">
                            {!consolidadoHiddenCols.num && (
                              <th 
                                style={{ width: `${consolidadoColWidths.num}px`, minWidth: `${consolidadoColWidths.num}px` }}
                                className="relative group px-4 py-3 text-[10px] font-bold text-slate-400 uppercase tracking-wider select-none"
                              >
                                <div className="flex items-center justify-between pr-2">
                                  <div className="flex items-center gap-1 min-w-0">
                                    <span>Nº</span>
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        toggleConsolidadoCol('num');
                                      }}
                                      title="Ocultar coluna Nº"
                                      className="opacity-0 group-hover:opacity-100 p-0.5 hover:bg-slate-200/80 rounded text-slate-400 hover:text-slate-700 transition-all"
                                    >
                                      <EyeOff size={11} />
                                    </button>
                                  </div>
                                </div>
                                <div
                                  onMouseDown={(e) => handleColResizeStart(e, 'consolidado', 'num', 40)}
                                  onClick={(e) => e.stopPropagation()}
                                  onDoubleClick={(e) => {
                                    e.stopPropagation();
                                    setConsolidadoColWidths(prev => ({ ...prev, num: DEFAULT_CONSOLIDADO_COL_WIDTHS.num }));
                                  }}
                                  title="Arraste para redimensionar (duplo clique para restaurar)"
                                  className="absolute right-0 top-0 bottom-0 w-3 cursor-col-resize select-none flex items-center justify-center hover:bg-indigo-100/70 active:bg-indigo-300 z-10"
                                >
                                  <div className="w-[1.5px] h-4 bg-slate-300 group-hover:bg-indigo-500 rounded-full transition-colors" />
                                </div>
                              </th>
                            )}
                            {selectedTomada?.tipoResolucao === "alteracao" && !consolidadoHiddenCols.texto_atual && (
                              <th 
                                style={{ width: `${consolidadoColWidths.texto_atual}px`, minWidth: `${consolidadoColWidths.texto_atual}px` }}
                                className="relative group px-4 py-3 text-[10px] font-bold text-slate-400 uppercase tracking-wider select-none"
                              >
                                <div className="flex items-center justify-between pr-2">
                                  <div className="flex items-center gap-1 min-w-0">
                                    <span className="truncate">Texto Atual (Vigente)</span>
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        toggleConsolidadoCol('texto_atual');
                                      }}
                                      title="Ocultar coluna Texto Atual"
                                      className="opacity-0 group-hover:opacity-100 p-0.5 hover:bg-slate-200/80 rounded text-slate-400 hover:text-slate-700 transition-all"
                                    >
                                      <EyeOff size={11} />
                                    </button>
                                  </div>
                                </div>
                                <div
                                  onMouseDown={(e) => handleColResizeStart(e, 'consolidado', 'texto_atual', 120)}
                                  onClick={(e) => e.stopPropagation()}
                                  onDoubleClick={(e) => {
                                    e.stopPropagation();
                                    setConsolidadoColWidths(prev => ({ ...prev, texto_atual: DEFAULT_CONSOLIDADO_COL_WIDTHS.texto_atual }));
                                  }}
                                  title="Arraste para redimensionar (duplo clique para restaurar)"
                                  className="absolute right-0 top-0 bottom-0 w-3 cursor-col-resize select-none flex items-center justify-center hover:bg-indigo-100/70 active:bg-indigo-300 z-10"
                                >
                                  <div className="w-[1.5px] h-4 bg-slate-300 group-hover:bg-indigo-500 rounded-full transition-colors" />
                                </div>
                              </th>
                            )}
                            {!consolidadoHiddenCols.minuta && (
                              <th 
                                style={{ width: `${consolidadoColWidths.minuta}px`, minWidth: `${consolidadoColWidths.minuta}px` }}
                                className="relative group px-4 py-3 text-[10px] font-bold text-slate-400 uppercase tracking-wider select-none"
                              >
                                <div className="flex items-center justify-between pr-2">
                                  <div className="flex items-center gap-1 min-w-0">
                                    <span className="truncate">Texto Proposto em Consulta (Minuta)</span>
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        toggleConsolidadoCol('minuta');
                                      }}
                                      title="Ocultar coluna Texto Proposto"
                                      className="opacity-0 group-hover:opacity-100 p-0.5 hover:bg-slate-200/80 rounded text-slate-400 hover:text-slate-700 transition-all"
                                    >
                                      <EyeOff size={11} />
                                    </button>
                                  </div>
                                </div>
                                <div
                                  onMouseDown={(e) => handleColResizeStart(e, 'consolidado', 'minuta', 120)}
                                  onClick={(e) => e.stopPropagation()}
                                  onDoubleClick={(e) => {
                                    e.stopPropagation();
                                    setConsolidadoColWidths(prev => ({ ...prev, minuta: DEFAULT_CONSOLIDADO_COL_WIDTHS.minuta }));
                                  }}
                                  title="Arraste para redimensionar (duplo clique para restaurar)"
                                  className="absolute right-0 top-0 bottom-0 w-3 cursor-col-resize select-none flex items-center justify-center hover:bg-indigo-100/70 active:bg-indigo-300 z-10"
                                >
                                  <div className="w-[1.5px] h-4 bg-slate-300 group-hover:bg-indigo-500 rounded-full transition-colors" />
                                </div>
                              </th>
                            )}
                            {!consolidadoHiddenCols.texto_final && (
                              <th 
                                style={{ width: `${consolidadoColWidths.texto_final}px`, minWidth: `${consolidadoColWidths.texto_final}px` }}
                                className="relative group px-4 py-3 text-[10px] font-bold text-slate-400 uppercase tracking-wider select-none"
                              >
                                <div className="flex items-center justify-between pr-2">
                                  <div className="flex items-center gap-1 min-w-0">
                                    <span className="truncate">Texto Final do Dispositivo</span>
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        toggleConsolidadoCol('texto_final');
                                      }}
                                      title="Ocultar coluna Texto Final"
                                      className="opacity-0 group-hover:opacity-100 p-0.5 hover:bg-slate-200/80 rounded text-slate-400 hover:text-slate-700 transition-all"
                                    >
                                      <EyeOff size={11} />
                                    </button>
                                  </div>
                                </div>
                                <div
                                  onMouseDown={(e) => handleColResizeStart(e, 'consolidado', 'texto_final', 120)}
                                  onClick={(e) => e.stopPropagation()}
                                  onDoubleClick={(e) => {
                                    e.stopPropagation();
                                    setConsolidadoColWidths(prev => ({ ...prev, texto_final: DEFAULT_CONSOLIDADO_COL_WIDTHS.texto_final }));
                                  }}
                                  title="Arraste para redimensionar (duplo clique para restaurar)"
                                  className="absolute right-0 top-0 bottom-0 w-3 cursor-col-resize select-none flex items-center justify-center hover:bg-indigo-100/70 active:bg-indigo-300 z-10"
                                >
                                  <div className="w-[1.5px] h-4 bg-slate-300 group-hover:bg-indigo-500 rounded-full transition-colors" />
                                </div>
                              </th>
                            )}
                            {!consolidadoHiddenCols.justificativa && (
                              <th 
                                style={{ width: `${consolidadoColWidths.justificativa}px`, minWidth: `${consolidadoColWidths.justificativa}px` }}
                                className="relative group px-4 py-3 text-[10px] font-bold text-slate-400 uppercase tracking-wider select-none"
                              >
                                <div className="flex items-center justify-between pr-2">
                                  <div className="flex items-center gap-1 min-w-0">
                                    <span className="truncate">Justificativa Técnica</span>
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        toggleConsolidadoCol('justificativa');
                                      }}
                                      title="Ocultar coluna Justificativa"
                                      className="opacity-0 group-hover:opacity-100 p-0.5 hover:bg-slate-200/80 rounded text-slate-400 hover:text-slate-700 transition-all"
                                    >
                                      <EyeOff size={11} />
                                    </button>
                                  </div>
                                </div>
                                <div
                                  onMouseDown={(e) => handleColResizeStart(e, 'consolidado', 'justificativa', 120)}
                                  onClick={(e) => e.stopPropagation()}
                                  onDoubleClick={(e) => {
                                    e.stopPropagation();
                                    setConsolidadoColWidths(prev => ({ ...prev, justificativa: DEFAULT_CONSOLIDADO_COL_WIDTHS.justificativa }));
                                  }}
                                  title="Arraste para redimensionar (duplo clique para restaurar)"
                                  className="absolute right-0 top-0 bottom-0 w-3 cursor-col-resize select-none flex items-center justify-center hover:bg-indigo-100/70 active:bg-indigo-300 z-10"
                                >
                                  <div className="w-[1.5px] h-4 bg-slate-300 group-hover:bg-indigo-500 rounded-full transition-colors" />
                                </div>
                              </th>
                            )}
                            {!consolidadoHiddenCols.contribuicoes && (
                              <th 
                                style={{ width: `${consolidadoColWidths.contribuicoes}px`, minWidth: `${consolidadoColWidths.contribuicoes}px` }}
                                className="relative group px-4 py-3 text-[10px] font-bold text-slate-400 uppercase tracking-wider select-none"
                              >
                                <div className="flex items-center justify-between pr-2">
                                  <div className="flex items-center gap-1 min-w-0">
                                    <span className="truncate">Contribuições</span>
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        toggleConsolidadoCol('contribuicoes');
                                      }}
                                      title="Ocultar coluna Contribuições"
                                      className="opacity-0 group-hover:opacity-100 p-0.5 hover:bg-slate-200/80 rounded text-slate-400 hover:text-slate-700 transition-all"
                                    >
                                      <EyeOff size={11} />
                                    </button>
                                  </div>
                                </div>
                                <div
                                  onMouseDown={(e) => handleColResizeStart(e, 'consolidado', 'contribuicoes', 100)}
                                  onClick={(e) => e.stopPropagation()}
                                  onDoubleClick={(e) => {
                                    e.stopPropagation();
                                    setConsolidadoColWidths(prev => ({ ...prev, contribuicoes: DEFAULT_CONSOLIDADO_COL_WIDTHS.contribuicoes }));
                                  }}
                                  title="Arraste para redimensionar (duplo clique para restaurar)"
                                  className="absolute right-0 top-0 bottom-0 w-3 cursor-col-resize select-none flex items-center justify-center hover:bg-indigo-100/70 active:bg-indigo-300 z-10"
                                >
                                  <div className="w-[1.5px] h-4 bg-slate-300 group-hover:bg-indigo-500 rounded-full transition-colors" />
                                </div>
                              </th>
                            )}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {currentArticles.map((art, idx) => {
                            const cArt = tomadaContributions.filter(c => String(c.articleId) === String(art.id));
                            const a = cArt.filter(c => c.decision === "Acatada" || c.decision === "Acatada Parcialmente").length;
                            const na = cArt.filter(c => c.decision === "Não Acatada" || c.decision === "Prejudicada" || c.decision === "Retida para Estudos Adicionais").length;
                            
                            const origText = (art.proposedText !== undefined && art.proposedText !== null ? art.proposedText : art.originalText) || "";
                            const isTableArt = art.contentType === 'table' || isTableJson((art.proposedText !== undefined && art.proposedText !== null ? art.proposedText : art.originalText));
                            const isTableFinal = art.contentType === 'table' || isTableJson(art.finalText);
                            const fText = art.finalText || origText;
                            const diffParts = !isTableFinal ? getSmartDiff(origText, fText) : [];

                            const visibleConsolidadoColsCount = [
                              !consolidadoHiddenCols.num,
                              selectedTomada?.tipoResolucao === "alteracao" && !consolidadoHiddenCols.texto_atual,
                              !consolidadoHiddenCols.minuta,
                              !consolidadoHiddenCols.texto_final,
                              !consolidadoHiddenCols.justificativa,
                              !consolidadoHiddenCols.contribuicoes,
                            ].filter(Boolean).length;

                            return (
                              <React.Fragment key={art.id}>
                                <tr className="hover:bg-slate-50/50 align-top transition-colors">
                                  {!consolidadoHiddenCols.num && (
                                    <td className="px-4 py-4">
                                      <div className="w-6 h-6 rounded-full bg-slate-100 text-slate-600 flex items-center justify-center text-[10px] font-black">
                                        {idx + 1}
                                      </div>
                                    </td>
                                  )}
                                  {selectedTomada?.tipoResolucao === "alteracao" && !consolidadoHiddenCols.texto_atual && (
                                    <td className="px-4 py-4 text-xs text-slate-600 leading-relaxed font-normal">
                                      {art.contentType === 'table' || isTableJson(art.originalText) ? (
                                        <TableModalPreview 
                                          data={art.originalText} 
                                          variant="vigente"
                                          badgeLabel="Vigente"
                                          title={parseTableData(art.originalText).title || `Tabela Vigente - Disp. #${idx + 1}`}
                                          buttonText="Ver Tabela Atual"
                                        />
                                      ) : (
                                        <div className="whitespace-pre-line">
                                          {art.originalText || <span className="text-slate-400 italic">Sem texto original cadastrado</span>}
                                        </div>
                                      )}
                                    </td>
                                  )}
                                  {!consolidadoHiddenCols.minuta && (
                                    <td className="px-4 py-4 text-xs text-slate-600 leading-relaxed">
                                      {isTableArt ? (
                                        <TableModalPreview 
                                          data={art.proposedText !== undefined ? art.proposedText : origText}
                                          originalData={selectedTomada?.tipoResolucao === "alteracao" && art.originalText ? art.originalText : undefined}
                                          variant="proposta"
                                          badgeLabel="Minuta"
                                          title={parseTableData(art.proposedText || origText).title || `Tabela Minuta - Disp. #${idx + 1}`}
                                          buttonText="Ver Tabela da Minuta"
                                        />
                                      ) : (
                                        <div className="whitespace-pre-line">
                                          {selectedTomada?.tipoResolucao === "alteracao" && art.originalText
                                            ? renderDiffInline(art.originalText, art.proposedText, art.contentType)
                                            : origText}
                                        </div>
                                      )}
                                    </td>
                                  )}
                                  {!consolidadoHiddenCols.texto_final && (
                                    <td className="px-4 py-4 text-xs font-medium text-slate-800 leading-relaxed bg-indigo-50/30">
                                      {art.finalText ? (
                                        isTableFinal ? (
                                          <TableModalPreview 
                                            data={art.finalText}
                                            originalData={origText}
                                            variant="final"
                                            badgeLabel="Texto Final"
                                            title={parseTableData(art.finalText).title || `Tabela Final - Disp. #${idx + 1}`}
                                            buttonText="Ver Tabela Final"
                                          />
                                        ) : (
                                          <div className="whitespace-pre-line">
                                            {diffParts.map((part, pIdx) => {
                                              if (part.added) {
                                                return <span key={pIdx} className="text-emerald-700 font-semibold underline decoration-2 decoration-emerald-500/50 underline-offset-2 break-words">{part.value}</span>;
                                              }
                                              if (part.removed) {
                                                return <span key={pIdx} className="text-rose-500/80 line-through decoration-rose-500/80 font-medium break-words">{part.value}</span>;
                                              }
                                              return <span key={pIdx}>{part.value}</span>;
                                            })}
                                          </div>
                                        )
                                      ) : (
                                        <span className="text-slate-400 italic text-[11px] font-normal">Aguardando revisão final</span>
                                      )}
                                    </td>
                                  )}
                                  {!consolidadoHiddenCols.justificativa && (
                                    <td className="px-4 py-4 text-xs text-slate-600 whitespace-pre-line leading-relaxed">
                                      {art.finalJustification ? (
                                        art.finalJustification
                                      ) : (
                                        <span className="text-slate-400 italic">Sem justificativa final</span>
                                      )}
                                    </td>
                                  )}
                                  {!consolidadoHiddenCols.contribuicoes && (
                                    <td className="px-4 py-4">
                                      <div className="flex flex-col gap-1.5">
                                        <div className="flex items-center gap-1.5 bg-slate-100 px-2 py-1 rounded text-[10px] font-black text-slate-600 uppercase tracking-wider">
                                          <MessageSquare size={12} /> {cArt.length} Total
                                        </div>
                                        {a > 0 && (
                                          <div className="flex items-center gap-1.5 bg-emerald-50 text-emerald-700 px-2 py-1 rounded border border-emerald-100 text-[10px] font-black uppercase tracking-wider">
                                            <CheckCircle2 size={12} /> {a} Acatadas
                                          </div>
                                        )}
                                        {na > 0 && (
                                          <div className="flex items-center gap-1.5 bg-rose-50 text-rose-700 px-2 py-1 rounded border border-rose-100 text-[10px] font-black uppercase tracking-wider">
                                            <X size={12} /> {na} Rejeitadas
                                          </div>
                                        )}
                                        {cArt.length > 0 && (
                                          <button 
                                            onClick={() => setExpandedRowArtId(expandedRowArtId === art.id ? null : art.id)}
                                            className="mt-1 flex items-center justify-center gap-1.5 px-2 py-1 rounded border border-indigo-200 bg-indigo-50 text-[10px] font-black uppercase tracking-wider transition-colors text-indigo-700 hover:bg-indigo-100 hover:text-indigo-800"
                                          >
                                            {expandedRowArtId === art.id ? <ChevronUp size={12} /> : <Eye size={12} />}
                                            {expandedRowArtId === art.id ? "Ocultar" : "Ver Contribuições"}
                                          </button>
                                        )}
                                      </div>
                                    </td>
                                  )}
                                </tr>
                                {expandedRowArtId === art.id && (
                                  <tr>
                                    <td colSpan={visibleConsolidadoColsCount || 1} className="p-0 border-b border-slate-200 bg-slate-50/50">
                                      <div className="p-6 border-t border-slate-200 shadow-inner">
                                        <h4 className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-4">Contribuições Recebidas ({cArt.length})</h4>
                                        <div className="space-y-4">
                                          {cArt.map(c => {
                                            const isContribTable = art.contentType === 'table' || isTableJson(c.proposedText) || isTableJson(origText);
                                            return (
                                              <div key={c.id} className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
                                                <div className="flex items-center justify-between px-4 py-3 bg-slate-50/50 border-b border-slate-200">
                                                  <div className="flex items-center gap-2">
                                                    <div className="w-6 h-6 rounded-full bg-indigo-100 text-indigo-700 flex items-center justify-center text-[10px] font-bold">
                                                      {(c.authorName || "P").charAt(0).toUpperCase()}
                                                    </div>
                                                    <span className="text-sm font-bold text-slate-700">{c.authorName}</span>
                                                  </div>
                                                  <div className="flex items-center gap-4 text-[10px] font-bold">
                                                    <div className="flex items-center gap-2 text-slate-500 uppercase">
                                                      COMPLEXIDADE: <span className="text-slate-700">{c.complexity || "N/A"}</span>
                                                    </div>
                                                    <div className="flex items-center gap-2 text-slate-500 uppercase">
                                                      PARECER TÉCNICO: <span className="text-slate-700">{c.decision || "N/A"}</span>
                                                    </div>
                                                    {c.decision === "Acatada" || c.decision === "Acatada Parcialmente" ? (
                                                      <Check className="text-emerald-500" size={14} />
                                                    ) : (c.decision ? <X className="text-rose-500" size={14} /> : null)}
                                                  </div>
                                                </div>
                                                <div className="grid grid-cols-1 lg:grid-cols-2">
                                                  <div className="p-4 border-b lg:border-b-0 lg:border-r border-slate-200 bg-white">
                                                    <div className="flex items-center justify-between mb-2">
                                                      <span className="block text-[10px] font-black text-slate-400 uppercase tracking-widest">
                                                        {isContribTable ? "Tabela da Contribuição Sugerida (Com destaques)" : "Texto da Contribuição Sugerida (Com destaques)"}
                                                      </span>
                                                      <button 
                                                        type="button" 
                                                        onClick={() => toggleHighlight(c.id)} 
                                                        className="text-[9px] font-bold uppercase tracking-wider text-slate-500 hover:text-indigo-600 bg-slate-100 hover:bg-indigo-50 px-2 py-1 rounded transition-colors"
                                                      >
                                                        {hideHighlightsSet.has(c.id) ? "Mostrar Destaques" : "Ocultar Destaques"}
                                                      </button>
                                                    </div>
                                                    {isContribTable ? (
                                                      c.isSuppressing || !c.proposedText?.trim() ? (
                                                        <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg text-xs text-rose-700 font-bold flex items-center gap-1.5">
                                                          <X size={14} className="text-rose-600 shrink-0" />
                                                          <span>Sugestão de Supressão Integral da Tabela</span>
                                                        </div>
                                                      ) : (
                                                        <TableModalPreview 
                                                          data={c.proposedText || origText}
                                                          originalData={origText && origText !== c.proposedText ? origText : undefined}
                                                          variant="contribuicao"
                                                          badgeLabel="Sugestão"
                                                          title={parseTableData(c.proposedText || origText).title || `Sugestão de Tabela - Disp. #${idx + 1}`}
                                                          buttonText="Abrir Tabela & Destaques em Pop-up"
                                                        />
                                                      )
                                                    ) : (
                                                      <div className="text-sm text-slate-700 whitespace-pre-line leading-relaxed">
                                                        {(() => {
                                                          const cOrigText = (art.proposedText !== undefined && art.proposedText !== null ? art.proposedText : art.originalText) || "";
                                                          if (hideHighlightsSet.has(c.id)) {
                                                            return <span>{c.proposedText || ""}</span>;
                                                          }
                                                          const cDiffParts = getSmartDiff(cOrigText, c.proposedText || "");
                                                          return cDiffParts.map((part, i) => (
                                                            part.added ? <span key={i} className="text-emerald-700 font-semibold underline decoration-2 decoration-emerald-500/50 underline-offset-2 break-words">{part.value}</span> :
                                                            part.removed ? <span key={i} className="text-rose-500/80 line-through decoration-rose-500/80 font-medium break-words">{part.value}</span> :
                                                            <span key={i}>{part.value}</span>
                                                          ));
                                                        })()}
                                                      </div>
                                                    )}
                                                  </div>
                                                  <div className="p-4 bg-slate-50/50 flex flex-col gap-4">
                                                    <div>
                                                      <span className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1.5">Justificativa do Participante</span>
                                                      <p className="text-sm text-slate-600 whitespace-pre-line leading-relaxed">{c.justification}</p>
                                                    </div>
                                                    <div className="pt-4 border-t border-slate-200">
                                                      <span className="block text-[10px] font-black text-indigo-500 uppercase tracking-widest mb-1.5">Justificativa Técnica (Resposta)</span>
                                                      <div className="bg-white p-3 rounded-xl border border-slate-200 text-sm text-slate-700 min-h-[60px] whitespace-pre-line leading-relaxed">
                                                        {c.technicalJustification || <span className="text-slate-400 italic">Nenhuma justificativa técnica inserida.</span>}
                                                      </div>
                                                    </div>
                                                  </div>
                                                </div>
                                              </div>
                                            )
                                          })}
                                        </div>
                                      </div>
                                    </td>
                                  </tr>
                                )}
                              </React.Fragment>
                            )
                          })}
                          
                          {currentArticles.length === 0 && (
                            <tr>
                              <td colSpan={selectedTomada?.tipoResolucao === "alteracao" ? 6 : 5} className="px-4 py-8 text-center text-sm font-medium text-slate-400">
                                Nenhum dispositivo encontrado.
                              </td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              );
            })()}

            {analysisTab === "nota_tecnica" && (() => {
              const meiodePart = selectedTomada.meioParticipacao || "Consulta Pública";
              const consultNumber = selectedTomada.numero || "001/2026";
              const defaultAssunto = selectedTomada.objeto || selectedTomada.title || "indicadores operacionais da prestação dos serviços públicos de abastecimento de água e esgotamento sanitário no Distrito Federal";
              const effectiveAssunto = ntAssunto.trim() ? ntAssunto : defaultAssunto;

              const defaultObjeto = `Apresentar, para deliberação da Diretoria Colegiada, o resultado da análise técnica das contribuições recebidas no âmbito da ${meiodePart} nº ${consultNumber} e a respectiva proposta consolidada de minuta de resolução que dispõe sobre ${defaultAssunto}.`;
              const effectiveObjetoLines = (ntObjeto.trim() ? ntObjeto : defaultObjeto)
                .split("\n")
                .map(s => s.trim())
                .filter(Boolean);

              const defaultFatos = [
                `A Agência Reguladora de Águas, Energia e Saneamento Básico do Distrito Federal (Adasa), no exercício de suas competências regulatórias, conforme disposto nos arts. 7º e 9º da Lei Distrital nº 4.285/2008, submeteu ao processo de ${meiodePart} nº ${consultNumber} a minuta de resolução referente a ${selectedTomada.title || defaultAssunto}.`,
                `No período de recebimento de contribuições (${formatDateBr(selectedTomada.dataInicio)} a ${formatDateBr(selectedTomada.dataFim)}), foram registradas ${tomadaContributions.length} contribuição(ões) de ${uniqueParticipants} participante(s) nos dispositivos colocados em discussão.`,
                `Concluído o período de participação social, a equipe técnica procedeu ao exame individualizado das sugestões e justificativas encaminhadas pelos participantes, consolidando os pareceres técnicos e a redação final de cada dispositivo.`
              ].join("\n");
              const effectiveFatosLines = (ntFatos.trim() ? ntFatos : defaultFatos)
                .split("\n")
                .map(s => s.trim())
                .filter(Boolean);

              const effectiveFundamentacaoLines = (ntFundamentacao.trim() ? ntFundamentacao : "Lei Distrital nº 4.285, de 26 de dezembro de 2008, que reestrutura a Agência Reguladora de Águas e Saneamento do Distrito Federal – ADASA/DF, dispõe sobre recursos hídricos e serviços públicos no Distrito Federal e dá outras providências;")
                .split("\n")
                .map(s => s.trim())
                .filter(Boolean);

              const defaultConclusao = `Diante do exposto, submetemos à deliberação da Diretoria Colegiada da Adasa a presente Nota Técnica contendo a análise detalhada das contribuições da ${meiodePart} nº ${consultNumber} e a minuta de Resolução consolidada após análise técnica.`;
              const effectiveConclusaoLines = (ntConclusao.trim() ? ntConclusao : defaultConclusao)
                .split("\n")
                .map(s => s.trim())
                .filter(Boolean);

              const parsedSignatarios = ntSignatarios
                .split("\n")
                .map(line => line.trim())
                .filter(Boolean)
                .map(line => {
                  const parts = line.split("|").map(p => p.trim());
                  return {
                    nome: parts[0] || "SERVIDOR(A) DA ADASA",
                    matricula: parts[1] || "",
                    cargo: parts[2] || "Regulador(a) de Serviços Públicos",
                  };
                });

              // Filtrar dispositivos para a seção 3. DA ANÁLISE
              const filteredDevicesForNT = currentArticles.filter(art => {
                const cArt = tomadaContributions.filter(c => String(c.articleId) === String(art.id));
                if (ntAnaliseFiltro === "com_contribuicoes") return cArt.length > 0;
                if (ntAnaliseFiltro === "analisados") return Boolean(art.finalText && art.finalText.trim().length > 0) || cArt.some(c => Boolean(c.decision));
                return true;
              });

              const formatTextOrTableForNT = (rawContent?: string, fallbackText = "-"): string => {
                if (!rawContent || !rawContent.trim()) return fallbackText;
                if (isTableJson(rawContent)) {
                  return formatContentForExport(rawContent, false, true);
                }
                return rawContent.trim();
              };

              // Construir lista estruturada automática para 3. DA ANÁLISE
              const structuredDevices: NotaTecnicaDeviceItem[] = filteredDevicesForNT.map((art) => {
                const actualIdx = currentArticles.findIndex(a => String(a.id) === String(art.id));
                const displayIdx = actualIdx !== -1 ? actualIdx + 1 : 1;
                const baseSource = (art.proposedText !== undefined && art.proposedText !== null ? art.proposedText : art.originalText) || "";
                const dispInfo = getDispositivoInfo(baseSource, displayIdx);
                const firstLine = baseSource.replace(/^["'“\s]+/, "").trim().split("\n")[0]?.trim() || "";
                const shortHeader = art.contentType === "table"
                  ? `Tabela #${displayIdx}`
                  : art.contentType === "ementa"
                  ? `Dispositivo #${displayIdx} (Ementa)`
                  : art.contentType === "considerandos"
                  ? `Dispositivo #${displayIdx} (Considerandos)`
                  : `Dispositivo #${displayIdx}${firstLine ? ` (${firstLine.slice(0, 70)}${firstLine.length > 70 ? "..." : ""})` : ""}`;

                const linkedSubjects = (art.subjectIds || [])
                  .map(sid => (selectedTomada?.subjects || []).find(s => s.id === sid)?.name)
                  .filter(Boolean)
                  .join(", ");

                const cArt = tomadaContributions.filter(c => String(c.articleId) === String(art.id));

                const textoAtualFormatted = selectedTomada?.tipoResolucao === "alteracao"
                  ? formatTextOrTableForNT(art.originalText, "Sem texto atual vigente (Novo Dispositivo proposto)")
                  : formatTextOrTableForNT(art.originalText, "Não aplicável (Proposta de Nova Norma)");

                const textoPropostoFormatted = formatTextOrTableForNT(
                  art.proposedText !== undefined && art.proposedText !== null ? art.proposedText : art.originalText,
                  "Sem texto proposto cadastrado"
                );

                const justFinalFormatted = (art.finalJustification && art.finalJustification.trim())
                  ? art.finalJustification.trim()
                  : (cArt.length === 0
                    ? "Sem contribuições recebidas para este dispositivo. Mantida a redação proposta."
                    : "Pendente de consolidação da justificativa técnica final.");

                const redacaoFinalFormatted = formatTextOrTableForNT(
                  art.finalText,
                  cArt.length === 0
                    ? `${textoPropostoFormatted} (Redação original mantida)`
                    : "Pendente de definição da redação final após análise."
                );

                return {
                  index: displayIdx,
                  label: shortHeader,
                  subjectsText: linkedSubjects || undefined,
                  textoAtual: textoAtualFormatted,
                  textoProposto: textoPropostoFormatted,
                  justificativaTecnicaFinal: justFinalFormatted,
                  redacaoFinal: redacaoFinalFormatted,
                  contributions: cArt.map(c => ({
                    id: c.id,
                    authorName: c.authorName || "Participante",
                    authorInstitution: c.authorInstitution,
                    originType: c.originType,
                    protocolNumber: c.protocolNumber,
                    decision: c.decision || "Pendente Análise da Equipe",
                    complexity: c.complexity,
                    proposedText: (c.isSuppressing || !c.proposedText?.trim())
                      ? "[Sugestão de Supressão Integral do Dispositivo]"
                      : formatTextOrTableForNT(c.proposedText, "-"),
                    justification: c.justification || "Sem justificativa informada pelo participante.",
                    technicalJustification: c.technicalJustification || "Pendente de resposta técnica.",
                  })),
                };
              });

              // Estatísticas para 3.1. Da Análise das Contribuições
              const totalContribsNT = tomadaContributions.length;
              const totalDevicesNT = currentArticles.length;
              const devicesWithContribsNT = currentArticles.filter(a =>
                tomadaContributions.some(c => String(c.articleId) === String(a.id))
              ).length;

              const fmtPctNT = (val: number, total: number): string => {
                if (total <= 0) return "0,0%";
                return `${((val / total) * 100).toLocaleString("pt-BR", {
                  minimumFractionDigits: 1,
                  maximumFractionDigits: 1,
                })}%`;
              };

              const cntAcatada = tomadaContributions.filter(c => c.decision === "Acatada").length;
              const cntParcial = tomadaContributions.filter(
                c => c.decision === "Parcialmente Acatada" || c.decision === "Acatada Parcialmente"
              ).length;
              const cntNaoAcatada = tomadaContributions.filter(c => c.decision === "Não Acatada").length;
              const cntPrejudicada = tomadaContributions.filter(c => c.decision === "Prejudicada").length;
              const cntRetida = tomadaContributions.filter(c => c.decision === "Retida para Estudos Adicionais").length;
              const cntDevolvida = tomadaContributions.filter(
                c => c.decision === "Devolvida para Justificativas Adicionais"
              ).length;
              const cntPendente = tomadaContributions.filter(
                c => !c.decision || c.decision === "Pendente" || c.decision === "Pendente Análise da Equipe"
              ).length;

              const pareceresStatsList = [
                { label: "Acatada", count: cntAcatada, percentage: fmtPctNT(cntAcatada, totalContribsNT), color: "#059669" },
                { label: "Parcialmente Acatada", count: cntParcial, percentage: fmtPctNT(cntParcial, totalContribsNT), color: "#10b981" },
                { label: "Não Acatada", count: cntNaoAcatada, percentage: fmtPctNT(cntNaoAcatada, totalContribsNT), color: "#e11d48" },
                { label: "Prejudicada", count: cntPrejudicada, percentage: fmtPctNT(cntPrejudicada, totalContribsNT), color: "#f97316" },
                { label: "Retida para Estudos Adicionais", count: cntRetida, percentage: fmtPctNT(cntRetida, totalContribsNT), color: "#7c3aed" },
                { label: "Devolvida para Justificativas Adicionais", count: cntDevolvida, percentage: fmtPctNT(cntDevolvida, totalContribsNT), color: "#d97706" },
                { label: "Pendente Análise da Equipe", count: cntPendente, percentage: fmtPctNT(cntPendente, totalContribsNT), color: "#64748b" },
              ];

              const pareceresActiveSlices = pareceresStatsList.filter(s => s.count > 0);
              const totalAnalisadasNT = totalContribsNT - cntPendente;
              const totalFavoraveisNT = cntAcatada + cntParcial;
              const totalNaoAcatadasOutrasNT = cntNaoAcatada + cntPrejudicada + cntRetida + cntDevolvida;

              const pareceresIntroText =
                totalContribsNT === 0
                  ? `No âmbito da ${meiodePart} nº ${consultNumber}, foram disponibilizados ${totalDevicesNT} dispositivo(s) normativo(s) para participação social, não tendo sido registradas contribuições no período de consulta.`
                  : `No âmbito da ${meiodePart} nº ${consultNumber}, foram recebidas ${totalContribsNT} contribuição(ões), distribuídas em ${devicesWithContribsNT} dos ${totalDevicesNT} dispositivos submetidos à participação social (${fmtPctNT(devicesWithContribsNT, totalDevicesNT)} dos dispositivos da norma), das quais ${totalAnalisadasNT} (${fmtPctNT(totalAnalisadasNT, totalContribsNT)}) já possuem parecer técnico emitido pela equipe. Quanto à distribuição geral dos pareceres técnicos: ${cntAcatada} (${fmtPctNT(cntAcatada, totalContribsNT)}) foram classificadas como "Acatada", ${cntParcial} (${fmtPctNT(cntParcial, totalContribsNT)}) como "Parcialmente Acatada" — perfazendo ${totalFavoraveisNT} (${fmtPctNT(totalFavoraveisNT, totalContribsNT)}) de contribuições total ou parcialmente acolhidas —, ${cntNaoAcatada} (${fmtPctNT(cntNaoAcatada, totalContribsNT)}) como "Não Acatada", ${cntPrejudicada} (${fmtPctNT(cntPrejudicada, totalContribsNT)}) como "Prejudicada", ${cntRetida} (${fmtPctNT(cntRetida, totalContribsNT)}) como "Retida para Estudos Adicionais", ${cntDevolvida} (${fmtPctNT(cntDevolvida, totalContribsNT)}) como "Devolvida para Justificativas Adicionais" e ${cntPendente} (${fmtPctNT(cntPendente, totalContribsNT)}) encontram-se como "Pendente Análise da Equipe".`;

              // Estatísticas de Complexidade
              const compAltaNT = tomadaContributions.filter(c => c.complexity === "Alta").length;
              const compMediaNT = tomadaContributions.filter(c => c.complexity === "Média").length;
              const compBaixaNT = tomadaContributions.filter(c => c.complexity === "Baixa").length;
              const compNaoDefNT = tomadaContributions.filter(c => !c.complexity).length;

              const complexidadeStatsList = [
                { label: "Alta Complexidade", shortLabel: "Alta", count: compAltaNT, percentage: fmtPctNT(compAltaNT, totalContribsNT), color: "#e11d48" },
                { label: "Média Complexidade", shortLabel: "Média", count: compMediaNT, percentage: fmtPctNT(compMediaNT, totalContribsNT), color: "#f59e0b" },
                { label: "Baixa Complexidade", shortLabel: "Baixa", count: compBaixaNT, percentage: fmtPctNT(compBaixaNT, totalContribsNT), color: "#10b981" },
                { label: "Não Classificada", shortLabel: "Não Classif.", count: compNaoDefNT, percentage: fmtPctNT(compNaoDefNT, totalContribsNT), color: "#94a3b8" },
              ];
              const complexidadeActiveSlices = complexidadeStatsList.filter(s => s.count > 0);

              const complexidadeIntroText =
                totalContribsNT === 0
                  ? `Não houve registro de contribuições para classificação quanto ao grau de complexidade regulatória.`
                  : `No tocante à avaliação do grau de complexidade técnica e impacto regulatório das ${totalContribsNT} contribuição(ões) recebidas, verificou-se a seguinte distribuição estatística: ${compAltaNT} contribuição(ões) (${fmtPctNT(compAltaNT, totalContribsNT)}) foram classificadas como de "Alta" complexidade, ${compMediaNT} (${fmtPctNT(compMediaNT, totalContribsNT)}) como de "Média" complexidade, ${compBaixaNT} (${fmtPctNT(compBaixaNT, totalContribsNT)}) como de "Baixa" complexidade e ${compNaoDefNT} (${fmtPctNT(compNaoDefNT, totalContribsNT)}) encontram-se sem classificação de complexidade definida.`;

              // Estatísticas por Participantes (Ranking de Participação Social)
              const participantMapNT = new Map<
                string,
                { name: string; institution: string; count: number; acatadas: number; articleIds: Set<string> }
              >();
              tomadaContributions.forEach(c => {
                const name = (c.authorName || "Participante Anônimo").trim();
                const cur = participantMapNT.get(name) || {
                  name,
                  institution: c.authorInstitution || "",
                  count: 0,
                  acatadas: 0,
                  articleIds: new Set<string>(),
                };
                cur.count += 1;
                if (c.decision === "Acatada" || c.decision === "Parcialmente Acatada" || c.decision === "Acatada Parcialmente") {
                  cur.acatadas += 1;
                }
                if (!cur.institution && c.authorInstitution) {
                  cur.institution = c.authorInstitution;
                }
                cur.articleIds.add(String(c.articleId));
                participantMapNT.set(name, cur);
              });

              const participantStatsNT = Array.from(participantMapNT.values())
                .map(p => ({
                  name: p.name,
                  institution: p.institution,
                  displayLabel: p.institution ? `${p.name} (${p.institution})` : p.name,
                  count: p.count,
                  percentage: fmtPctNT(p.count, totalContribsNT),
                  pctNumber: totalContribsNT > 0 ? (p.count / totalContribsNT) * 100 : 0,
                  acatadas: p.acatadas,
                  devicesCount: p.articleIds.size,
                }))
                .sort((a, b) => b.count - a.count);

              const avgContribsPerParticipant =
                participantStatsNT.length > 0
                  ? (totalContribsNT / participantStatsNT.length).toLocaleString("pt-BR", {
                      minimumFractionDigits: 1,
                      maximumFractionDigits: 1,
                    })
                  : "0,0";

              const topParticipantsSummary = participantStatsNT
                .slice(0, 5)
                .map(p => `${p.displayLabel} com ${p.count} contribuição(ões) (${p.percentage})`)
                .join("; ");

              const participantesIntroText =
                participantStatsNT.length === 0
                  ? `Não foram registrados participantes no período da consulta.`
                  : `Quanto ao perfil de participação social, as ${totalContribsNT} contribuição(ões) recebidas foram encaminhadas por ${participantStatsNT.length} participante(s) distinto(s), resultando em uma média de ${avgContribsPerParticipant} contribuição(ões) por participante. No ranking de participação social, destacam-se: ${topParticipantsSummary}.`;

              // Mapa de cores do Gráfico de Distribuição dos Pareceres
              const getParecerChartColor = (decision?: string): string => {
                const d = (decision || "").trim();
                if (d === "Acatada") return "#059669";
                if (d === "Parcialmente Acatada" || d === "Acatada Parcialmente") return "#10b981";
                if (d === "Não Acatada") return "#e11d48";
                if (d === "Prejudicada") return "#f97316";
                if (d === "Retida para Estudos Adicionais") return "#7c3aed";
                if (d === "Devolvida para Justificativas Adicionais") return "#d97706";
                return "#64748b";
              };

              // Limpa citações diretas a leis, normas, artigos, parágrafos, incisos e alíneas SEM quebrar a gramática da frase
              const cleanNormativeCitationsPreservingGrammar = (rawText: string): string => {
                if (!rawText) return "";
                let text = rawText
                  .replace(/<[^>]+>/g, " ")
                  .replace(/\r?\n+/g, " ")
                  .replace(/\s+/g, " ")
                  .trim();

                // Remover marcadores estruturais no início do texto
                text = text
                  .replace(/^(?:Art(?:igo)?\.?\s*\d+[º°ª]?(?:-[A-Za-z])?[\s.\-–—:]*)+/gi, "")
                  .replace(/^(?:(?:§+\s*\d+[º°ª]?|Parágrafo\s+único)[\s.\-–—:]*)+/gi, "")
                  .replace(/^(?:[IVXLCDM]+\s*[-–—.)]\s*)+/g, "")
                  .replace(/^(?:[a-z]\)\s*)+/gi, "");

                // Remover palavras soltas de rótulos internos (ex.: "Anotações:", "Anotações internas:", "Não acatada. V.")
                text = text
                  .replace(/\b(?:anotações(?:\s+internas)?|observações\s+internas)\s*[:.\-–—]*/gi, "")
                  .replace(
                    /\b(?:não\s+acatad[ao]|acatad[ao]\s+parcialmente|parcialmente\s+acatad[ao]|acatad[ao]|prejudicad[ao]|retid[ao]\s+para\s+estudos\s+adicionais)\s*\.\s*(?:v\.?|veja|vide)?\s*\.?$/gi,
                    ""
                  );

                // Substituir referências a normas técnicas (ABNT NBR) preservando a coesão gramatical
                text = text
                  .replace(
                    /referência\s+normativa\s+d[ao]\s+(?:ABNT\s+)?NBR\s*(?:n[.º°]*\s*)?[\d.\-\/]+/gi,
                    "norma técnica de referência"
                  )
                  .replace(/\b(?:d[ao]\s+|n[ao]\s+|pela\s+|conforme\s+a\s+)?(?:ABNT\s+)?NBR\s*(?:n[.º°]*\s*)?[\d.\-\/]+/gi, match => {
                    const lower = match.toLowerCase();
                    if (lower.startsWith("da ") || lower.startsWith("do ")) return "da norma técnica";
                    if (lower.startsWith("na ")) return "na norma técnica";
                    if (lower.startsWith("pela ")) return "pela norma técnica";
                    if (lower.startsWith("conforme")) return "conforme a norma técnica";
                    return "norma técnica";
                  });

                // Substituir citações a Leis, Decretos, Resoluções, Portarias, Títulos e Capítulos
                text = text
                  .replace(
                    /\b(d[aeo]s?|n[aeo]s?|pel[ao]s?|a[ao]s?|desta|nesta|da\s+presente|na\s+presente|da\s+referida|na\s+referida)\s+(?:Resolução|Portaria|Instrução\s+Normativa)(?:\s+[A-ZÀ-Úa-zà-ú]+)?(?:\s*n[.º°]*\s*[\d.\-\/]+)?(?:\s*,?\s*de\s+\d{1,2}\s+de\s+[a-zç]+\s+de\s+\d{4}|\s*,?\s*de\s+\d{4})?/gi,
                    (_m, prep) => {
                      const p = prep.toLowerCase();
                      if (p.startsWith("n") || p === "nesta") return "na regulamentação";
                      if (p.startsWith("p")) return "pela regulamentação";
                      if (p.startsWith("a")) return "à regulamentação";
                      return "da regulamentação";
                    }
                  )
                  .replace(
                    /\b(d[aeo]s?|n[aeo]s?|pel[ao]s?|a[ao]s?)\s+(?:Lei(?:\s+Federal|\s+Distrital|\s+Complementar|\s+Nacional)?|Decreto(?:\s+Federal|\s+Distrital)?)(?:\s*n[.º°]*\s*[\d.\-\/]+)?(?:\s*,?\s*de\s+\d{1,2}\s+de\s+[a-zç]+\s+de\s+\d{4}|\s*,?\s*de\s+\d{4})?/gi,
                    (_m, prep) => {
                      const p = prep.toLowerCase();
                      if (p.startsWith("n")) return "na legislação aplicável";
                      if (p.startsWith("p")) return "pela legislação aplicável";
                      if (p.startsWith("a")) return "à legislação aplicável";
                      return "da legislação aplicável";
                    }
                  )
                  .replace(
                    /\b(?:Resolução|Portaria|Lei(?:\s+Federal|\s+Distrital|\s+Complementar)?|Decreto(?:\s+Federal|\s+Distrital)?)\s*(?:[A-Z]+\s*)?(?:n[.º°]*\s*)?[\d.\-\/]+(?:\s*,?\s*de\s+\d{1,2}\s+de\s+[a-zç]+\s+de\s+\d{4}|\s*,?\s*de\s+\d{4})?/gi,
                    "regulamentação aplicável"
                  )
                  .replace(/\b(?:no|do)\s+(?:Título|Capítulo|Seção)\s+[IVXLCDM\d]+\b/gi, "na regulamentação");

                // Remover parênteses que contenham apenas citações de artigos/parágrafos/incisos/alíneas
                text = text.replace(
                  /\(\s*(?:conforme\s+|vide\s+|v\.\s*)?(?:art(?:igo)?s?\.?|parágrafos?|§§?|incisos?|alíneas?)[^)]*\)/gi,
                  ""
                );

                // Substituir citações de artigos, parágrafos, incisos e alíneas (usando \b após algarismos romanos para não capturar letras iniciais da palavra seguinte, ex.: "inciso I visa")
                const romanOrNum = "(?:[IVXLCDM]+\\b|\\d+\\b)";
                text = text
                  .replace(
                    new RegExp(
                      `\\b(d[ao]s?|n[ao]s?|ao|pelo|deste|neste)\\s+(?:incisos?\\s+${romanOrNum}(?:\\s*d[ao]\\s+)?|alíneas?\\s+["'“”]?[a-z]["'“”]?(?:\\s*d[ao]\\s+)?)?(?:(?:parágrafo\\s+único|parágrafos?|§§?)\\s*\\d*[º°ª]*(?:\\s*d[ao]\\s+)?)?(?:artigos?|arts?\\.?)(?:\\s*\\d+[º°ª]?(?:-[A-Za-z])?)?(?:\\s*,\\s*(?:parágrafo\\s+único|§§?\\s*\\d+[º°ª]?|incisos?\\s+${romanOrNum}|alíneas?\\s+["'“”]?[a-z]["'“”]?))*`,
                      "gi"
                    ),
                    (_m, prep) => {
                      const p = prep.toLowerCase();
                      if (p.startsWith("n")) return "na regra proposta";
                      if (p.startsWith("p")) return "pela regra proposta";
                      if (p === "ao") return "à regra proposta";
                      return "da regra proposta";
                    }
                  )
                  .replace(
                    new RegExp(
                      `\\b(d[ao]s?|n[ao]s?|ao|pelo|desse|nesse|deste|neste)\\s+(?:parágrafo\\s+único|parágrafos?|§§?)\\s*\\d*[º°ª]*(?:\\s*,\\s*incisos?\\s+${romanOrNum})?`,
                      "gi"
                    ),
                    (_m, prep) => {
                      const p = prep.toLowerCase();
                      if (p.startsWith("n")) return "nesse ponto";
                      if (p.startsWith("p")) return "por esse ponto";
                      if (p === "ao") return "a esse ponto";
                      return "desse ponto";
                    }
                  )
                  .replace(
                    new RegExp(
                      `\\b(d[ao]s?|n[ao]s?|ao|pelo|desse|nesse|deste|neste)\\s+incisos?\\s+${romanOrNum}(?:\\s*(?:e|ou|,)\\s*${romanOrNum})*`,
                      "gi"
                    ),
                    (_m, prep) => {
                      const p = prep.toLowerCase();
                      if (p.startsWith("n")) return "nesse item";
                      if (p.startsWith("p")) return "por esse item";
                      if (p === "ao") return "a esse item";
                      return "desse item";
                    }
                  )
                  .replace(
                    /\b(d[aeo]s?|n[aeo]s?|à|pela|dessa|nessa)\s+alíneas?\s+["'“”]?[a-z]["'“”]?(?:\s*(?:e|ou|,)\s*["'“”]?[a-z]["'“”]?)*\b/gi,
                    (_m, prep) => {
                      const p = prep.toLowerCase();
                      if (p.startsWith("n")) return "nessa condição";
                      if (p.startsWith("p")) return "por essa condição";
                      if (p === "à") return "a essa condição";
                      return "dessa condição";
                    }
                  )
                  .replace(/\b(?:artigos?|arts?\.?)\s*\d+[º°ª]?(?:-[A-Za-z])?/gi, "item normativo")
                  .replace(/(?:§+\s*\d+[º°ª]*|\b(?:parágrafo\s+único|parágrafos?)\s*\d*[º°ª]*)/gi, "trecho")
                  .replace(new RegExp(`\\bincisos?\\s+${romanOrNum}`, "gi"), "item")
                  .replace(/\balíneas?\s+["'“”]?[a-z]["'“”]?/gi, "item")
                  .replace(/\bcaput\b/gi, "texto principal");

                // Remover orações remissivas vazias (ex.: "que se enquadre na regra proposta", "de que trata esse ponto", "referidos no item anterior")
                text = text
                  .replace(
                    /\s*,?\s*\b(?:que\s+se\s+enquadre(?:m)?\s+na\s+regra\s+proposta|de\s+que\s+trata(?:m)?\s+(?:este\s+|esse\s+|o\s+)?(?:item\s+normativo|trecho|item|ponto|texto\s+principal|artigo)|referid[ao]s?\s+n[ao]\s+(?:item|trecho|ponto)\s+anterior|conforme\s+definido\s+na\s+regra\s+proposta)\s*,?/gi,
                    " "
                  )
                  .replace(
                    /\s*,?\s*\b(?:da\s+qual\s+conste(?:m)?|do\s+qual\s+conste(?:m)?|a\s+seguir\s+especificad[ao]s?|conforme\s+segue|na\s+forma\s+que\s+se\s+segue)\s*[.:;]*$/gi,
                    ""
                  );

                // Limpar espaços e pontuações duplicadas
                text = text
                  .replace(/\(\s*\)/g, "")
                  .replace(/\[\s*\]/g, "")
                  .replace(/\s+([,.;:])/g, "$1")
                  .replace(/([,.;:])\s*[,.;:]+/g, "$1")
                  .replace(/^[,.;:\-–—\s]+/, "")
                  .replace(
                    /\s+\b(?:d[aeo]s?|n[aeo]s?|pel[ao]s?|a[ao]s?|para|com|por|em|que|quando|como|conforme\s+consta(?:\s+n[ao])?)\s*[.:;]*$/gi,
                    "."
                  )
                  .replace(/\.{2,}/g, ".")
                  .replace(/\s{2,}/g, " ")
                  .trim();

                if (!text) return "";
                if (!/[.!?]$/.test(text)) {
                  text += ".";
                }
                return text.charAt(0).toUpperCase() + text.slice(1);
              };

              // Quebra textos longos (com múltiplos parágrafos §, incisos I/II/III, alíneas ou períodos) em orações atômicas independentes
              const splitIntoAtomicClauses = (rawText: string): string[] => {
                if (!rawText) return [];

                // Primeiro quebrar antes de marcadores estruturais (§, Parágrafo único, incisos romanos, alíneas, quebras de linha, ponto e vírgula, dois-pontos)
                const preSplit = rawText
                  .replace(/<[^>]+>/g, " ")
                  .split(
                    /\r?\n+|(?=(?:§+\s*\d+|Parágrafo\s+único)\b)|(?:[:;.]|\s+)\s*(?=[IVXLCDM]+\s*[-–—.)]\s+)|(?:[:;.]|\s+)\s*(?=[a-z]\)\s+)|;\s+|:\s+/i
                  );

                const clauses: string[] = [];
                for (const chunk of preSplit) {
                  if (!chunk || !chunk.trim()) continue;
                  const cleaned = cleanNormativeCitationsPreservingGrammar(chunk);
                  if (!cleaned) continue;

                  // Dividir também por finais de frases dentro do bloco
                  const subSentences = cleaned
                    .split(/(?<=[.!?])\s+/)
                    .map(s => s.trim())
                    .filter(s => {
                      if (!s) return false;
                      const bare = s.replace(/[.!?,;:\s]+/g, "").toLowerCase();
                      if (bare.length < 12) return false;
                      if (
                        /^(?:anotações|anotaçõesinternas|observações|nãoacatada|acatada|parcialmenteacatada|prejudicada|retida|idem|ídemaconsideração|conformeconsta|vide|veja|ok|trecho|item)$/i.test(
                          bare
                        )
                      ) {
                        return false;
                      }
                      if (/\b(?:d[aeo]s?|n[aeo]s?|pel[ao]s?|para|com|por|quando|que)\s*[.!?]*$/i.test(s)) {
                        return false;
                      }
                      return true;
                    });

                  clauses.push(...subSentences);
                }

                return clauses;
              };

              // Condensa uma oração em uma sentença executiva enxuta (máx. ~120 caracteres), cortando APENAS em limites gramaticais seguros
              const condenseClauseGrammatically = (sentence: string, maxChars = 115): string => {
                let s = sentence
                  .replace(
                    /^(?:cabe\s+(?:destacar|ressaltar|esclarecer|salientar)\s+que\s+|cumpre\s+(?:esclarecer|destacar|informar|observar)\s+que\s+|ressalta-se\s+que\s+|salienta-se\s+que\s+|destaca-se\s+que\s+|importa\s+registrar\s+que\s+|verifica-se\s+que\s+|entende-se\s+que\s+|observa-se\s+que\s+|nesse\s+sentido,\s*|dessa\s+forma,\s*|diante\s+(?:disso|do\s+exposto),\s*|portanto,\s*|assim,\s*)/i,
                    ""
                  )
                  .trim();

                if (!s) return "";

                // Se a primeira oração for apenas um descarte/aceite genérico ("A proposta não merece prosperar, pois X"), aproveitar diretamente o núcleo X
                const genericPrefixMatch = s.match(
                  /^(?:a\s+(?:proposta|sugestão|contribuição)\s+(?:do\s+contribuinte\s+|apresentada\s+)?(?:não\s+(?:merece|deve)\s+prosperar|não\s+pode\s+ser\s+acatada|mostra-se\s+desnecessária|é\s+redundante(?:\s+e\s+juridicamente\s+desnecessária)?)|o\s+texto\s+proposto\s+(?:pelo\s+contribuinte\s+)?é\s+redundante(?:\s+e\s+juridicamente\s+desnecessário)?|sugestão\s+(?:não\s+)?acatada|não\s+há\s+necessidade\s+de\s+alteração)\s*,\s*(?:uma\s+vez\s+que|visto\s+que|pois|já\s+que|haja\s+vista\s+que|porquanto)\s+(.+)$/i
                );
                if (genericPrefixMatch && genericPrefixMatch[1]) {
                  s = genericPrefixMatch[1].trim();
                }

                // Remover parênteses explicativos
                s = s.replace(/\s*\([^)]*\)/g, "").replace(/\s{2,}/g, " ").trim();

                const isValidCut = (candidate: string): boolean => {
                  const trimmed = candidate.replace(/[,;:\-–—\s]+$/, "").trim();
                  if (trimmed.length < 28) return false;
                  if (
                    /\b(?:d[aeo]s?|n[aeo]s?|pel[ao]s?|a[ao]s?|para|com|por|em|que|quando|como|se|ou|e|o|a|os|as|um|uma|cujo|cuja)\s*$/i.test(
                      trimmed
                    )
                  ) {
                    return false;
                  }
                  return true;
                };

                // 1) Cortar em conectores de orações subordinadas/explicativas se a frase ultrapassar maxChars
                if (s.length > maxChars) {
                  const clauseConnectors = [
                    "; ",
                    ": ",
                    ", uma vez que ",
                    ", visto que ",
                    ", haja vista ",
                    ", já que ",
                    ", considerando que ",
                    ", tendo em vista ",
                    ", pois ",
                    ", devendo ",
                    ", observadas ",
                    ", observados ",
                    ", ressalvado ",
                    ", ressalvada ",
                    ", exceto ",
                    ", a não ser ",
                    ", desde que ",
                    ", sempre que ",
                    ", enquanto ",
                    ", caso ",
                    ", quando ",
                    ", onde ",
                    ", com base ",
                    ", projetad",
                    ", sujeitando-se ",
                    ", passando a ",
                    ", distribuindo ",
                    ", exigindo ",
                    ", além de ",
                    ", bem como ",
                    ", de modo ",
                    ", de forma ",
                    ", razão pela qual ",
                    ", motivo pelo qual ",
                  ];

                  let bestCut = "";
                  for (const conn of clauseConnectors) {
                    const idx = s.toLowerCase().indexOf(conn.toLowerCase());
                    if (idx >= 28) {
                      const candidate = s.slice(0, idx).trim();
                      if (isValidCut(candidate)) {
                        if (!bestCut || (candidate.length <= maxChars && candidate.length > bestCut.length) || (bestCut.length > maxChars && candidate.length < bestCut.length)) {
                          bestCut = candidate;
                        }
                      }
                    }
                  }
                  if (bestCut) {
                    s = bestCut;
                  }
                }

                // 2) Se ainda estiver maior que maxChars, cortar na última vírgula válida que mantenha a oração principal completa
                if (s.length > maxChars) {
                  const commaPositions: number[] = [];
                  let pos = s.indexOf(", ");
                  while (pos !== -1) {
                    if (pos >= 32) commaPositions.push(pos);
                    pos = s.indexOf(", ", pos + 2);
                  }
                  // Tentar da última vírgula dentro do limite até a primeira
                  const withinLimit = commaPositions.filter(p => p <= maxChars + 15).reverse();
                  const fallbackAfter = commaPositions.filter(p => p > maxChars + 15);
                  for (const p of [...withinLimit, ...fallbackAfter]) {
                    const candidate = s.slice(0, p).trim();
                    if (isValidCut(candidate)) {
                      s = candidate;
                      break;
                    }
                  }
                }

                // 3) Se não houver vírgula e ainda ultrapassar maxChars + 20, cortar antes de adjunto preposicional secundário
                if (s.length > maxChars + 20) {
                  const prepBoundaries = [
                    " mediante ",
                    " com base ",
                    " por meio ",
                    " em razão ",
                    " nos termos ",
                    " na forma ",
                    " a fim de ",
                    " no âmbito ",
                    " para fins de ",
                    " previamente a",
                    " às expensas ",
                  ];
                  for (const pb of prepBoundaries) {
                    const idx = s.toLowerCase().indexOf(pb, 35);
                    if (idx !== -1 && idx <= maxChars + 25) {
                      const candidate = s.slice(0, idx).trim();
                      if (isValidCut(candidate)) {
                        s = candidate;
                        break;
                      }
                    }
                  }
                }

                s = s
                  .replace(/[,;:\-–—\s]+$/, "")
                  .replace(/\s+\b(?:d[aeo]s?|n[aeo]s?|pel[ao]s?|a[ao]s?|para|com|por|em|que|quando|como)\s*$/i, "")
                  .replace(/\.{2,}/g, ".")
                  .trim();

                if (!s) return "";
                if (!/[.!?]$/.test(s)) s += ".";
                return s.charAt(0).toUpperCase() + s.slice(1);
              };

              // Sintetiza um texto em 1 frase curta e direta, sem cortar palavras no meio
              const summarizeToConciseSentence = (
                rawText: string,
                mode: "proposal" | "justification" | "technical" = "justification"
              ): string => {
                const clauses = splitIntoAtomicClauses(rawText);
                if (clauses.length === 0) return "";

                let targetClause = clauses[0];

                // Na justificativa técnica, se a 1ª oração apenas repetir o pedido do participante, usar a oração conclusiva seguinte
                if (mode === "technical" && clauses.length > 1) {
                  const isRestatement =
                    /^(?:a\s+proposta\s+(?:d[eo]\s+contribuinte\s+)?visava|o\s+(?:participante|contribuinte)\s+(?:sugere|propõe|solicita|aponta|questiona)|trata-se\s+de\s+(?:proposta|sugestão|contribuição)|a\s+contribuição\s+(?:sugere|propõe|pretende|busca)|quanto\s+à\s+(?:sugestão|contribuição|proposta))/i.test(
                      targetClause
                    );
                  if (isRestatement) {
                    targetClause = clauses[1];
                  }
                }

                const maxLen = mode === "proposal" ? 105 : mode === "justification" ? 115 : 120;
                return condenseClauseGrammatically(targetClause, maxLen);
              };

              // Identifica o número do artigo que está sendo alterado (ex.: "Art. 13.")
              const extractArticleIdentifier = (art: Article, actualIdx: number): string => {
                const checkText = (txt?: string): string | null => {
                  if (!txt) return null;
                  const firstLine = txt.replace(/^["'“\s]+/, "").trim().split("\n")[0]?.trim() || "";
                  const m = firstLine.match(/^Art(?:igo)?\.?\s*(\d+(?:[º°ª])?(?:-[A-Za-z])?)/i);
                  if (m && m[1]) {
                    return `Art. ${m[1].replace(/\.$/, "")}.`;
                  }
                  const anexoM = firstLine.match(/^Anexo\s+([IVXLCDM\d]+|ÚNICO|UNICO)/i);
                  if (anexoM && anexoM[1]) {
                    return `Anexo ${anexoM[1].toUpperCase()}.`;
                  }
                  return null;
                };

                const direct = checkText(art.proposedText) || checkText(art.originalText);
                if (direct) return direct;

                if (art.contentType === "ementa") return "Ementa.";
                if (art.contentType === "considerandos") return "Preâmbulo.";
                if (art.contentType === "table") return "Tabela.";

                for (let i = actualIdx - 1; i >= 0; i--) {
                  const prev = currentArticles[i];
                  if (!prev) continue;
                  const parentArt = checkText(prev.proposedText) || checkText(prev.originalText);
                  if (parentArt) return parentArt;
                }

                return `Art. ${actualIdx + 1}.`;
              };

              // Resume o assunto do dispositivo de forma curta, nominal e gramaticalmente coesa
              const summarizeItemSubject = (art: Article, actualIdx: number, displayIdx: number, linkedSubjects: string): string => {
                const artPrefix = extractArticleIdentifier(art, actualIdx);
                const baseSource =
                  (art.proposedText !== undefined && art.proposedText !== null
                    ? art.proposedText
                    : art.originalText) || "";

                // Converte orações verbais de caput em frases nominais curtas e coesas (evitando "Critérios para ... devem ter ...")
                const nominalizeCaputClause = (rawClause: string, seedIdx: number): string => {
                  let clean = rawClause.replace(/\.$/, "").trim();
                  if (!clean) return `${artPrefix} Regramento técnico e operacional dos serviços.`;

                  // Transformar estruturas verbais típicas de artigos regulatórios em expressões nominais diretas
                  // 1. "<Sujeito> dependerá / depende de <Complemento>" -> "<Sujeito sem artigo> mediante <Complemento>"
                  const dependMatch = clean.match(/^(?:o|a|os|as)?\s*(.+?)\s+dependerá(?:ão)?\s+de\s+(.+)$/i);
                  if (dependMatch) {
                    const subj = dependMatch[1].trim();
                    const comp = dependMatch[2].trim();
                    const nominal = condenseClauseGrammatically(`${subj} mediante ${comp}`, 95);
                    return `${artPrefix} ${nominal}`;
                  }

                  // 2. "<Sujeito> deve(m) / deverá(ão) ter <Complemento>" -> "Exigência de <Complemento> para <Sujeito>"
                  const deveTerMatch = clean.match(/^(?:o|a|os|as)?\s*(.+?)\s+deve(?:m|rá|rão)?\s+ter\s+(.+)$/i);
                  if (deveTerMatch) {
                    const subj = deveTerMatch[1].replace(/\s+a\s+serem\s+lançados/i, " lançados").trim();
                    const comp = deveTerMatch[2].trim();
                    const nominal = condenseClauseGrammatically(`Exigência de ${comp} para ${subj}`, 95);
                    return `${artPrefix} ${nominal}`;
                  }

                  // 3. "<O prestador / O usuário> deve(m) / deverá(ão) <Verbo Infinitivo + Comp>"
                  const deverActorMatch = clean.match(
                    /^(?:o\s+prestador(?:\s+de\s+serviços)?|o\s+usuário|a\s+concessionária)\s+deve(?:m|rá|rão)?\s+(.+)$/i
                  );
                  if (deverActorMatch) {
                    const isUsuario = /^o\s+usuário/i.test(clean);
                    const rest = deverActorMatch[1].trim();
                    const nominal = condenseClauseGrammatically(
                      `Obrigação d${isUsuario ? "o usuário" : "o prestador de serviços"} de ${rest}`,
                      95
                    );
                    return `${artPrefix} ${nominal}`;
                  }

                  // 4. "<Sujeito> deverá(ão)/deve(m)/será(ão) <Particípio>" -> converter ou usar abertura coesa
                  const passiveMatch = clean.match(
                    /^(?:o|a|os|as)?\s*(.+?)\s+(?:deve(?:m|rá|rão)?\s+ser|será|serão)\s+(.+)$/i
                  );
                  if (passiveMatch) {
                    const subj = passiveMatch[1].trim();
                    const nominal = condenseClauseGrammatically(`Regras aplicáveis a ${subj}`, 95);
                    return `${artPrefix} ${nominal}`;
                  }

                  // 5. Se ainda contiver verbo finito conjugado ("fica", "é", "são", "cabe", "compete", "poderá", "responde"), manter a oração enxuta sem prefixo conflitante
                  if (
                    /\b(?:fica(?:m)?|é|são|cabe(?:m)?|compete(?:m)?|incumbe|pode(?:m|rá|rão)?|responde(?:m)?|arcará|passarão|constituem|autorizará)\b/i.test(
                      clean
                    )
                  ) {
                    const shortSentence = condenseClauseGrammatically(clean, 95);
                    return `${artPrefix} ${shortSentence}`;
                  }

                  const lower = clean.toLowerCase();
                  if (
                    /^(?:critérios|regras|limites|definições|responsabilidade|condições|procedimentos|obrigações|prazos|medição|prestação|atendimento|fiscalização|penalidades|diretrizes|parâmetros|cálculo|cobrança|faturamento|instalação|manutenção|suspensão|ligação|hidrômetro|qualidade|controle|uso|acesso|deveres|direitos|vedações|disposições)\b/i.test(
                      lower
                    )
                  ) {
                    const shortNominal = condenseClauseGrammatically(clean, 95);
                    return `${artPrefix} ${shortNominal}`;
                  }

                  const strippedArticle = lower.replace(/^(?:o|a|os|as)\s+/i, "").trim();
                  const openings = [
                    "Critérios para",
                    "Diretrizes quanto a",
                    "Regras relativas a",
                    "Disciplina acerca de",
                    "Condições aplicáveis a",
                  ];
                  const chosen = openings[seedIdx % openings.length];
                  const combined = condenseClauseGrammatically(`${chosen} ${strippedArticle}`, 95);
                  return `${artPrefix} ${combined}`;
                };

                if (art.contentType === "ementa") {
                  return linkedSubjects
                    ? `Ementa. Objeto normativo quanto a ${linkedSubjects.charAt(0).toLowerCase() + linkedSubjects.slice(1).replace(/\.$/, "")}.`
                    : "Ementa. Objeto e finalidade geral da regulamentação.";
                }
                if (art.contentType === "considerandos") {
                  return linkedSubjects
                    ? `Preâmbulo. Fundamentos técnicos para ${linkedSubjects.charAt(0).toLowerCase() + linkedSubjects.slice(1).replace(/\.$/, "")}.`
                    : "Preâmbulo. Motivação e fundamentos técnicos da regulamentação.";
                }
                if (art.contentType === "table" || isTableJson(baseSource)) {
                  if (isTableJson(baseSource)) {
                    const parsed = parseTableData(baseSource);
                    if (parsed?.title) {
                      const cleanTitle = parsed.title.replace(/\.$/, "").trim();
                      if (cleanTitle) {
                        return `${artPrefix} Parâmetros e limites relativos a ${cleanTitle.charAt(0).toLowerCase() + cleanTitle.slice(1)}.`;
                      }
                    }
                  }
                  return linkedSubjects
                    ? nominalizeCaputClause(linkedSubjects, displayIdx)
                    : `${artPrefix} Tabela de parâmetros, limites e indicadores operacionais.`;
                }

                if (linkedSubjects && linkedSubjects.trim()) {
                  return nominalizeCaputClause(linkedSubjects.trim(), displayIdx);
                }

                // Extrair apenas a primeira oração atômica do caput
                const firstAtomic = splitIntoAtomicClauses(baseSource)[0] || "";
                const lowerCaput = firstAtomic.toLowerCase();

                if (/^(?:esta\s+(?:resolução|portaria|norma)\s+entra\s+em\s+vigor|ficam?\s+revogad[ao]s|revogam-se)/i.test(lowerCaput)) {
                  return `${artPrefix} Cláusula de vigência e disposições finais da norma.`;
                }
                if (/^(?:para\s+(?:os\s+)?fins\s+desta|para\s+os\s+efeitos\s+desta|adotam-se\s+as\s+seguintes\s+definições|considera-se)/i.test(lowerCaput)) {
                  return `${artPrefix} Definições e conceitos técnicos aplicáveis aos serviços regulados.`;
                }
                if (/^o\s+usuário\s+responde\s+pelos\s+danos\s+causados\s+ao\s+prestador/i.test(lowerCaput)) {
                  return `${artPrefix} Responsabilidade do usuário por danos causados ao prestador e a terceiros.`;
                }

                const themeBody = firstAtomic
                  .replace(/^(?:estabelecer,?\s*(?:na\s+forma\s+que\s+se\s+segue,?\s*)?)/i, "")
                  .replace(
                    /^(?:fica\s+(?:estabelecido|instituído|definido|determinado|autorizado|vedado)\s+(?:que\s+)?|dispõe\s+sobre\s+|trata\s+d[eo]s?\s+)/i,
                    ""
                  )
                  .replace(/\.$/, "")
                  .trim();

                return nominalizeCaputClause(themeBody, displayIdx);
              };

              // Gera síntese das contribuições em 1 parágrafo de tamanho médio, explicando com clareza o que está sendo sugerido
              const buildContributionSynthesisParagraphs = (baseText: string, cArt: Contribution[]): string[] => {
                if (cArt.length === 0) {
                  return [
                    "Não foram recebidas contribuições para este dispositivo durante a consulta pública, mantendo-se a redação originalmente proposta na minuta.",
                  ];
                }

                const normalizeForCompare = (str: string): string =>
                  str
                    .toLowerCase()
                    .replace(/[^a-záéíóúâêôãõç0-9]/g, "")
                    .trim();

                const baseClausesNormalized = new Set(
                  splitIntoAtomicClauses(baseText).map(normalizeForCompare).filter(Boolean)
                );

                // Transforma uma oração normativa alterada/incluída em redação explicativa natural
                const formatClauseAsSuggestion = (rawClause: string, maxLen: number, isSecondary = false): string => {
                  const condensed = condenseClauseGrammatically(rawClause, maxLen).replace(/\.$/, "").trim();
                  if (!condensed) return "";

                  // Caso de preâmbulo / considerandos
                  const considerandoMatch = condensed.match(/^considerando\s+(?:o\s+que\s+(?:estabelece|dispõe)\s+|que\s+)?(.+)$/i);
                  if (considerandoMatch && considerandoMatch[1]) {
                    const body = considerandoMatch[1].charAt(0).toLowerCase() + considerandoMatch[1].slice(1);
                    return isSecondary
                      ? `bem como contemplar nos fundamentos técnicos ${body}.`
                      : `Sugere-se atualizar os fundamentos do preâmbulo para contemplar ${body}.`;
                  }

                  const lowered = condensed.charAt(0).toLowerCase() + condensed.slice(1);

                  if (isSecondary) {
                    if (/^(?:o\s+|a\s+|os\s+|as\s+|fica\s+|é\s+|são\s+|deve|cabe|compete|nos\s+|nas\s+|em\s+|para\s+|quando\s+|caso\s+)/i.test(condensed)) {
                      return `Propõe-se, ainda, prever que ${lowered}.`;
                    }
                    return `Adicionalmente, sugere-se dispor sobre ${lowered}.`;
                  }

                  if (/^(?:sugere-se|propõe-se|solicita-se|recomenda-se)/i.test(condensed)) {
                    return `${condensed}.`;
                  }
                  if (/^(?:o\s+|a\s+|os\s+|as\s+|fica\s+|é\s+|são\s+|deve|cabe|compete|nos\s+|nas\s+|em\s+|para\s+|quando\s+|caso\s+|sempre\s+que\s+)/i.test(condensed)) {
                    return `Sugere-se prever que ${lowered}.`;
                  }
                  return `Sugere-se estabelecer ${lowered}.`;
                };

                // Extrai o complemento explicativo (objetivo/motivação da sugestão) para enriquecer o parágrafo
                const extractExplanatoryIntent = (c: Contribution, existingNorm: string): string => {
                  const rawJ = (c.justification || "")
                    .replace(/\bitemsa\b/gi, "item visa")
                    .replace(/\bvisa\s+a?\s*esclarecer/gi, "visa esclarecer")
                    .trim();

                  if (!rawJ) return "";

                  if (/^(?:[ií]dem|mesma\s+justificativa|conforme\s+anterior|vide\s+anterior|idem\s+[àa]\s+considera[çc][ãa]o)/i.test(rawJ)) {
                    return "A proposta busca alinhar o dispositivo às demais alterações correlatas sugeridas para a norma.";
                  }

                  // Se a justificativa for muito curta (ex.: "Atualização do texto", "Ajuste redacional"), transformar em frase explicativa completa
                  const cleanShort = cleanNormativeCitationsPreservingGrammar(rawJ).replace(/\.$/, "").trim();
                  if (!cleanShort) return "";

                  if (cleanShort.length < 35) {
                    const lowShort = cleanShort.charAt(0).toLowerCase() + cleanShort.slice(1);
                    return `A alteração tem por objetivo promover ${lowShort} e aprimorar a clareza normativa do dispositivo.`;
                  }

                  const jClauses = splitIntoAtomicClauses(rawJ);
                  if (jClauses.length === 0) return "";

                  const chosenJ = jClauses.find(cl => normalizeForCompare(cl) !== existingNorm) || jClauses[0];
                  const condensedJ = condenseClauseGrammatically(chosenJ, 185);
                  if (!condensedJ || normalizeForCompare(condensedJ) === existingNorm) return "";

                  const bodyJ = condensedJ.replace(/\.$/, "").trim();
                  const lowerJ = bodyJ.charAt(0).toLowerCase() + bodyJ.slice(1);

                  if (
                    /^(?:a\s+(?:inclusão|alteração|proposta|sugestão|exclusão|supressão|medida|redação)|o\s+(?:objetivo|intuito|propósito|participante|contribuinte)|busca-se|objetiva-se|pretende-se|visa-se|trata-se|argumenta-se|justifica-se|tal\s+)/i.test(
                      bodyJ
                    )
                  ) {
                    return `${bodyJ}.`;
                  }
                  if (/^(?:para\s+|visando\s+|com\s+o\s+objetivo\s+de\s+|a\s+fim\s+de\s+)/i.test(bodyJ)) {
                    return `A medida é proposta ${lowerJ}.`;
                  }
                  return `Na justificativa da proposta, aponta-se que ${lowerJ}.`;
                };

                const summarizeSingleContributionDetailed = (c: Contribution): { mainProposal: string; extraClause: string; intent: string } => {
                  if (c.isSuppressing || !c.proposedText || !c.proposedText.trim() || /\((?:suprimido|revogado)\)/i.test(c.proposedText)) {
                    const mainProposal = "Sugere-se a supressão deste dispositivo da minuta.";
                    const intent = extractExplanatoryIntent(c, normalizeForCompare(mainProposal));
                    return { mainProposal, extraClause: "", intent };
                  }

                  if (isTableJson(c.proposedText) || isTableJson(baseText)) {
                    const mainProposal = "Sugere-se a revisão e atualização dos parâmetros, limites e valores constantes na tabela técnica do dispositivo.";
                    const intent = extractExplanatoryIntent(c, normalizeForCompare(mainProposal));
                    return { mainProposal, extraClause: "", intent };
                  }

                  const propClauses = splitIntoAtomicClauses(c.proposedText);
                  const diffClauses = propClauses.filter(cl => {
                    const norm = normalizeForCompare(cl);
                    return norm.length >= 15 && !baseClausesNormalized.has(norm);
                  });

                  if (diffClauses.length === 0) {
                    const fallback = propClauses[0]
                      ? formatClauseAsSuggestion(propClauses[0], 170, false)
                      : "Sugere-se ajuste redacional no dispositivo para aprimorar a clareza e a precisão técnica da regra.";
                    const intent = extractExplanatoryIntent(c, normalizeForCompare(fallback));
                    return { mainProposal: fallback, extraClause: "", intent };
                  }

                  const mainProposal = formatClauseAsSuggestion(diffClauses[0], 175, false);
                  const extraClause =
                    diffClauses.length > 1 && mainProposal.length < 165
                      ? formatClauseAsSuggestion(diffClauses[1], 145, true)
                      : "";
                  const intent = extractExplanatoryIntent(c, normalizeForCompare(mainProposal));

                  return { mainProposal, extraClause, intent };
                };

                if (cArt.length === 1) {
                  const { mainProposal, extraClause, intent } = summarizeSingleContributionDetailed(cArt[0]);
                  const parts = [mainProposal];
                  if (extraClause) parts.push(extraClause);
                  if (intent) {
                    parts.push(intent);
                  } else if (!extraClause) {
                    parts.push("A contribuição visa conferir maior clareza, segurança jurídica e adequação operacional à aplicação da regra.");
                  }
                  return [parts.join(" ")];
                }

                // Múltiplas contribuições: construir 1 único parágrafo médio e coeso explicando as sugestões recebidas
                const detailedList = cArt.map(c => summarizeSingleContributionDetailed(c));
                const uniqueMainProposals = Array.from(new Set(detailedList.map(d => d.mainProposal).filter(Boolean)));
                const uniqueIntents = Array.from(new Set(detailedList.map(d => d.intent).filter(Boolean)));

                const sentences: string[] = [];
                if (uniqueMainProposals.length === 1) {
                  sentences.push(`Foram recebidas ${cArt.length} contribuições convergentes para este dispositivo. ${uniqueMainProposals[0]}`);
                  const extra = detailedList.find(d => d.extraClause)?.extraClause;
                  if (extra) sentences.push(extra);
                } else {
                  const firstProp = uniqueMainProposals[0];
                  const secondPropRaw = uniqueMainProposals[1]
                    .replace(/^Sugere-se\s+/i, "Também se propõe ")
                    .replace(/^Propõe-se\s+/i, "Adicionalmente, sugere-se ");
                  sentences.push(`Foram recebidas ${cArt.length} contribuições para este dispositivo. ${firstProp} ${secondPropRaw}`);
                }

                if (uniqueIntents.length > 0) {
                  sentences.push(uniqueIntents[0]);
                } else {
                  sentences.push("As sugestões buscam aprimorar a redação normativa e adequar os critérios técnicos e operacionais previstos na minuta.");
                }

                return [sentences.join(" ")];
              };

              const buildSyntheticDeviceItems = (): NotaTecnicaSyntheticDeviceItem[] => {
                return filteredDevicesForNT.map(art => {
                  const actualIdx = currentArticles.findIndex(a => String(a.id) === String(art.id));
                  const displayIdx = actualIdx !== -1 ? actualIdx + 1 : 1;
                  const artPrefix = extractArticleIdentifier(art, actualIdx);

                  const linkedSubjects = (art.subjectIds || [])
                    .map(sid => (selectedTomada?.subjects || []).find(s => s.id === sid)?.name)
                    .filter(Boolean)
                    .join(", ");

                  const subjectSummary = summarizeItemSubject(art, actualIdx, displayIdx, linkedSubjects);
                  const baseSource =
                    (art.proposedText !== undefined && art.proposedText !== null
                      ? art.proposedText
                      : art.originalText) || "";

                  const cArt = tomadaContributions.filter(c => String(c.articleId) === String(art.id));

                  const sinteseContribuicoesParagraphs = buildContributionSynthesisParagraphs(baseSource, cArt);
                  let parecerResumo = "";
                  const parecerBadges: Array<{ text: string; colorHex: string }> = [];
                  const sinteseJustificativaTecnicaParagraphs: string[] = [];

                  if (cArt.length === 0) {
                    parecerResumo = "Sem contribuições (Conteúdo mantido)";
                    parecerBadges.push({ text: parecerResumo, colorHex: "#64748b" });
                    const cleanFinalJust = summarizeToConciseSentence(art.finalJustification || "", "technical");
                    sinteseJustificativaTecnicaParagraphs.push(
                      cleanFinalJust ||
                        "Mantida a proposta técnica original por ausência de manifestações."
                    );
                  } else if (cArt.length === 1) {
                    const c = cArt[0];
                    const dec = c.decision || "Pendente Análise da Equipe";
                    parecerResumo = dec;
                    parecerBadges.push({ text: dec, colorHex: getParecerChartColor(dec) });

                    const cleanTechResp = summarizeToConciseSentence(c.technicalJustification || "", "technical");
                    const cleanFinalJust = summarizeToConciseSentence(art.finalJustification || "", "technical");

                    if (cleanTechResp) {
                      sinteseJustificativaTecnicaParagraphs.push(cleanTechResp);
                    } else if (cleanFinalJust) {
                      sinteseJustificativaTecnicaParagraphs.push(cleanFinalJust);
                    } else {
                      sinteseJustificativaTecnicaParagraphs.push(
                        "Análise técnica em consolidação pela equipe responsável."
                      );
                    }
                  } else {
                    const acat = cArt.filter(c => c.decision === "Acatada").length;
                    const parc = cArt.filter(
                      c => c.decision === "Parcialmente Acatada" || c.decision === "Acatada Parcialmente"
                    ).length;
                    const naoAcat = cArt.filter(c => c.decision === "Não Acatada").length;
                    const prejud = cArt.filter(c => c.decision === "Prejudicada").length;
                    const retida = cArt.filter(c => c.decision === "Retida para Estudos Adicionais").length;
                    const devolv = cArt.filter(
                      c => c.decision === "Devolvida para Justificativas Adicionais"
                    ).length;
                    const pend = cArt.filter(
                      c => !c.decision || c.decision === "Pendente" || c.decision === "Pendente Análise da Equipe"
                    ).length;

                    if (acat > 0) {
                      parecerBadges.push({ text: `${acat} Acatada(s)`, colorHex: getParecerChartColor("Acatada") });
                    }
                    if (parc > 0) {
                      parecerBadges.push({
                        text: `${parc} Parcialmente Acatada(s)`,
                        colorHex: getParecerChartColor("Parcialmente Acatada"),
                      });
                    }
                    if (naoAcat > 0) {
                      parecerBadges.push({
                        text: `${naoAcat} Não Acatada(s)`,
                        colorHex: getParecerChartColor("Não Acatada"),
                      });
                    }
                    if (prejud > 0) {
                      parecerBadges.push({
                        text: `${prejud} Prejudicada(s)`,
                        colorHex: getParecerChartColor("Prejudicada"),
                      });
                    }
                    if (retida > 0) {
                      parecerBadges.push({
                        text: `${retida} Retida(s) para Estudos Adicionais`,
                        colorHex: getParecerChartColor("Retida para Estudos Adicionais"),
                      });
                    }
                    if (devolv > 0) {
                      parecerBadges.push({
                        text: `${devolv} Devolvida(s) para Justificativas Adicionais`,
                        colorHex: getParecerChartColor("Devolvida para Justificativas Adicionais"),
                      });
                    }
                    if (pend > 0) {
                      parecerBadges.push({
                        text: `${pend} Pendente(s) Análise da Equipe`,
                        colorHex: getParecerChartColor("Pendente Análise da Equipe"),
                      });
                    }

                    parecerResumo = parecerBadges.map(b => b.text).join(", ");

                    const techSyntheses: string[] = Array.from(
                      new Set<string>(
                        cArt
                          .map(c => summarizeToConciseSentence(c.technicalJustification || "", "technical"))
                          .filter((s): s is string => Boolean(s))
                      )
                    ).slice(0, 2);

                    const cleanFinalJust = summarizeToConciseSentence(art.finalJustification || "", "technical");

                    if (techSyntheses.length > 0) {
                      techSyntheses.forEach(ts => sinteseJustificativaTecnicaParagraphs.push(ts));
                    } else if (cleanFinalJust) {
                      sinteseJustificativaTecnicaParagraphs.push(cleanFinalJust);
                    } else {
                      sinteseJustificativaTecnicaParagraphs.push(
                        "Posicionamento técnico em consolidação para o dispositivo."
                      );
                    }
                  }

                  return {
                    index: displayIdx,
                    label: `${artPrefix.replace(/\.$/, "")} (Dispositivo #${displayIdx})`,
                    subjectsText: subjectSummary,
                    sinteseContribuicoesParagraphs,
                    parecerResumo,
                    parecerBadges,
                    sinteseJustificativaTecnicaParagraphs,
                  };
                });
              };

              const syntheticDeviceItems = buildSyntheticDeviceItems();

              // Helper SVG Donut Chart para impressão A4 e tela
              const renderPrintableDonutChart = (
                slices: Array<{ label: string; count: number; percentage: string; color: string }>,
                totalCount: number,
                centerTitle: string
              ) => {
                const active = slices.filter(s => s.count > 0);
                if (totalCount === 0 || active.length === 0) {
                  return (
                    <div className="flex items-center justify-center h-36 text-xs italic text-slate-500 border border-dashed border-slate-300 rounded p-4">
                      Sem dados registrados para exibição gráfica.
                    </div>
                  );
                }

                const cx = 80;
                const cy = 80;
                const rOuter = 66;
                const rInner = 38;
                let cumulativeAngle = -Math.PI / 2;

                const paths = active.map((slice, idx) => {
                  const fraction = slice.count / totalCount;
                  if (fraction >= 0.9999) {
                    return (
                      <g key={idx}>
                        <circle cx={cx} cy={cy} r={rOuter} fill={slice.color} />
                        <circle cx={cx} cy={cy} r={rInner} fill="#ffffff" />
                      </g>
                    );
                  }
                  const angle = fraction * Math.PI * 2;
                  const startAngle = cumulativeAngle;
                  const endAngle = cumulativeAngle + angle;
                  cumulativeAngle = endAngle;

                  const x1Out = cx + rOuter * Math.cos(startAngle);
                  const y1Out = cy + rOuter * Math.sin(startAngle);
                  const x2Out = cx + rOuter * Math.cos(endAngle);
                  const y2Out = cy + rOuter * Math.sin(endAngle);

                  const x1In = cx + rInner * Math.cos(endAngle);
                  const y1In = cy + rInner * Math.sin(endAngle);
                  const x2In = cx + rInner * Math.cos(startAngle);
                  const y2In = cy + rInner * Math.sin(startAngle);

                  const largeArc = angle > Math.PI ? 1 : 0;

                  const d = [
                    `M ${x1Out.toFixed(2)} ${y1Out.toFixed(2)}`,
                    `A ${rOuter} ${rOuter} 0 ${largeArc} 1 ${x2Out.toFixed(2)} ${y2Out.toFixed(2)}`,
                    `L ${x1In.toFixed(2)} ${y1In.toFixed(2)}`,
                    `A ${rInner} ${rInner} 0 ${largeArc} 0 ${x2In.toFixed(2)} ${y2In.toFixed(2)}`,
                    "Z",
                  ].join(" ");

                  return <path key={idx} d={d} fill={slice.color} stroke="#ffffff" strokeWidth="1.5" />;
                });

                return (
                  <div className="flex flex-col sm:flex-row items-center gap-5">
                    <div className="shrink-0">
                      <svg width="160" height="160" viewBox="0 0 160 160" className="mx-auto">
                        {paths}
                        <text
                          x={cx}
                          y={cy - 4}
                          textAnchor="middle"
                          className="font-bold fill-black"
                          style={{ fontSize: "16px", fontFamily: "serif" }}
                        >
                          {totalCount}
                        </text>
                        <text
                          x={cx}
                          y={cy + 12}
                          textAnchor="middle"
                          className="fill-slate-600"
                          style={{ fontSize: "9px", fontFamily: "serif" }}
                        >
                          {centerTitle}
                        </text>
                      </svg>
                    </div>
                    <div className="flex-1 w-full">
                      <table className="w-full text-[11px] border-collapse border border-slate-300 font-serif">
                        <thead>
                          <tr className="bg-slate-100">
                            <th className="border border-slate-300 px-2 py-1 text-left font-bold">Categoria</th>
                            <th className="border border-slate-300 px-2 py-1 text-center font-bold w-16"> Nº</th>
                            <th className="border border-slate-300 px-2 py-1 text-center font-bold w-16">%</th>
                          </tr>
                        </thead>
                        <tbody>
                          {slices.map((s, i) => (
                            <tr key={i} className={s.count === 0 ? "text-slate-400" : "text-black"}>
                              <td className="border border-slate-300 px-2 py-1">
                                <div className="flex items-center gap-1.5">
                                  <span
                                    className="inline-block w-2.5 h-2.5 rounded-xs shrink-0"
                                    style={{ backgroundColor: s.color }}
                                  />
                                  <span>{s.label}</span>
                                </div>
                              </td>
                              <td className="border border-slate-300 px-2 py-1 text-center font-semibold">{s.count}</td>
                              <td className="border border-slate-300 px-2 py-1 text-center">{s.percentage}</td>
                            </tr>
                          ))}
                          <tr className="bg-slate-100 font-bold text-black">
                            <td className="border border-slate-300 px-2 py-1">Total</td>
                            <td className="border border-slate-300 px-2 py-1 text-center">{totalCount}</td>
                            <td className="border border-slate-300 px-2 py-1 text-center">
                              {totalCount > 0 ? "100,0%" : "0,0%"}
                            </td>
                          </tr>
                        </tbody>
                      </table>
                    </div>
                  </div>
                );
              };

              const stripLeadingNumber = (line: string) => line.replace(/^\d+(?:\.\d+)+\.?\s*/, "").trim();

              const generatePlainTextNotaTecnica = (): string => {
                let txt = `Governo do Distrito Federal\n`;
                txt += `Agência Reguladora de Águas, Energia e Saneamento Básico do Distrito Federal\n`;
                if (ntSuperintendencia.trim()) txt += `${ntSuperintendencia.trim()}\n`;
                if (ntCoordenacao.trim()) txt += `${ntCoordenacao.trim()}\n`;
                txt += `\nNota Técnica N.º ${ntNumero} - ${ntSiglaUnidade}\t\t${ntLocalData}\n\n`;
                txt += `${ntDestinatario}\n\n`;
                txt += `Assunto: ${effectiveAssunto}\n\n`;

                txt += `1. DO OBJETO\n`;
                effectiveObjetoLines.forEach((l, i) => {
                  txt += `1.${i + 1}. ${stripLeadingNumber(l)}\n\n`;
                });

                txt += `2. DOS FATOS\n`;
                effectiveFatosLines.forEach((l, i) => {
                  txt += `2.${i + 1}. ${stripLeadingNumber(l)}\n\n`;
                });

                txt += `3. DA ANÁLISE\n\n`;

                // 3.1. Da Análise das Contribuições
                txt += `3.1. Da Análise das Contribuições\n\n`;
                txt += `3.1.1. ${pareceresIntroText}\n\n`;
                txt += `  [Distribuição dos Pareceres]\n`;
                pareceresStatsList.forEach(s => {
                  txt += `  - ${s.label}: ${s.count} (${s.percentage})\n`;
                });
                txt += `  - Total de Contribuições: ${totalContribsNT} (${totalContribsNT > 0 ? "100,0%" : "0,0%"})\n\n`;

                txt += `3.1.2. ${complexidadeIntroText}\n\n`;
                txt += `  [Complexidade das Contribuições]\n`;
                complexidadeStatsList.forEach(s => {
                  txt += `  - ${s.label}: ${s.count} (${s.percentage})\n`;
                });
                txt += `\n`;

                txt += `3.1.3. ${participantesIntroText}\n\n`;
                if (participantStatsNT.length > 0) {
                  txt += `  [Ranking de Participação Social por Participantes]\n`;
                  participantStatsNT.forEach((p, idx) => {
                    txt += `  ${idx + 1}º. ${p.displayLabel}: ${p.count} contribuição(ões) (${p.percentage}) | ${p.acatadas} acatada(s)/parcialmente acatada(s)\n`;
                  });
                  txt += `\n`;
                }

                // 3.2. Da Análise Sintética das Contribuições
                txt += `3.2. Da Análise Sintética das Contribuições\n\n`;
                txt += `3.2.1. Apresenta-se, a seguir, a síntese geral das contribuições recebidas por dispositivo, indicando o resumo do assunto tratado, a síntese das contribuições recebidas e o respectivo parecer.\n\n`;
                syntheticDeviceItems.forEach((item, sIdx) => {
                  txt += `3.2.${sIdx + 2}. ${item.label}\n`;
                  txt += `  • DISPOSITIVO: ${item.subjectsText || item.label}\n`;
                  txt += `  • SÍNTESE DAS CONTRIBUIÇÕES RECEBIDAS:\n`;
                  item.sinteseContribuicoesParagraphs.forEach(p => {
                    txt += `    ${p}\n`;
                  });
                  txt += `  • PARECER: ${item.parecerResumo}\n\n`;
                });

                // 3.3. Da Análise Completa das Contribuições
                txt += `3.3. Da Análise Completa das Contribuições\n\n`;
                txt += `3.3.1. Apresenta-se, a seguir, o quadro analítico completo contendo o exame individualizado de cada dispositivo da minuta.\n\n`;
                structuredDevices.forEach((dev, dIdx) => {
                  txt += `3.3.${dIdx + 2}. ${dev.label}${dev.subjectsText ? ` — Assunto: ${dev.subjectsText}` : ""}\n`;
                  txt += `  • DISPOSITIVO: ${dev.label}${dev.subjectsText ? ` (Assunto: ${dev.subjectsText})` : ""}\n`;
                  txt += `  • TEXTO ATUAL:\n    ${dev.textoAtual.replace(/\n/g, "\n    ")}\n`;
                  txt += `  • TEXTO PROPOSTO:\n    ${dev.textoProposto.replace(/\n/g, "\n    ")}\n`;
                  if (dev.contributions.length === 0) {
                    txt += `  • CONTRIBUIÇÕES: Nenhuma contribuição recebida para este dispositivo.\n`;
                    txt += `  • TEXTO DA CONTRIBUIÇÃO SUGERIDA: Não houve contribuição sugerida.\n`;
                    txt += `  • JUSTIFICATIVA DO PARTICIPANTE: Não aplicável.\n`;
                    txt += `  • JUSTIFICATIVA TÉCNICA (RESPOSTA): Não aplicável.\n`;
                  } else {
                    txt += `  • CONTRIBUIÇÕES: ${dev.contributions.length} contribuição(ões) recebida(s)\n`;
                    dev.contributions.forEach((c, cIdx) => {
                      txt += `    [Contribuição #${cIdx + 1} — Participante: ${c.authorName}${c.authorInstitution ? ` (${c.authorInstitution})` : ""} | Parecer: ${c.decision}]\n`;
                      txt += `    - TEXTO DA CONTRIBUIÇÃO SUGERIDA:\n      ${c.proposedText.replace(/\n/g, "\n      ")}\n`;
                      txt += `    - JUSTIFICATIVA DO PARTICIPANTE:\n      ${c.justification.replace(/\n/g, "\n      ")}\n`;
                      txt += `    - JUSTIFICATIVA TÉCNICA (RESPOSTA) [Parecer: ${c.decision}]:\n      ${c.technicalJustification.replace(/\n/g, "\n      ")}\n`;
                    });
                  }
                  txt += `  • JUSTIFICATIVA TÉCNICA FINAL:\n    ${dev.justificativaTecnicaFinal.replace(/\n/g, "\n    ")}\n`;
                  txt += `  • REDAÇÃO FINAL APÓS ANÁLISE:\n    ${dev.redacaoFinal.replace(/\n/g, "\n    ")}\n\n`;
                });

                txt += `4. DA FUNDAMENTAÇÃO LEGAL\n`;
                effectiveFundamentacaoLines.forEach((l, i) => {
                  txt += `4.${i + 1}. ${stripLeadingNumber(l)}\n\n`;
                });

                txt += `5. DA CONCLUSÃO\n`;
                effectiveConclusaoLines.forEach((l, i) => {
                  txt += `5.${i + 1}. ${stripLeadingNumber(l)}\n\n`;
                });

                txt += `Atenciosamente,\n\n`;
                parsedSignatarios.forEach(sig => {
                  txt += `Documento assinado eletronicamente por ${sig.nome}${sig.matricula ? ` - Matr.${sig.matricula}` : ""}, ${sig.cargo}.\n`;
                });
                txt += `\n"Brasília - Patrimônio Cultural da Humanidade"\n`;
                txt += `Setor Ferroviário - Parque Ferroviário de Brasília - Estação Rodoferroviária - Sobreloja - Ala Norte - Bairro SAIN - CEP 70631-900 - DF\n`;
                txt += `Telefone(s): 3961-4990 | Sítio - www.adasa.df.gov.br\n`;
                txt += `Processo SEI ${ntProcessoSEI}${ntDocSEI ? ` | Doc. SEI/GDF ${ntDocSEI}` : ""}\n`;

                return txt;
              };

              const handleCopyNotaTecnica = () => {
                const text = generatePlainTextNotaTecnica();
                navigator.clipboard.writeText(text);
                setNtCopied(true);
                showToast("Copiado com Sucesso", "A Nota Técnica foi copiada para a área de transferência.", "success");
                setTimeout(() => setNtCopied(false), 2500);
              };

              const handlePrintNotaTecnica = () => {
                const printContent = document.getElementById("nota-tecnica-print")?.innerHTML;
                if (!printContent) return;

                const printWindow = window.open("", "_blank");
                if (!printWindow) {
                  showToast("Erro", "O bloqueador de pop-ups impediu a impressão.", "error");
                  return;
                }

                printWindow.document.write(`
                  <!DOCTYPE html>
                  <html>
                  <head>
                    <title>Nota Técnica Nº ${ntNumero} - ${ntSiglaUnidade}</title>
                    <script src="https://cdn.tailwindcss.com"></script>
                    <style>
                      @media print {
                        @page { margin: 18mm 15mm 18mm 20mm; }
                        body { margin: 0; padding: 0; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
                        .print\\:hidden { display: none !important; }
                        .print\\:shadow-none { box-shadow: none !important; }
                        .print\\:border-none { border: none !important; }
                        .print\\:p-0 { padding: 0 !important; }
                      }
                    </style>
                  </head>
                  <body class="bg-white text-black font-serif">
                    <div class="max-w-4xl mx-auto leading-relaxed">
                      ${printContent}
                    </div>
                    <script>
                      setTimeout(() => {
                        window.print();
                      }, 800);
                    </script>
                  </body>
                  </html>
                `);
                printWindow.document.close();
              };

              const handleExportNotaTecnicaWord = async () => {
                try {
                  setIsExportingNotaWord(true);
                  const blob = await generateNotaTecnicaDocxBlob({
                    superintendencia: ntSuperintendencia,
                    coordenacao: ntCoordenacao,
                    numeroNota: ntNumero,
                    siglaUnidade: ntSiglaUnidade,
                    localData: ntLocalData,
                    destinatario: ntDestinatario,
                    processoSEI: ntProcessoSEI,
                    docSEI: ntDocSEI,
                    assunto: effectiveAssunto,
                    doObjeto: effectiveObjetoLines.map(stripLeadingNumber),
                    dosFatos: effectiveFatosLines.map(stripLeadingNumber),
                    daFundamentacao: effectiveFundamentacaoLines.map(stripLeadingNumber),
                    daConclusao: effectiveConclusaoLines.map(stripLeadingNumber),
                    signatarios: parsedSignatarios,
                    devices: structuredDevices,
                    statsAnalysis: {
                      pareceresIntroText,
                      pareceresRows: pareceresStatsList.map(s => ({
                        label: s.label,
                        count: s.count,
                        percentage: s.percentage,
                      })),
                      complexidadeIntroText,
                      complexidadeRows: complexidadeStatsList.map(s => ({
                        label: s.label,
                        count: s.count,
                        percentage: s.percentage,
                      })),
                      participantesIntroText,
                      participantesRows: participantStatsNT.map(p => ({
                        label: p.displayLabel,
                        count: p.count,
                        percentage: p.percentage,
                        extra: `${p.acatadas} acatada(s)`,
                      })),
                    },
                    syntheticDevices: syntheticDeviceItems,
                  });

                  const url = URL.createObjectURL(blob);
                  const a = document.createElement("a");
                  a.href = url;
                  const safeNum = (ntNumero || "14_2025").replace(/[^a-zA-Z0-9_-]/g, "_");
                  const safePart = (selectedTomada.numero || "participacao").replace(/[^a-zA-Z0-9_-]/g, "_");
                  a.download = `Nota_Tecnica_${safeNum}_${safePart}.docx`;
                  document.body.appendChild(a);
                  a.click();
                  document.body.removeChild(a);
                  URL.revokeObjectURL(url);
                  showToast("Download Concluído", "Nota Técnica exportada em formato Word (.docx) com sucesso.", "success");
                } catch (err) {
                  console.error("Erro ao exportar Nota Técnica para Word:", err);
                  showToast("Erro na Exportação", "Não foi possível gerar o arquivo Word da Nota Técnica.", "error");
                } finally {
                  setIsExportingNotaWord(false);
                }
              };

              return (
                <div className="space-y-6">
                  {/* Painel de Configuração e Parâmetros de Entrada da Nota Técnica */}
                  <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-5">
                    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-100 pb-4">
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-xs font-black uppercase tracking-wider text-indigo-600">GERADOR DE MINUTA DE NOTA TÉCNICA (PADRÃO SEI / ADASA)</span>
                          <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                            Seção "3. DA ANÁLISE" Preenchida Automaticamente
                          </span>
                        </div>
                        <h4 className="text-lg font-black text-slate-800 tracking-tight flex items-center gap-2 mt-0.5">
                          <FileText size={22} className="text-indigo-600" />
                          Proposição de Minuta de Nota Técnica com Análise das Contribuições
                        </h4>
                        <p className="text-xs text-slate-500 mt-1">
                          Preencha abaixo os parâmetros de cabeçalho, Objeto, Fatos, Fundamentação Legal, Conclusão e Signatários. A seção <strong>3. DA ANÁLISE</strong> é gerada automaticamente a partir das análises das contribuições de cada dispositivo.
                        </p>
                      </div>

                      {/* Botões de Ação (Copiar, Word, PDF) */}
                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <button
                          onClick={handleCopyNotaTecnica}
                          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition-all shadow-sm active:scale-95"
                          title="Copiar texto integral da Nota Técnica para o SEI / Word"
                        >
                          {ntCopied ? <CheckCheck size={16} className="text-emerald-600" /> : <Copy size={16} />}
                          <span>{ntCopied ? "Copiado!" : "Copiar Texto"}</span>
                        </button>
                        <button
                          onClick={handleExportNotaTecnicaWord}
                          disabled={isExportingNotaWord}
                          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-700 text-xs font-bold transition-all border border-blue-200 shadow-sm active:scale-95 disabled:opacity-50"
                          title="Baixar Nota Técnica em formato Microsoft Word (.docx)"
                        >
                          <FileText size={16} className="text-blue-600" />
                          <span>{isExportingNotaWord ? "Gerando Word..." : "Baixar Word (.docx)"}</span>
                        </button>
                        <button
                          onClick={handlePrintNotaTecnica}
                          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-adasa-mid hover:bg-adasa-hover text-white text-xs font-bold transition-all shadow-md shadow-adasa-dark/20 active:scale-95"
                          title="Imprimir ou Salvar Nota Técnica em PDF"
                        >
                          <Printer size={16} />
                          <span>Imprimir / PDF</span>
                        </button>
                      </div>
                    </div>

                    {/* Formulário de Parâmetros de Entrada */}
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                      {/* Superintendência */}
                      <div className="lg:col-span-2">
                        <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1.5">
                          Superintendência / Unidade Superior (Cabeçalho)
                        </label>
                        <input
                          type="text"
                          value={ntSuperintendencia}
                          onChange={(e) => setNtSuperintendencia(e.target.value)}
                          placeholder="Ex: Superintendência de Abastecimento de Água e Esgoto"
                          className="w-full bg-slate-50 border border-slate-200 text-slate-700 text-xs font-bold rounded-xl px-3.5 py-2 outline-none focus:bg-white focus:border-indigo-500 transition-all"
                        />
                      </div>

                      {/* Coordenação */}
                      <div className="lg:col-span-2">
                        <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1.5">
                          Coordenação / Unidade Técnica (Cabeçalho)
                        </label>
                        <input
                          type="text"
                          value={ntCoordenacao}
                          onChange={(e) => setNtCoordenacao(e.target.value)}
                          placeholder="Ex: Coordenação de Regulação e Outorga da Superintendência..."
                          className="w-full bg-slate-50 border border-slate-200 text-slate-700 text-xs font-bold rounded-xl px-3.5 py-2 outline-none focus:bg-white focus:border-indigo-500 transition-all"
                        />
                      </div>

                      {/* Nº da Nota Técnica */}
                      <div>
                        <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1.5">
                          Nº da Nota Técnica
                        </label>
                        <input
                          type="text"
                          value={ntNumero}
                          onChange={(e) => setNtNumero(e.target.value)}
                          placeholder="Ex: 14/2025"
                          className="w-full bg-slate-50 border border-slate-200 text-slate-700 text-xs font-bold rounded-xl px-3.5 py-2 outline-none focus:bg-white focus:border-indigo-500 transition-all"
                        />
                      </div>

                      {/* Sigla da Unidade Emissora */}
                      <div>
                        <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1.5">
                          Sigla da Unidade (SEI)
                        </label>
                        <input
                          type="text"
                          value={ntSiglaUnidade}
                          onChange={(e) => setNtSiglaUnidade(e.target.value)}
                          placeholder="Ex: ADASA/SAE/CORA"
                          className="w-full bg-slate-50 border border-slate-200 text-slate-700 text-xs font-bold rounded-xl px-3.5 py-2 outline-none focus:bg-white focus:border-indigo-500 transition-all"
                        />
                      </div>

                      {/* Local e Data */}
                      <div>
                        <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1.5">
                          Local e Data
                        </label>
                        <input
                          type="text"
                          value={ntLocalData}
                          onChange={(e) => setNtLocalData(e.target.value)}
                          placeholder="Ex: Brasília-DF, 12 de agosto de 2025."
                          className="w-full bg-slate-50 border border-slate-200 text-slate-700 text-xs font-bold rounded-xl px-3.5 py-2 outline-none focus:bg-white focus:border-indigo-500 transition-all"
                        />
                      </div>

                      {/* Destinatário */}
                      <div>
                        <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1.5">
                          Destinatário (Vocativo)
                        </label>
                        <input
                          type="text"
                          value={ntDestinatario}
                          onChange={(e) => setNtDestinatario(e.target.value)}
                          placeholder="Ex: À DIR,"
                          className="w-full bg-slate-50 border border-slate-200 text-slate-700 text-xs font-bold rounded-xl px-3.5 py-2 outline-none focus:bg-white focus:border-indigo-500 transition-all"
                        />
                      </div>

                      {/* Processo SEI */}
                      <div>
                        <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1.5">
                          Processo SEI-GDF
                        </label>
                        <input
                          type="text"
                          value={ntProcessoSEI}
                          onChange={(e) => setNtProcessoSEI(e.target.value)}
                          placeholder="Ex: 00197-00001589/2025-61"
                          className="w-full bg-slate-50 border border-slate-200 text-slate-700 text-xs font-bold rounded-xl px-3.5 py-2 outline-none focus:bg-white focus:border-indigo-500 transition-all"
                        />
                      </div>

                      {/* Nº Documento SEI */}
                      <div>
                        <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1.5">
                          Nº Doc. SEI (Rodapé)
                        </label>
                        <input
                          type="text"
                          value={ntDocSEI}
                          onChange={(e) => setNtDocSEI(e.target.value)}
                          placeholder="Ex: 178590419"
                          className="w-full bg-slate-50 border border-slate-200 text-slate-700 text-xs font-bold rounded-xl px-3.5 py-2 outline-none focus:bg-white focus:border-indigo-500 transition-all"
                        />
                      </div>

                      {/* Filtro de Dispositivos na Seção 3. DA ANÁLISE */}
                      <div className="lg:col-span-2">
                        <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1.5">
                          Escopo Automático da Seção "3. DA ANÁLISE"
                        </label>
                        <select
                          value={ntAnaliseFiltro}
                          onChange={(e) => setNtAnaliseFiltro(e.target.value as any)}
                          className="w-full bg-slate-50 border border-slate-200 text-slate-700 text-xs font-bold rounded-xl px-3.5 py-2 outline-none focus:bg-white focus:border-indigo-500 transition-all cursor-pointer"
                        >
                          <option value="todos">Todos os Dispositivos da Norma ({currentArticles.length})</option>
                          <option value="com_contribuicoes">Apenas Dispositivos com Contribuições Recebidas ({currentArticles.filter(a => tomadaContributions.some(c => String(c.articleId) === String(a.id))).length})</option>
                          <option value="analisados">Apenas Dispositivos com Análise / Redação Final ({currentArticles.filter(a => Boolean(a.finalText && a.finalText.trim()) || tomadaContributions.some(c => String(c.articleId) === String(a.id) && Boolean(c.decision))).length})</option>
                        </select>
                      </div>

                      {/* Assunto */}
                      <div className="md:col-span-2 lg:col-span-4">
                        <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1.5">
                          Assunto da Nota Técnica
                        </label>
                        <input
                          type="text"
                          value={ntAssunto}
                          onChange={(e) => setNtAssunto(e.target.value)}
                          placeholder={defaultAssunto}
                          className="w-full bg-slate-50 border border-slate-200 text-slate-700 text-xs font-medium rounded-xl px-3.5 py-2.5 outline-none focus:bg-white focus:border-indigo-500 transition-all"
                        />
                      </div>

                      {/* 1. DO OBJETO */}
                      <div className="md:col-span-2 lg:col-span-4">
                        <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1.5">
                          1. DO OBJETO (1 parágrafo por linha — numeração 1.1, 1.2 automática)
                        </label>
                        <textarea
                          rows={3}
                          value={ntObjeto}
                          onChange={(e) => setNtObjeto(e.target.value)}
                          placeholder={defaultObjeto}
                          className="w-full bg-slate-50 border border-slate-200 text-slate-700 text-xs font-medium rounded-xl p-3 outline-none focus:bg-white focus:border-indigo-500 transition-all leading-relaxed"
                        />
                      </div>

                      {/* 2. DOS FATOS */}
                      <div className="md:col-span-2 lg:col-span-4">
                        <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1.5">
                          2. DOS FATOS (1 parágrafo por linha — numeração 2.1, 2.2 automática)
                        </label>
                        <textarea
                          rows={4}
                          value={ntFatos}
                          onChange={(e) => setNtFatos(e.target.value)}
                          placeholder={defaultFatos}
                          className="w-full bg-slate-50 border border-slate-200 text-slate-700 text-xs font-medium rounded-xl p-3 outline-none focus:bg-white focus:border-indigo-500 transition-all leading-relaxed"
                        />
                      </div>

                      {/* Aviso de geração automática do item 3. DA ANÁLISE */}
                      <div className="md:col-span-2 lg:col-span-4 bg-indigo-50/70 border border-indigo-200 rounded-xl p-3.5 flex items-center justify-between gap-4 flex-wrap">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-lg bg-adasa-mid text-white flex items-center justify-center font-black text-xs shrink-0">
                            3.
                          </div>
                          <div>
                            <div className="text-xs font-black uppercase tracking-wider text-indigo-950">
                              3. DA ANÁLISE (Preenchimento 100% Automático)
                            </div>
                            <p className="text-[11px] text-indigo-900/80 font-medium mt-0.5">
                              Inclui automaticamente os subtópicos <strong>3.1. Da Análise das Contribuições</strong> (estatísticas e gráficos), <strong>3.2. Da Análise Sintética das Contribuições</strong> (tabela sintética com Dispositivo, Síntese das Contribuições Recebidas e Parecer) e <strong>3.3. Da Análise Completa das Contribuições</strong> ({structuredDevices.length} dispositivo(s)).
                            </p>
                          </div>
                        </div>
                      </div>

                      {/* 4. DA FUNDAMENTAÇÃO LEGAL */}
                      <div className="md:col-span-2 lg:col-span-4">
                        <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1.5">
                          4. DA FUNDAMENTAÇÃO LEGAL (1 parágrafo por linha — numeração 4.1, 4.2 automática)
                        </label>
                        <textarea
                          rows={4}
                          value={ntFundamentacao}
                          onChange={(e) => setNtFundamentacao(e.target.value)}
                          placeholder="Insira os dispositivos legais que fundamentam a Nota Técnica (1 por linha)..."
                          className="w-full bg-slate-50 border border-slate-200 text-slate-700 text-xs font-medium rounded-xl p-3 outline-none focus:bg-white focus:border-indigo-500 transition-all leading-relaxed"
                        />
                      </div>

                      {/* 5. DA CONCLUSÃO */}
                      <div className="md:col-span-2 lg:col-span-4">
                        <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1.5">
                          5. DA CONCLUSÃO (1 parágrafo por linha — numeração 5.1 automática)
                        </label>
                        <textarea
                          rows={3}
                          value={ntConclusao}
                          onChange={(e) => setNtConclusao(e.target.value)}
                          placeholder={defaultConclusao}
                          className="w-full bg-slate-50 border border-slate-200 text-slate-700 text-xs font-medium rounded-xl p-3 outline-none focus:bg-white focus:border-indigo-500 transition-all leading-relaxed"
                        />
                      </div>

                      {/* Signatários */}
                      <div className="md:col-span-2 lg:col-span-4">
                        <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1.5">
                          Signatários / Assinaturas Eletrônicas SEI (1 por linha no formato: NOME | MATRÍCULA | CARGO)
                        </label>
                        <textarea
                          rows={3}
                          value={ntSignatarios}
                          onChange={(e) => setNtSignatarios(e.target.value)}
                          placeholder="NOME COMPLETO | 0000000-0 | Cargo na ADASA"
                          className="w-full bg-slate-50 border border-slate-200 text-slate-700 text-xs font-mono rounded-xl p-3 outline-none focus:bg-white focus:border-indigo-500 transition-all leading-relaxed"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Visualização Final da Nota Técnica (Estética Papel A4 SEI / ADASA) */}
                  <div className="bg-slate-200/70 p-4 sm:p-8 rounded-3xl border border-slate-300/80 shadow-inner flex justify-center">
                    <div
                      id="nota-tecnica-print"
                      className="bg-white text-black shadow-2xl rounded-lg p-8 sm:p-14 max-w-4xl w-full font-serif leading-relaxed border border-slate-200 print:shadow-none print:border-none print:p-0 print:m-0 print:max-w-full"
                      style={{ minHeight: "1120px" }}
                    >
                      {/* Cabeçalho Institucional ADASA */}
                      <div className="pb-6 mb-6 border-b border-slate-200 text-center text-xs sm:text-sm leading-snug space-y-0.5 text-black">
                        <div className="font-normal">Governo do Distrito Federal</div>
                        <div className="font-normal">Agência Reguladora de Águas, Energia e Saneamento Básico do Distrito Federal</div>
                        {ntSuperintendencia && <div className="font-normal">{ntSuperintendencia}</div>}
                        {ntCoordenacao && <div className="font-normal">{ntCoordenacao}</div>}
                      </div>

                      {/* Linha de Identificação da Nota Técnica e Data */}
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs sm:text-sm mb-5">
                        <div>
                          Nota Técnica N.º {ntNumero} - {ntSiglaUnidade}
                        </div>
                        <div className="sm:text-right">
                          {ntLocalData}
                        </div>
                      </div>

                      {/* Vocativo / Destinatário */}
                      <div className="text-xs sm:text-sm mb-4">
                        {ntDestinatario}
                      </div>

                      {/* Assunto */}
                      <div className="text-xs sm:text-sm text-justify mb-6 leading-snug">
                        <span className="font-normal">Assunto: </span>
                        <span>{effectiveAssunto}</span>
                      </div>

                      {/* 1. DO OBJETO */}
                      <div className="mb-6">
                        <div className="bg-[#e6e6e6] px-2.5 py-1 font-bold text-xs sm:text-sm uppercase tracking-normal flex items-center mb-3">
                          <span className="w-12 shrink-0">1.</span>
                          <span>DO OBJETO</span>
                        </div>
                        <div className="space-y-3 text-xs sm:text-sm text-justify">
                          {effectiveObjetoLines.map((line, idx) => (
                            <div key={idx} className="flex items-start">
                              <span className="w-16 shrink-0">{`1.${idx + 1}.`}</span>
                              <p className="flex-1 leading-relaxed">{stripLeadingNumber(line)}</p>
                            </div>
                          ))}
                        </div>
                      </div>

                      {/* 2. DOS FATOS */}
                      <div className="mb-6">
                        <div className="bg-[#e6e6e6] px-2.5 py-1 font-bold text-xs sm:text-sm uppercase tracking-normal flex items-center mb-3">
                          <span className="w-12 shrink-0">2.</span>
                          <span>DOS FATOS</span>
                        </div>
                        <div className="space-y-3 text-xs sm:text-sm text-justify">
                          {effectiveFatosLines.map((line, idx) => (
                            <div key={idx} className="flex items-start">
                              <span className="w-16 shrink-0">{`2.${idx + 1}.`}</span>
                              <p className="flex-1 leading-relaxed">{stripLeadingNumber(line)}</p>
                            </div>
                          ))}
                        </div>
                      </div>

                      {/* 3. DA ANÁLISE (Preenchido automaticamente) */}
                      <div className="mb-6">
                        <div className="bg-[#e6e6e6] px-2.5 py-1 font-bold text-xs sm:text-sm uppercase tracking-normal flex items-center mb-4">
                          <span className="w-12 shrink-0">3.</span>
                          <span>DA ANÁLISE</span>
                        </div>

                        {/* SUBTÓPICO 3.1: Da Análise das Contribuições */}
                        <div className="mb-8 space-y-5 font-serif text-xs sm:text-sm text-black">
                          <div className="bg-slate-100 border-l-4 border-slate-700 px-3 py-1.5 font-bold text-xs sm:text-sm flex items-center">
                            <span className="w-12 shrink-0">3.1.</span>
                            <span>Da Análise das Contribuições</span>
                          </div>

                          {/* 3.1.1 Estatística e Gráfico de Distribuição dos Pareceres */}
                          <div className="space-y-3">
                            <div className="flex items-start text-justify">
                              <span className="w-16 shrink-0 font-semibold">3.1.1.</span>
                              <p className="flex-1 leading-relaxed">{pareceresIntroText}</p>
                            </div>

                            <div className="border border-slate-300 rounded-md p-4 bg-white break-inside-avoid">
                              <div className="text-xs font-bold uppercase tracking-wide text-black mb-3 pb-1.5 border-b border-slate-200 flex items-center justify-between">
                                <span>Gráfico 1 — Distribuição dos Pareceres</span>
                                <span className="text-[11px] font-normal text-slate-600">
                                  Total: {totalContribsNT} contribuição(ões)
                                </span>
                              </div>
                              {renderPrintableDonutChart(pareceresStatsList, totalContribsNT, "Pareceres")}
                            </div>
                          </div>

                          {/* 3.1.2 Estatística e Gráfico de Complexidade das Contribuições */}
                          <div className="space-y-3 pt-2">
                            <div className="flex items-start text-justify">
                              <span className="w-16 shrink-0 font-semibold">3.1.2.</span>
                              <p className="flex-1 leading-relaxed">{complexidadeIntroText}</p>
                            </div>

                            <div className="border border-slate-300 rounded-md p-4 bg-white break-inside-avoid">
                              <div className="text-xs font-bold uppercase tracking-wide text-black mb-3 pb-1.5 border-b border-slate-200 flex items-center justify-between">
                                <span>Gráfico 2 — Complexidade das Contribuições</span>
                                <span className="text-[11px] font-normal text-slate-600">
                                  Impacto regulatório ({totalContribsNT} contribuição(ões))
                                </span>
                              </div>
                              {renderPrintableDonutChart(complexidadeStatsList, totalContribsNT, "Complexidade")}
                            </div>
                          </div>

                          {/* 3.1.3 Estatística por Participantes e Gráfico Ranking de Participação Social */}
                          <div className="space-y-3 pt-2">
                            <div className="flex items-start text-justify">
                              <span className="w-16 shrink-0 font-semibold">3.1.3.</span>
                              <p className="flex-1 leading-relaxed">{participantesIntroText}</p>
                            </div>

                            <div className="border border-slate-300 rounded-md p-4 bg-white break-inside-avoid">
                              <div className="text-xs font-bold uppercase tracking-wide text-black mb-3 pb-1.5 border-b border-slate-200 flex items-center justify-between">
                                <span>Gráfico 3 — Ranking de Participação Social (Por Participantes)</span>
                                <span className="text-[11px] font-normal text-slate-600">
                                  {participantStatsNT.length} participante(s) | {totalContribsNT} contribuição(ões)
                                </span>
                              </div>

                              {participantStatsNT.length === 0 ? (
                                <div className="flex items-center justify-center h-28 text-xs italic text-slate-500 border border-dashed border-slate-300 rounded p-4">
                                  Nenhum participante registrado para exibição do ranking.
                                </div>
                              ) : (
                                <div className="space-y-2.5">
                                  {(() => {
                                    const maxParticipantCount = Math.max(...participantStatsNT.map(p => p.count), 1);
                                    return participantStatsNT.map((part, pIdx) => {
                                      const barWidthPct = Math.max(6, Math.round((part.count / maxParticipantCount) * 100));
                                      return (
                                        <div key={part.name} className="grid grid-cols-12 items-center gap-2 text-[11px]">
                                          <div className="col-span-5 sm:col-span-4 pr-2 truncate text-right font-semibold text-black" title={part.displayLabel}>
                                            <span className="text-slate-500 mr-1.5">{pIdx + 1}º</span>
                                            <span>{part.displayLabel}</span>
                                          </div>
                                          <div className="col-span-4 sm:col-span-5 bg-slate-100 rounded-xs h-5 overflow-hidden flex items-center border border-slate-200">
                                            <div
                                              className="h-full bg-[#0284c7] transition-all"
                                              style={{ width: `${barWidthPct}%` }}
                                            />
                                          </div>
                                          <div className="col-span-3 text-left pl-1 text-[10px] sm:text-[11px] text-black font-medium whitespace-nowrap">
                                            <strong>{part.count}</strong> ({part.percentage})
                                            {part.acatadas > 0 && (
                                              <span className="ml-1 text-emerald-800 font-semibold">
                                                • {part.acatadas} acat.
                                              </span>
                                            )}
                                          </div>
                                        </div>
                                      );
                                    });
                                  })()}
                                </div>
                              )}
                            </div>
                          </div>
                        </div>

                        {/* SUBTÓPICO 3.2: Da Análise Sintética das Contribuições */}
                        <div className="mb-8 space-y-4 font-serif text-xs sm:text-sm text-black">
                          <div className="bg-slate-100 border-l-4 border-slate-700 px-3 py-1.5 font-bold text-xs sm:text-sm flex items-center">
                            <span className="w-12 shrink-0">3.2.</span>
                            <span>Da Análise Sintética das Contribuições</span>
                          </div>

                          <div className="flex items-start text-justify">
                            <span className="w-16 shrink-0 font-semibold">3.2.1.</span>
                            <p className="flex-1 leading-relaxed">
                              Apresenta-se, nas tabelas a seguir, a síntese geral de conteúdo das contribuições por dispositivo, indicando o resumo do assunto tratado no dispositivo, a síntese das contribuições recebidas e o respectivo parecer.
                            </p>
                          </div>

                          {syntheticDeviceItems.length === 0 ? (
                            <div className="p-4 bg-slate-50 border border-slate-200 rounded text-xs sm:text-sm text-black italic text-center font-serif">
                              Nenhum dispositivo disponível para o filtro selecionado.
                            </div>
                          ) : (
                            <div className="space-y-5 font-serif text-xs sm:text-sm text-black">
                              {syntheticDeviceItems.map((item, sIdx) => (
                                <div
                                  key={`synt-${item.index}`}
                                  className="border border-slate-300 rounded-md overflow-hidden break-inside-avoid shadow-2xs font-serif text-xs sm:text-sm text-black"
                                >
                                  {/* Cabeçalho na Tabela Sintética */}
                                  <div className="bg-slate-100 px-3.5 py-2 border-b border-slate-300 flex flex-wrap items-center justify-between gap-2">
                                    <div className="text-xs sm:text-sm font-bold text-black">
                                      <span className="mr-3">{`3.2.${sIdx + 2}.`}</span>
                                      <span>{item.label}</span>
                                    </div>
                                  </div>

                                  <div className="divide-y divide-slate-200 font-serif text-xs sm:text-sm text-black leading-relaxed">
                                    {/* Campo 1: DISPOSITIVO (Resumo do assunto de que trata o item) */}
                                    <div className="grid grid-cols-1 sm:grid-cols-12">
                                      <div className="sm:col-span-4 bg-slate-50 px-3 py-2 font-bold text-black uppercase text-[10px] sm:text-[11px] leading-snug sm:border-r border-slate-200">
                                        DISPOSITIVO
                                      </div>
                                      <div className="sm:col-span-8 px-3 py-2 text-black font-semibold text-justify">
                                        {item.subjectsText || item.label}
                                      </div>
                                    </div>

                                    {/* Campo 2: SÍNTESE DAS CONTRIBUIÇÕES RECEBIDAS */}
                                    <div className="grid grid-cols-1 sm:grid-cols-12">
                                      <div className="sm:col-span-4 bg-slate-50 px-3 py-2 font-bold text-black uppercase text-[10px] sm:text-[11px] leading-snug sm:border-r border-slate-200">
                                        SÍNTESE DAS CONTRIBUIÇÕES RECEBIDAS
                                      </div>
                                      <div className="sm:col-span-8 px-3 py-2 text-black space-y-2 text-justify">
                                        {item.sinteseContribuicoesParagraphs.map((pText, pIdx) => (
                                          <p key={pIdx} className="leading-relaxed">
                                            {pText}
                                          </p>
                                        ))}
                                      </div>
                                    </div>

                                    {/* Campo 3: PARECER */}
                                    <div className="grid grid-cols-1 sm:grid-cols-12 bg-indigo-50/30">
                                      <div className="sm:col-span-4 bg-indigo-50/70 px-3 py-2 font-bold text-black uppercase text-[10px] sm:text-[11px] leading-snug sm:border-r border-slate-200 flex items-center">
                                        PARECER
                                      </div>
                                      <div className="sm:col-span-8 px-3 py-2 text-black flex flex-wrap items-center gap-2">
                                        {item.parecerBadges && item.parecerBadges.length > 0 ? (
                                          item.parecerBadges.map((b, bIdx) => (
                                            <span
                                              key={bIdx}
                                              className="px-2.5 py-0.5 rounded text-[11px] font-bold text-white shadow-2xs"
                                              style={{ backgroundColor: b.colorHex }}
                                            >
                                              {b.text}
                                            </span>
                                          ))
                                        ) : (
                                          <span
                                            className="px-2.5 py-0.5 rounded text-[11px] font-bold text-white shadow-2xs"
                                            style={{ backgroundColor: "#64748b" }}
                                          >
                                            {item.parecerResumo}
                                          </span>
                                        )}
                                      </div>
                                    </div>
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>

                        {/* SUBTÓPICO 3.3: Da Análise Completa das Contribuições */}
                        <div className="space-y-4 font-serif text-xs sm:text-sm text-black">
                          <div className="bg-slate-100 border-l-4 border-slate-700 px-3 py-1.5 font-bold text-xs sm:text-sm flex items-center">
                            <span className="w-12 shrink-0">3.3.</span>
                            <span>Da Análise Completa das Contribuições</span>
                          </div>

                          <div className="flex items-start text-justify">
                            <span className="w-16 shrink-0 font-semibold">3.3.1.</span>
                            <p className="flex-1 leading-relaxed">
                              Apresenta-se, nas tabelas a seguir, a análise técnica completa e individualizada por dispositivo da minuta submetida à participação social, contemplando o texto atual, o texto proposto, a íntegra das contribuições e justificativas encaminhadas pelos participantes, as respostas técnicas individuais, a justificativa técnica final e a redação final após análise.
                            </p>
                          </div>

                          {structuredDevices.length === 0 ? (
                            <div className="p-4 bg-slate-50 border border-slate-200 rounded text-xs sm:text-sm text-black italic text-center font-serif">
                              Nenhum dispositivo encontrado para o filtro selecionado.
                            </div>
                          ) : (
                            <div className="space-y-6 font-serif text-xs sm:text-sm text-black">
                              {structuredDevices.map((dev, dIdx) => (
                                <div key={dev.index} className="border border-slate-300 rounded-md overflow-hidden break-inside-avoid shadow-2xs font-serif text-xs sm:text-sm text-black">
                                  {/* Cabeçalho do Dispositivo na Nota Técnica */}
                                  <div className="bg-slate-100 px-3.5 py-2 border-b border-slate-300 flex flex-wrap items-center justify-between gap-2">
                                    <div className="text-xs sm:text-sm font-bold text-black">
                                      <span className="mr-3">{`3.3.${dIdx + 2}.`}</span>
                                      <span>{dev.label}</span>
                                    </div>
                                    {dev.subjectsText && (
                                      <span className="text-xs sm:text-sm font-semibold bg-white px-2 py-0.5 rounded border border-slate-300 text-black">
                                        Assunto: {dev.subjectsText}
                                      </span>
                                    )}
                                  </div>

                                  <div className="divide-y divide-slate-200 font-serif text-xs sm:text-sm text-black leading-relaxed">
                                    {/* DISPOSITIVO */}
                                    <div className="grid grid-cols-1 sm:grid-cols-12">
                                      <div className="sm:col-span-4 bg-slate-50 px-3 py-2 font-bold text-black uppercase text-[10px] sm:text-[11px] leading-snug sm:border-r border-slate-200">
                                        DISPOSITIVO
                                      </div>
                                      <div className="sm:col-span-8 px-3 py-2 text-black font-semibold">
                                        {dev.label}{dev.subjectsText ? ` — Assunto: ${dev.subjectsText}` : ""}
                                      </div>
                                    </div>

                                    {/* TEXTO ATUAL */}
                                    <div className="grid grid-cols-1 sm:grid-cols-12">
                                      <div className="sm:col-span-4 bg-slate-50 px-3 py-2 font-bold text-black uppercase text-[10px] sm:text-[11px] leading-snug sm:border-r border-slate-200">
                                        TEXTO ATUAL
                                      </div>
                                      <div className="sm:col-span-8 px-3 py-2 text-black whitespace-pre-line text-justify">
                                        {dev.textoAtual}
                                      </div>
                                    </div>

                                    {/* TEXTO PROPOSTO */}
                                    <div className="grid grid-cols-1 sm:grid-cols-12">
                                      <div className="sm:col-span-4 bg-slate-50 px-3 py-2 font-bold text-black uppercase text-[10px] sm:text-[11px] leading-snug sm:border-r border-slate-200">
                                        TEXTO PROPOSTO
                                      </div>
                                      <div className="sm:col-span-8 px-3 py-2 text-black whitespace-pre-line text-justify">
                                        {dev.textoProposto}
                                      </div>
                                    </div>

                                    {/* CONTRIBUIÇÕES */}
                                    <div className="grid grid-cols-1 sm:grid-cols-12">
                                      <div className="sm:col-span-4 bg-slate-50 px-3 py-2 font-bold text-black uppercase text-[10px] sm:text-[11px] leading-snug sm:border-r border-slate-200">
                                        CONTRIBUIÇÕES
                                      </div>
                                      <div className="sm:col-span-8 px-3 py-2 text-black">
                                        {dev.contributions.length === 0 ? (
                                          <span className="italic text-black">Nenhuma contribuição recebida para este dispositivo.</span>
                                        ) : (
                                          <div className="space-y-1">
                                            <div className="font-bold text-black">
                                              {dev.contributions.length} {dev.contributions.length === 1 ? "contribuição recebida:" : "contribuições recebidas:"}
                                            </div>
                                            <ul className="list-disc pl-4 space-y-0.5">
                                              {dev.contributions.map((c, cIdx) => (
                                                <li key={c.id}>
                                                  <strong>#{cIdx + 1} {c.authorName}</strong>
                                                  {c.authorInstitution ? ` (${c.authorInstitution})` : ""}
                                                  {" — "}
                                                  <span className="font-semibold">Parecer: {c.decision}</span>
                                                  {c.complexity ? ` | Complexidade: ${c.complexity}` : ""}
                                                </li>
                                              ))}
                                            </ul>
                                          </div>
                                        )}
                                      </div>
                                    </div>

                                    {/* DETALHAMENTO DE CADA CONTRIBUIÇÃO */}
                                    {dev.contributions.length === 0 ? (
                                      <>
                                        <div className="grid grid-cols-1 sm:grid-cols-12">
                                          <div className="sm:col-span-4 bg-slate-50 px-3 py-2 font-bold text-black uppercase text-[10px] sm:text-[11px] leading-snug sm:border-r border-slate-200">
                                            TEXTO DA CONTRIBUIÇÃO SUGERIDA
                                          </div>
                                          <div className="sm:col-span-8 px-3 py-2 text-black italic">
                                            Não houve contribuição sugerida.
                                          </div>
                                        </div>
                                        <div className="grid grid-cols-1 sm:grid-cols-12">
                                          <div className="sm:col-span-4 bg-slate-50 px-3 py-2 font-bold text-black uppercase text-[10px] sm:text-[11px] leading-snug sm:border-r border-slate-200">
                                            JUSTIFICATIVA DO PARTICIPANTE
                                          </div>
                                          <div className="sm:col-span-8 px-3 py-2 text-black italic">
                                            Não aplicável.
                                          </div>
                                        </div>
                                        <div className="grid grid-cols-1 sm:grid-cols-12">
                                          <div className="sm:col-span-4 bg-slate-50 px-3 py-2 font-bold text-black uppercase text-[10px] sm:text-[11px] leading-snug sm:border-r border-slate-200">
                                            JUSTIFICATIVA TÉCNICA (RESPOSTA)
                                          </div>
                                          <div className="sm:col-span-8 px-3 py-2 text-black italic">
                                            Não aplicável.
                                          </div>
                                        </div>
                                      </>
                                    ) : (
                                      dev.contributions.map((c, cIdx) => (
                                        <React.Fragment key={c.id}>
                                          {dev.contributions.length > 1 && (
                                            <div className="bg-slate-100/80 px-3 py-1.5 font-bold text-black uppercase text-[10px] sm:text-[11px]">
                                              Contribuição #{cIdx + 1} — Participante: {c.authorName}{c.authorInstitution ? ` (${c.authorInstitution})` : ""}
                                            </div>
                                          )}
                                          <div className="grid grid-cols-1 sm:grid-cols-12">
                                            <div className="sm:col-span-4 bg-slate-50 px-3 py-2 font-bold text-black uppercase text-[10px] sm:text-[11px] leading-snug sm:border-r border-slate-200">
                                              TEXTO DA CONTRIBUIÇÃO SUGERIDA{dev.contributions.length > 1 ? ` (#${cIdx + 1})` : ""}
                                            </div>
                                            <div className="sm:col-span-8 px-3 py-2 text-black whitespace-pre-line text-justify">
                                              {dev.contributions.length === 1 && (
                                                <div className="font-bold text-black mb-1">
                                                  Participante: {c.authorName}{c.authorInstitution ? ` (${c.authorInstitution})` : ""}
                                                </div>
                                              )}
                                              {c.proposedText}
                                            </div>
                                          </div>

                                          <div className="grid grid-cols-1 sm:grid-cols-12">
                                            <div className="sm:col-span-4 bg-slate-50 px-3 py-2 font-bold text-black uppercase text-[10px] sm:text-[11px] leading-snug sm:border-r border-slate-200">
                                              JUSTIFICATIVA DO PARTICIPANTE{dev.contributions.length > 1 ? ` (#${cIdx + 1})` : ""}
                                            </div>
                                            <div className="sm:col-span-8 px-3 py-2 text-black whitespace-pre-line text-justify">
                                              {c.justification}
                                            </div>
                                          </div>

                                          <div className="grid grid-cols-1 sm:grid-cols-12">
                                            <div className="sm:col-span-4 bg-slate-50 px-3 py-2 font-bold text-black uppercase text-[10px] sm:text-[11px] leading-snug sm:border-r border-slate-200">
                                              JUSTIFICATIVA TÉCNICA (RESPOSTA){dev.contributions.length > 1 ? ` (#${cIdx + 1})` : ""}
                                            </div>
                                            <div className="sm:col-span-8 px-3 py-2 text-black whitespace-pre-line text-justify space-y-1">
                                              <div className="font-bold text-black">
                                                Parecer Técnico: <span className="uppercase">{c.decision}</span>
                                                {c.complexity ? ` | Complexidade: ${c.complexity}` : ""}
                                              </div>
                                              <div>{c.technicalJustification}</div>
                                            </div>
                                          </div>
                                        </React.Fragment>
                                      ))
                                    )}

                                    {/* JUSTIFICATIVA TÉCNICA FINAL */}
                                    <div className="grid grid-cols-1 sm:grid-cols-12 bg-indigo-50/30">
                                      <div className="sm:col-span-4 bg-indigo-50/70 px-3 py-2 font-bold text-black uppercase text-[10px] sm:text-[11px] leading-snug sm:border-r border-slate-200">
                                        JUSTIFICATIVA TÉCNICA FINAL
                                      </div>
                                      <div className="sm:col-span-8 px-3 py-2 text-black whitespace-pre-line text-justify">
                                        {dev.justificativaTecnicaFinal}
                                      </div>
                                    </div>

                                    {/* REDAÇÃO FINAL APÓS ANÁLISE */}
                                    <div className="grid grid-cols-1 sm:grid-cols-12 bg-emerald-50/30">
                                      <div className="sm:col-span-4 bg-emerald-50/70 px-3 py-2 font-bold text-black uppercase text-[10px] sm:text-[11px] leading-snug sm:border-r border-slate-200">
                                        REDAÇÃO FINAL APÓS ANÁLISE
                                      </div>
                                      <div className="sm:col-span-8 px-3 py-2 text-black font-medium whitespace-pre-line text-justify">
                                        {dev.redacaoFinal}
                                      </div>
                                    </div>
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>

                      {/* 4. DA FUNDAMENTAÇÃO LEGAL */}
                      <div className="mb-6">
                        <div className="bg-[#e6e6e6] px-2.5 py-1 font-bold text-xs sm:text-sm uppercase tracking-normal flex items-center mb-3">
                          <span className="w-12 shrink-0">4.</span>
                          <span>DA FUNDAMENTAÇÃO LEGAL</span>
                        </div>
                        <div className="space-y-3 text-xs sm:text-sm text-justify">
                          {effectiveFundamentacaoLines.map((line, idx) => (
                            <div key={idx} className="flex items-start">
                              <span className="w-16 shrink-0">{`4.${idx + 1}.`}</span>
                              <p className="flex-1 leading-relaxed">{stripLeadingNumber(line)}</p>
                            </div>
                          ))}
                        </div>
                      </div>

                      {/* 5. DA CONCLUSÃO */}
                      <div className="mb-8">
                        <div className="bg-[#e6e6e6] px-2.5 py-1 font-bold text-xs sm:text-sm uppercase tracking-normal flex items-center mb-3">
                          <span className="w-12 shrink-0">5.</span>
                          <span>DA CONCLUSÃO</span>
                        </div>
                        <div className="space-y-3 text-xs sm:text-sm text-justify">
                          {effectiveConclusaoLines.map((line, idx) => (
                            <div key={idx} className="flex items-start">
                              <span className="w-16 shrink-0">{`5.${idx + 1}.`}</span>
                              <p className="flex-1 leading-relaxed">{stripLeadingNumber(line)}</p>
                            </div>
                          ))}
                        </div>
                      </div>

                      {/* Fecho */}
                      <div className="text-center text-xs sm:text-sm my-8">
                        Atenciosamente,
                      </div>

                      {/* Bloco de Assinaturas Eletrônicas SEI */}
                      <div className="space-y-3 mb-10">
                        {parsedSignatarios.map((sig, sIdx) => (
                          <div key={sIdx} className="border border-slate-400 p-2.5 flex items-center gap-3 text-xs leading-snug">
                            <div className="border-2 border-slate-500 px-2.5 py-1.5 text-center shrink-0 min-w-[92px] font-sans">
                              <div className="font-black text-lg leading-none text-slate-700 tracking-tight">sei!</div>
                              <div className="text-[9px] text-slate-600 leading-tight mt-0.5">assinatura<br />eletrônica</div>
                            </div>
                            <div className="text-justify text-[11px] sm:text-xs text-slate-900">
                              Documento assinado eletronicamente por <strong>{sig.nome}{sig.matricula ? ` - Matr.${sig.matricula}` : ""}, {sig.cargo}</strong>, conforme art. 6º do Decreto n° 36.756, de 16 de setembro de 2015, publicado no Diário Oficial do Distrito Federal nº 180, quinta-feira, 17 de setembro de 2015.
                            </div>
                          </div>
                        ))}
                      </div>

                      {/* Rodapé Institucional ADASA / SEI */}
                      <div className="pt-6 border-t border-slate-400 text-center text-[11px] leading-snug text-slate-800 space-y-0.5">
                        <div>"Brasília - Patrimônio Cultural da Humanidade"</div>
                        <div>Setor Ferroviário - Parque Ferroviário de Brasília - Estação Rodoferroviária - Sobreloja - Ala Norte - Bairro SAIN - CEP 70631-900 - DF</div>
                        <div>Telefone(s): 3961-4990</div>
                        <div>Sítio - www.adasa.df.gov.br</div>
                        <div className="pt-3 mt-2 border-t border-slate-800 flex items-center justify-between text-[10px] text-slate-600 font-sans">
                          <span>{ntProcessoSEI}</span>
                          <span>Nota Técnica {ntNumero.split("/")[0]} ({ntDocSEI || "SEI"})</span>
                          <span>Doc. SEI/GDF {ntDocSEI}</span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })()}

            {analysisTab === "minuta" && (() => {
              // 1. Types for Granular Legal Subunits
              type SubunitType = "caput" | "artigo_inserido" | "paragrafo" | "inciso" | "alinea" | "item" | "outro";
              type SubunitStatus = "acrescido" | "alterado" | "inalterado";

              interface LegalSubunit {
                id: string; // e.g. "caput", "art_1a", "art_1_a", "par_1", "par_1-a", "par_unico", "inciso_VI", "alinea_a", "item_1.1"
                type: SubunitType;
                label: string; // e.g. "Caput", "Art. 1Aº", "Art. 1º-A", "§ 1º", "§ 1º-A", "Parágrafo único", "Inciso VI"
                text: string; // Full text of this subunit
                orderIndex: number;
              }

              interface AnalyzedSubunit extends LegalSubunit {
                status: SubunitStatus;
                originalTextSnippet?: string;
                isOverridden?: boolean;
              }

              interface AnalyzedArticle {
                article: Article;
                artLabel: string;
                isEntireArticleNew: boolean;
                subunits: AnalyzedSubunit[];
                deletedSubunits: LegalSubunit[];
                acrescidosCount: number;
                alteradosCount: number;
                inalteradosCount: number;
                hasAcrescido: boolean;
                hasAlterado: boolean;
                hasRevogado: boolean;
              }

              // 2. Parser function: breaks legal text into granular subunits (Caput, Novos Artigos Inseridos, Parágrafos, Incisos, Alíneas, Itens)
              const parseLegalSubunits = (rawText: string): LegalSubunit[] => {
                if (!rawText || !rawText.trim()) return [];

                // Safe line breaker: if an Art., §, Parágrafo único, or Inciso starts after punctuation/space, ensure it separates onto a new line
                let preparedText = rawText;
                preparedText = preparedText.replace(/([.;:])\s*(Art(?:igo)?\.?\s*[0-9]+(?:\s*[ºª])?(?:[\s\-_]*[A-Za-z0-9]+)*(?:\s*[ºª])?[\.:\s\-–—]+)/gi, "$1\n$2");
                preparedText = preparedText.replace(/(^|[\s.;:])(?:(do|no|ao|o|dos|nos|aos|os|art\.?)\s+)?(§\s*[0-9]+[ºª]?(?:-[A-Za-z0-9]+)?|Par[aá]grafo\s+[uú]nico)/gi, (match, p1, prep, subunit) => {
                  if (prep) return match;
                  return p1 + "\n" + subunit;
                });
                preparedText = preparedText.replace(/(^|[^a-zA-Z])([IVXLCDM]+\s*[-–—\.]\s*)/g, (match, p1, p2) => {
                  // Roman numerals can be tricky, but if they have a dash/dot and spaces, it's likely an inciso.
                  // E.g. " I - " or " I. "
                  // Avoid if preceded by "Título", "Capítulo", "Seção"
                  if (p1.match(/t[íi]tulo\s*$|cap[íi]tulo\s*$|se[çc][ãa]o\s*$/i)) return match;
                  return p1 + "\n" + p2;
                });

                const lines = preparedText.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
                const subunits: LegalSubunit[] = [];
                let currentSubunit: LegalSubunit | null = null;
                let counter = 0;

                for (const line of lines) {
                  const cleanLine = line.replace(/^["'“]+/, "").replace(/["'”]+$/, "").trim();
                  if (!cleanLine) continue;

                  // Regex patterns
                  // A. Parágrafo: § 1º, § 1º-A, § 2, Parágrafo único
                  const parMatch = cleanLine.match(/^(?:§\s*([0-9]+[ºª]?(?:-[A-Za-z0-9]+)?)|Par[aá]grafo\s+[uú]nico)[\.:\s\-–—]*/i);
                  // B. Inciso: Roman numerals I -, II -, VI -, VII -, etc.
                  const incisoMatch = cleanLine.match(/^([IVXLCDM]+)\s*[-–—\.]\s*(.*)$/i);
                  // C. Alínea: a), b), c), etc.
                  const alineaMatch = cleanLine.match(/^([a-z])\)\s*(.*)$/i);
                  // D. Item: 1.1., 8.1.1., etc.
                  const itemMatch = cleanLine.match(/^([0-9]+(?:\.[0-9]+)+)\.?\s*[-–—\.]?\s*(.*)$/);
                  // E. Art / Caput: Art. 1º, Artigo 2º, Art. 1Aº, Art. 1º-A, Art. 1-A, Art. 1A, Art. 5º-D, etc.
                  const artMatch = cleanLine.match(/^Art(?:igo)?\.?\s*([0-9]+(?:[ºª])?(?:[-_]?[A-Za-z]{1,3})?(?:[ºª])?)(?:[\.:\s\-–—]+|$)/i);

                  if (artMatch) {
                    const hasRealCaput = subunits.some(s => s.type === "caput" && s.label.startsWith("Art.")) || 
                                         (currentSubunit && currentSubunit.type === "caput" && currentSubunit.label.startsWith("Art."));
                                         
                    if (!hasRealCaput) {
                      // First article encountered in this text block -> Caput of the base article
                      if (currentSubunit) {
                        // If there was text before this (e.g., a Chapter heading), demote it from caput to "outro"
                        if (currentSubunit.type === "caput") {
                           currentSubunit.id = `texto_intro_${currentSubunit.orderIndex}`;
                           currentSubunit.type = "outro";
                           currentSubunit.label = "Introdução";
                        }
                        subunits.push(currentSubunit);
                      }
                      counter++;
                      const rawNum = artMatch[1].trim();
                      currentSubunit = {
                        id: "caput",
                        type: "caput",
                        label: `Art. ${rawNum}`,
                        text: cleanLine,
                        orderIndex: counter
                      };
                    } else {
                      // Encountered a NEW article header (e.g. Art. 1Aº, Art. 1º-A) inserted within the same entry!
                      if (currentSubunit) subunits.push(currentSubunit);
                      counter++;
                      const rawNum = artMatch[1].trim();
                      const cleanId = rawNum.toLowerCase().replace(/[^a-z0-9]/g, "_");
                      currentSubunit = {
                        id: `art_${cleanId}`,
                        type: "artigo_inserido",
                        label: `Art. ${rawNum}`,
                        text: cleanLine,
                        orderIndex: counter
                      };
                    }
                  } else if (parMatch) {
                    // If active subunit is an inserted article (e.g. Art. 1Aº), keep internal paragraphs inside that article
                    if (currentSubunit && currentSubunit.type === "artigo_inserido") {
                      currentSubunit.text += `\n${cleanLine}`;
                    } else {
                      if (currentSubunit) subunits.push(currentSubunit);
                      counter++;
                      const isUnico = /par[aá]grafo\s+[uú]nico/i.test(parMatch[0]);
                      const parNum = isUnico ? "unico" : (parMatch[1] || "").toLowerCase().replace(/[^a-z0-9-]/g, "");
                      const label = isUnico ? "Parágrafo único" : `§ ${parMatch[1] || ""}`;
                      currentSubunit = {
                        id: `par_${parNum}`,
                        type: "paragrafo",
                        label,
                        text: cleanLine,
                        orderIndex: counter
                      };
                    }
                  } else if (incisoMatch) {
                    // If active subunit is an inserted article, keep internal incisos inside that article
                    if (currentSubunit && currentSubunit.type === "artigo_inserido") {
                      currentSubunit.text += `\n${cleanLine}`;
                    } else {
                      if (currentSubunit) subunits.push(currentSubunit);
                      counter++;
                      const roman = incisoMatch[1].toUpperCase();
                      currentSubunit = {
                        id: `inciso_${roman}`,
                        type: "inciso",
                        label: `Inciso ${roman}`,
                        text: cleanLine,
                        orderIndex: counter
                      };
                    }
                  } else if (alineaMatch) {
                    if (currentSubunit && currentSubunit.type === "artigo_inserido") {
                      currentSubunit.text += `\n${cleanLine}`;
                    } else {
                      if (currentSubunit) subunits.push(currentSubunit);
                      counter++;
                      const letter = alineaMatch[1].toLowerCase();
                      currentSubunit = {
                        id: `alinea_${letter}`,
                        type: "alinea",
                        label: `Alínea ${letter})`,
                        text: cleanLine,
                        orderIndex: counter
                      };
                    }
                  } else if (itemMatch) {
                    if (currentSubunit && currentSubunit.type === "artigo_inserido") {
                      currentSubunit.text += `\n${cleanLine}`;
                    } else {
                      if (currentSubunit) subunits.push(currentSubunit);
                      counter++;
                      const itemNum = itemMatch[1];
                      currentSubunit = {
                        id: `item_${itemNum}`,
                        type: "item",
                        label: `Item ${itemNum}`,
                        text: cleanLine,
                        orderIndex: counter
                      };
                    }
                  } else {
                    // Line is continuation of the active subunit (e.g. multi-line paragraph or formula)
                    if (currentSubunit) {
                      currentSubunit.text += `\n${cleanLine}`;
                    } else {
                      counter++;
                      currentSubunit = {
                        id: counter === 1 ? "caput" : `item_lin_${counter}`,
                        type: counter === 1 ? "caput" : "outro",
                        label: counter === 1 ? "Caput" : `Dispositivo ${counter}`,
                        text: cleanLine,
                        orderIndex: counter
                      };
                    }
                  }
                }

                if (currentSubunit) {
                  subunits.push(currentSubunit);
                }

                // Ensure every subunit within this article has a strictly unique id
                const idCounts: Record<string, number> = {};
                const deduplicatedSubunits: LegalSubunit[] = subunits.map((sub, idx) => {
                  const baseId = sub.id || `unit_${idx + 1}`;
                  idCounts[baseId] = (idCounts[baseId] || 0) + 1;
                  const uniqueId = idCounts[baseId] === 1 ? baseId : `${baseId}_${idCounts[baseId]}`;
                  return {
                    ...sub,
                    id: uniqueId,
                    orderIndex: sub.orderIndex || (idx + 1)
                  };
                });

                return deduplicatedSubunits;
              };

              // 3. Normalizer helper for text comparison
              const normalizeLegalText = (str: string): string => {
                return (str || "")
                  .toLowerCase()
                  .replace(/[“”"'`]/g, "")
                  .replace(/[;\.,\s]+$/g, "")
                  .replace(/\s+/g, " ")
                  .trim();
              };

              // 4. Helper: Extract standard article label like "Art. 2º", "Art. 5º-C", "Art. 31"
              const extractArticleLabel = (text: string, defaultOrder: number): string => {
                if (!text) return `Art. ${defaultOrder}º`;
                const clean = text.replace(/^["'“\s]+/, "").trim();
                
                const artMatch = clean.match(/^Art(?:igo)?\.?\s*([0-9]+(?:[ºª])?(?:[-_]?[A-Za-z]{1,3})?(?:[ºª])?)(?:[\.:\s\-–—]+|$)/i);
                if (artMatch && artMatch[1]) {
                  return `Art. ${artMatch[1].trim()}`;
                }

                const anexoMatch = clean.match(/^Anexo\s+([A-Za-z0-9IVXLCDMºªÚNICO]+)/i);
                if (anexoMatch && anexoMatch[1]) {
                  return `Anexo ${anexoMatch[1]}`;
                }

                const decimalMatch = clean.match(/^(?:Item\s+)?([0-9]+(?:\.[0-9]+)*)(?:[\.:\s\-–—\)]+|$)/i);
                if (decimalMatch && decimalMatch[1]) {
                  return `Item ${decimalMatch[1]}`;
                }
                
                const clausulaMatch = clean.match(/^Cl[aá]usula\s+([A-Za-z0-9ºª]+)/i);
                if (clausulaMatch && clausulaMatch[1]) {
                  return `Cláusula ${clausulaMatch[1]}`;
                }
                
                const tabelaMatch = clean.match(/^Tabela\s+([A-Za-z0-9]+)/i);
                if (tabelaMatch && tabelaMatch[1]) {
                  return `Tabela ${tabelaMatch[1]}`;
                }
                
                return `Art. ${defaultOrder}º`;
              };

              // 5. Helper: Format Portuguese list of articles, e.g., "2º, 5º, 5º-C, 8º, 20 e 31"
              const formatArticleListInPortuguese = (labels: string[]): string => {
                const cleanedNumbers = labels.map(l => l.replace(/^Art(?:igo)?\.?\s*/i, "").trim()).filter(Boolean);
                const unique = Array.from(new Set(cleanedNumbers));
                if (unique.length === 0) return "artigos alterados";
                if (unique.length === 1) return `${unique[0]}`;
                if (unique.length === 2) return `${unique[0]} e ${unique[1]}`;
                return `${unique.slice(0, -1).join(", ")} e ${unique[unique.length - 1]}`;
              };

              // 5.1 Helper: Format Portuguese list of tables, e.g., "I e II" or "1, 2 e 3"
              const formatTableListInPortuguese = (identifiers: string[]): string => {
                const unique = Array.from(new Set(identifiers.filter(Boolean)));
                if (unique.length === 0) return "Tabela";
                if (unique.length === 1) return unique[0];
                if (unique.length === 2) return `${unique[0]} e ${unique[1]}`;
                return `${unique.slice(0, -1).join(", ")} e ${unique[unique.length - 1]}`;
              };

              // 5.2 Helper: Extract Table Metadata (identifier, full title, parsed content)
              interface TableArticleInfo {
                article: Article;
                identifier: string;
                title: string;
                parsedTable: RegulatoryTable;
              }

              const toRomanNumeral = (num: number): string => {
                const romanMap: [number, string][] = [
                  [10, "X"], [9, "IX"], [5, "V"], [4, "IV"], [1, "I"]
                ];
                let res = "";
                let n = num;
                for (const [val, roman] of romanMap) {
                  while (n >= val) {
                    res += roman;
                    n -= val;
                  }
                }
                return res || "I";
              };

              const getTableArticleInfo = (art: Article, index: number): TableArticleInfo => {
                const finalParsed = art.finalText ? parseTableData(art.finalText) : null;
                const proposedParsed = art.proposedText ? parseTableData(art.proposedText) : null;
                const origParsed = art.originalText ? parseTableData(art.originalText) : null;

                const isGeneric = (t?: string) => !t || t.trim() === "" || t.trim() === "Tabela de Dispositivo" || t.trim() === "Tabela Regulada";

                // Obter o valor do campo "Título / Identificação da Tabela" com prioridade máxima para a redação final pós-análise
                let rawTitle = "";
                if (finalParsed && !isGeneric(finalParsed.title)) {
                  rawTitle = finalParsed.title!.trim();
                } else if (proposedParsed && !isGeneric(proposedParsed.title)) {
                  rawTitle = proposedParsed.title!.trim();
                } else if (origParsed && !isGeneric(origParsed.title)) {
                  rawTitle = origParsed.title!.trim();
                } else if (finalParsed?.title?.trim()) {
                  rawTitle = finalParsed.title.trim();
                } else if (proposedParsed?.title?.trim()) {
                  rawTitle = proposedParsed.title.trim();
                } else if (origParsed?.title?.trim()) {
                  rawTitle = origParsed.title.trim();
                }

                // Extrair identificador (ex: "I", "II", "1") para uso na redação legislativa do Artigo do Anexo
                let identifier = "";
                if (rawTitle) {
                  const match = rawTitle.match(/^Tabela\s+([A-Za-z0-9\.\-_ºª]+)/i);
                  if (match && match[1]) {
                    identifier = match[1].replace(/[-–—:]$/, "").trim();
                  }
                }

                if (!identifier) {
                  identifier = toRomanNumeral(index + 1);
                }

                // Título oficial completo a ser exibido acima da tabela no anexo
                let displayTitle = "";
                if (rawTitle && !isGeneric(rawTitle)) {
                  displayTitle = rawTitle.toUpperCase();
                } else {
                  displayTitle = `TABELA ${identifier}`;
                }

                const baseParsed = finalParsed || proposedParsed || origParsed || parseTableData("");
                const activeParsedTable: RegulatoryTable = {
                  title: displayTitle,
                  headers: baseParsed.headers && baseParsed.headers.length > 0 ? [...baseParsed.headers] : ["Coluna 1", "Coluna 2"],
                  rows: baseParsed.rows && baseParsed.rows.length > 0 ? baseParsed.rows.map(r => [...r]) : [["", ""]]
                };

                return {
                  article: art,
                  identifier,
                  title: displayTitle,
                  parsedTable: activeParsedTable
                };
              };

              // 5.3 Helper: Convert Table to Markdown/Plain text for SEI / Word copy
              const formatTableForPlainText = (table: RegulatoryTable): string => {
                if (!table || !table.headers || table.headers.length === 0) return "";
                let out = "";
                out += "| " + table.headers.join(" | ") + " |\n";
                out += "| " + table.headers.map(() => "---").join(" | ") + " |\n";
                for (const row of table.rows) {
                  out += "| " + table.headers.map((_, i) => (row[i] !== undefined && row[i] !== null ? String(row[i]) : "")).join(" | ") + " |\n";
                }
                return out;
              };

              // 6. Helper: Format quoted device string with standard Adasa quotation
              const formatQuotedDevice = (rawText: string): string => {
                const trimmed = (rawText || "").trim();
                if (!trimmed) return '""';
                const startsQuote = trimmed.startsWith('"') || trimmed.startsWith('“');
                const endsQuote = trimmed.endsWith('"') || trimmed.endsWith('”');
                return `${startsQuote ? '' : '"'}${trimmed}${endsQuote ? '' : '"'}`;
              };

              // 7. STRICT INCLUSION FILTER: Only include articles with saved Final Text (finalText)
              const articlesWithFinalText = currentArticles.filter(art => Boolean(art.finalText && art.finalText.trim().length > 0));

              // 7.1 Separate text articles from table articles
              const textArticlesWithFinalText = articlesWithFinalText.filter(art => 
                art.contentType !== 'table' && art.contentType !== 'ementa' && art.contentType !== 'considerandos' && !isTableJson(art.finalText || (art.proposedText !== undefined && art.proposedText !== null ? art.proposedText : art.originalText))
              );
              
              const ementaArticlesFinal = articlesWithFinalText.filter(art => art.contentType === 'ementa');
              const considerandosArticlesFinal = articlesWithFinalText.filter(art => art.contentType === 'considerandos');
              const tableArticlesWithFinalText = articlesWithFinalText.filter(art => 
                art.contentType === 'table' || isTableJson(art.finalText || (art.proposedText !== undefined && art.proposedText !== null ? art.proposedText : art.originalText))
              );
              const tableInfos = tableArticlesWithFinalText.map((art, idx) => getTableArticleInfo(art, idx));

              // 8. Granular Decomposition & Analysis of each Text Article
              const analyzedArticles: AnalyzedArticle[] = textArticlesWithFinalText.map((art, idx) => {
                const baseLabelSource = (art.originalText && art.originalText.trim()) || (art.finalText && art.finalText.trim()) || "";
                const artLabel = extractArticleLabel(baseLabelSource, art.order || idx + 1);
                
                const origRaw = (art.originalText || "").trim();
                const isEntireArticleNew = !origRaw || 
                  origRaw === "-" || 
                  /^(\[novo\]|\(novo\)|novo\s+artigo|novo\s+dispositivo|acrescido|\(ac\)|\[acrescido\])/i.test(origRaw) ||
                  minutaClassificationOverrides[art.id] === "acrescido";

                const origSubunits = isEntireArticleNew ? [] : parseLegalSubunits(origRaw);
                const finSubunits = parseLegalSubunits(art.finalText || "");

                const analyzedSubunits: AnalyzedSubunit[] = finSubunits.map(finUnit => {
                  const overrideKey = `${art.id}_${finUnit.id}`;
                  const userOverride = minutaSubunitOverrides[overrideKey];

                  if (isEntireArticleNew) {
                    return {
                      ...finUnit,
                      status: (userOverride || "acrescido") as SubunitStatus,
                      isOverridden: Boolean(userOverride)
                    };
                  }

                  // If this is an inserted article (e.g. Art. 1Aº, Art. 1º-A)
                  if (finUnit.type === "artigo_inserido") {
                    const origMatch = origSubunits.find(o => o.id === finUnit.id);
                    let status: SubunitStatus = "acrescido";
                    if (userOverride) {
                      status = userOverride as SubunitStatus;
                    } else if (origMatch) {
                      const normFin = normalizeLegalText(finUnit.text);
                      const normOrig = normalizeLegalText(origMatch.text);
                      status = normFin !== normOrig ? "alterado" : "inalterado";
                    } else {
                      // Not present in original text -> ACRESCIDO
                      status = "acrescido";
                    }

                    return {
                      ...finUnit,
                      status,
                      originalTextSnippet: origMatch?.text,
                      isOverridden: Boolean(userOverride)
                    };
                  }

                  const origMatch = origSubunits.find(o => o.id === finUnit.id);
                  let status: SubunitStatus = "inalterado";

                  if (userOverride) {
                    status = userOverride as SubunitStatus;
                  } else if (!origMatch) {
                    // New paragraph, inciso, alínea inserted into existing article -> ACRESCIDO
                    status = "acrescido";
                  } else {
                    // Existed in original -> check if text changed
                    const normFin = normalizeLegalText(finUnit.text);
                    const normOrig = normalizeLegalText(origMatch.text);
                    if (normFin !== normOrig) {
                      status = "alterado";
                    } else {
                      status = "inalterado";
                    }
                  }

                  return {
                    ...finUnit,
                    status,
                    originalTextSnippet: origMatch?.text,
                    isOverridden: Boolean(userOverride)
                  };
                });

                const deletedSubunits: LegalSubunit[] = isEntireArticleNew ? [] : origSubunits.filter(o => {
                  return !finSubunits.some(f => f.id === o.id);
                });

                const acrescidosCount = analyzedSubunits.filter(s => s.status === "acrescido").length;
                const alteradosCount = analyzedSubunits.filter(s => s.status === "alterado" && s.type !== "artigo_inserido").length;
                const inalteradosCount = analyzedSubunits.filter(s => s.status === "inalterado").length;
                const hasRevogado = deletedSubunits.length > 0;

                return {
                  article: art,
                  artLabel,
                  isEntireArticleNew,
                  subunits: analyzedSubunits,
                  deletedSubunits,
                  acrescidosCount,
                  alteradosCount,
                  inalteradosCount,
                  hasAcrescido: isEntireArticleNew || acrescidosCount > 0 || analyzedSubunits.some(s => s.type === "artigo_inserido"),
                  hasAlterado: !isEntireArticleNew && alteradosCount > 0,
                  hasRevogado
                };
              });

              // Articles that contain at least one Acrescido (go to Art. 1º)
              const articlesWithAcrescidos = analyzedArticles.filter(a => a.hasAcrescido);
              // Articles that contain at least one Alterado (go to Art. 2º)
              const articlesWithAlterados = analyzedArticles.filter(a => a.hasAlterado);

              // Extract altered labels for Art. 2º preamble
              const labelsAlterados = articlesWithAlterados.map(a => a.artLabel);
              const formattedAlteradosLabels = formatArticleListInPortuguese(labelsAlterados);

              // Pre-calculate ementa default if not set
              const defaultEmenta = minutaModel === "nova" 
                ? (ementaArticlesFinal.length > 0 ? (ementaArticlesFinal[0].finalText || "") : (selectedTomada.objeto || "Dispõe sobre os procedimentos e diretrizes regulatórias e dá outras providências."))
                : `Altera a ${minutaResolucoesAlteradas}, e dá outras providências.`;
                
              const defaultConsiderandosFallback = considerandosArticlesFinal.length > 0 ? (considerandosArticlesFinal[0].finalText || "") : "";

              const effectiveEmenta = minutaEmenta.trim() ? minutaEmenta : defaultEmenta;
              const effectiveConsiderandos = minutaConsiderandos.trim() ? minutaConsiderandos : (minutaModel === 'nova' ? defaultConsiderandosFallback : "");
              const consultNumber = selectedTomada.numero || "001/2026";
              const meiodePart = selectedTomada.meioParticipacao || "Consulta Pública";

              // 9. Format Article Block for Art. 1º (Acréscimos)
              const buildAcrescidoArticleText = (ana: AnalyzedArticle): string => {
                if (ana.isEntireArticleNew) {
                  return formatQuotedDevice(ana.article.finalText || "");
                }

                // Subunits added to an existing article
                const insertedArticles = ana.subunits.filter(s => s.type === "artigo_inserido");
                const addedSubunits = ana.subunits.filter(s => s.status === "acrescido" && s.type !== "artigo_inserido");

                if (insertedArticles.length === 0 && addedSubunits.length === 0) return "";

                const blocks: string[] = [];

                // A. Independent inserted full articles (e.g. Art. 1Aº, Art. 1º-A)
                for (const ins of insertedArticles) {
                  blocks.push(formatQuotedDevice(ins.text));
                }

                // B. Added paragraphs/incisos to the base article
                if (addedSubunits.length > 0) {
                  let baseBlock = `${ana.artLabel}. ..............................................................................................\n`;
                  baseBlock += `............................................................................................................\n`;
                  baseBlock += addedSubunits.map(u => u.text).join("\n\n");
                  blocks.push(formatQuotedDevice(baseBlock));
                }

                return blocks.join("\n\n");
              };

              // 10. Format Article Block for Art. 2º (Novas Redações)
              const buildAlteradoArticleText = (ana: AnalyzedArticle): string => {
                if (ana.isEntireArticleNew) return "";

                const alteredUnits = ana.subunits.filter(s => s.status === "alterado" && s.type !== "artigo_inserido");
                if (alteredUnits.length === 0) return "";

                const caputAltered = alteredUnits.find(s => s.type === "caput");
                const otherAltered = alteredUnits.filter(s => s.type !== "caput");

                let block = "";
                if (caputAltered) {
                  block += caputAltered.text;
                  if (otherAltered.length > 0) {
                    block += "\n\n" + otherAltered.map(u => u.text).join("\n\n");
                  }
                  if (ana.inalteradosCount > 0) {
                    block += "\n.................................................................................................";
                  }
                } else {
                  // Caput unchanged, specific incisos or parágrafos changed
                  block += `${ana.artLabel}. ..............................................................................................\n`;
                  block += `............................................................................................................\n`;
                  block += otherAltered.map(u => u.text).join("\n\n");
                  if (ana.inalteradosCount > 0) {
                    block += "\n.................................................................................................";
                  }
                }

                return formatQuotedDevice(block);
              };

              // 10.5. Format Article Block for Art. 3º (Revogados)
              const articlesWithRevogados = analyzedArticles.filter(a => a.hasRevogado);
              const buildRevogadosText = (articles: AnalyzedArticle[], base: string): string => {
                const items: string[] = [];
                for (const ana of articles) {
                  const art = ana.artLabel.toLowerCase();
                  const isFullArticle = ana.deletedSubunits.some(s => s.type === "caput") && ana.subunits.length === 0; 
                  
                  if (isFullArticle) {
                     items.push(`o ${art}`);
                  } else {
                     const labels = ana.deletedSubunits.map(s => s.label.toLowerCase()); 
                     const formattedLabels = labels.map(l => {
                       if (l.startsWith("alínea") || l.startsWith("alinea")) return `a ${l}`;
                       if (l.startsWith("§") || l.startsWith("parágrafo") || l.startsWith("paragrafo")) return `o ${l}`;
                       if (l.startsWith("inciso")) return `o ${l}`;
                       return `o ${l}`;
                     });

                     let labelStr = "";
                     if (formattedLabels.length === 1) {
                       labelStr = formattedLabels[0];
                     } else if (formattedLabels.length === 2) {
                       labelStr = `${formattedLabels[0]} e ${formattedLabels[1]}`;
                     } else {
                       const last = formattedLabels.pop();
                       labelStr = `${formattedLabels.join(", ")} e ${last}`;
                     }
                     
                     items.push(`${labelStr}, do ${art}`);
                  }
                }

                if (items.length === 0) return "";
                
                let combined = "";
                let isPlural = false;
                
                if (items.length === 1) {
                  combined = items[0];
                  if (combined.includes(" e ")) isPlural = true;
                } else if (items.length === 2) {
                  combined = `${items[0]} e ${items[1]}`;
                  isPlural = true;
                } else {
                  const last = items.pop();
                  combined = `${items.join(", ")} e ${last}`;
                  isPlural = true;
                }

                if (isPlural) {
                  return `Ficam revogados ${combined}, da ${base}.`;
                }
                return `Fica revogado ${combined}, da ${base}.`;
              };

              // 10.8. Render normative block with centered bold chapters and bold Art. prefixes
              const renderNormativeBlock = (text: string, isIndented = false) => {
                if (!text || !text.trim()) return null;
                const lines = text.split("\n");
                
                return (
                  <div className="space-y-2 text-justify">
                    {lines.map((line, idx) => {
                      const trimmed = line.trim();
                      if (!trimmed) {
                        return <div key={idx} className="h-2" />;
                      }

                      if (isChapterOrSectionHeader(trimmed) || isChapterSubtitle(trimmed)) {
                        return (
                          <div 
                            key={idx} 
                            className="text-center font-bold text-slate-950 text-sm sm:text-base my-4 tracking-wide uppercase font-sans print:my-2"
                          >
                            {trimmed}
                          </div>
                        )
                      }

                      const parsed = parseNormativePrefix(trimmed);
                      if (parsed) {
                        return (
                          <p key={idx} className={cn("leading-relaxed", isIndented ? "pl-2" : "indent-8")}>
                            <strong className="font-bold text-slate-950">{parsed.prefix}</strong>
                            <span>{parsed.rest}</span>
                          </p>
                        )
                      }

                      return (
                        <p key={idx} className={cn("leading-relaxed", isIndented ? "pl-2" : "indent-8")}>
                          {trimmed}
                        </p>
                      )
                    })}
                  </div>
                );
              };

              // 11. Build plain text for copy/export
              const generatePlainTextMinuta = () => {
                let text = `${(minutaTipoAto || "RESOLUÇÃO").toUpperCase()} Nº ${minutaNumero}, DE ${minutaData}.\n\n`;
                text += `${effectiveEmenta}\n\n`;
                text += `O DIRETOR-PRESIDENTE DA AGÊNCIA REGULADORA DE ÁGUAS, ENERGIA E SANEAMENTO BÁSICO DO DISTRITO FEDERAL – Adasa, Ad Referendum da Diretoria Colegiada, no uso das atribuições que lhe confere o art. 7º, inciso III, do Regimento Interno desta Agência, aprovado pela Resolução nº 16, de 17 de setembro de 2014, tendo em vista o que dispõe o art. 23, inciso II e VII, da Lei n.º 4.285, 26 de dezembro de 2008, o constante no processo SEI nº ${minutaProcessoSEI}, as contribuições da ${meiodePart} nº ${consultNumber}, e\n\n`;
                
                if (effectiveConsiderandos.trim()) {
                  const considerandosList = effectiveConsiderandos.split("\n").filter(c => c.trim());
                  considerandosList.forEach(c => {
                    const cleanC = c.trim().replace(/;$/, "");
                    text += `${cleanC};\n\n`;
                  });
                }
                
                text += `RESOLVE:\n\n`;

                if (minutaModel === "nova") {
                  if (textArticlesWithFinalText.length === 0 && tableArticlesWithFinalText.length === 0) {
                    text += `[Nenhum dispositivo com texto final cadastrado. Salve a revisão e texto final dos dispositivos na aba de Análise Técnica.]\n\n`;
                  } else {
                    textArticlesWithFinalText.forEach((art) => {
                      const body = (art.finalText && art.finalText.trim()) || "";
                      text += `${body.trim()}\n\n`;
                    });
                  }
                } else {
                  // Alteração de Norma Existente
                  if (articlesWithFinalText.length === 0) {
                    text += `[Nenhum dispositivo com texto final cadastrado. Apenas artigos com texto final salvo na aba 'Análise das Contribuições' são incluídos na minuta.]\n\n`;
                  } else {
                    let artigoAtoIndex = 1;
                    // 1. Ementa Alterada
                    if (ementaArticlesFinal.length > 0) {
                      text += `Art. ${artigoAtoIndex}º. A Ementa da ${minutaResolucoesAlteradas} passa a vigorar com a seguinte redação:\n\n`;
                      text += `${ementaArticlesFinal[0].finalText || ""}\n\n`;
                      artigoAtoIndex++;
                    }

                    // 2. Considerandos Alterados
                    if (considerandosArticlesFinal.length > 0) {
                      text += `Art. ${artigoAtoIndex}º. Os Considerandos da ${minutaResolucoesAlteradas} passam a vigorar com as seguintes redações:\n\n`;
                      text += `${considerandosArticlesFinal[0].finalText || ""}\n\n`;
                      artigoAtoIndex++;
                    }
                    // 3. Dispositivos Acrescidos (Novos Artigos / Novos Parágrafos / Novos Incisos)
                    if (articlesWithAcrescidos.length > 0) {
                      text += `Art. ${artigoAtoIndex}º. A ${minutaResolucoesAlteradas}, passa a vigorar acrescida dos seguintes artigos:\n\n`;
                      artigoAtoIndex++;

                      articlesWithAcrescidos.forEach((ana) => {
                        const block = buildAcrescidoArticleText(ana);
                        if (block) text += `${block}\n\n`;
                      });
                    }

                    // 4. Dispositivos com Nova Redação
                    if (articlesWithAlterados.length > 0) {
                      const isSingular = articlesWithAlterados.length === 1 && !formattedAlteradosLabels.startsWith("Cláusula") && !formattedAlteradosLabels.startsWith("Tabela");
                      if (isSingular) {
                        text += `Art. ${artigoAtoIndex}º. O art. ${formattedAlteradosLabels}, da ${minutaResolucoesAlteradas}, passa a vigorar com a seguinte redação:\n\n`;
                      } else {
                        text += `Art. ${artigoAtoIndex}º. Os artigos ${formattedAlteradosLabels}, da ${minutaResolucoesAlteradas}, passam a vigorar com as seguintes redações:\n\n`;
                      }
                      artigoAtoIndex++;

                      articlesWithAlterados.forEach((ana) => {
                        const block = buildAlteradoArticleText(ana);
                        if (block) text += `${block}\n\n`;
                      });
                    }

                    // 5. Dispositivos Revogados
                    if (articlesWithRevogados.length > 0) {
                      const block = buildRevogadosText(articlesWithRevogados, minutaResolucoesAlteradas);
                      if (block) {
                        text += `Art. ${artigoAtoIndex}º. ${block}\n\n`;
                        artigoAtoIndex++;
                      }
                    }

                    // 6. Tabelas Alteradas do Anexo da Norma Existente
                    if (tableArticlesWithFinalText.length > 0) {
                      if (tableArticlesWithFinalText.length === 1) {
                        text += `Art. ${artigoAtoIndex}º. A Tabela ${tableInfos[0].identifier}, do Anexo da ${minutaResolucoesAlteradas}, passa a vigorar com a redação dada pelo Anexo desta Resolução.\n\n`;
                      } else {
                        const tableListStr = formatTableListInPortuguese(tableInfos.map(t => t.identifier));
                        text += `Art. ${artigoAtoIndex}º. As Tabelas ${tableListStr}, do Anexo da ${minutaResolucoesAlteradas}, passam a vigorar com a redação dada pelo Anexo desta Resolução.\n\n`;
                      }
                      artigoAtoIndex++;
                    }

                    // Skip the old table check since we injected it above
                    if (false) {
                      if (tableArticlesWithFinalText.length === 1) {
                        text += `Art. ${artigoAtoIndex}º. A Tabela ${tableInfos[0].identifier}, do Anexo da ${minutaResolucoesAlteradas}, passa a vigorar com a redação dada pelo Anexo desta Resolução.\n\n`;
                      } else {
                        const tableListStr = formatTableListInPortuguese(tableInfos.map(t => t.identifier));
                        text += `Art. ${artigoAtoIndex}º. As Tabelas ${tableListStr}, do Anexo da ${minutaResolucoesAlteradas}, passam a vigorar com a redação dada pelo Anexo desta Resolução.\n\n`;
                      }
                      artigoAtoIndex++;
                    }

                    // 4. Disposição de Vigência
                    text += `Art. ${artigoAtoIndex}º. ${minutaVigencia.trim()}\n\n`;
                  }
                }

                text += `\n${minutaAssinante}\n`;
                text += `Agência Reguladora de Águas, Energia e Saneamento Básico do Distrito Federal - Adasa\n`;

                // 12. Seção de Anexo(s) com Tabelas Aprovadas
                if (tableArticlesWithFinalText.length > 0) {
                  text += `\n\n========================================================\n`;
                  text += `ANEXO\n`;
                  text += `========================================================\n\n`;
                  tableInfos.forEach((tbl) => {
                    text += `${tbl.title}\n\n`;
                    text += `${formatTableForPlainText(tbl.parsedTable)}\n\n`;
                  });
                }

                return text;
              };

              const handleCopyMinuta = () => {
                const text = generatePlainTextMinuta();
                navigator.clipboard.writeText(text);
                setMinutaCopied(true);
                showToast("Copiado com Sucesso", "A minuta da norma foi copiada para a área de transferência.", "success");
                setTimeout(() => setMinutaCopied(false), 2500);
              };

              const handlePrintMinuta = () => {
                const printContent = document.getElementById("minuta-resolucao-print")?.innerHTML;
                if (!printContent) return;

                const printWindow = window.open('', '_blank');
                if (!printWindow) {
                  showToast("Erro", "O bloqueador de pop-ups impediu a impressão.", "error");
                  return;
                }

                printWindow.document.write(`
                  <!DOCTYPE html>
                  <html>
                  <head>
                    <title>Minuta de Norma - Adasa</title>
                    <script src="https://cdn.tailwindcss.com"></script>
                    <style>
                      @media print {
                        body { margin: 0; padding: 15mm; }
                        .print\\:hidden { display: none !important; }
                        .print\\:bg-transparent { background-color: transparent !important; }
                        .print\\:border-none { border: none !important; }
                        .print\\:p-0 { padding: 0 !important; }
                        .print\\:m-0 { margin: 0 !important; }
                        .print\\:shadow-none { box-shadow: none !important; }
                      }
                    </style>
                  </head>
                  <body class="bg-white text-black font-serif">
                    <div class="max-w-4xl mx-auto leading-relaxed">
                      ${printContent}
                    </div>
                    <script>
                      setTimeout(() => {
                        window.print();
                      }, 800);
                    </script>
                  </body>
                  </html>
                `);
                printWindow.document.close();
              };

              const handleExportMinutaWord = async () => {
                try {
                  setIsExportingWord(true);
                  const revogadosBlockText = articlesWithRevogados.length > 0 
                    ? buildRevogadosText(articlesWithRevogados, minutaResolucoesAlteradas)
                    : "";

                  const acrescidosData = articlesWithAcrescidos.map(ana => ({
                    artLabel: ana.artLabel,
                    isEntireArticleNew: ana.isEntireArticleNew,
                    blockText: buildAcrescidoArticleText(ana)
                  }));

                  const alteradosData = articlesWithAlterados.map(ana => ({
                    artLabel: ana.artLabel,
                    blockText: buildAlteradoArticleText(ana)
                  }));

                  const blob = await generateMinutaDocxBlob({
                    tipoAto: minutaTipoAto || "Resolução",
                    numero: minutaNumero || "001",
                    data: minutaData || "2026",
                    ementa: effectiveEmenta,
                    processoSEI: minutaProcessoSEI,
                    meioParticipacao: meiodePart,
                    consultNumber: consultNumber,
                    considerandos: effectiveConsiderandos,
                    model: minutaModel,
                    resolucoesAlteradas: minutaResolucoesAlteradas,
                    vigencia: minutaVigencia,
                    assinante: minutaAssinante,
                    textArticlesWithFinalText: textArticlesWithFinalText,
                    articlesWithAcrescidos: acrescidosData,
                    articlesWithAlterados: alteradosData,
                    formattedAlteradosLabels: formattedAlteradosLabels,
                    revogadosBlockText: revogadosBlockText,
                    tableArticlesCount: tableArticlesWithFinalText.length,
                    tableInfos: tableInfos,
                    customTemplateBuffer: customTemplateFile?.buffer,
                  });

                  const url = URL.createObjectURL(blob);
                  const a = document.createElement("a");
                  a.href = url;
                  a.download = `Minuta_${(minutaTipoAto || "Resolucao").replace(/[^a-zA-Z0-9_-]/g, "_")}_${minutaNumero}_${(selectedTomada.numero || "participacao").replace(/[^a-zA-Z0-9_-]/g, "_")}.docx`;
                  document.body.appendChild(a);
                  a.click();
                  document.body.removeChild(a);
                  URL.revokeObjectURL(url);
                  showToast("Download Concluído", `Minuta exportada em formato Word (.docx)${customTemplateFile ? " utilizando seu modelo customizado" : ""}.`, "success");
                } catch (err) {
                  console.error("Erro ao gerar arquivo Word (.docx):", err);
                  showToast("Erro na Exportação", "Não foi possível gerar o arquivo Word da minuta.", "error");
                } finally {
                  setIsExportingWord(false);
                }
              };

              const handleCustomTemplateUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
                const file = e.target.files?.[0];
                if (!file) return;

                if (!file.name.endsWith(".docx") && !file.name.endsWith(".dotx")) {
                  showToast("Formato Inválido", "Por favor selecione um arquivo do Word (.docx ou .dotx).", "error");
                  return;
                }

                const reader = new FileReader();
                reader.onload = () => {
                  try {
                    const arrayBuffer = reader.result as ArrayBuffer;
                    setCustomTemplateFile({
                      name: file.name,
                      buffer: arrayBuffer,
                    });

                    // Save to local storage for persistence across reloads (if smaller than 3MB)
                    if (arrayBuffer.byteLength < 3 * 1024 * 1024) {
                      let binary = "";
                      const bytes = new Uint8Array(arrayBuffer);
                      const len = bytes.byteLength;
                      for (let i = 0; i < len; i++) {
                        binary += String.fromCharCode(bytes[i]);
                      }
                      const base64 = window.btoa(binary);
                      localStorage.setItem("minuta_custom_template_name", file.name);
                      localStorage.setItem("minuta_custom_template_base64", base64);
                    }

                    showToast("Modelo Carregado", `O modelo "${file.name}" foi importado com sucesso e será usado na exportação Word.`, "success");
                  } catch (err) {
                    console.error("Erro ao ler modelo Word:", err);
                    showToast("Erro", "Não foi possível processar o arquivo modelo do Word.", "error");
                  }
                };
                reader.readAsArrayBuffer(file);
                e.target.value = "";
              };

              const handleRemoveCustomTemplate = () => {
                setCustomTemplateFile(null);
                try {
                  localStorage.removeItem("minuta_custom_template_name");
                  localStorage.removeItem("minuta_custom_template_base64");
                } catch (e) {
                  // ignore
                }
                showToast("Modelo Restaurado", "O gerador voltou a utilizar o layout normativo padrão da ADASA.", "info");
              };

              // Toggle subunit status
              const toggleSubunitStatus = (overrideKey: string, currentStatus: SubunitStatus) => {
                const nextStatus: SubunitStatus = currentStatus === "acrescido" ? "alterado" : currentStatus === "alterado" ? "inalterado" : "acrescido";
                setMinutaSubunitOverrides(prev => ({
                  ...prev,
                  [overrideKey]: nextStatus
                }));
                showToast("Classificação Atualizada", `Dispositivo reclassificado para "${nextStatus === 'acrescido' ? 'Acrescido' : nextStatus === 'alterado' ? 'Nova Redação' : 'Inalterado'}".`, "info");
              };

              return (
                <div className="space-y-6">
                  {/* Controls & Configuration Bar */}
                  <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-5">
                    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-100 pb-4">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-black uppercase tracking-wider text-indigo-600">GERADOR DE MINUTA REGULATÓRIA</span>
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200">
                            Filtro Estrito: Apenas com Texto Final
                          </span>
                        </div>
                        <h4 className="text-lg font-black text-slate-800 tracking-tight flex items-center gap-2 mt-0.5">
                          <ScrollText size={22} className="text-indigo-600" />
                          Proposição do Texto Final da Norma
                        </h4>
                        <p className="text-xs text-slate-500 mt-1">
                          {minutaModel === "alteracao" 
                            ? "Analisa minuciosamente o caput, parágrafos, incisos e alíneas de cada artigo com texto final salvo, separando automaticamente os acréscimos, as alterações de redação e as revogações."
                            : "Gera a minuta integral da nova norma regulatória consolidando apenas os dispositivos com texto final cadastrado."}
                        </p>
                      </div>

                      {/* Action Buttons */}
                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <button
                          onClick={handleCopyMinuta}
                          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition-all shadow-sm active:scale-95"
                          title="Copiar texto integral para o SEI / Word"
                        >
                          {minutaCopied ? <CheckCheck size={16} className="text-emerald-600" /> : <Copy size={16} />}
                          <span>{minutaCopied ? "Copiado!" : "Copiar Texto"}</span>
                        </button>
                        <button
                          onClick={handleExportMinutaWord}
                          disabled={isExportingWord}
                          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-700 text-xs font-bold transition-all border border-blue-200 shadow-sm active:scale-95 disabled:opacity-50"
                          title="Baixar minuta em formato Microsoft Word (.docx)"
                        >
                          <FileText size={16} className="text-blue-600" />
                          <span>{isExportingWord ? "Gerando Word..." : "Baixar Word (.docx)"}</span>
                        </button>
                        <button
                          onClick={handlePrintMinuta}
                          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-adasa-mid hover:bg-adasa-hover text-white text-xs font-bold transition-all shadow-md shadow-adasa-dark/20 active:scale-95"
                          title="Imprimir ou Salvar em PDF"
                        >
                          <Printer size={16} />
                          <span>Imprimir / PDF</span>
                        </button>
                      </div>
                    </div>

                    {/* Stats & Structure Summary in Alteration Mode */}
                    {minutaModel === "alteracao" && (
                      <div className="space-y-3">
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 bg-slate-50/80 p-3.5 rounded-2xl border border-slate-200/80">
                          <div className="flex items-center gap-3 bg-white p-3 rounded-xl border border-slate-200 shadow-xs">
                            <div className="w-9 h-9 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center font-black text-sm">
                              {articlesWithAcrescidos.length}
                            </div>
                            <div>
                              <div className="text-[11px] font-bold text-slate-800">Artigos com Acréscimos</div>
                              <div className="text-[10px] text-slate-500">Integrarão o Art. 1º da Minuta</div>
                            </div>
                          </div>

                          <div className="flex items-center gap-3 bg-white p-3 rounded-xl border border-slate-200 shadow-xs">
                            <div className="w-9 h-9 rounded-lg bg-blue-100 text-blue-700 flex items-center justify-center font-black text-sm">
                              {articlesWithAlterados.length}
                            </div>
                            <div>
                              <div className="text-[11px] font-bold text-slate-800">Artigos com Nova Redação</div>
                              <div className="text-[10px] text-slate-500">
                                {articlesWithAlterados.length > 0 ? `Art. 2º: ${formattedAlteradosLabels}` : "Nenhum alterado"}
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-3 bg-white p-3 rounded-xl border border-slate-200 shadow-xs">
                            <div className="w-9 h-9 rounded-lg bg-rose-100 text-rose-700 flex items-center justify-center font-black text-sm">
                              {articlesWithRevogados.length}
                            </div>
                            <div>
                              <div className="text-[11px] font-bold text-slate-800">Artigos com Revogações</div>
                              <div className="text-[10px] text-slate-500">
                                {articlesWithRevogados.length > 0 ? "Integrarão o Art. 3º" : "Nenhuma exclusão"}
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-3 bg-white p-3 rounded-xl border border-slate-200 shadow-xs">
                            <div className="w-9 h-9 rounded-lg bg-purple-100 text-purple-700 flex items-center justify-center font-black text-sm">
                              {tableArticlesWithFinalText.length}
                            </div>
                            <div>
                              <div className="text-[11px] font-bold text-slate-800">Tabelas no Anexo</div>
                              <div className="text-[10px] text-slate-500">
                                {tableArticlesWithFinalText.length > 0 ? `${formatTableListInPortuguese(tableInfos.map(t => t.identifier))}` : "Nenhuma tabela"}
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-3 bg-white p-3 rounded-xl border border-slate-200 shadow-xs">
                            <div className="w-9 h-9 rounded-lg bg-indigo-100 text-indigo-700 flex items-center justify-center font-black text-sm">
                              {articlesWithFinalText.length}
                            </div>
                            <div>
                              <div className="text-[11px] font-bold text-slate-800">Dispositivos com Texto Final</div>
                              <div className="text-[10px] text-slate-500">De {currentArticles.length} no total</div>
                            </div>
                          </div>

                          <div className="flex items-center justify-between bg-white p-3 rounded-xl border border-slate-200 shadow-xs">
                            <div>
                              <div className="text-[11px] font-bold text-slate-800">Análise Granular</div>
                              <div className="text-[10px] text-slate-500">Caput, §§, incisos e alíneas</div>
                            </div>
                            <button
                              onClick={() => setShowGranularBreakdown(!showGranularBreakdown)}
                              className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold flex items-center gap-1 transition-all"
                            >
                              <span>{showGranularBreakdown ? "Ocultar" : "Detalhar"}</span>
                              {showGranularBreakdown ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                            </button>
                          </div>
                        </div>

                        {/* Granular Breakdown Accordion */}
                        {showGranularBreakdown && (
                          <div className="bg-slate-50 rounded-2xl border border-slate-200 p-4 space-y-3">
                            <div className="flex items-center justify-between">
                              <h5 className="text-xs font-black uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                                <CheckCircle2 size={15} className="text-indigo-600" />
                                Detalhamento Granular por Dispositivo (Caput, §§, Incisos e Alíneas)
                              </h5>
                              <span className="text-[11px] text-slate-500 italic">
                                Clique no status de qualquer dispositivo para reclassificar manualmente
                              </span>
                            </div>

                            {analyzedArticles.length === 0 ? (
                              <div className="p-4 bg-amber-50 rounded-xl text-xs text-amber-800 border border-amber-200 text-center">
                                Nenhum artigo possui texto final salvo ainda. Preencha o Parecer/Texto Final na aba "Análise das Contribuições".
                              </div>
                            ) : (
                              <div className="space-y-2.5 max-h-96 overflow-y-auto pr-1">
                                {analyzedArticles.map((ana) => (
                                  <div key={ana.article.id} className="bg-white rounded-xl p-3 border border-slate-200 shadow-xs space-y-2">
                                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2">
                                      <div className="flex items-center gap-2">
                                        <span className="font-black text-xs text-slate-900 bg-slate-100 px-2 py-0.5 rounded">
                                          Dispositivo #{currentArticles.findIndex(a => a.id === ana.article.id) + 1}
                                        </span>
                                        {ana.isEntireArticleNew ? (
                                          <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-100 text-emerald-800">
                                            Artigo Integralmente Novo (Acrescido)
                                          </span>
                                        ) : (
                                          <div className="flex items-center gap-1 text-[10px] text-slate-500">
                                            {ana.acrescidosCount > 0 && (
                                              <span className="font-bold text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-200">
                                                +{ana.acrescidosCount} Acréscimo(s)
                                              </span>
                                            )}
                                            {ana.alteradosCount > 0 && (
                                              <span className="font-bold text-blue-700 bg-blue-50 px-1.5 py-0.5 rounded border border-blue-200">
                                                ~{ana.alteradosCount} Nova Redação
                                              </span>
                                            )}
                                            {ana.hasRevogado && (
                                              <span className="font-bold text-rose-700 bg-rose-50 px-1.5 py-0.5 rounded border border-rose-200">
                                                -{ana.deletedSubunits?.length || 0} Revogado(s)
                                              </span>
                                            )}
                                            {ana.inalteradosCount > 0 && (
                                              <span className="text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded">
                                                ={ana.inalteradosCount} Inalterado
                                              </span>
                                            )}
                                          </div>
                                        )}
                                      </div>
                                    </div>

                                    {/* List of subunits */}
                                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                                      {ana.subunits.map((unit, uIdx) => {
                                        const overrideKey = `${ana.article.id}_${unit.id}`;
                                        return (
                                          <div 
                                            key={`${ana.article.id}_${unit.id}_${uIdx}`}
                                            className={cn(
                                              "p-2 rounded-lg border text-xs flex flex-col justify-between gap-1 transition-all",
                                              unit.status === "acrescido" && "bg-emerald-50/50 border-emerald-200",
                                              unit.status === "alterado" && "bg-blue-50/50 border-blue-200",
                                              unit.status === "inalterado" && "bg-slate-50 border-slate-200 text-slate-500"
                                            )}
                                          >
                                            <div className="flex items-center justify-between gap-1">
                                              <div className="flex items-center gap-1.5 overflow-hidden">
                                                <span className="font-bold text-[11px] text-slate-800 shrink-0">{unit.label}</span>
                                                {unit.type === "artigo_inserido" && (
                                                  <span className="text-[9px] font-black uppercase tracking-wider px-1 py-0.2 bg-emerald-100 text-emerald-800 rounded border border-emerald-300">
                                                    Novo Artigo
                                                  </span>
                                                )}
                                              </div>
                                              <button
                                                onClick={() => toggleSubunitStatus(overrideKey, unit.status)}
                                                className={cn(
                                                  "px-1.5 py-0.5 rounded text-[10px] font-bold cursor-pointer transition-all active:scale-95 shrink-0",
                                                  unit.status === "acrescido" && "bg-emerald-100 text-emerald-800 hover:bg-emerald-200",
                                                  unit.status === "alterado" && "bg-blue-100 text-blue-800 hover:bg-blue-200",
                                                  unit.status === "inalterado" && "bg-slate-200 text-slate-700 hover:bg-slate-300"
                                                )}
                                                title="Clique para alternar classificação"
                                              >
                                                {unit.status === "acrescido" ? "+ Acrescido" : unit.status === "alterado" ? "~ Nova Redação" : "= Inalterado"}
                                              </button>
                                            </div>
                                            <p className="text-[11px] line-clamp-2 italic text-slate-600">
                                              "{unit.text}"
                                            </p>
                                          </div>
                                        )
                                      })}
                                      {ana.deletedSubunits?.map((delUnit, dIdx) => (
                                          <div
                                            key={`${ana.article.id}_del_${delUnit.id}_${dIdx}`}
                                            className="p-2 rounded-lg border text-xs flex flex-col justify-between gap-1 transition-all bg-rose-50/50 border-rose-200"
                                          >
                                            <div className="flex items-center justify-between gap-1">
                                              <div className="flex items-center gap-1.5 overflow-hidden">
                                                <span className="font-bold text-[11px] text-slate-800 shrink-0">{delUnit.label}</span>
                                              </div>
                                              <span className="px-1.5 py-0.5 rounded text-[10px] font-bold shrink-0 bg-rose-100 text-rose-800">
                                                - Revogado
                                              </span>
                                            </div>
                                            <p className="text-[11px] line-clamp-2 italic text-slate-600 line-through">
                                              "{delUnit.text}"
                                            </p>
                                          </div>
                                      ))}
                                    </div>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    )}

                    {/* Metadata Form */}
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 pt-1">
                      {/* Model Selector */}
                      <div className="lg:col-span-2">
                        <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1.5">
                          Modelo Normativo
                        </label>
                        <div className="flex bg-slate-100 p-1 rounded-xl">
                          <div className="w-full py-2 px-3 rounded-lg text-xs font-black bg-white text-indigo-700 shadow-sm border border-slate-200 flex items-center justify-center gap-2">
                            <span>{minutaModel === "nova" ? "Nova Norma (Integral)" : "Alteração de Norma Existente (Resolução / Portaria)"}</span>
                          </div>
                        </div>
                      </div>

                      {/* Tipo de Ato / Norma */}
                      <div>
                        <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1.5">
                          Tipo de Ato Normativo
                        </label>
                        <input
                          type="text"
                          value={minutaTipoAto}
                          onChange={(e) => setMinutaTipoAto(e.target.value)}
                          placeholder="Ex: RESOLUÇÃO, PORTARIA, NORMA"
                          className="w-full bg-slate-50 border border-slate-200 text-slate-700 text-xs font-bold rounded-xl px-3.5 py-2 outline-none focus:bg-white focus:border-indigo-500 transition-all uppercase"
                        />
                      </div>

                      {/* Nº da Norma */}
                      <div>
                        <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1.5">
                          Nº da Norma
                        </label>
                        <input
                          type="text"
                          value={minutaNumero}
                          onChange={(e) => setMinutaNumero(e.target.value)}
                          placeholder="Ex: 65 ou 03"
                          className="w-full bg-slate-50 border border-slate-200 text-slate-700 text-xs font-bold rounded-xl px-3.5 py-2 outline-none focus:bg-white focus:border-indigo-500 transition-all"
                        />
                      </div>

                      {/* Data da Norma */}
                      <div>
                        <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1.5">
                          Data por Extenso
                        </label>
                        <input
                          type="text"
                          value={minutaData}
                          onChange={(e) => setMinutaData(e.target.value)}
                          placeholder="Ex: 05 DE NOVEMBRO DE 2025"
                          className="w-full bg-slate-50 border border-slate-200 text-slate-700 text-xs font-bold rounded-xl px-3.5 py-2 outline-none focus:bg-white focus:border-indigo-500 transition-all"
                        />
                      </div>

                      {/* Processo SEI */}
                      <div>
                        <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1.5">
                          Processo SEI-GDF
                        </label>
                        <input
                          type="text"
                          value={minutaProcessoSEI}
                          onChange={(e) => setMinutaProcessoSEI(e.target.value)}
                          placeholder="00197-00000724/2025-51"
                          className="w-full bg-slate-50 border border-slate-200 text-slate-700 text-xs font-bold rounded-xl px-3.5 py-2 outline-none focus:bg-white focus:border-indigo-500 transition-all"
                        />
                      </div>

                      {/* Normas Alteradas (apenas para modelo de alteração) */}
                      {minutaModel === "alteracao" && (
                        <div className="lg:col-span-2">
                          <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1.5">
                            Norma Originária Alterada (Identificação Completa)
                          </label>
                          <input
                            type="text"
                            value={minutaResolucoesAlteradas}
                            onChange={(e) => setMinutaResolucoesAlteradas(e.target.value)}
                            placeholder="Ex: Resolução nº 03, de 13 de abril de 2012"
                            className="w-full bg-slate-50 border border-slate-200 text-slate-700 text-xs font-bold rounded-xl px-3.5 py-2 outline-none focus:bg-white focus:border-indigo-500 transition-all"
                          />
                        </div>
                      )}

                      {/* Assinante / Cargo */}
                      <div className={minutaModel === "alteracao" ? "" : "lg:col-span-2"}>
                        <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1.5">
                          Autoridade Signatária
                        </label>
                        <input
                          type="text"
                          value={minutaAssinante}
                          onChange={(e) => setMinutaAssinante(e.target.value)}
                          placeholder="Ex: RAIMUNDO RIBEIRO"
                          className="w-full bg-slate-50 border border-slate-200 text-slate-700 text-xs font-bold rounded-xl px-3.5 py-2 outline-none focus:bg-white focus:border-indigo-500 transition-all"
                        />
                      </div>

                      {/* Ementa customizável */}
                      <div className="md:col-span-2 lg:col-span-4">
                        <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1.5">
                          Ementa (Resumo do Ato Normativo)
                        </label>
                        <textarea
                          rows={2}
                          value={minutaEmenta}
                          onChange={(e) => setMinutaEmenta(e.target.value)}
                          placeholder={defaultEmenta}
                          className="w-full bg-slate-50 border border-slate-200 text-slate-700 text-xs font-medium rounded-xl p-3 outline-none focus:bg-white focus:border-indigo-500 transition-all"
                        />
                      </div>

                      {/* Considerandos */}
                      <div className="md:col-span-2 lg:col-span-4">
                        <div className="flex items-center justify-between mb-1.5">
                          <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest">
                            Considerandos (Motivação e Base Legal - 1 por linha)
                          </label>
                        </div>
                        <textarea
                          rows={3}
                          value={minutaConsiderandos}
                          onChange={(e) => setMinutaConsiderandos(e.target.value)}
                          placeholder={minutaModel === 'nova' ? defaultConsiderandosFallback : "Insira os considerandos (1 por linha)..."}
                          className="w-full bg-slate-50 border border-slate-200 text-slate-700 text-xs font-mono rounded-xl p-3 outline-none focus:bg-white focus:border-indigo-500 transition-all leading-relaxed"
                        />
                      </div>

                      {/* Disposição de Vigência */}
                      {minutaModel === "alteracao" && (
                        <div className="md:col-span-2 lg:col-span-4">
                          <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1.5">
                            Disposição de Vigência e Aplicação (Artigo Final)
                          </label>
                          <input
                            type="text"
                            value={minutaVigencia}
                            onChange={(e) => setMinutaVigencia(e.target.value)}
                            placeholder="Esta Resolução entra em vigor na data de sua publicação..."
                            className="w-full bg-slate-50 border border-slate-200 text-slate-700 text-xs font-medium rounded-xl px-3.5 py-2.5 outline-none focus:bg-white focus:border-indigo-500 transition-all"
                          />
                        </div>
                      )}

                      {/* Seletor de Modelo de Documento Word (.docx / .dotx) */}
                      <div className="md:col-span-2 lg:col-span-4 pt-2 border-t border-slate-100">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-gradient-to-r from-blue-50/70 via-slate-50 to-indigo-50/50 p-3.5 rounded-2xl border border-blue-100">
                          <div className="flex items-start sm:items-center gap-3">
                            <div className={cn(
                              "w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border shadow-xs transition-colors",
                              customTemplateFile ? "bg-emerald-100 text-emerald-700 border-emerald-300" : "bg-blue-100 text-blue-700 border-blue-200"
                            )}>
                              {customTemplateFile ? <FileCheck size={20} /> : <FileText size={20} />}
                            </div>
                            <div>
                              <div className="flex items-center gap-2">
                                <span className="text-xs font-bold text-slate-800">
                                  {customTemplateFile ? "Modelo Word Customizado Carregado" : "Modelo Word: Layout Normativo ADASA Padrão"}
                                </span>
                                {customTemplateFile ? (
                                  <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-emerald-100 text-emerald-800 border border-emerald-200">
                                    Ativo
                                  </span>
                                ) : (
                                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-200 text-slate-700">
                                    Nativo
                                  </span>
                                )}
                              </div>
                              <p className="text-[11px] text-slate-500 mt-0.5">
                                {customTemplateFile
                                  ? `Arquivo: "${customTemplateFile.name}". A minuta será gerada aplicando os estilos e numerações deste arquivo.`
                                  : "Gera o arquivo .docx com formatação oficial da ADASA (títulos, ementa, artigos e tabelas no anexo)."}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-2 shrink-0 self-end sm:self-auto">
                            <button
                              onClick={() => setShowTemplateHelp(!showTemplateHelp)}
                              className="px-2.5 py-1.5 rounded-xl text-[11px] font-bold text-slate-600 hover:text-slate-900 hover:bg-slate-200/70 border border-slate-200 flex items-center gap-1 transition-all"
                              title="Como funciona o modelo do Word?"
                            >
                              <Info size={14} className="text-blue-600" />
                              <span>Como Usar</span>
                            </button>

                            {customTemplateFile && (
                              <button
                                onClick={handleRemoveCustomTemplate}
                                className="px-2.5 py-1.5 rounded-xl text-[11px] font-bold text-rose-700 hover:bg-rose-100/80 bg-rose-50 border border-rose-200 flex items-center gap-1 transition-all"
                                title="Voltar ao modelo padrão da ADASA"
                              >
                                <RotateCcw size={13} />
                                <span>Restaurar Padrão</span>
                              </button>
                            )}

                            <label className="px-3.5 py-1.5 rounded-xl text-xs font-bold text-blue-700 hover:bg-blue-200/80 bg-blue-100/80 border border-blue-300 flex items-center gap-1.5 cursor-pointer transition-all active:scale-95 shadow-xs">
                              <Upload size={14} />
                              <span>{customTemplateFile ? "Substituir Modelo (.docx)" : "Importar Meu Modelo (.docx)"}</span>
                              <input
                                type="file"
                                accept=".docx,.dotx"
                                onChange={handleCustomTemplateUpload}
                                className="hidden"
                              />
                            </label>
                          </div>
                        </div>

                        {/* Help / Guide Box for Custom Word Template */}
                        {showTemplateHelp && (
                          <div className="mt-3 p-4 bg-white rounded-2xl border border-blue-200 shadow-sm text-xs text-slate-700 space-y-2.5">
                            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                              <div className="font-bold text-slate-900 flex items-center gap-1.5">
                                <Info size={16} className="text-indigo-600" />
                                <span>Como utilizar o seu próprio modelo do Word (.docx / .dotx):</span>
                              </div>
                              <button 
                                onClick={() => setShowTemplateHelp(false)}
                                className="text-slate-400 hover:text-slate-600 p-1"
                              >
                                <X size={14} />
                              </button>
                            </div>
                            <p className="text-slate-600">
                              O sistema preenche automaticamente o seu modelo do Word preservando seus <strong>cabeçalhos com logomarca, margens, fontes e estilos de títulos/numeração automática</strong>.
                            </p>
                            <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 space-y-1.5">
                              <div className="font-bold text-slate-800 text-[11px] uppercase tracking-wider">
                                Marcadores que você pode colocar no seu modelo (entre chaves):
                              </div>
                              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2 text-[11px] font-mono text-indigo-900">
                                <div><code className="bg-indigo-50 px-1 py-0.5 rounded border border-indigo-200">{"{numero}"}</code> - Nº da Resolução</div>
                                <div><code className="bg-indigo-50 px-1 py-0.5 rounded border border-indigo-200">{"{data}"}</code> - Data da Norma</div>
                                <div><code className="bg-indigo-50 px-1 py-0.5 rounded border border-indigo-200">{"{ementa}"}</code> - Ementa da Norma</div>
                                <div><code className="bg-indigo-50 px-1 py-0.5 rounded border border-indigo-200">{"{corpo}"}</code> ou <code className="bg-indigo-50 px-1 py-0.5 rounded border border-indigo-200">{"{artigos}"}</code> - Todos os Artigos</div>
                                <div><code className="bg-indigo-50 px-1 py-0.5 rounded border border-indigo-200">{"{preambulo}"}</code> - Preâmbulo Oficial</div>
                                <div><code className="bg-indigo-50 px-1 py-0.5 rounded border border-indigo-200">{"{considerandos}"}</code> - Considerandos</div>
                                <div><code className="bg-indigo-50 px-1 py-0.5 rounded border border-indigo-200">{"{processo_sei}"}</code> - Processo SEI</div>
                                <div><code className="bg-indigo-50 px-1 py-0.5 rounded border border-indigo-200">{"{assinante}"}</code> - Nome da Autoridade</div>
                                <div><code className="bg-indigo-50 px-1 py-0.5 rounded border border-indigo-200">{"{anexo}"}</code> - Tabelas do Anexo</div>
                              </div>
                            </div>
                            <p className="text-[11px] text-slate-500 italic">
                              * Dica: Ao carregar seu modelo, ele é salvo automaticamente na sua sessão para os próximos downloads.
                            </p>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Document Preview (A4 Paper Aesthetic) */}
                  <div className="bg-slate-200/70 p-4 sm:p-8 rounded-3xl border border-slate-300/80 shadow-inner flex justify-center">
                    <div 
                      id="minuta-resolucao-print"
                      className="bg-white text-slate-900 shadow-2xl rounded-lg p-8 sm:p-14 max-w-4xl w-full font-serif leading-relaxed border border-slate-200 print:shadow-none print:border-none print:p-0 print:m-0 print:max-w-full"
                      style={{ minHeight: '1100px' }}
                    >
                      {/* Norma Title */}
                      <div className="text-center mb-8">
                        <h2 className="font-sans text-base sm:text-lg font-black tracking-wide uppercase text-slate-900">
                          {(minutaTipoAto || "RESOLUÇÃO").toUpperCase()} Nº {minutaNumero}, DE {minutaData}.
                        </h2>
                      </div>

                      {/* Ementa (Right Aligned Column) */}
                      <div className="flex justify-end mb-8">
                        <div className="w-full sm:w-7/12 text-justify text-xs sm:text-sm italic leading-relaxed text-slate-800 bg-slate-50/50 p-4 rounded-xl border border-slate-200/60 print:bg-transparent print:border-none print:p-0">
                          {effectiveEmenta}
                        </div>
                      </div>

                      {/* Preâmbulo */}
                      <div className="text-justify text-xs sm:text-sm leading-relaxed mb-6 space-y-4">
                        <p className="indent-8">
                          <strong>O DIRETOR-PRESIDENTE DA AGÊNCIA REGULADORA DE ÁGUAS, ENERGIA E SANEAMENTO BÁSICO DO DISTRITO FEDERAL – Adasa</strong>, Ad Referendum da Diretoria Colegiada, no uso das atribuições que lhe confere o art. 7º, inciso III, do Regimento Interno desta Agência, aprovado pela Resolução nº 16, de 17 de setembro de 2014, tendo em vista o que dispõe o art. 23, inciso II e VII, da Lei n.º 4.285, 26 de dezembro de 2008, o constante no processo SEI nº {minutaProcessoSEI}, as contribuições da {meiodePart} nº {consultNumber}, e
                        </p>

                        {/* Considerandos */}
                        {effectiveConsiderandos.split("\n").filter(c => c.trim()).map((c, cIdx, arr) => {
                          const cleanC = c.trim().replace(/^considerando\s+/i, "").replace(/;$/, "");
                          return (
                            <p key={cIdx} className="indent-8">
                              <strong>Considerando</strong> {cleanC}{cIdx === arr.length - 1 ? ";" : ";"}
                            </p>
                          )
                        })}

                        <p className="font-bold pt-2">
                          RESOLVE:
                        </p>
                      </div>

                      {/* Dispositivos / Corpo da Norma */}
                      <div className="text-justify text-xs sm:text-sm leading-relaxed space-y-6 pt-2">
                        {minutaModel === "nova" ? (
                          <>
                            {(() => {
                              if (textArticlesWithFinalText.length === 0 && tableArticlesWithFinalText.length === 0) {
                                return (
                                  <div className="p-4 bg-amber-50/60 border border-amber-200 rounded-xl text-amber-800 text-xs italic text-center font-sans">
                                    Nenhum dispositivo possui texto final cadastrado ainda. Salve o parecer/texto final nos artigos na aba "Análise das Contribuições" para que constem nesta minuta.
                                  </div>
                                )
                              }
                              return textArticlesWithFinalText.map((art) => {
                                const body = (art.finalText && art.finalText.trim()) || "";
                                return (
                                  <div key={art.id} className="relative group">
                                    <div className="p-2 rounded transition-colors leading-relaxed">
                                      {renderNormativeBlock(body.trim())}
                                    </div>
                                  </div>
                                )
                              });
                            })()}
                          </>
                        ) : (
                          <>
                            {(() => {
                              if (articlesWithFinalText.length === 0) {
                                return (
                                  <div className="p-4 bg-amber-50/60 border border-amber-200 rounded-xl text-amber-800 text-xs italic text-center font-sans my-4">
                                    Nenhum dispositivo possui texto final cadastrado ainda. Salve o parecer/texto final nos artigos na aba "Análise das Contribuições" para que constem nesta minuta.
                                  </div>
                                )
                              }

                              let articleCounter = 1;
                              const artEmentaIndex = ementaArticlesFinal.length > 0 ? articleCounter++ : null;
                              const artConsiderandosIndex = considerandosArticlesFinal.length > 0 ? articleCounter++ : null;
                              const art1Index = articlesWithAcrescidos.length > 0 ? articleCounter++ : null;
                              const art2Index = articlesWithAlterados.length > 0 ? articleCounter++ : null;
                              const art3Index = articlesWithRevogados.length > 0 ? articleCounter++ : null;
                              const artTableIndex = tableArticlesWithFinalText.length > 0 ? articleCounter++ : null;
                              const artVigenciaIndex = articleCounter;

                              return (
                                <div className="space-y-6">
                                  {/* SEÇÃO 1: ARTIGO DE EMENTA */}
                                  {ementaArticlesFinal.length > 0 && (
                                    <div className="space-y-3 pt-2">
                                      <p className="indent-8">
                                        <strong>Art. {artEmentaIndex}º.</strong> A Ementa da {minutaResolucoesAlteradas} passa a vigorar com a seguinte redação:
                                      </p>
                                      <div className="space-y-4 pl-4 sm:pl-8 border-l-2 border-purple-400">
                                        <div className="p-3 rounded-lg bg-purple-50/40 border border-purple-200/60 print:bg-transparent print:border-none print:p-0">
                                          <div className="leading-relaxed not-italic text-slate-900">
                                            {renderNormativeBlock(ementaArticlesFinal[0].finalText || "", true)}
                                          </div>
                                        </div>
                                      </div>
                                    </div>
                                  )}

                                  {/* SEÇÃO 2: ARTIGO DE CONSIDERANDOS */}
                                  {considerandosArticlesFinal.length > 0 && (
                                    <div className="space-y-3 pt-2">
                                      <p className="indent-8">
                                        <strong>Art. {artConsiderandosIndex}º.</strong> Os Considerandos da {minutaResolucoesAlteradas} passam a vigorar com as seguintes redações:
                                      </p>
                                      <div className="space-y-4 pl-4 sm:pl-8 border-l-2 border-fuchsia-400">
                                        <div className="p-3 rounded-lg bg-fuchsia-50/40 border border-fuchsia-200/60 print:bg-transparent print:border-none print:p-0">
                                          <div className="leading-relaxed not-italic text-slate-900">
                                            {renderNormativeBlock(considerandosArticlesFinal[0].finalText || "", true)}
                                          </div>
                                        </div>
                                      </div>
                                    </div>
                                  )}
                                  {/* SEÇÃO 3: ARTIGO DE DISPOSITIVOS ACRESCIDOS */}
                                  {articlesWithAcrescidos.length > 0 && (
                                    <div className="space-y-3">
                                      <p className="indent-8">
                                        <strong>Art. {art1Index}º.</strong> A {minutaResolucoesAlteradas}, passa a vigorar acrescida dos seguintes artigos:
                                      </p>

                                      <div className="space-y-4 pl-4 sm:pl-8 border-l-2 border-emerald-400">
                                        {articlesWithAcrescidos.map((ana) => {
                                          const blockText = buildAcrescidoArticleText(ana);
                                          if (!blockText) return null;

                                          return (
                                            <div key={ana.article.id} className="p-3 rounded-lg bg-emerald-50/40 border border-emerald-200/60 print:bg-transparent print:border-none print:p-0">
                                              <div className="flex items-center justify-between gap-2 mb-1.5 print:hidden">
                                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 font-sans">
                                                  <PlusCircle size={11} /> {ana.isEntireArticleNew ? "Artigo Integralmente Novo" : "Dispositivo(s) Acrescido(s)"}
                                                </span>
                                              </div>
                                              <div className="leading-relaxed not-italic text-slate-900">
                                                {renderNormativeBlock(blockText, true)}
                                              </div>
                                            </div>
                                          )
                                        })}
                                      </div>
                                    </div>
                                  )}

                                  {/* SEÇÃO 4: ARTIGO DE DISPOSITIVOS COM NOVA REDAÇÃO */}
                                  {articlesWithAlterados.length > 0 && (
                                    <div className="space-y-3 pt-2">
                                      <p className="indent-8">
                                        <strong>Art. {art2Index || 1}º.</strong> {articlesWithAlterados.length === 1 && !formattedAlteradosLabels.startsWith("Cláusula") && !formattedAlteradosLabels.startsWith("Tabela")
                                          ? `O art. ${formattedAlteradosLabels}, da ${minutaResolucoesAlteradas}, passa a vigorar com a seguinte redação:`
                                          : `Os artigos ${formattedAlteradosLabels}, da ${minutaResolucoesAlteradas}, passam a vigorar com as seguintes redações:`}
                                      </p>

                                      <div className="space-y-4 pl-4 sm:pl-8 border-l-2 border-blue-400">
                                        {articlesWithAlterados.map((ana) => {
                                          const blockText = buildAlteradoArticleText(ana);
                                          if (!blockText) return null;

                                          return (
                                            <div key={ana.article.id} className="p-3 rounded-lg bg-blue-50/40 border border-blue-200/60 print:bg-transparent print:border-none print:p-0">
                                              <div className="flex items-center justify-between gap-2 mb-1.5 print:hidden">
                                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-100 text-blue-800 font-sans">
                                                  <Edit3 size={11} /> Nova Redação ({ana.artLabel})
                                                </span>
                                              </div>
                                              <div className="leading-relaxed not-italic text-slate-900">
                                                {renderNormativeBlock(blockText, true)}
                                              </div>
                                            </div>
                                          )
                                        })}
                                      </div>
                                    </div>
                                  )}

                                  {/* SEÇÃO 5: ARTIGO DE DISPOSITIVOS REVOGADOS */}
                                  {articlesWithRevogados.length > 0 && (
                                    <div className="pt-2">
                                      <p className="indent-8">
                                        <strong>Art. {art3Index}º.</strong> {buildRevogadosText(articlesWithRevogados, minutaResolucoesAlteradas)}
                                      </p>
                                    </div>
                                  )}

                                  {/* SEÇÃO 6: ARTIGO DE TABELAS DO ANEXO */}
                                  {tableArticlesWithFinalText.length > 0 && (
                                    <div className="pt-2">
                                      <p className="indent-8">
                                        <strong>Art. {artTableIndex}º.</strong> {tableArticlesWithFinalText.length === 1
                                          ? `A Tabela ${tableInfos[0].identifier}, do Anexo da ${minutaResolucoesAlteradas}, passa a vigorar com a redação dada pelo Anexo desta Resolução.`
                                          : `As Tabelas ${formatTableListInPortuguese(tableInfos.map(t => t.identifier))}, do Anexo da ${minutaResolucoesAlteradas}, passam a vigorar com a redação dada pelo Anexo desta Resolução.`}
                                      </p>
                                    </div>
                                  )}

                                  {/* SEÇÃO 7: ARTIGO DE VIGÊNCIA */}
                                  <div className="pt-2">
                                    <p className="indent-8">
                                      <strong>Art. {artVigenciaIndex}º.</strong> {minutaVigencia.trim()}
                                    </p>
                                  </div>
                                </div>
                              )
                            })()}
                          </>
                        )}
                      </div>

                      {/* Signatário / Fecho */}
                      <div className="mt-16 text-center space-y-1 font-sans">
                        <div className="font-bold text-sm text-slate-900 uppercase">{minutaAssinante}</div>
                        <div className="text-xs text-slate-600">Agência Reguladora de Águas, Energia e Saneamento Básico do Distrito Federal - Adasa</div>
                      </div>

                      {/* SEÇÃO DE ANEXO (TABELAS DA RESOLUÇÃO) */}
                      {tableArticlesWithFinalText.length > 0 && (
                        <div className="mt-20 pt-10 border-t-2 border-slate-300 space-y-12 font-serif text-black print:break-before-page">
                          <div className="text-center space-y-1">
                            <h3 className="text-base sm:text-lg font-bold uppercase tracking-wider text-black">
                              {tableInfos.length > 1 ? "ANEXO I" : "ANEXO"}
                            </h3>
                          </div>

                          <div className="space-y-12">
                            {tableInfos.map((tbl, tIdx) => (
                              <div key={tbl.article.id || tIdx} className="space-y-4">
                                <div className="text-center">
                                  <h4 className="text-sm sm:text-base font-bold text-black uppercase tracking-normal">
                                    {tbl.title}
                                  </h4>
                                </div>
                                <div className="w-full overflow-x-auto">
                                  <RegulatoryTableView 
                                    data={tbl.parsedTable} 
                                    variant="official"
                                    showCopyButton={false}
                                  />
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })()}

          </div>
        )}
      </div>
    );
  }

  return (
    <div className="w-full bg-white rounded-3xl p-8 shadow-sm border border-slate-200 text-left flex flex-col relative min-h-[80vh]">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-6 pb-6 border-b border-slate-100">
        <div>
          <h3 className="text-2xl font-black text-slate-800 tracking-tight flex items-center gap-2">
            <FileText className="text-indigo-600" size={28} />
            Participação Social
          </h3>
          <p className="text-sm text-slate-500 font-medium mt-1">
            Módulo de consultas públicas e tomadas de subsídios na elaboração de resoluções.
          </p>
        </div>
        <div className="flex items-center gap-2.5 flex-wrap">
          <button
            type="button"
            onClick={handleCopyDirectAccessLink}
            title="Copiar link direto para enviar por e-mail (exige login e redireciona automaticamente para esta página)"
            className={cn(
              "flex items-center gap-2 px-4 py-3 rounded-xl text-xs font-bold uppercase tracking-wider transition-all border cursor-pointer shadow-xs",
              copiedDirectLink
                ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                : "bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200"
            )}
          >
            {copiedDirectLink ? <Check size={15} className="text-emerald-600" /> : <Link2 size={15} className="text-indigo-600" />}
            <span>{copiedDirectLink ? "Link Copiado!" : "Link Externo"}</span>
          </button>

          {canCreateSubsidios && (
            <button
              onClick={() => handleOpenCreate()}
              className="flex items-center gap-2 bg-adasa-mid hover:bg-adasa-hover text-white px-5 py-3 rounded-xl text-xs font-black uppercase tracking-wider transition-all shadow-md shadow-adasa-dark/20"
            >
              <Plus size={16} /> Nova Participação
            </button>
          )}
        </div>
      </div>

      {/* Filters bar */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6 bg-slate-50 border border-slate-200/80 rounded-2xl p-4">
        {/* Search */}
        <div className="relative">
          <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1.5">Pesquisar</label>
          <div className="relative">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Nº, Título ou Objeto..."
              className="w-full bg-white border border-slate-200 text-slate-700 placeholder:text-slate-400 text-xs font-semibold rounded-xl pl-9 pr-4 py-2.5 outline-none focus:border-indigo-500 transition-all"
            />
            <Search className="absolute left-3 top-3 text-slate-400" size={16} />
          </div>
        </div>

        {/* Meio de Participação Filter */}
        <div>
          <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1.5">Meio de Participação</label>
          <select
            value={filterMeio}
            onChange={(e) => setFilterMeio(e.target.value)}
            className="w-full bg-white border border-slate-200 text-slate-700 text-xs font-semibold rounded-xl px-3 py-2.5 outline-none focus:border-indigo-500 transition-all cursor-pointer"
          >
            <option value="TODOS">Todos os meios</option>
            <option value="Consulta Pública">Consulta Pública</option>
            <option value="Tomada de Subsídios">Tomada de Subsídios</option>
          </select>
        </div>

        {/* Status */}
        <div>
          <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1.5">Status</label>
          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            className="w-full bg-white border border-slate-200 text-slate-700 text-xs font-semibold rounded-xl px-3 py-2.5 outline-none focus:border-indigo-500 transition-all cursor-pointer"
          >
            <option value="TODOS">Todos os status</option>
            <option value="Aberta (Contribuir)">Aberta (Contribuir)</option>
            <option value="Fechada">Fechada</option>
          </select>
        </div>
      </div>

      {tomadas.length === 0 ? (
        <div className="bg-white rounded-3xl border border-slate-200 p-12 text-center shadow-sm">
          <MessageSquare className="w-12 h-12 text-slate-200 mx-auto mb-4" />
          <h3 className="text-lg font-black text-slate-700">Nenhum registro de Participação Social</h3>
          <p className="text-slate-500 text-sm mt-2 max-w-md mx-auto">
            Ainda não há nenhuma consulta pública ou tomada de subsídios aberta para recebimento de contribuições em resoluções.
          </p>
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead className="bg-slate-50 border-b border-slate-200">
                <tr className="text-[10px] text-slate-500 uppercase tracking-wider font-bold">
                  <th className="px-5 py-4 w-32 cursor-pointer hover:bg-slate-100 transition-colors" onClick={() => handleSort("numero")}>
                    <div className="flex items-center">Número {getSortIcon("numero")}</div>
                  </th>
                  <th className="px-5 py-4 w-48 cursor-pointer hover:bg-slate-100 transition-colors" onClick={() => handleSort("meioParticipacao")}>
                    <div className="flex items-center">Meio de Participação {getSortIcon("meioParticipacao")}</div>
                  </th>
                  <th className="px-5 py-4 cursor-pointer hover:bg-slate-100 transition-colors" onClick={() => handleSort("title")}>
                    <div className="flex items-center">Objeto {getSortIcon("title")}</div>
                  </th>
                  <th className="px-5 py-4 w-44 cursor-pointer hover:bg-slate-100 transition-colors" onClick={() => handleSort("tipoResolucao")}>
                    <div className="flex items-center">Tipo de Norma {getSortIcon("tipoResolucao")}</div>
                  </th>
                  <th className="px-5 py-4 w-48 cursor-pointer hover:bg-slate-100 transition-colors" onClick={() => handleSort("dataInicio")}>
                    <div className="flex items-center">Período de Contribuição {getSortIcon("dataInicio")}</div>
                  </th>
                  <th className="px-5 py-4 w-32 text-center cursor-pointer hover:bg-slate-100 transition-colors" onClick={() => handleSort("status")}>
                    <div className="flex items-center justify-center">Status {getSortIcon("status")}</div>
                  </th>
                  <th className="px-5 py-4 w-28 text-center">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {sortedFilteredTomadas.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-5 py-10 text-center text-sm font-medium text-slate-400">
                      Nenhuma participação social encontrada para os filtros selecionados.
                    </td>
                  </tr>
                ) : (
                  groupedTomadas.map((group) => {
                    const isCollapsed = collapsedStatusGroups[group.key];
                    return (
                      <React.Fragment key={group.key}>
                        <tr
                          onClick={() =>
                            setCollapsedStatusGroups((prev) => ({
                              ...prev,
                              [group.key]: !prev[group.key],
                            }))
                          }
                          className={cn(
                            "cursor-pointer select-none transition-colors border-y",
                            group.isAberta
                              ? "bg-emerald-50/70 hover:bg-emerald-50 border-emerald-200/70"
                              : "bg-slate-100/80 hover:bg-slate-100 border-slate-200/80"
                          )}
                        >
                          <td
                            colSpan={7}
                            className={cn(
                              "px-5 py-3 border-l-4",
                              group.isAberta ? "border-l-emerald-500" : "border-l-slate-400"
                            )}
                          >
                            <div className="flex items-center justify-between gap-3">
                              <div className="flex items-center gap-2.5">
                                {group.isAberta ? (
                                  <CheckCircle2 size={15} className="text-emerald-600 shrink-0" />
                                ) : (
                                  <Lock size={15} className="text-slate-500 shrink-0" />
                                )}
                                <span
                                  className={cn(
                                    "text-xs font-black uppercase tracking-wider",
                                    group.isAberta ? "text-emerald-800" : "text-slate-700"
                                  )}
                                >
                                  {group.label}
                                </span>
                                <span
                                  className={cn(
                                    "text-[10px] font-black px-2 py-0.5 rounded-full",
                                    group.isAberta
                                      ? "bg-emerald-100 text-emerald-800 border border-emerald-200/70"
                                      : "bg-slate-200/80 text-slate-700 border border-slate-300/60"
                                  )}
                                >
                                  {group.items.length} {group.items.length === 1 ? "registro" : "registros"}
                                </span>
                              </div>
                              <div
                                className={cn(
                                  "flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-lg bg-white border transition-colors",
                                  group.isAberta
                                    ? "text-emerald-700 border-emerald-200/80 hover:bg-emerald-50"
                                    : "text-slate-600 border-slate-200 hover:bg-slate-50"
                                )}
                              >
                                <span>{isCollapsed ? "Expandir" : "Recolher"}</span>
                                {isCollapsed ? <ChevronDown size={13} /> : <ChevronUp size={13} />}
                              </div>
                            </div>
                          </td>
                        </tr>
                        {!isCollapsed &&
                          group.items.map((tomada) => {
                            const status = getStatus(tomada.dataInicio, tomada.dataFim);
                            const isAberta = status.startsWith("Aberta");

                            return (
                              <tr key={tomada.id} className="hover:bg-slate-50/40 transition-colors cursor-pointer align-top" onClick={() => handleOpenPublicView(tomada)}>
                                <td className="px-5 py-4 font-semibold text-slate-700">
                                  <span className="text-sm font-bold text-slate-800">{tomada.numero}</span>
                                </td>
                                <td className="px-5 py-4 whitespace-nowrap">
                                  <span className={cn(
                                    "px-2 py-1 rounded-md text-[10px] uppercase font-bold tracking-wider border",
                                    tomada.meioParticipacao === "Consulta Pública"
                                      ? "bg-sky-50 text-sky-700 border-sky-200"
                                      : "bg-indigo-50 text-indigo-700 border-indigo-200"
                                  )}>
                                    {tomada.meioParticipacao || "Tomada de Subsídios"}
                                  </span>
                                </td>
                                <td className="px-5 py-4">
                                  <div className="text-sm font-bold text-slate-800 mb-0.5">{tomada.title}</div>
                                  <div className="text-xs text-slate-500 line-clamp-2">{tomada.objeto}</div>
                                </td>
                                <td className="px-5 py-4 whitespace-nowrap">
                                  <span className={cn(
                                    "px-2 py-1 rounded-md text-[10px] uppercase font-bold tracking-wider border",
                                    tomada.tipoResolucao === "alteracao"
                                      ? "bg-amber-50 text-amber-700 border-amber-200"
                                      : "bg-emerald-50 text-emerald-700 border-emerald-200"
                                  )}>
                                    {tomada.tipoResolucao === "alteracao" ? "Alteração de Norma" : "Nova Norma"}
                                  </span>
                                </td>
                                <td className="px-5 py-4 whitespace-nowrap text-xs text-slate-600 font-medium">
                                  {formatDateBr(tomada.dataInicio)} até {formatDateBr(tomada.dataFim)}
                                </td>
                                <td className="px-5 py-4 whitespace-nowrap text-center">
                                  <span className={cn(
                                    "px-2 py-1 rounded-md text-[10px] font-bold uppercase tracking-wider",
                                    isAberta ? "bg-emerald-100 text-emerald-700" : "bg-slate-100 text-slate-600"
                                  )}>
                                    {status}
                                  </span>
                                </td>
                                <td className="px-5 py-4 whitespace-nowrap text-center space-x-1.5">
                                  {!canViewAnalise && !canEditSubsidios && !canDeleteSubsidios && (
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        handleOpenPublicView(tomada);
                                      }}
                                      className={cn(
                                        "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-bold transition-colors cursor-pointer",
                                        isAberta
                                          ? "bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs"
                                          : "bg-slate-100 hover:bg-slate-200 text-slate-700"
                                      )}
                                      title={isAberta ? "Acessar e Enviar Contribuições" : "Visualizar Participação Social"}
                                    >
                                      {isAberta ? <MessageSquare size={13} /> : <Eye size={13} />}
                                      <span>{isAberta ? "Contribuir" : "Visualizar"}</span>
                                    </button>
                                  )}
                                  {canViewAnalise && (
                                    <button 
                                      className="p-2 text-slate-400 hover:text-emerald-600 transition-colors rounded-lg hover:bg-emerald-50"
                                      onClick={(e) => { e.stopPropagation(); setSelectedTomada(tomada); setActiveView("technical_analysis"); }}
                                      title="Análise Técnica das Contribuições"
                                    >
                                      <CheckCircle2 size={16} />
                                    </button>
                                  )}
                                  {canEditSubsidios && (
                                    <button 
                                      className="p-2 text-slate-400 hover:text-indigo-600 transition-colors rounded-lg hover:bg-slate-100"
                                      onClick={(e) => handleOpenEdit(tomada, e, "geral")}
                                      title="Editar Participação Social (Dados, Minuta e Anexos)"
                                    >
                                      <Edit3 size={16} />
                                    </button>
                                  )}
                                  {canEditSubsidios && (
                                    <button 
                                      className="p-2 text-slate-400 hover:text-blue-500 transition-colors rounded-lg hover:bg-blue-50"
                                      onClick={(e) => handleOpenDuplicate(tomada, e)}
                                      title="Duplicar Participação Social"
                                    >
                                      <Copy size={16} />
                                    </button>
                                  )}
                                  {canDeleteSubsidios && (
                                    <button 
                                      className="p-2 text-slate-400 hover:text-rose-500 transition-colors rounded-lg hover:bg-rose-50"
                                      onClick={(e) => handleOpenDeleteConfirm(tomada, e)}
                                      title="Excluir Participação Social"
                                    >
                                      <Trash2 size={16} />
                                    </button>
                                  )}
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
      )}
    </div>
    );
  };

  return (
    <>
      {renderMainContent()}

      {/* Modal de Edição Geral, Minuta e Anexos */}
      {editingTomada && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 z-[9999] animate-fadeIn" style={{ zIndex: 9999 }}>
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-7xl w-full p-6 space-y-5 flex flex-col max-h-[92vh]">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4 shrink-0">
              <div>
                <h3 className="text-lg font-black text-slate-800 flex items-center gap-2">
                  <Edit3 size={18} className="text-indigo-600" />
                  Editar Participação Social
                </h3>
                <p className="text-xs text-slate-500">
                  {editFormData.numero ? `${editFormData.numero} - ` : ""}{editFormData.title || "Atualização de registro"}
                </p>
              </div>
              <button
                onClick={() => setEditingTomada(null)}
                className="p-2 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 transition-colors"
              >
                <X size={18} />
              </button>
            </div>

            {/* Abas do Modal */}
            <div className="flex border-b border-slate-200 gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setEditModalTab("geral")}
                className={cn(
                  "px-4 py-2.5 text-xs font-bold transition-all border-b-2 -mb-px flex items-center gap-2",
                  editModalTab === "geral"
                    ? "border-indigo-600 text-indigo-600 bg-indigo-50/50 rounded-t-lg"
                    : "border-transparent text-slate-500 hover:text-slate-800"
                )}
              >
                <FileText size={15} /> Dados Gerais
              </button>
              <button
                type="button"
                onClick={() => setEditModalTab("minuta")}
                className={cn(
                  "px-4 py-2.5 text-xs font-bold transition-all border-b-2 -mb-px flex items-center gap-2",
                  editModalTab === "minuta"
                    ? "border-indigo-600 text-indigo-600 bg-indigo-50/50 rounded-t-lg"
                    : "border-transparent text-slate-500 hover:text-slate-800"
                )}
              >
                <FileCode size={15} /> Minuta & Artigos Propostos ({editArticles.length})
              </button>
              <button
                type="button"
                onClick={() => setEditModalTab("anexos")}
                className={cn(
                  "px-4 py-2.5 text-xs font-bold transition-all border-b-2 -mb-px flex items-center gap-2",
                  editModalTab === "anexos"
                    ? "border-indigo-600 text-indigo-600 bg-indigo-50/50 rounded-t-lg"
                    : "border-transparent text-slate-500 hover:text-slate-800"
                )}
              >
                <Paperclip size={15} /> Documentos ({editAnexos.length})
              </button>
            </div>

            <div className="space-y-4 overflow-y-auto px-1 flex-1 pr-2">
              {editModalTab === "geral" && (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">
                        Tipo de Norma
                      </label>
                      <select
                        className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-600 focus:border-indigo-700 transition-all font-medium text-slate-700 cursor-pointer"
                        value={editFormData.tipoResolucao || "nova"}
                        onChange={(e) => setEditFormData({ ...editFormData, tipoResolucao: e.target.value as "nova" | "alteracao" })}
                      >
                        <option value="nova">Nova Norma</option>
                        <option value="alteracao">Alteração de Norma Existente</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">
                        Meio de Participação
                      </label>
                      <select
                        className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-600 focus:border-indigo-700 transition-all font-medium text-slate-700 cursor-pointer"
                        value={editFormData.meioParticipacao}
                        onChange={(e) => {
                          const newMeio = e.target.value;
                          const newNumero = getNextSequentialNumber(newMeio, tomadas);
                          setEditFormData({ ...editFormData, meioParticipacao: newMeio, numero: newNumero });
                        }}
                      >
                        <option value="Consulta Pública">Consulta Pública (CP)</option>
                        <option value="Tomada de Subsídios">Tomada de Subsídios (TS)</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1 flex items-center justify-between">
                        <span>Número</span>
                        <span className="text-[10px] text-slate-400 font-normal lowercase">(identificador fixo)</span>
                      </label>
                      <div className="relative">
                        <input
                          type="text"
                          disabled
                          readOnly
                          className="w-full pl-4 pr-10 py-2.5 bg-slate-100 border border-slate-200 rounded-xl font-bold text-slate-500 cursor-not-allowed select-none transition-all shadow-none"
                          value={editFormData.numero}
                          title="O número da participação social é um identificador fixo e não pode ser editado."
                        />
                        <div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none text-slate-400">
                          <Lock size={15} />
                        </div>
                      </div>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">
                      Título
                    </label>
                    <input
                      type="text"
                      className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-600 focus:border-indigo-700 transition-all font-medium text-slate-800"
                      value={editFormData.title}
                      onChange={(e) => setEditFormData({ ...editFormData, title: e.target.value })}
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">
                      Objeto
                    </label>
                    <textarea
                      rows={4}
                      className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-600 focus:border-indigo-700 transition-all text-sm text-slate-700"
                      value={editFormData.objeto}
                      onChange={(e) => setEditFormData({ ...editFormData, objeto: e.target.value })}
                    />
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">
                        Data Início
                      </label>
                      <input
                        type="date"
                        className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-600 focus:border-indigo-700 transition-all text-slate-700"
                        value={editFormData.dataInicio}
                        onChange={(e) => setEditFormData({ ...editFormData, dataInicio: e.target.value })}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">
                        Data Fim
                      </label>
                      <input
                        type="date"
                        className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-600 focus:border-indigo-700 transition-all text-slate-700"
                        value={editFormData.dataFim}
                        onChange={(e) => setEditFormData({ ...editFormData, dataFim: e.target.value })}
                      />
                    </div>
                  </div>
                </div>
              )}

              {editModalTab === "minuta" && (
                <div className="space-y-5">
                  <div className="flex items-center justify-between bg-indigo-50/70 p-3.5 rounded-xl border border-indigo-100">
                    <p className="text-xs text-indigo-900 font-medium leading-relaxed">
                      Edite os textos propostos pela área técnica e vigentes para cada dispositivo da minuta da norma.
                    </p>
                    <div className="flex items-center gap-2">
                      {selectedArticlesToMove.length > 0 && (
                        <button
                          type="button"
                          onClick={() => setIsMoveModalOpen(true)}
                          className="px-3.5 py-2 bg-amber-500 hover:bg-amber-600 text-white rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 shrink-0 shadow-sm"
                        >
                          <Move size={15} /> Mover Selecionados ({selectedArticlesToMove.length})
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          const nextOrder = editArticles.length + 1;
                          setEditArticles([
                            ...editArticles,
                            {
                              id: `new_${Date.now()}`,
                              tomadaId: editFormData.id,
                              order: nextOrder,
                              originalText: "",
                              proposedText: `Art. ${nextOrder}º `
                            }
                          ]);
                        }}
                        className="px-3.5 py-2 bg-adasa-mid hover:bg-adasa-hover text-white rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 shrink-0 shadow-sm"
                      >
                        <PlusCircle size={15} /> Adicionar Artigo
                      </button>
                    </div>
                  </div>

                  
                  <RegulatoryArticlesEditor
                    articles={editArticles}
                    setArticles={setEditArticles as any}
                    isAlteracao={editFormData.tipoResolucao === "alteracao"}
                    subjects={editFormData.subjects || []}
                    onOpenSubjectPicker={(index) => {
                      setPickerModalType("edit");
                      setPickerModalIndex(index);
                    }}
                    selectedArticlesToMove={selectedArticlesToMove}
                    setSelectedArticlesToMove={setSelectedArticlesToMove}
                    onRemoveArticle={async (index, id) => {
                       // Optional: If you want immediate delete, call the API.
                       // For now we just remove from the state and let Save Alteracoes handle it
                       // or we can set it to the deletingArticle state to pop a confirm.
                       // Wait, the original form calls handleConfirmDeleteArticle which deletes in API.
                       setDeletingArticle({ id, isPublic: false, indexToRemove: index } as any);
                       // We trigger the delete directly if it's new
                       if (String(id).startsWith('new_')) {
                          setEditArticles(prev => prev.filter((_, i) => i !== index));
                       } else {
                          // The existing code has handleConfirmDeleteArticle without arguments, it reads from deletingArticle.
                          // But we must open a confirm dialog? Actually TomadaSubsidiosTab has no confirm dialog rendered!
                          // Wait, does it? We'll just call the API directly or splice.
                          if (window.confirm("Tem certeza que deseja remover este dispositivo? Ele será apagado definitivamente.")) {
                              try {
                                  await fetch(`/api/reg/articles/${id}`, { method: 'DELETE' });
                                  setEditArticles(prev => prev.filter((_, i) => i !== index));
                              } catch (e) {
                                  console.error(e);
                              }
                          }
                       }
                    }}
                  />
                </div>
              )}
              {editModalTab === "anexos" && (
                <div className="space-y-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">INCLUIR NOVO DOCUMENTO</label>
                    <input 
                      type="file" 
                      multiple
                      className="w-full px-4 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-600 focus:border-indigo-700 transition-all text-sm text-slate-600 file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-xs file:font-bold file:bg-indigo-50 file:text-indigo-700 hover:file:bg-indigo-100"
                      onChange={e => {
                        if (e.target.files) {
                          const newFiles = Array.from(e.target.files as FileList).map((f: File) => ({
                            file: f,
                            name: f.name,
                            category: "Documentos preliminares" as const
                          }));
                          setEditAnexos([...editAnexos, ...newFiles]);
                        }
                      }}
                    />
                  </div>
                  {editAnexos.length > 0 && (
                    <div className="pt-2">
                      <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-3">DOCUMENTOS CADASTRADOS ({editAnexos.length})</label>
                      <ul className="space-y-3">
                        {editAnexos.map((anexo, i) => (
                          <li key={i} className="text-xs font-medium text-slate-700 flex flex-col gap-2 bg-slate-100 px-4 py-3 rounded-lg border border-slate-200">
                            <div className="flex items-center justify-between">
                              <span className="truncate flex items-center gap-2">
                                <FileText size={14} className="text-indigo-500"/> {anexo.file ? anexo.file.name : (anexo.name)}
                              </span>
                              <button 
                                type="button"
                                onClick={() => setEditAnexos(editAnexos.filter((_, idx) => idx !== i))} 
                                className="text-slate-400 hover:text-rose-500 transition-colors p-1"
                                title="Remover documento"
                              >
                                <Trash2 size={14} />
                              </button>
                            </div>
                            <div className="flex gap-2">
                              <input 
                                type="text" 
                                placeholder="Nome do documento" 
                                className="flex-1 px-3 py-1.5 border border-slate-200 rounded-md focus:ring-indigo-500 focus:border-indigo-500"
                                value={anexo.name}
                                onChange={(e) => {
                                  const newAnexos = [...editAnexos];
                                  newAnexos[i].name = e.target.value;
                                  setEditAnexos(newAnexos);
                                }}
                              />
                              <select 
                                className="px-3 py-1.5 border border-slate-200 rounded-md focus:ring-indigo-500 focus:border-indigo-500"
                                value={anexo.category || "Documentos preliminares"}
                                onChange={(e) => {
                                  const newAnexos = [...editAnexos];
                                  newAnexos[i].category = e.target.value as "Documentos preliminares" | "Documentos finais";
                                  setEditAnexos(newAnexos);
                                }}
                              >
                                <option value="Documentos preliminares">Documentos preliminares</option>
                                <option value="Documentos finais">Documentos finais</option>
                              </select>
                            </div>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}
            </div>
            <div className="pt-4 border-t border-slate-200 flex justify-end gap-3 shrink-0 mt-2">
              <button
                type="button"
                onClick={() => {
                  setEditingTomada(null);
                  setEditArticles([]);
                  setEditFormData({});
                }}
                className="px-4 py-2 border border-slate-300 rounded-lg text-slate-700 bg-white hover:bg-slate-50 font-medium transition-colors shadow-sm"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleSaveEdit}
                disabled={isSubmittingEdit}
                className="px-4 py-2 bg-sky-600 hover:bg-sky-700 text-white rounded-lg font-medium shadow-sm transition-colors flex items-center gap-2 disabled:opacity-50"
              >
                {isSubmittingEdit ? (
                  <><RefreshCw size={16} className="animate-spin" /> Salvando...</>
                ) : (
                  <><Save size={16} /> Salvar Alterações</>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {pickerModalType && pickerModalIndex !== null && (
        <SubjectPickerModal
          subjects={pickerModalType === "edit" ? (editFormData.subjects || []) : (formData.subjects || [])}
          onSubjectsChange={(newSubjects) => {
            if (pickerModalType === "edit") {
              setEditFormData({ ...editFormData, subjects: newSubjects });
            } else {
              setFormData({ ...formData, subjects: newSubjects });
            }
          }}
          selectedSubjectIds={
            pickerModalType === "edit" 
              ? (editArticles[pickerModalIndex]?.subjectIds || [])
              : (formData.articles?.[pickerModalIndex]?.subjectIds || [])
          }
          onSelectionChange={(newSubjectIds) => {
            if (pickerModalType === "edit") {
              const newArts = [...editArticles];
              newArts[pickerModalIndex] = { ...newArts[pickerModalIndex], subjectIds: newSubjectIds };
              setEditArticles(newArts);
            } else {
              const newArts = [...(formData.articles || [])];
              newArts[pickerModalIndex] = { ...newArts[pickerModalIndex], subjectIds: newSubjectIds };
              setFormData({ ...formData, articles: newArts });
            }
          }}
          onClose={() => {
            setPickerModalType(null);
            setPickerModalIndex(null);
          }}
        />
      )}
      <ResolutionDetailsModal 
        resolution={selectedResolutionForModal} 
        onClose={() => setSelectedResolutionForModal(null)} 
      />

      {showOrientacoesModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 z-[99999] animate-fadeIn" style={{ zIndex: 99999 }}>
          <div className="bg-white rounded-2xl shadow-2xl max-w-3xl w-full flex flex-col max-h-[90vh]">
            <div className="p-4 border-b border-slate-100 flex items-center justify-between shrink-0">
              <h3 className="text-lg font-black text-slate-800 flex items-center gap-2">
                <AlertTriangle size={20} className="text-amber-500" />
                Orientações para Contribuição
              </h3>
              <button onClick={() => setShowOrientacoesModal(false)} className="text-slate-400 hover:text-slate-600 transition-colors">
                <X size={20} />
              </button>
            </div>
            <div className="p-6 space-y-5 overflow-y-auto custom-scrollbar">
              <p className="text-sm text-slate-600 font-medium">
                Siga as orientações abaixo para enviar suas contribuições (alterar, incluir ou excluir dispositivos) durante a tomada de subsídios:
              </p>
              
              <div className="space-y-3 text-sm text-slate-700">
                
                {/* Alteração e Inclusão de Texto */}
                <div className="flex items-start gap-3 bg-slate-50 p-4 rounded-xl border border-slate-100">
                  <div className="mt-0.5 text-adasa-mid shrink-0"><Edit3 size={18} /></div>
                  <div>
                    <strong className="block text-slate-800 mb-1">1. Alteração ou Inclusão de Texto em um Dispositivo</strong>
                    Para sugerir mudanças em um texto existente (ou acrescentar palavras a ele), clique no botão <strong className="font-bold">"Propor Alteração"</strong> logo abaixo do dispositivo correspondente. Insira o seu texto substitutivo/aditivo e preencha a justificativa técnica.
                  </div>
                </div>

                {/* Inclusão de Novo Artigo */}
                <div className="flex items-start gap-3 bg-slate-50 p-4 rounded-xl border border-slate-100">
                  <div className="mt-0.5 text-adasa-mid shrink-0"><PlusCircle size={18} /></div>
                  <div>
                    <strong className="block text-slate-800 mb-1">2. Inclusão de um Novo Artigo (Dispositivo Inteiro)</strong>
                    Caso deseje propor a criação de um dispositivo inteiramente novo (ex: um novo parágrafo ou artigo que não existe na minuta), clique no botão <strong className="font-bold">"Propor Alteração"</strong> do dispositivo imediatamente anterior ao local desejado. No campo de texto, explicite a criação sugerida (ex: <em>"Inclua-se o Parágrafo Único: [seu texto]"</em>) e informe os motivos na justificativa.
                  </div>
                </div>

                {/* Exclusão de Artigo */}
                <div className="flex items-start gap-3 bg-slate-50 p-4 rounded-xl border border-slate-100">
                  <div className="mt-0.5 text-adasa-mid shrink-0"><Ban size={18} className="text-red-500" /></div>
                  <div>
                    <strong className="block text-slate-800 mb-1">3. Exclusão (Supressão) de um Dispositivo Inteiro</strong>
                    Para sugerir a remoção completa de um artigo ou parágrafo, clique em <strong className="font-bold">"Propor Alteração"</strong> abaixo dele. No campo do texto proposto, escreva "Suprima-se" ou indique claramente a exclusão, preenchendo a justificativa com os motivos da supressão.
                  </div>
                </div>

                {/* Salvar e Enviar */}
                <div className="flex items-start gap-3 bg-slate-50 p-4 rounded-xl border border-slate-100">
                  <div className="mt-0.5 text-adasa-mid shrink-0"><Save size={18} className="text-emerald-600" /></div>
                  <div>
                    <strong className="block text-slate-800 mb-1">4. Enviar Contribuição</strong>
                    Ao finalizar a escrita no card, clique em <strong className="font-bold">"Salvar"</strong>. Sua proposta será enviada imediatamente e registrada no sistema. Não é necessário realizar um envio em lote no final; cada contribuição salva é computada individualmente.
                  </div>
                </div>

              </div>

              <div className="bg-amber-50 p-4 rounded-xl border border-amber-200 text-amber-900 text-sm mt-4 flex gap-3">
                <Info size={24} className="text-amber-600 shrink-0" />
                <div>
                  <strong>Atenção:</strong> Após clicar em "Salvar" no dispositivo, sua contribuição já estará registrada de forma definitiva e vinculada ao seu usuário. Você pode editar ou cancelar a sua proposta caso mude de ideia, desde que a Tomada de Subsídios ainda esteja aberta.
                </div>
              </div>
            </div>
            <div className="p-4 border-t border-slate-100 flex justify-end bg-slate-50 rounded-b-2xl shrink-0">
              <button
                onClick={() => setShowOrientacoesModal(false)}
                className="px-8 py-2.5 bg-slate-800 text-white font-bold uppercase text-xs tracking-wider rounded-xl hover:bg-slate-700 transition-colors shadow-md"
              >
                Entendi
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Contribution Modal */}
      {deletingContribution && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[9999] flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden flex flex-col">
            <div className="px-5 py-4 border-b border-rose-100 flex items-center gap-3 bg-rose-50/50">
              <div className="w-10 h-10 rounded-full bg-rose-100 flex items-center justify-center text-rose-600 shrink-0">
                <AlertTriangle size={20} />
              </div>
              <div>
                <h3 className="text-lg font-bold text-rose-800">Confirmar Exclusão</h3>
                <p className="text-xs text-rose-600/70">Ação irreversível</p>
              </div>
            </div>
            
            <div className="p-6">
              <p className="text-sm text-slate-700 leading-relaxed">
                Você tem certeza que deseja excluir esta proposta definitivamente? 
                Esta ação não poderá ser desfeita.
              </p>
            </div>
            
            <div className="p-4 border-t border-slate-100 flex justify-end gap-2 bg-slate-50 rounded-b-2xl shrink-0">
              <button
                onClick={() => setDeletingContribution(null)}
                className="px-4 py-2 text-sm font-bold text-slate-600 hover:bg-slate-200 rounded-lg transition-colors"
                disabled={isDeleting}
              >
                Cancelar
              </button>
              <button
                onClick={handleConfirmDeleteContribution}
                className="px-4 py-2 text-sm font-bold text-white bg-rose-600 hover:bg-rose-700 rounded-lg transition-colors flex items-center gap-2"
                disabled={isDeleting}
              >
                {isDeleting ? (
                  <><RefreshCw size={14} className="animate-spin" /> Excluindo...</>
                ) : (
                  <><Trash2 size={14} /> Sim, Excluir Proposta</>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Tomada Modal */}
      {deletingTomada && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[9999] flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden flex flex-col">
            <div className="px-5 py-4 border-b border-rose-100 flex items-center gap-3 bg-rose-50/50">
              <div className="w-10 h-10 rounded-full bg-rose-100 flex items-center justify-center text-rose-600 shrink-0">
                <AlertTriangle size={20} />
              </div>
              <div>
                <h3 className="text-lg font-bold text-rose-800">Confirmar Exclusão</h3>
                <p className="text-xs text-rose-600/70">Ação irreversível</p>
              </div>
            </div>
            
            <div className="p-6">
              <p className="text-sm text-slate-700 leading-relaxed mb-4">
                Você tem certeza que deseja excluir a Participação Social <strong className="text-slate-900">"{deletingTomada.title}"</strong>?
              </p>
              
              {isFetchingDeleteCounts ? (
                <div className="flex items-center gap-2 text-xs text-slate-500 italic p-3 bg-slate-50 rounded-lg border border-slate-100">
                  <RefreshCw size={14} className="animate-spin" /> Verificando vínculos...
                </div>
              ) : deletingCounts ? (
                <div className="space-y-2 p-3 bg-rose-50 rounded-lg border border-rose-100">
                  <div className="text-xs font-medium text-rose-800">
                    Ao excluir esta participação social, os seguintes dados associados também serão excluídos permanentemente:
                  </div>
                  <ul className="list-disc list-inside text-xs text-rose-700 space-y-1 ml-1">
                    <li><strong className="font-bold">{deletingCounts.articles}</strong> dispositivos da minuta</li>
                    <li><strong className="font-bold">{deletingCounts.contributions}</strong> contribuições da sociedade</li>
                  </ul>
                </div>
              ) : null}
            </div>
            
            <div className="p-4 border-t border-slate-100 flex justify-end gap-2 bg-slate-50 rounded-b-2xl shrink-0">
              <button
                onClick={() => setDeletingTomada(null)}
                className="px-4 py-2 text-sm font-bold text-slate-600 hover:bg-slate-200 rounded-lg transition-colors"
                disabled={isDeleting}
              >
                Cancelar
              </button>
              <button
                onClick={handleConfirmDelete}
                disabled={isDeleting || isFetchingDeleteCounts}
                className="px-5 py-2 bg-rose-600 text-white text-sm font-bold rounded-lg shadow-sm hover:bg-rose-700 transition-colors flex items-center gap-2 disabled:opacity-50"
              >
                {isDeleting ? (
                  <>
                    <RefreshCw size={16} className="animate-spin" />
                    Excluindo...
                  </>
                ) : (
                  <>
                    <Trash2 size={16} />
                    Excluir Definitivamente
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Duplicate Tomada Modal */}
      {duplicateModalTomada && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[9999] flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-3xl overflow-hidden flex flex-col max-h-[90vh]">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-blue-100 flex items-center justify-center text-blue-600 shrink-0">
                <Copy size={20} />
              </div>
              <div>
                <h3 className="text-lg font-bold text-slate-800">Duplicar Participação Social</h3>
                <p className="text-xs text-slate-500">Crie uma cópia para um novo ciclo</p>
              </div>
            </div>
            
            <div className="p-5 flex-1 overflow-y-auto space-y-4">
              <div className="bg-slate-50 p-3 rounded-xl border border-slate-200">
                <span className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">Origem</span>
                <div className="text-sm font-medium text-slate-800 line-clamp-2">{duplicateModalTomada.title}</div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <label className={cn(
                  "flex items-center gap-3 p-3 border rounded-xl cursor-pointer transition-colors",
                  duplicateCopySubjects ? "bg-blue-50 border-blue-300" : "bg-slate-50 border-slate-200"
                )}>
                  <input
                    type="checkbox"
                    checked={duplicateCopySubjects}
                    onChange={(e) => setDuplicateCopySubjects(e.target.checked)}
                    className="w-4 h-4 text-blue-600 rounded border-slate-300 focus:ring-blue-500"
                  />
                  <div>
                    <div className="text-xs font-bold text-slate-800">Copiar Temas</div>
                    <div className="text-[10px] text-slate-500">{(duplicateModalTomada.subjects || []).length} tema(s)</div>
                  </div>
                </label>
                
                <label className={cn(
                  "flex items-center gap-3 p-3 border rounded-xl cursor-pointer transition-colors",
                  duplicateCopyAnexos ? "bg-blue-50 border-blue-300" : "bg-slate-50 border-slate-200"
                )}>
                  <input
                    type="checkbox"
                    checked={duplicateCopyAnexos}
                    onChange={(e) => setDuplicateCopyAnexos(e.target.checked)}
                    className="w-4 h-4 text-blue-600 rounded border-slate-300 focus:ring-blue-500"
                  />
                  <div>
                    <div className="text-xs font-bold text-slate-800">Copiar Anexos</div>
                    <div className="text-[10px] text-slate-500">{(duplicateModalTomada.anexos || []).length} arquivo(s)</div>
                  </div>
                </label>
              </div>

              
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-2">Quais textos da minuta deseja copiar?</label>
                <div className="grid grid-cols-1 gap-2">
                  <button
                    type="button"
                    onClick={() => setDuplicateMode("proposed")}
                    className={cn(
                      "text-left px-4 py-3 border rounded-xl flex items-start gap-3 transition-colors",
                      duplicateMode === "proposed" ? "bg-blue-50 border-blue-300 ring-1 ring-blue-300" : "bg-white border-slate-200 hover:border-slate-300"
                    )}
                  >
                    <div className={cn("mt-0.5", duplicateMode === "proposed" ? "text-blue-600" : "text-slate-400")}>
                      <FileText size={18} />
                    </div>
                    <div>
                      <div className={cn("text-sm font-bold", duplicateMode === "proposed" ? "text-blue-800" : "text-slate-700")}>Minuta com Propostas Finais</div>
                      <div className="text-xs text-slate-500 mt-0.5">Copia os artigos considerando as modificações consolidadas. O "Texto Final do Dispositivo" (pós-análise técnica) desta rodada se transformará no novo "Texto Proposto em Consulta (Minuta)" da nova rodada. Ideal para dar continuidade.</div>
                    </div>
                  </button>
                  
                  <button
                    type="button"
                    onClick={() => setDuplicateMode("final")}
                    className={cn(
                      "text-left px-4 py-3 border rounded-xl flex items-start gap-3 transition-colors",
                      duplicateMode === "final" ? "bg-blue-50 border-blue-300 ring-1 ring-blue-300" : "bg-white border-slate-200 hover:border-slate-300"
                    )}
                  >
                    <div className={cn("mt-0.5", duplicateMode === "final" ? "text-blue-600" : "text-slate-400")}>
                      <RotateCcw size={18} />
                    </div>
                    <div>
                      <div className={cn("text-sm font-bold", duplicateMode === "final" ? "text-blue-800" : "text-slate-700")}>Minuta Original (Base)</div>
                      <div className="text-xs text-slate-500 mt-0.5">Copia os artigos exatamente como estavam na minuta original (Textos Atuais e Textos Propostos iniciais). Nenhuma contribuição ou texto final aprovado nesta rodada será levado para a nova cópia.</div>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setDuplicateMode("none")}
                    className={cn(
                      "text-left px-4 py-3 border rounded-xl flex items-start gap-3 transition-colors",
                      duplicateMode === "none" ? "bg-blue-50 border-blue-300 ring-1 ring-blue-300" : "bg-white border-slate-200 hover:border-slate-300"
                    )}
                  >
                    <div className={cn("mt-0.5", duplicateMode === "none" ? "text-blue-600" : "text-slate-400")}>
                      <Trash2 size={18} />
                    </div>
                    <div>
                      <div className={cn("text-sm font-bold", duplicateMode === "none" ? "text-blue-800" : "text-slate-700")}>Não Copiar Minuta</div>
                      <div className="text-xs text-slate-500 mt-0.5">Cria uma nova participação vazia, preservando apenas os dados básicos da origem.</div>
                    </div>
                  </button>
                </div>
              </div>
              {duplicateMode !== "none" && (
              <div className="pt-2">
                <div className="flex items-center justify-between mb-2">
                  <label className="text-xs font-bold text-slate-700">Selecione os dispositivos a serem copiados:</label>
                  <button
                    type="button"
                    onClick={() => {
                      if (duplicateSelectedArticles.length === duplicateArticles.length) {
                        setDuplicateSelectedArticles([]);
                      } else {
                        setDuplicateSelectedArticles(duplicateArticles.map(a => String(a.id)));
                      }
                    }}
                    className="text-[10px] font-bold text-blue-600 hover:text-blue-800 transition-colors"
                  >
                    {duplicateSelectedArticles.length === duplicateArticles.length ? "Desmarcar Todos" : "Marcar Todos"}
                  </button>
                </div>
                
                <div className="border border-slate-200 rounded-xl overflow-hidden bg-white max-h-48 overflow-y-auto">
                  {duplicateArticles.length > 0 ? (
                    <div className="divide-y divide-slate-100">
                      {duplicateArticles.map((article, idx) => {
                        const isSelected = duplicateSelectedArticles.includes(String(article.id));
                        return (
                          <label key={article.id} className="flex items-start gap-3 p-3 hover:bg-slate-50 cursor-pointer transition-colors">
                            <div className="pt-0.5">
                              <input
                                type="checkbox"
                                checked={isSelected}
                                onChange={(e) => {
                                  if (e.target.checked) {
                                    setDuplicateSelectedArticles(prev => [...prev, String(article.id)]);
                                  } else {
                                    setDuplicateSelectedArticles(prev => prev.filter(id => id !== String(article.id)));
                                  }
                                }}
                                className="w-4 h-4 text-blue-600 rounded border-slate-300 focus:ring-blue-500"
                              />
                            </div>
                            <div className="flex-1 min-w-0">
                              <div className="text-xs font-bold text-slate-800 flex items-center gap-2 mb-0.5">
                                <span className="bg-slate-100 px-1.5 py-0.5 rounded text-[10px]">{idx + 1}</span>
                                {(article.type || "Artigo").charAt(0).toUpperCase() + (article.type || "Artigo").slice(1)}
                              </div>
                              <div 
                                className="text-xs text-slate-600 line-clamp-1"
                                dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize((article.proposedText !== undefined && article.proposedText !== null ? article.proposedText : article.originalText) || "") }}
                              />
                            </div>
                          </label>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="p-4 text-center text-xs text-slate-500 italic">
                      Nenhum dispositivo encontrado nesta minuta.
                    </div>
                  )}
                </div>
              </div>
              )}
            </div>

            
            <div className="p-4 border-t border-slate-100 flex justify-end gap-2 bg-slate-50 rounded-b-2xl shrink-0">
              <button
                onClick={() => setDuplicateModalTomada(null)}
                className="px-4 py-2 text-sm font-bold text-slate-600 hover:bg-slate-200 rounded-lg transition-colors"
                disabled={isDuplicating}
              >
                Cancelar
              </button>
              <button
                onClick={handleConfirmDuplicate}
                disabled={isDuplicating}
                className="px-5 py-2 bg-adasa-mid text-white text-sm font-bold rounded-lg shadow-sm hover:bg-adasa-hover transition-colors flex items-center gap-2"
              >
                {isDuplicating ? (
                  <>
                    <RefreshCw size={16} className="animate-spin" />
                    Duplicando...
                  </>
                ) : (
                  <>
                    <Copy size={16} />
                    Confirmar Duplicação
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Move Articles Modal */}
      {isMoveModalOpen && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[9999] flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden flex flex-col">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-amber-100 flex items-center justify-center text-amber-600 shrink-0">
                <Move size={20} />
              </div>
              <div>
                <h3 className="text-lg font-bold text-slate-800">Mover Dispositivos</h3>
                <p className="text-xs text-slate-500">Mova {selectedArticlesToMove.length} dispositivo(s) para outra participação social</p>
              </div>
            </div>
            
            <div className="p-5 flex-1 overflow-y-auto space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-2">Selecione a Participação Social de Destino:</label>
                <select
                  value={targetTomadaIdToMove}
                  onChange={(e) => setTargetTomadaIdToMove(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm font-medium text-slate-800 focus:ring-2 focus:ring-blue-500 outline-none"
                >
                  <option value="">-- Selecione o destino --</option>
                  {tomadas.filter(t => String(t.id) !== String(editingTomada?.id)).map(t => (
                    <option key={t.id} value={String(t.id)}>{t.title} (ID: {t.id})</option>
                  ))}
                </select>
              </div>
            </div>
            
            <div className="p-4 border-t border-slate-100 flex justify-end gap-2 bg-slate-50 rounded-b-2xl shrink-0">
              <button
                onClick={() => setIsMoveModalOpen(false)}
                className="px-4 py-2 text-sm font-bold text-slate-600 hover:bg-slate-200 rounded-lg transition-colors"
                disabled={isMovingArticles}
              >
                Cancelar
              </button>
              <button
                onClick={handleMoveArticles}
                disabled={isMovingArticles || !targetTomadaIdToMove}
                className="px-5 py-2 bg-amber-500 text-white text-sm font-bold rounded-lg shadow-sm hover:bg-amber-600 transition-colors flex items-center gap-2 disabled:opacity-50"
              >
                {isMovingArticles ? (
                  <>
                    <RefreshCw size={16} className="animate-spin" />
                    Movendo...
                  </>
                ) : (
                  <>
                    <Move size={16} />
                    Confirmar Movimentação
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

    </>
  );
};
