import { useState } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import {
  BarChart3,
  Bell,
  ClipboardList,
  FolderKanban,
  Hammer,
  LayoutDashboard,
  Leaf,
  Menu,
  Settings,
  UserRound,
  Wallet,
  X,
} from "lucide-react";
import { useAuth } from "../../contexts/AuthContext";

// Exatamente as 8 seções principais definidas no Documento Mestre (Perfil fica fora, no ícone da conta)
export const MAIN_NAV_ITEMS = [
  { to: "/app/inicio", label: "Início", shortLabel: "Início", icon: LayoutDashboard },
  { to: "/app/obras", label: "Minhas Obras", shortLabel: "Obras", icon: FolderKanban },
  { to: "/app/planejamento", label: "Planejamento", shortLabel: "Plano", icon: ClipboardList },
  {
    to: "/app/acompanhamento",
    label: "Acompanhamento da Obra",
    shortLabel: "Obra",
    icon: Hammer,
  },
  { to: "/app/gastos", label: "Gastos e Materiais", shortLabel: "Gastos", icon: Wallet },
  { to: "/app/impacto", label: "Economia e Impacto", shortLabel: "Impacto", icon: BarChart3 },
  { to: "/app/alertas", label: "Alertas", shortLabel: "Alertas", icon: Bell },
  { to: "/app/configuracoes", label: "Configurações", shortLabel: "Ajustes", icon: Settings },
] as const;

const MOBILE_BOTTOM_ITEMS = [
  MAIN_NAV_ITEMS[0], // Início
  MAIN_NAV_ITEMS[1], // Minhas Obras
  MAIN_NAV_ITEMS[3], // Acompanhamento
  MAIN_NAV_ITEMS[4], // Gastos
];

function getInitials(name: string | undefined | null): string {
  const clean = (name ?? "").trim();
  if (!clean) return "U";
  const parts = clean.split(/\s+/).slice(0, 2);
  return parts.map((p) => p[0]?.toUpperCase() ?? "").join("") || "U";
}

export function AppLayout() {
  const {
    profile,
    avatarUrl,
    projects,
    activeProject,
    selectActiveProject,
    refreshAvatarUrl,
  } = useAuth();
  const location = useLocation();

  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [avatarLoadError, setAvatarLoadError] = useState(false);
  const [switchingProject, setSwitchingProject] = useState(false);

  const handleProjectChange = async (nextId: string) => {
    if (!nextId || nextId === activeProject?.id) return;
    setSwitchingProject(true);
    try {
      await selectActiveProject(nextId);
    } finally {
      setSwitchingProject(false);
    }
  };

  const handleAvatarError = async () => {
    const refreshed = await refreshAvatarUrl();
    if (!refreshed) {
      setAvatarLoadError(true);
    }
  };

  const isProfileActive = location.pathname === "/app/perfil";
  const openAlertsCount = activeProject?.openAlertsCount ?? 0;

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      {/* Sidebar Desktop (exatamente 8 seções principais) */}
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col border-r border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900 lg:flex">
        <div className="flex h-16 items-center gap-2.5 border-b border-slate-200 px-5 dark:border-slate-800">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-700 text-white dark:bg-emerald-600">
            <Leaf className="h-4 w-4" />
          </div>
          <span className="font-display text-lg font-bold tracking-tight">EcoLar</span>
          <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
            Beta
          </span>
        </div>

        <nav
          className="flex-1 space-y-1 overflow-y-auto px-3 py-4"
          aria-label="Navegação principal"
        >
          {MAIN_NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  `flex items-center justify-between gap-2 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                    isActive
                      ? "bg-emerald-50 text-emerald-900 dark:bg-emerald-950/70 dark:text-emerald-300"
                      : "text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-slate-100"
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    <span className="flex min-w-0 items-center gap-2.5">
                      <Icon
                        className={`h-4 w-4 shrink-0 ${
                          isActive
                            ? "text-emerald-700 dark:text-emerald-400"
                            : "text-slate-500 dark:text-slate-400"
                        }`}
                      />
                      <span className="truncate">{item.label}</span>
                    </span>
                    {item.to === "/app/alertas" && openAlertsCount > 0 && (
                      <span className="rounded-full bg-red-100 px-1.5 py-0.5 font-mono text-[11px] font-semibold tabular-nums text-red-700 dark:bg-red-950 dark:text-red-300">
                        {openAlertsCount}
                      </span>
                    )}
                  </>
                )}
              </NavLink>
            );
          })}
        </nav>

        <div className="border-t border-slate-200 p-4 dark:border-slate-800">
          {activeProject ? (
            <div className="rounded-lg bg-slate-50 p-3 dark:bg-slate-800/70">
              <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                Obra ativa
              </p>
              <p className="mt-0.5 truncate text-xs font-semibold text-slate-900 dark:text-slate-100">
                {activeProject.name}
              </p>
              <Link
                to="/app/obras"
                className="mt-1.5 inline-block text-[11px] font-semibold text-emerald-700 hover:underline dark:text-emerald-400"
              >
                Trocar ou gerenciar obras
              </Link>
            </div>
          ) : (
            <Link
              to="/app/obras"
              className="block rounded-lg border border-dashed border-slate-300 p-3 text-center text-xs font-medium text-slate-600 transition hover:border-emerald-600 hover:text-emerald-700 dark:border-slate-700 dark:text-slate-300"
            >
              Cadastrar primeira obra
            </Link>
          )}
        </div>
      </aside>

      {/* Drawer Mobile (menu completo das 8 seções) */}
      {mobileDrawerOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden" role="dialog" aria-modal="true" aria-label="Menu de navegação">
          <div
            className="fixed inset-0 bg-slate-900/50 dark:bg-black/70"
            onClick={() => setMobileDrawerOpen(false)}
          />
          <aside className="relative z-10 flex h-full w-72 max-w-[85vw] flex-col border-r border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            <div className="flex h-16 items-center justify-between border-b border-slate-200 px-5 dark:border-slate-800">
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-700 text-white dark:bg-emerald-600">
                  <Leaf className="h-4 w-4" />
                </div>
                <span className="font-display text-lg font-bold">EcoLar</span>
              </div>
              <button
                type="button"
                onClick={() => setMobileDrawerOpen(false)}
                className="cursor-pointer rounded-lg p-2 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
                aria-label="Fechar menu"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4" aria-label="Navegação mobile">
              {MAIN_NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    onClick={() => setMobileDrawerOpen(false)}
                    className={({ isActive }) =>
                      `flex items-center justify-between gap-2 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                        isActive
                          ? "bg-emerald-50 text-emerald-900 dark:bg-emerald-950/70 dark:text-emerald-300"
                          : "text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
                      }`
                    }
                  >
                    <span className="flex items-center gap-2.5">
                      <Icon className="h-4 w-4 shrink-0" />
                      <span>{item.label}</span>
                    </span>
                    {item.to === "/app/alertas" && openAlertsCount > 0 && (
                      <span className="rounded-full bg-red-100 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-red-700 dark:bg-red-950 dark:text-red-300">
                        {openAlertsCount}
                      </span>
                    )}
                  </NavLink>
                );
              })}
            </nav>
          </aside>
        </div>
      )}

      {/* Área principal */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Bar com seletor de obra ativa + ícone independente de Perfil */}
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-slate-200 bg-white/95 px-4 backdrop-blur dark:border-slate-800 dark:bg-slate-900/95 sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              type="button"
              onClick={() => setMobileDrawerOpen(true)}
              className="-ml-1.5 cursor-pointer rounded-lg p-2 text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800 lg:hidden"
              aria-label="Abrir menu principal"
            >
              <Menu className="h-5 w-5" />
            </button>

            {projects.length > 0 && activeProject ? (
              <div className="flex min-w-0 items-center gap-2">
                <label htmlFor="active-project-switcher" className="sr-only">
                  Obra ativa
                </label>
                <select
                  id="active-project-switcher"
                  value={activeProject.id}
                  disabled={switchingProject}
                  onChange={(e) => void handleProjectChange(e.target.value)}
                  className="max-w-[200px] cursor-pointer truncate rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-sm font-semibold text-slate-900 outline-none transition hover:bg-slate-100 focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/20 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700 sm:max-w-[280px]"
                >
                  {projects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                      {p.status === "pausada"
                        ? " (Pausada)"
                        : p.status === "concluida"
                          ? " (Concluída)"
                          : ""}
                    </option>
                  ))}
                </select>
                <Link
                  to="/app/obras"
                  className="hidden whitespace-nowrap text-xs font-medium text-emerald-700 hover:underline dark:text-emerald-400 sm:inline"
                >
                  Gerenciar
                </Link>
              </div>
            ) : (
              <Link
                to="/app/obras"
                className="truncate text-sm font-semibold text-slate-700 hover:text-emerald-700 dark:text-slate-200 dark:hover:text-emerald-400"
              >
                Nenhuma obra ativa · Cadastrar obra
              </Link>
            )}
          </div>

          {/* Acesso independente ao Perfil do Usuário (/app/perfil) */}
          <Link
            to="/app/perfil"
            aria-label="Perfil do usuário"
            title="Perfil do usuário"
            className={`inline-flex items-center gap-2.5 rounded-full border p-1 pr-3 text-sm transition ${
              isProfileActive
                ? "border-emerald-600 bg-emerald-50 text-emerald-900 dark:border-emerald-500 dark:bg-emerald-950/70 dark:text-emerald-200"
                : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            }`}
          >
            {avatarUrl && !avatarLoadError ? (
              <img
                src={avatarUrl}
                alt={profile?.full_name ?? "Avatar"}
                onError={() => void handleAvatarError()}
                className="h-8 w-8 rounded-full object-cover"
              />
            ) : (
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-emerald-700 text-xs font-bold text-white dark:bg-emerald-600">
                {profile?.full_name ? (
                  getInitials(profile.full_name)
                ) : (
                  <UserRound className="h-4 w-4" />
                )}
              </span>
            )}
            <span className="hidden max-w-[140px] truncate text-xs font-semibold sm:inline">
              {profile?.full_name ?? "Minha conta"}
            </span>
          </Link>
        </header>

        {/* Conteúdo da página */}
        <main className="mx-auto w-full max-w-[1200px] flex-1 px-4 pb-24 pt-6 sm:px-6 lg:px-8 lg:pb-10">
          <Outlet />
        </main>

        {/* Barra inferior dedicada ao mobile */}
        <nav
          className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-slate-200 bg-white/95 backdrop-blur dark:border-slate-800 dark:bg-slate-900/95 lg:hidden"
          aria-label="Atalhos mobile"
        >
          {MOBILE_BOTTOM_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  `flex flex-col items-center justify-center gap-1 py-2 text-[11px] font-medium ${
                    isActive
                      ? "text-emerald-700 dark:text-emerald-400"
                      : "text-slate-500 dark:text-slate-400"
                  }`
                }
              >
                <Icon className="h-4 w-4" />
                <span className="truncate">{item.shortLabel}</span>
              </NavLink>
            );
          })}
          <button
            type="button"
            onClick={() => setMobileDrawerOpen(true)}
            className="flex cursor-pointer flex-col items-center justify-center gap-1 py-2 text-[11px] font-medium text-slate-500 dark:text-slate-400"
          >
            <Menu className="h-4 w-4" />
            <span>Mais</span>
          </button>
        </nav>
      </div>
    </div>
  );
}
