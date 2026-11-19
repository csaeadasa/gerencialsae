import React, { useState, useEffect, useCallback } from "react";
import {
  Unplug,
  RefreshCw,
  Activity,
  Server,
  Eye,
  EyeOff,
  Check,
  ShieldCheck,
  AlertCircle,
  CheckCircle2,
} from "lucide-react";
import { cn } from "../lib/utils";

export interface NeonConnectionStatus {
  online: boolean;
  latencyMs: number | null;
  host: string;
  database: string;
  error: string | null;
}

export interface NeonDatabaseConnectionTabProps {
  activeEnv: "dev" | "prod";
  onEnvironmentChanged?: (newEnv: "dev" | "prod", status?: NeonConnectionStatus) => void;
  showToast?: (title: string, message: string, type: "success" | "error" | "warning" | "info") => void;
}

export const NeonDatabaseConnectionTab: React.FC<NeonDatabaseConnectionTabProps> = ({
  activeEnv: propActiveEnv,
  onEnvironmentChanged,
  showToast,
}) => {
  const [activeEnv, setActiveEnv] = useState<"dev" | "prod">(propActiveEnv || "prod");
  const [selectedEnv, setSelectedEnv] = useState<"dev" | "prod">(propActiveEnv || "prod");
  const [devUrl, setDevUrl] = useState("");
  const [prodUrl, setProdUrl] = useState("");
  const [showDevUrl, setShowDevUrl] = useState(false);
  const [showProdUrl, setShowProdUrl] = useState(false);

  const [status, setStatus] = useState<NeonConnectionStatus>({
    online: true,
    latencyMs: null,
    host: "—",
    database: "neondb",
    error: null,
  });

  const [isLoadingStatus, setIsLoadingStatus] = useState(false);
  const [testingEnv, setTestingEnv] = useState<"dev" | "prod" | null>(null);
  const [testFeedback, setTestFeedback] = useState<{
    env: "dev" | "prod";
    success: boolean;
    message: string;
  } | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const fetchConfigAndStatus = useCallback(
    async (syncInputs = false) => {
      setIsLoadingStatus(true);
      try {
        const res = await fetch("/api/neon-config");
        if (!res.ok) throw new Error("Falha ao consultar status da conexão Neon.");
        const data = await res.json();
        if (data && data.success) {
          const currentActive: "dev" | "prod" = data.activeEnv === "dev" ? "dev" : "prod";
          setActiveEnv(currentActive);
          if (syncInputs) {
            setSelectedEnv(currentActive);
            setDevUrl(data.devUrl || "");
            setProdUrl(data.prodUrl || "");
          }
          if (data.status) {
            setStatus(data.status);
          }
          onEnvironmentChanged?.(currentActive, data.status);
        }
      } catch (err: any) {
        setStatus((prev) => ({
          ...prev,
          online: false,
          error: err?.message || "Erro ao consultar conexão.",
        }));
      } finally {
        setIsLoadingStatus(false);
      }
    },
    [onEnvironmentChanged]
  );

  useEffect(() => {
    fetchConfigAndStatus(true);
  }, [fetchConfigAndStatus]);

  const handleTestConnection = async (env: "dev" | "prod") => {
    const targetUrl = env === "dev" ? devUrl : prodUrl;
    if (!targetUrl.trim()) {
      const msg = `Informe a string de conexão de ${env === "prod" ? "Produção" : "Desenvolvimento"} antes de testar.`;
      setTestFeedback({ env, success: false, message: msg });
      showToast?.("Atenção", msg, "warning");
      return;
    }

    setTestingEnv(env);
    setTestFeedback(null);
    try {
      const res = await fetch("/api/neon-config/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ connectionString: targetUrl.trim(), env }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        const msg =
          data.message ||
          `Conexão validada com sucesso (${data.host} | Banco: ${data.database} | ${data.latencyMs} ms).`;
        setTestFeedback({ env, success: true, message: msg });
        showToast?.("Conexão OK", msg, "success");
      } else {
        const errMsg = data.error || "Não foi possível conectar ao banco informado.";
        setTestFeedback({ env, success: false, message: errMsg });
        showToast?.("Falha no Teste", errMsg, "error");
      }
    } catch (err: any) {
      const errMsg = err?.message || "Erro de rede ao testar conexão.";
      setTestFeedback({ env, success: false, message: errMsg });
      showToast?.("Erro", errMsg, "error");
    } finally {
      setTestingEnv(null);
    }
  };

  const handleSaveAndActivate = async () => {
    const targetUrl = selectedEnv === "dev" ? devUrl : prodUrl;
    if (!targetUrl.trim()) {
      showToast?.(
        "Campo Obrigatório",
        `Informe a string de conexão do banco de ${selectedEnv === "prod" ? "Produção" : "Desenvolvimento"} para ativá-lo.`,
        "warning"
      );
      return;
    }

    setIsSaving(true);
    setTestFeedback(null);
    try {
      const res = await fetch("/api/neon-config", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          activeEnv: selectedEnv,
          devUrl: devUrl.trim(),
          prodUrl: prodUrl.trim(),
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        const nextActive: "dev" | "prod" = data.activeEnv === "dev" ? "dev" : "prod";
        setActiveEnv(nextActive);
        setSelectedEnv(nextActive);
        if (data.status) {
          setStatus(data.status);
        }
        onEnvironmentChanged?.(nextActive, data.status);
        showToast?.(
          "Ambiente Ativado",
          data.message ||
            `Conectado ao ambiente de ${nextActive === "prod" ? "Produção" : "Desenvolvimento"} com sucesso!`,
          "success"
        );
      } else {
        showToast?.(
          "Erro ao Ativar Ambiente",
          data.error || "Não foi possível salvar e ativar o ambiente selecionado.",
          "error"
        );
      }
    } catch (err: any) {
      showToast?.("Erro", err?.message || "Falha de comunicação com o servidor.", "error");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="w-full max-w-5xl mx-auto">
      <div className="bg-white rounded-3xl border border-slate-200/90 shadow-sm p-6 sm:p-8">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-100">
          <div className="flex items-start sm:items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-indigo-50 border border-indigo-100/80 text-indigo-600 flex items-center justify-center shrink-0">
              <Unplug size={22} />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-black text-slate-900 tracking-tight">
                Conexão com Banco de Dados Neon (Desenvolvimento &amp; Produção)
              </h2>
              <p className="text-xs sm:text-sm text-slate-500 mt-0.5 leading-relaxed">
                Configure as strings de conexão PostgreSQL do Neon para Desenvolvimento e Produção e selecione qual
                ambiente deve ficar ativo no aplicativo.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => fetchConfigAndStatus(false)}
            disabled={isLoadingStatus}
            className="px-4 py-2.5 rounded-2xl bg-slate-50 hover:bg-slate-100 text-slate-700 border border-slate-200/80 text-xs font-bold flex items-center justify-center gap-2.5 transition-all cursor-pointer shrink-0"
          >
            <RefreshCw size={14} className={cn("text-slate-500", isLoadingStatus && "animate-spin")} />
            <span className="leading-tight text-center">
              Atualizar
              <br className="hidden sm:inline" /> Status
            </span>
          </button>
        </div>

        {/* Status Banner */}
        <div
          className={cn(
            "mt-6 rounded-2xl border px-5 py-4 flex items-center gap-4 transition-all",
            status.online
              ? "bg-emerald-50/60 border-emerald-200/90"
              : "bg-rose-50/60 border-rose-200/90"
          )}
        >
          <div
            className={cn(
              "w-11 h-11 rounded-xl flex items-center justify-center shrink-0",
              status.online ? "bg-emerald-100/80 text-emerald-700" : "bg-rose-100 text-rose-700"
            )}
          >
            <Activity size={20} />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2.5 flex-wrap">
              <span className="text-xs sm:text-sm font-black text-slate-800">
                {status.online
                  ? `Conectado ao Ambiente de ${activeEnv === "prod" ? "Produção" : "Desenvolvimento"}`
                  : `Desconectado do Ambiente de ${activeEnv === "prod" ? "Produção" : "Desenvolvimento"}`}
              </span>
              <span
                className={cn(
                  "px-2.5 py-0.5 rounded-md text-[10px] font-black uppercase tracking-wider text-white",
                  status.online ? "bg-emerald-600" : "bg-rose-600"
                )}
              >
                {status.online ? "ONLINE" : "OFFLINE"}
              </span>
              {status.latencyMs !== null && (
                <span className="text-xs font-medium text-slate-500">({status.latencyMs} ms)</span>
              )}
            </div>
            <p className="text-xs text-slate-600 mt-1 font-medium truncate">
              Host: {status.host || "—"} | Banco: {status.database || "neondb"}
              {status.error ? ` • ${status.error}` : ""}
            </p>
          </div>
        </div>

        {/* Cards: Desenvolvimento & Produção */}
        <div className="mt-5 space-y-5">
          {/* Card 1: Desenvolvimento (Dev) */}
          <div
            className={cn(
              "rounded-2xl p-5 transition-all",
              selectedEnv === "dev"
                ? "border-2 border-emerald-600 bg-white shadow-xs"
                : "border border-slate-200 bg-slate-50/80"
            )}
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
              <div
                onClick={() => setSelectedEnv("dev")}
                className="flex items-center gap-3.5 cursor-pointer select-none"
              >
                {selectedEnv === "dev" ? (
                  <div className="w-6 h-6 rounded-full bg-emerald-600 text-white flex items-center justify-center shrink-0">
                    <Check size={14} strokeWidth={3} />
                  </div>
                ) : (
                  <div className="w-6 h-6 rounded-full border border-slate-300 bg-white shrink-0 hover:border-slate-400 transition-colors" />
                )}
                <div>
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <span className="text-sm sm:text-base font-black text-slate-800">
                      Banco de Dados de Desenvolvimento (Dev)
                    </span>
                    {activeEnv === "dev" && (
                      <span className="px-2.5 py-0.5 rounded-md bg-emerald-600 text-white text-[10px] font-black uppercase tracking-wider">
                        EM USO PELO APP
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Utilizado para testes, simulações e validações de desenvolvimento no Neon.
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2.5 shrink-0">
                {selectedEnv === "dev" ? (
                  <span className="px-4 py-2 rounded-full bg-emerald-600 text-white text-xs font-bold">
                    Ambiente Selecionado
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => setSelectedEnv("dev")}
                    className="px-4 py-2 rounded-full bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 text-xs font-bold transition-all cursor-pointer"
                  >
                    Deixar Ativa
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => handleTestConnection("dev")}
                  disabled={testingEnv === "dev"}
                  className="px-3.5 py-2 rounded-xl bg-slate-100/90 hover:bg-slate-200/70 text-slate-700 text-xs font-bold flex items-center gap-2 transition-all cursor-pointer"
                >
                  <Server size={14} className="text-indigo-600" />
                  <span>{testingEnv === "dev" ? "Testando..." : "Testar Conexão"}</span>
                </button>
              </div>
            </div>

            <div className="relative">
              <input
                type={showDevUrl ? "text" : "password"}
                value={devUrl}
                onChange={(e) => setDevUrl(e.target.value)}
                placeholder="postgresql://usuario:senha@ep-exemplo-dev.sa-east-1.aws.neon.tech/neondb?sslmode=require"
                className="w-full bg-white border border-slate-200 rounded-xl pl-4 pr-11 py-3 text-xs sm:text-sm text-slate-800 font-mono outline-none focus:border-indigo-500 transition-all"
              />
              <button
                type="button"
                onClick={() => setShowDevUrl((prev) => !prev)}
                className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 transition-colors cursor-pointer"
                title={showDevUrl ? "Ocultar string de conexão" : "Mostrar string de conexão"}
              >
                {showDevUrl ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>

            {testFeedback && testFeedback.env === "dev" && (
              <div
                className={cn(
                  "mt-2.5 px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-2",
                  testFeedback.success
                    ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
                    : "bg-rose-50 text-rose-700 border border-rose-200"
                )}
              >
                {testFeedback.success ? <CheckCircle2 size={14} /> : <AlertCircle size={14} />}
                <span>{testFeedback.message}</span>
              </div>
            )}
          </div>

          {/* Card 2: Produção (Prod) */}
          <div
            className={cn(
              "rounded-2xl p-5 transition-all",
              selectedEnv === "prod"
                ? "border-2 border-emerald-600 bg-white shadow-xs"
                : "border border-slate-200 bg-slate-50/80"
            )}
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
              <div
                onClick={() => setSelectedEnv("prod")}
                className="flex items-center gap-3.5 cursor-pointer select-none"
              >
                {selectedEnv === "prod" ? (
                  <div className="w-6 h-6 rounded-full bg-emerald-600 text-white flex items-center justify-center shrink-0">
                    <Check size={14} strokeWidth={3} />
                  </div>
                ) : (
                  <div className="w-6 h-6 rounded-full border border-slate-300 bg-white shrink-0 hover:border-slate-400 transition-colors" />
                )}
                <div>
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <span className="text-sm sm:text-base font-black text-slate-800">
                      Banco de Dados de Produção (Prod)
                    </span>
                    {activeEnv === "prod" && (
                      <span className="px-2.5 py-0.5 rounded-md bg-emerald-600 text-white text-[10px] font-black uppercase tracking-wider">
                        EM USO PELO APP
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Base principal oficial do aplicativo em produção no Neon.
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2.5 shrink-0">
                {selectedEnv === "prod" ? (
                  <span className="px-4 py-2 rounded-full bg-emerald-600 text-white text-xs font-bold">
                    Ambiente Selecionado
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => setSelectedEnv("prod")}
                    className="px-4 py-2 rounded-full bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 text-xs font-bold transition-all cursor-pointer"
                  >
                    Deixar Ativa
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => handleTestConnection("prod")}
                  disabled={testingEnv === "prod"}
                  className="px-3.5 py-2 rounded-xl bg-slate-100/90 hover:bg-slate-200/70 text-slate-700 text-xs font-bold flex items-center gap-2 transition-all cursor-pointer"
                >
                  <Server size={14} className="text-indigo-600" />
                  <span>{testingEnv === "prod" ? "Testando..." : "Testar Conexão"}</span>
                </button>
              </div>
            </div>

            <div className="relative">
              <input
                type={showProdUrl ? "text" : "password"}
                value={prodUrl}
                onChange={(e) => setProdUrl(e.target.value)}
                placeholder="postgresql://usuario:senha@ep-exemplo-prod.sa-east-1.aws.neon.tech/neondb?sslmode=require"
                className="w-full bg-white border border-slate-200 rounded-xl pl-4 pr-11 py-3 text-xs sm:text-sm text-slate-800 font-mono outline-none focus:border-indigo-500 transition-all"
              />
              <button
                type="button"
                onClick={() => setShowProdUrl((prev) => !prev)}
                className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 transition-colors cursor-pointer"
                title={showProdUrl ? "Ocultar string de conexão" : "Mostrar string de conexão"}
              >
                {showProdUrl ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>

            {testFeedback && testFeedback.env === "prod" && (
              <div
                className={cn(
                  "mt-2.5 px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-2",
                  testFeedback.success
                    ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
                    : "bg-rose-50 text-rose-700 border border-rose-200"
                )}
              >
                {testFeedback.success ? <CheckCircle2 size={14} /> : <AlertCircle size={14} />}
                <span>{testFeedback.message}</span>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="mt-6 pt-5 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <p className="text-xs text-slate-500 leading-relaxed max-w-xl">
            Ao salvar, o aplicativo passará a utilizar imediatamente a string marcada como{" "}
            <strong className="text-slate-700 font-bold">
              {selectedEnv === "prod" ? "Produção" : "Desenvolvimento"}
            </strong>{" "}
            para todas as consultas e gravações no banco Neon.
          </p>

          <button
            type="button"
            onClick={handleSaveAndActivate}
            disabled={isSaving}
            className="px-6 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white text-xs sm:text-sm font-bold flex items-center justify-center gap-2.5 shadow-md shadow-indigo-600/20 transition-all cursor-pointer shrink-0"
          >
            <ShieldCheck size={17} />
            <span>
              {isSaving
                ? "Salvando e Ativando..."
                : selectedEnv === "prod"
                ? "Salvar e Ativar Produção"
                : "Salvar e Ativar Desenvolvimento"}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};
