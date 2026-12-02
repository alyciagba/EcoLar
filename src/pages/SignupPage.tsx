import { type FormEvent, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  Check,
  Eye,
  EyeOff,
  Leaf,
  Loader2,
  LockKeyhole,
  Mail,
  UserRound,
  X,
} from "lucide-react";
import { useAuth } from "../contexts/AuthContext";
import { evaluatePasswordStrength } from "../utils/passwordValidation";

export function SignupPage() {
  const { signUp } = useAuth();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const passwordCheck = useMemo(() => evaluatePasswordStrength(password), [password]);
  const passwordsMatch = confirmPassword.length > 0 && password === confirmPassword;

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSubmitting) return;

    setErrorMessage(null);

    if (!fullName.trim()) {
      setErrorMessage("Informe seu nome para continuar.");
      return;
    }

    if (!email.trim() || !email.includes("@")) {
      setErrorMessage("Informe um endereço de e-mail válido.");
      return;
    }

    if (!passwordCheck.isValid) {
      setErrorMessage(
        "A senha precisa ter no mínimo 8 caracteres, com letra maiúscula, letra minúscula e número."
      );
      return;
    }

    if (password !== confirmPassword) {
      setErrorMessage("A confirmação de senha não coincide com a senha informada.");
      return;
    }

    setIsSubmitting(true);
    try {
      const targetRoute = await signUp(fullName, email, password);
      navigate(targetRoute, { replace: true });
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : "Não foi possível criar sua conta. Tente novamente."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const inputClass =
    "w-full min-h-11 rounded-lg border border-slate-300 bg-white pl-10 pr-3.5 py-2.5 text-base text-slate-900 outline-none transition focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/20 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 md:text-sm";

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-4 py-8 text-slate-900 dark:bg-slate-950 dark:text-slate-100 sm:px-6">
      <div className="mb-4 w-full max-w-md">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 transition hover:text-emerald-800 dark:text-slate-400 dark:hover:text-emerald-400"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Voltar para a página inicial
        </Link>
      </div>

      <section className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-9">
        <div className="mb-7 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-700 text-white dark:bg-emerald-600">
            <Leaf className="h-5 w-5" />
          </div>
          <div>
            <span className="font-display text-xl font-bold tracking-tight">EcoLar</span>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Gestão de obras sustentáveis
            </p>
          </div>
        </div>

        <h1 className="font-display text-2xl font-bold">Crie sua conta</h1>
        <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
          Cadastre-se para iniciar o planejamento da sua obra com dados privados e seguros.
        </p>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4" noValidate>
          <div>
            <label htmlFor="signup-name" className="mb-1.5 block text-sm font-medium">
              Nome completo
            </label>
            <div className="relative">
              <UserRound className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="signup-name"
                name="fullName"
                type="text"
                autoComplete="name"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className={inputClass}
                placeholder="Seu nome"
              />
            </div>
          </div>

          <div>
            <label htmlFor="signup-email" className="mb-1.5 block text-sm font-medium">
              E-mail
            </label>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="signup-email"
                name="email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className={inputClass}
                placeholder="voce@exemplo.com"
              />
            </div>
          </div>

          <div>
            <label htmlFor="signup-password" className="mb-1.5 block text-sm font-medium">
              Senha
            </label>
            <div className="relative">
              <LockKeyhole className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="signup-password"
                name="password"
                type={showPassword ? "text" : "password"}
                autoComplete="new-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className={`${inputClass} pr-11`}
                placeholder="Crie uma senha forte"
                aria-describedby="password-requirements"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? "Ocultar senha" : "Mostrar senha"}
                aria-pressed={showPassword}
                tabIndex={0}
                className="absolute right-1 top-1/2 inline-flex h-9 w-9 -translate-y-1/2 cursor-pointer items-center justify-center rounded-md text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/30 dark:text-slate-400 dark:hover:bg-slate-700/70 dark:hover:text-slate-200"
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Eye className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
            </div>

            <ul
              id="password-requirements"
              className="mt-2.5 space-y-1 rounded-lg bg-slate-50 p-3 text-xs dark:bg-slate-800/70"
            >
              {passwordCheck.rules.map((rule) => (
                <li
                  key={rule.id}
                  className={`flex items-center gap-2 ${
                    rule.valid
                      ? "text-emerald-700 dark:text-emerald-400"
                      : "text-slate-500 dark:text-slate-400"
                  }`}
                >
                  {rule.valid ? (
                    <Check className="h-3.5 w-3.5 shrink-0" />
                  ) : (
                    <X className="h-3.5 w-3.5 shrink-0 opacity-60" />
                  )}
                  <span>{rule.label}</span>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <label htmlFor="signup-confirm" className="mb-1.5 block text-sm font-medium">
              Confirmar senha
            </label>
            <div className="relative">
              <LockKeyhole className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="signup-confirm"
                name="confirmPassword"
                type={showConfirmPassword ? "text" : "password"}
                autoComplete="new-password"
                required
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className={`${inputClass} pr-11`}
                placeholder="Repita sua senha"
              />
              <button
                type="button"
                onClick={() => setShowConfirmPassword((prev) => !prev)}
                aria-label={
                  showConfirmPassword
                    ? "Ocultar confirmação de senha"
                    : "Mostrar confirmação de senha"
                }
                aria-pressed={showConfirmPassword}
                tabIndex={0}
                className="absolute right-1 top-1/2 inline-flex h-9 w-9 -translate-y-1/2 cursor-pointer items-center justify-center rounded-md text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/30 dark:text-slate-400 dark:hover:bg-slate-700/70 dark:hover:text-slate-200"
              >
                {showConfirmPassword ? (
                  <EyeOff className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Eye className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
            </div>
            {confirmPassword.length > 0 && !passwordsMatch && (
              <p className="mt-1 text-xs text-red-700 dark:text-red-400">
                As senhas ainda não coincidem.
              </p>
            )}
          </div>

          {errorMessage && (
            <p
              className="rounded-lg bg-red-50 p-3.5 text-sm leading-relaxed text-red-800 dark:bg-red-950/40 dark:text-red-200"
              role="alert"
            >
              {errorMessage}
            </p>
          )}

          <button
            type="submit"
            disabled={
              isSubmitting ||
              !fullName.trim() ||
              !email.trim() ||
              !passwordCheck.isValid ||
              !passwordsMatch
            }
            className="mt-2 inline-flex min-h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-emerald-700 px-5 py-3 text-sm font-semibold text-white transition hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-60 dark:bg-emerald-600 dark:hover:bg-emerald-500"
          >
            {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
            {isSubmitting ? "Criando conta..." : "Criar conta"}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-slate-600 dark:text-slate-400">
          Já possui uma conta?{" "}
          <Link
            to="/login"
            className="font-semibold text-emerald-800 hover:underline dark:text-emerald-400"
          >
            Fazer login
          </Link>
        </p>
      </section>
    </main>
  );
}
