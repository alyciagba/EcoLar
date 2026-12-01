import { Navigate, Outlet, createBrowserRouter } from "react-router-dom";
import { Loader2 } from "lucide-react";
import { useAuth } from "./contexts/AuthContext";
import { LandingPage } from "./pages/LandingPage";
import { LoginPage } from "./pages/LoginPage";
import { SignupPage } from "./pages/SignupPage";
import { OnboardingPage } from "./pages/OnboardingPage";
import { HomePage } from "./pages/HomePage";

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

/**
 * Public routes (/, /login, /cadastro):
 * Redirect already-authenticated users directly to /app/inicio or /onboarding/planejamento.
 */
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

/**
 * Private routes (/onboarding/planejamento, /app/*):
 * Block unauthenticated visitors and redirect them to /login.
 */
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

/**
 * Ensures /app/inicio requires at least 1 project (otherwise sends user to /onboarding/planejamento).
 */
function RequireProjectRoute() {
  const { projectsCount } = useAuth();

  if (projectsCount === 0) {
    return <Navigate to="/onboarding/planejamento" replace />;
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
      { path: "/app", element: <AppIndexRedirect /> },
      {
        element: <RequireProjectRoute />,
        children: [{ path: "/app/inicio", element: <HomePage /> }],
      },
      { path: "/app/*", element: <AppIndexRedirect /> },
    ],
  },
  {
    path: "*",
    element: <Navigate to="/" replace />,
  },
]);
