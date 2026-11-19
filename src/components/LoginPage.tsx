import React, { useState } from "react";
import { useAuth } from "../lib/auth";
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  Eye,
  EyeOff,
  Lock,
  Mail,
  ShieldAlert,
  ShieldCheck,
  User,
  UserPlus,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";

export interface LoginPageProps {
  redirectLabel?: string | null;
  onAuthSuccess?: () => void;
}

export function LoginPage({ redirectLabel, onAuthSuccess }: LoginPageProps = {}) {
  const { loginWithCredentials, registerParticipant } = useAuth();
  const [authMode, setAuthMode] = useState<"login" | "register">(() => {
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      const mode = (params.get("mode") || params.get("modo") || "").toLowerCase();
      if (mode === "register" || mode === "cadastro" || params.get("cadastro") === "1") {
        return "register";
      }
    }
    return "login";
  });

  // Login form state
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  // Registration form state
  const [regName, setRegName] = useState("");
  const [regEmail, setRegEmail] = useState("");
  const [regPassword, setRegPassword] = useState("");
  const [regConfirmPassword, setRegConfirmPassword] = useState("");
  const [showRegPassword, setShowRegPassword] = useState(false);

  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  const handleModeSwitch = (mode: "login" | "register") => {
    setAuthMode(mode);
    setErrorMsg("");
  };

  const handleLogin = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!email.trim() || !password.trim()) {
      setErrorMsg("Por favor, informe seu e-mail e sua senha.");
      return;
    }

    setIsLoading(true);
    setErrorMsg("");

    const result = await loginWithCredentials(email, password);
    setIsLoading(false);

    if (!result.success) {
      setErrorMsg(result.error || "E-mail ou senha incorretos.");
    } else {
      onAuthSuccess?.();
    }
  };

  const handleRegister = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!regName.trim() || !regEmail.trim() || !regPassword.trim()) {
      setErrorMsg("Por favor, preencha seu nome completo, e-mail e senha.");
      return;
    }
    if (regPassword.trim().length < 4) {
      setErrorMsg("A senha deve conter pelo menos 4 caracteres.");
      return;
    }
    if (regPassword !== regConfirmPassword) {
      setErrorMsg("A confirmação de senha não confere com a senha informada.");
      return;
    }

    setIsLoading(true);
    setErrorMsg("");

    const result = await registerParticipant({
      name: regName.trim(),
      email: regEmail.trim(),
      password: regPassword,
    });
    setIsLoading(false);

    if (!result.success) {
      setErrorMsg(result.error || "Não foi possível concluir o cadastro.");
    } else {
      onAuthSuccess?.();
    }
  };

  return (
    <div className="relative min-h-dvh w-full overflow-x-hidden overflow-y-auto bg-[#07101d] font-sans text-white">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_12%_12%,rgba(69,196,246,0.20),transparent_30%),radial-gradient(circle_at_82%_84%,rgba(26,62,138,0.26),transparent_36%)]" />
      <div className="pointer-events-none absolute inset-0 opacity-[0.13] [background-image:linear-gradient(rgba(148,163,184,0.12)_1px,transparent_1px),linear-gradient(90deg,rgba(148,163,184,0.12)_1px,transparent_1px)] [background-size:64px_64px] [mask-image:linear-gradient(to_bottom,black,transparent_78%)]" />
      <div className="pointer-events-none absolute -left-32 top-1/3 h-[520px] w-[520px] rounded-full bg-sky-500/10 blur-[120px]" />

      <main className="relative z-10 mx-auto grid min-h-dvh w-full max-w-[1440px] box-border grid-cols-1 items-center gap-8 px-5 py-8 sm:px-8 lg:grid-cols-[minmax(0,1.08fr)_minmax(420px,0.72fr)] lg:gap-16 lg:px-12 xl:gap-24 xl:px-20">
        <motion.section
          initial={{ opacity: 0, x: -24 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.65, ease: "easeOut" }}
          className="hidden min-w-0 flex-col justify-center lg:flex"
          aria-label="Identidade SAE"
        >
          <div className="flex items-end gap-6">
            <img
              src="/brand/sae-symbol-clean.png"
              alt="Símbolo SAE"
              referrerPolicy="no-referrer"
              className="h-36 w-36 shrink-0 object-contain xl:h-44 xl:w-44 drop-shadow-[0_15px_30px_rgba(0,145,218,0.25)]"
            />
            <span className="pb-5 text-[5.25rem] font-black leading-none tracking-[-0.075em] text-white xl:text-[6.5rem]">
              SAE
            </span>
          </div>

          <div className="mt-7 max-w-2xl">
            <div className="mb-6 h-px w-full bg-gradient-to-r from-sky-400/70 via-sky-400/15 to-transparent" />
            <p className="text-xs font-black uppercase tracking-[0.32em] text-sky-300">
              Sistema Gerencial
            </p>
            <h1 className="mt-4 max-w-xl text-4xl font-semibold leading-[1.08] tracking-[-0.04em] text-slate-50 xl:text-5xl">
              Informação integrada para decisões mais seguras.
            </h1>
            <p className="mt-5 max-w-xl text-base font-medium leading-7 text-slate-400">
              Planejamento, regulação e acompanhamento operacional da
              Superintendência de Abastecimento de Água e Esgoto.
            </p>
          </div>

          <div className="mt-9 flex flex-wrap gap-3 text-xs font-bold text-slate-300">
            {["Planejamento", "Regulação", "Fiscalização", "Qualidade do Atendimento"].map((label) => (
              <span
                key={label}
                className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.045] px-4 py-2.5 backdrop-blur-sm shadow-sm"
              >
                <CheckCircle2 size={14} className="text-emerald-400" />
                {label}
              </span>
            ))}
          </div>
        </motion.section>

        <motion.section
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.08, ease: "easeOut" }}
          className="mx-auto min-w-0 max-w-full"
          style={{ width: "min(510px, calc(100vw - 2.5rem))" }}
          aria-label="Acesso ao sistema"
        >
          <div className="mb-6 flex items-center justify-center gap-3 lg:hidden">
            <img
              src="/brand/sae-symbol-clean.png"
              alt="Símbolo SAE"
              referrerPolicy="no-referrer"
              className="h-14 w-14 shrink-0 object-contain"
            />
            <div>
              <p className="text-2xl font-black tracking-[-0.04em] text-white">SAE</p>
              <p className="text-[9px] font-black uppercase tracking-[0.24em] text-sky-300">
                Sistema Gerencial
              </p>
            </div>
          </div>

          <div className="w-full max-w-full overflow-hidden rounded-[2rem] border border-white/10 bg-[#0d1829]/90 shadow-[0_35px_100px_-30px_rgba(0,0,0,0.85)] backdrop-blur-2xl">
            <div className="border-b border-white/[0.075] px-5 pb-5 pt-6 sm:px-8 sm:pb-6 sm:pt-7">
              <div className="flex items-center gap-4">
                <img
                  src="/brand/sae-symbol-clean.png"
                  alt="Símbolo SAE"
                  referrerPolicy="no-referrer"
                  className="h-14 w-14 shrink-0 object-contain"
                />
                <div className="min-w-0">
                  <div className="mb-1 flex items-center gap-1.5 text-[9px] font-black uppercase tracking-[0.26em] text-sky-300">
                    <ShieldCheck size={12} />
                    Acesso seguro
                  </div>
                  <h2 className="text-2xl font-black tracking-[-0.035em] text-white">
                    {authMode === "login" ? "Entrar no sistema" : "Cadastro de Participante"}
                  </h2>
                  <p className="mt-1 text-xs font-medium leading-5 text-slate-400">
                    {authMode === "login"
                      ? "Use suas credenciais para acessar o painel completo."
                      : "Crie sua conta para participar das consultas públicas e tomadas de subsídios."}
                  </p>
                </div>
              </div>

              {/* Segmented Switch: Entrar vs Cadastrar-se */}
              <div className="mt-5 grid grid-cols-2 gap-1.5 rounded-xl border border-white/10 bg-[#08111f] p-1">
                <button
                  type="button"
                  onClick={() => handleModeSwitch("login")}
                  className={`flex cursor-pointer items-center justify-center gap-2 rounded-lg py-2.5 text-xs font-extrabold uppercase tracking-wider transition-all ${
                    authMode === "login"
                      ? "bg-[#1A3E8A] text-white shadow-sm"
                      : "text-slate-400 hover:text-white"
                  }`}
                >
                  <Lock size={13} />
                  Entrar
                </button>
                <button
                  type="button"
                  onClick={() => handleModeSwitch("register")}
                  className={`flex cursor-pointer items-center justify-center gap-2 rounded-lg py-2.5 text-xs font-extrabold uppercase tracking-wider transition-all ${
                    authMode === "register"
                      ? "bg-[#1A3E8A] text-white shadow-sm"
                      : "text-slate-400 hover:text-white"
                  }`}
                >
                  <UserPlus size={13} />
                  Cadastrar-se
                </button>
              </div>
            </div>

            <div className="px-5 py-6 sm:px-8 sm:py-7">
              {redirectLabel && (
                <div className="mb-4 flex items-start gap-2.5 rounded-xl border border-sky-400/25 bg-sky-400/10 p-3.5 text-xs leading-relaxed text-sky-100">
                  <ArrowRight className="mt-0.5 shrink-0 text-sky-300" size={15} />
                  <span>
                    Após {authMode === "login" ? "o login" : "concluir o cadastro"}, você será direcionado automaticamente para{" "}
                    <strong className="font-bold text-white">{redirectLabel}</strong>.
                  </span>
                </div>
              )}

              <AnimatePresence mode="wait">
                {errorMsg && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: "auto" }}
                    exit={{ opacity: 0, height: 0 }}
                    role="alert"
                    aria-live="polite"
                    className="mb-4 flex items-start gap-2.5 rounded-xl border border-rose-400/20 bg-rose-400/10 p-3.5 text-xs font-bold leading-relaxed text-rose-100"
                  >
                    <ShieldAlert className="mt-0.5 shrink-0 text-rose-300" size={16} />
                    <span>{errorMsg}</span>
                  </motion.div>
                )}
              </AnimatePresence>

              {authMode === "login" ? (
                <form onSubmit={handleLogin} className="space-y-4">
                  <div className="space-y-2">
                    <label
                      htmlFor="login-email"
                      className="block text-xs font-bold text-slate-200"
                    >
                      E-mail ou usuário
                    </label>
                    <div className="relative">
                      <Mail
                        size={16}
                        className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate-500"
                      />
                      <input
                        id="login-email"
                        name="email"
                        type="email"
                        autoComplete="username"
                        required
                        value={email}
                        disabled={isLoading}
                        onChange={(event) => setEmail(event.target.value)}
                        placeholder="exemplo@email.com"
                        className="w-full rounded-xl border border-white/10 bg-[#1a2940] py-3.5 pl-11 pr-4 text-sm font-semibold text-white outline-none transition-all placeholder:text-slate-500 focus:border-sky-400/70 focus:bg-[#1d2e48] focus:ring-4 focus:ring-sky-400/10 disabled:opacity-50"
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <label
                      htmlFor="login-password"
                      className="block text-xs font-bold text-slate-200"
                    >
                      Senha de acesso
                    </label>
                    <div className="relative">
                      <Lock
                        size={16}
                        className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate-500"
                      />
                      <input
                        id="login-password"
                        name="password"
                        type={showPassword ? "text" : "password"}
                        autoComplete="current-password"
                        required
                        maxLength={24}
                        value={password}
                        disabled={isLoading}
                        onChange={(event) => setPassword(event.target.value)}
                        placeholder="••••"
                        className="w-full rounded-xl border border-white/10 bg-[#1a2940] py-3.5 pl-11 pr-12 font-mono text-sm font-extrabold tracking-[0.28em] text-white outline-none transition-all placeholder:text-slate-500 focus:border-sky-400/70 focus:bg-[#1d2e48] focus:ring-4 focus:ring-sky-400/10 disabled:opacity-50"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((visible) => !visible)}
                        aria-label={showPassword ? "Ocultar senha" : "Mostrar senha"}
                        aria-pressed={showPassword}
                        className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-slate-500 transition-colors hover:bg-white/5 hover:text-slate-200"
                      >
                        {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={isLoading}
                    className="group flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#1A3E8A] hover:bg-[#122C66] px-5 py-3.5 text-xs font-black uppercase tracking-[0.18em] text-white shadow-[0_16px_35px_-16px_rgba(26,62,138,0.6)] transition-all disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {isLoading ? (
                      <>
                        <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                        Autenticando...
                      </>
                    ) : (
                      <>
                        Entrar
                        <ArrowRight
                          size={15}
                          className="transition-transform group-hover:translate-x-0.5"
                        />
                      </>
                    )}
                  </button>

                  <div className="pt-2 text-center">
                    <button
                      type="button"
                      onClick={() => handleModeSwitch("register")}
                      className="cursor-pointer text-xs font-semibold text-sky-300 transition-colors hover:text-sky-200 hover:underline"
                    >
                      Não possui conta? Cadastre-se como Participante
                    </button>
                  </div>
                </form>
              ) : (
                <form onSubmit={handleRegister} className="space-y-3.5">
                  <div className="flex items-center justify-between rounded-xl border border-emerald-400/20 bg-emerald-400/10 px-3.5 py-2.5 text-[11px] text-emerald-100">
                    <span className="flex items-center gap-1.5 font-semibold">
                      <User size={13} className="text-emerald-300" />
                      Papel: <strong className="font-bold text-white">Participante</strong>
                    </span>
                    <span aria-hidden="true" className="text-emerald-300/50">·</span>
                    <span className="flex items-center gap-1.5 font-semibold">
                      <Building2 size={13} className="text-emerald-300" />
                      Área: <strong className="font-bold text-white">EXTERNA/EX</strong>
                    </span>
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="register-name"
                      className="block text-xs font-bold text-slate-200"
                    >
                      Nome completo
                    </label>
                    <div className="relative">
                      <User
                        size={16}
                        className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate-500"
                      />
                      <input
                        id="register-name"
                        name="name"
                        type="text"
                        autoComplete="name"
                        required
                        value={regName}
                        disabled={isLoading}
                        onChange={(event) => setRegName(event.target.value)}
                        placeholder="Informe seu nome completo"
                        className="w-full rounded-xl border border-white/10 bg-[#1a2940] py-3 pl-11 pr-4 text-sm font-semibold text-white outline-none transition-all placeholder:text-slate-500 focus:border-sky-400/70 focus:bg-[#1d2e48] focus:ring-4 focus:ring-sky-400/10 disabled:opacity-50"
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="register-email"
                      className="block text-xs font-bold text-slate-200"
                    >
                      E-mail
                    </label>
                    <div className="relative">
                      <Mail
                        size={16}
                        className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate-500"
                      />
                      <input
                        id="register-email"
                        name="email"
                        type="email"
                        autoComplete="email"
                        required
                        value={regEmail}
                        disabled={isLoading}
                        onChange={(event) => setRegEmail(event.target.value)}
                        placeholder="seuemail@exemplo.com"
                        className="w-full rounded-xl border border-white/10 bg-[#1a2940] py-3 pl-11 pr-4 text-sm font-semibold text-white outline-none transition-all placeholder:text-slate-500 focus:border-sky-400/70 focus:bg-[#1d2e48] focus:ring-4 focus:ring-sky-400/10 disabled:opacity-50"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <label
                        htmlFor="register-password"
                        className="block text-xs font-bold text-slate-200"
                      >
                        Senha
                      </label>
                      <div className="relative">
                        <Lock
                          size={15}
                          className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500"
                        />
                        <input
                          id="register-password"
                          name="password"
                          type={showRegPassword ? "text" : "password"}
                          autoComplete="new-password"
                          required
                          maxLength={24}
                          value={regPassword}
                          disabled={isLoading}
                          onChange={(event) => setRegPassword(event.target.value)}
                          placeholder="Mín. 4 dígitos"
                          className="w-full rounded-xl border border-white/10 bg-[#1a2940] py-3 pl-10 pr-10 text-sm font-semibold text-white outline-none transition-all placeholder:text-slate-500 focus:border-sky-400/70 focus:bg-[#1d2e48] focus:ring-4 focus:ring-sky-400/10 disabled:opacity-50"
                        />
                        <button
                          type="button"
                          onClick={() => setShowRegPassword((visible) => !visible)}
                          aria-label={showRegPassword ? "Ocultar senha" : "Mostrar senha"}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1 text-slate-500 transition-colors hover:bg-white/5 hover:text-slate-200"
                        >
                          {showRegPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                        </button>
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <label
                        htmlFor="register-confirm-password"
                        className="block text-xs font-bold text-slate-200"
                      >
                        Confirmar senha
                      </label>
                      <div className="relative">
                        <Lock
                          size={15}
                          className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500"
                        />
                        <input
                          id="register-confirm-password"
                          name="confirmPassword"
                          type={showRegPassword ? "text" : "password"}
                          autoComplete="new-password"
                          required
                          maxLength={24}
                          value={regConfirmPassword}
                          disabled={isLoading}
                          onChange={(event) => setRegConfirmPassword(event.target.value)}
                          placeholder="Repita a senha"
                          className="w-full rounded-xl border border-white/10 bg-[#1a2940] py-3 pl-10 pr-4 text-sm font-semibold text-white outline-none transition-all placeholder:text-slate-500 focus:border-sky-400/70 focus:bg-[#1d2e48] focus:ring-4 focus:ring-sky-400/10 disabled:opacity-50"
                        />
                      </div>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={isLoading}
                    className="group mt-1 flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 px-5 py-3.5 text-xs font-black uppercase tracking-[0.18em] text-white shadow-[0_16px_35px_-16px_rgba(16,185,129,0.55)] transition-all disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {isLoading ? (
                      <>
                        <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                        Cadastrando...
                      </>
                    ) : (
                      <>
                        <UserPlus size={15} />
                        Cadastrar e Acessar
                        <ArrowRight
                          size={15}
                          className="transition-transform group-hover:translate-x-0.5"
                        />
                      </>
                    )}
                  </button>

                  <div className="pt-1 text-center">
                    <button
                      type="button"
                      onClick={() => handleModeSwitch("login")}
                      className="cursor-pointer text-xs font-semibold text-sky-300 transition-colors hover:text-sky-200 hover:underline"
                    >
                      Já possui cadastro? Faça login
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>

          <p className="mt-5 flex items-center justify-center gap-2 text-center text-[10px] font-semibold text-slate-600">
            <Lock size={11} />
            Ambiente institucional com acesso controlado
          </p>
        </motion.section>
      </main>
    </div>
  );
}

