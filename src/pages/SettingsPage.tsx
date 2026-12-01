import { useState } from "react";
import { Check, Loader2, Monitor, Moon, Sun } from "lucide-react";
import { useAuth } from "../contexts/AuthContext";
import type { ThemePreference } from "../repositories/profileRepository";

const THEME_OPTIONS: Array<{
  id: ThemePreference;
  title: string;
  description: string;
  icon: typeof Sun;
}> = [
  {
    id: "claro",
    title: "Claro",
    description:
      "Fundo claro com alto contraste, ideal para leitura rápida durante o dia e no canteiro.",
    icon: Sun,
  },
  {
    id: "escuro",
    title: "Escuro",
    description:
      "Tons escuros confortáveis para uso em ambientes com pouca luz e menor cansaço visual.",
    icon: Moon,
  },
  {
    id: "automatico",
    title: "Automático",
    description:
      "Acompanha automaticamente o tema claro ou escuro configurado no seu sistema.",
    icon: Monitor,
  },
];

export function SettingsPage() {
  const { themePreference, resolvedTheme, setThemePreference } = useAuth();
  const [savingPref, setSavingPref] = useState<ThemePreference | null>(null);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const handleSelectTheme = async (pref: ThemePreference) => {
    if (pref === themePreference || savingPref) return;
    setFeedback(null);
    setSavingPref(pref);
    try {
      await setThemePreference(pref);
      setFeedback({
        type: "success",
        text: "Preferência de aparência salva na sua conta.",
      });
    } catch {
      setFeedback({
        type: "error",
        text: "Não foi possível sincronizar o tema com o servidor. Tente novamente.",
      });
    } finally {
      setSavingPref(null);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-slate-100">
          Configurações
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Suas preferências ficam salvas no seu perfil do EcoLar e em cache local neste dispositivo.
        </p>
      </div>

      <section className="space-y-5 rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col justify-between gap-2 border-b border-slate-100 pb-4 dark:border-slate-800 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
              Aparência
            </h2>
            <p className="mt-0.5 text-sm text-slate-600 dark:text-slate-400">
              Escolha entre modo Claro, Escuro ou Automático (sistema).
            </p>
          </div>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            Tema ativo agora:{" "}
            <strong className="font-semibold text-slate-800 dark:text-slate-200">
              {resolvedTheme === "dark" ? "Escuro" : "Claro"}
            </strong>
          </span>
        </div>

        <div
          className="grid grid-cols-1 gap-4 md:grid-cols-3"
          role="radiogroup"
          aria-label="Opções de aparência"
        >
          {THEME_OPTIONS.map((opt) => {
            const Icon = opt.icon;
            const selected = themePreference === opt.id;
            const isSavingThis = savingPref === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                role="radio"
                aria-checked={selected}
                disabled={savingPref !== null}
                onClick={() => void handleSelectTheme(opt.id)}
                className={`flex cursor-pointer flex-col justify-between gap-4 rounded-xl border p-5 text-left transition-colors disabled:cursor-not-allowed ${
                  selected
                    ? "border-emerald-700 bg-emerald-50/70 dark:border-emerald-500 dark:bg-emerald-950/40"
                    : "border-slate-200 bg-white hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:hover:bg-slate-800/60"
                }`}
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <div
                      className={`flex h-9 w-9 items-center justify-center rounded-lg ${
                        selected
                          ? "bg-emerald-700 text-white dark:bg-emerald-600"
                          : "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300"
                      }`}
                    >
                      {isSavingThis ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Icon className="h-4 w-4" />
                      )}
                    </div>
                    {selected && (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                        <Check className="h-3.5 w-3.5" />
                        Selecionado
                      </span>
                    )}
                  </div>

                  <div>
                    <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                      {opt.title}
                    </h3>
                    <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                      {opt.description}
                    </p>
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        {feedback && (
          <p
            className={`rounded-lg p-3 text-xs font-medium ${
              feedback.type === "success"
                ? "bg-emerald-50 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300"
                : "bg-red-50 text-red-800 dark:bg-red-950/40 dark:text-red-200"
            }`}
            role={feedback.type === "error" ? "alert" : "status"}
          >
            {feedback.text}
          </p>
        )}
      </section>
    </div>
  );
}
