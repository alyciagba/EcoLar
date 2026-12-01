import { Navigate, Outlet, createBrowserRouter } from "react-router-dom";
import { Loader2 } from "lucide-react";
import { useAuth } from "./contexts/AuthContext";
import { AppLayout } from "./components/layout/AppLayout";
import { LandingPage } from "./pages/LandingPage";
import { LoginPage } from "./pages/LoginPage";
import { SignupPage } from "./pages/SignupPage";
import { OnboardingPage } from "./pages/OnboardingPage";
import { HomePage } from "./pages/HomePage";
import { MyProjectsPage } from "./pages/MyProjectsPage";
import { PlanningPage } from "./pages/PlanningPage";
import { TrackingPage } from "./pages/TrackingPage";
import { ExpensesPage } from "./pages/ExpensesPage";
import { ImpactPage } from "./pages/ImpactPage";
import { AlertsPage } from "./pages/AlertsPage";
import { SettingsPage } from "./pages/SettingsPage";
import { UserProfilePage } from "./pages/UserProfilePage";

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
      { path: "/", element: <LandingPage /> },
      { path: "/login", element: <LoginPage /> },
      { path: "/cadastro", element: <SignupPage /> },
    ],
  },
  {
    element: <ProtectedRoute />,
    children: [
      { path: "/onboarding/planejamento", element: <OnboardingPage /> },
      {
        path: "/app",
        element: <AppLayout />,
        children: [
          { index: true, element: <AppIndexRedirect /> },
          // Exatamente as 8 seções principais da navegação
          { path: "inicio", element: <HomePage /> },
          { path: "obras", element: <MyProjectsPage /> },
          { path: "planejamento", element: <PlanningPage /> },
          { path: "acompanhamento", element: <TrackingPage /> },
          { path: "gastos", element: <ExpensesPage /> },
          { path: "impacto", element: <ImpactPage /> },
          { path: "alertas", element: <AlertsPage /> },
          { path: "configuracoes", element: <SettingsPage /> },
          // Perfil do Usuário independente (acessado pelo ícone da conta no topo)
          { path: "perfil", element: <UserProfilePage /> },
        ],
      },
    ],
  },
  {
    path: "*",
    element: <Navigate to="/" replace />,
  },
]);
