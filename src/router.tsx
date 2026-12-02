import { Suspense, lazy, type ReactNode } from "react";
import { Navigate, Outlet, createBrowserRouter } from "react-router-dom";
import { Loader2 } from "lucide-react";
import { useAuth } from "./contexts/AuthContext";
import { AppLayout } from "./components/layout/AppLayout";
import { ACCOUNT_DELETED_FLAG_KEY } from "./services/accountDeletion";

const LandingPage = lazy(() =>
  import("./pages/LandingPage").then((m) => ({ default: m.LandingPage }))
);
const LoginPage = lazy(() =>
  import("./pages/LoginPage").then((m) => ({ default: m.LoginPage }))
);
const SignupPage = lazy(() =>
  import("./pages/SignupPage").then((m) => ({ default: m.SignupPage }))
);
const OnboardingPage = lazy(() =>
  import("./pages/OnboardingPage").then((m) => ({ default: m.OnboardingPage }))
);
const HomePage = lazy(() =>
  import("./pages/HomePage").then((m) => ({ default: m.HomePage }))
);
const MyProjectsPage = lazy(() =>
  import("./pages/MyProjectsPage").then((m) => ({ default: m.MyProjectsPage }))
);
const PlanningPage = lazy(() =>
  import("./pages/PlanningPage").then((m) => ({ default: m.PlanningPage }))
);
const TrackingPage = lazy(() =>
  import("./pages/TrackingPage").then((m) => ({ default: m.TrackingPage }))
);
const ExpensesPage = lazy(() =>
  import("./pages/ExpensesPage").then((m) => ({ default: m.ExpensesPage }))
);
const ImpactPage = lazy(() =>
  import("./pages/ImpactPage").then((m) => ({ default: m.ImpactPage }))
);
const AlertsPage = lazy(() =>
  import("./pages/AlertsPage").then((m) => ({ default: m.AlertsPage }))
);
const SettingsPage = lazy(() =>
  import("./pages/SettingsPage").then((m) => ({ default: m.SettingsPage }))
);
const UserProfilePage = lazy(() =>
  import("./pages/UserProfilePage").then((m) => ({ default: m.UserProfilePage }))
);

function FullscreenSessionLoader({ message = "Verificando sua sessão..." }: { message?: string }) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 px-4 text-slate-700 dark:bg-slate-950 dark:text-slate-200">
      <div className="flex items-center gap-3 text-sm" role="status" aria-live="polite">
        <Loader2 className="h-5 w-5 animate-spin text-emerald-700 dark:text-emerald-400" />
        <span>{message}</span>
      </div>
    </main>
  );
}

function LazyRoute({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<FullscreenSessionLoader message="Carregando tela..." />}>
      {children}
    </Suspense>
  );
}

function PublicOnlyRoute() {
  const { session, isInitializing, defaultAuthenticatedRoute } = useAuth();

  if (isInitializing) {
    return <FullscreenSessionLoader />;
  }

  if (session) {
    return <Navigate to={defaultAuthenticatedRoute} replace />;
  }

  return <Outlet />;
}

function ProtectedRoute() {
  const { session, isInitializing } = useAuth();

  if (isInitializing) {
    return <FullscreenSessionLoader />;
  }

  if (!session) {
    let wasDeleted = false;
    try {
      wasDeleted = sessionStorage.getItem(ACCOUNT_DELETED_FLAG_KEY) === "1";
    } catch {
      wasDeleted = false;
    }
    if (wasDeleted) {
      return <Navigate to="/" replace state={{ accountDeleted: true }} />;
    }
    return <Navigate to="/login" replace />;
  }

  return <Outlet />;
}

function AppIndexRedirect() {
  const { defaultAuthenticatedRoute } = useAuth();
  return <Navigate to={defaultAuthenticatedRoute} replace />;
}

export const router = createBrowserRouter([
  {
    element: <PublicOnlyRoute />,
    children: [
      { path: "/", element: <LazyRoute><LandingPage /></LazyRoute> },
      { path: "/login", element: <LazyRoute><LoginPage /></LazyRoute> },
      { path: "/cadastro", element: <LazyRoute><SignupPage /></LazyRoute> },
    ],
  },
  {
    element: <ProtectedRoute />,
    children: [
      {
        path: "/onboarding/planejamento",
        element: (
          <LazyRoute>
            <OnboardingPage />
          </LazyRoute>
        ),
      },
      {
        path: "/app",
        element: <AppLayout />,
        children: [
          { index: true, element: <AppIndexRedirect /> },
          // Exatamente as 8 seções principais da navegação
          { path: "inicio", element: <LazyRoute><HomePage /></LazyRoute> },
          { path: "obras", element: <LazyRoute><MyProjectsPage /></LazyRoute> },
          { path: "planejamento", element: <LazyRoute><PlanningPage /></LazyRoute> },
          { path: "acompanhamento", element: <LazyRoute><TrackingPage /></LazyRoute> },
          { path: "gastos", element: <LazyRoute><ExpensesPage /></LazyRoute> },
          { path: "impacto", element: <LazyRoute><ImpactPage /></LazyRoute> },
          { path: "alertas", element: <LazyRoute><AlertsPage /></LazyRoute> },
          { path: "configuracoes", element: <LazyRoute><SettingsPage /></LazyRoute> },
          // Perfil do Usuário independente (acessado pelo ícone da conta no topo)
          { path: "perfil", element: <LazyRoute><UserProfilePage /></LazyRoute> },
        ],
      },
    ],
  },
  {
    path: "*",
    element: <Navigate to="/" replace />,
  },
]);
