import { useEffect, useState } from "react";
import { Home } from "lucide-react";

interface SafeConstructionImageProps {
  src?: string | null;
  alt: string;
  className?: string;
  fallbackLabel?: string;
  onRefreshUrl?: () => Promise<string | null>;
}

export function SafeConstructionImage({
  src,
  alt,
  className = "w-full h-48 object-cover",
  fallbackLabel = "Sem imagem registrada",
  onRefreshUrl,
}: SafeConstructionImageProps) {
  const [currentSrc, setCurrentSrc] = useState<string | null>(src ?? null);
  const [failed, setFailed] = useState(false);
  const [retried, setRetried] = useState(false);

  useEffect(() => {
    setCurrentSrc(src ?? null);
    setFailed(false);
    setRetried(false);
  }, [src]);

  const handleError = async () => {
    if (!retried && onRefreshUrl) {
      setRetried(true);
      try {
        const refreshed = await onRefreshUrl();
        if (refreshed && refreshed !== currentSrc) {
          setCurrentSrc(refreshed);
          return;
        }
      } catch {
        // fall through to fallback state
      }
    }
    setFailed(true);
  };

  if (!currentSrc || failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center border border-slate-200 bg-slate-100 text-slate-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400 ${className}`}
        role="img"
        aria-label={alt}
      >
        <Home
          className="mb-2 h-7 w-7 text-emerald-700 dark:text-emerald-400"
          strokeWidth={1.75}
        />
        <span className="px-3 text-center text-xs font-medium text-slate-600 dark:text-slate-300">
          {fallbackLabel}
        </span>
      </div>
    );
  }

  return (
    <img
      src={currentSrc}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => void handleError()}
      className={className}
    />
  );
}
