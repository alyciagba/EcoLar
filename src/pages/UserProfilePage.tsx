import {
  type ChangeEvent,
  type FormEvent,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useNavigate } from "react-router-dom";
import {
  Camera,
  Check,
  CheckCircle2,
  KeyRound,
  Loader2,
  LogOut,
  Trash2,
  UserRound,
  X,
} from "lucide-react";
import { useAuth } from "../contexts/AuthContext";
import { evaluatePasswordStrength } from "../utils/passwordValidation";
import { validateAvatarFile } from "../services/userAvatars";

function formatAccountDate(iso: string | undefined | null): string {
  if (!iso) return "—";
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return "—";
  return parsed.toLocaleDateString("pt-BR", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  });
}

export function UserProfilePage() {
  const {
    user,
    profile,
    avatarUrl,
    projectsCount,
    updateProfileName,
    uploadAvatar,
    removeAvatar,
    refreshAvatarUrl,
    changePassword,
    signOut,
  } = useAuth();
  const navigate = useNavigate();

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [fullName, setFullName] = useState(profile?.full_name ?? "");
  const [savingName, setSavingName] = useState(false);
  const [nameFeedback, setNameFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [removingAvatar, setRemovingAvatar] = useState(false);
  const [avatarImgFailed, setAvatarImgFailed] = useState(false);
  const [avatarFeedback, setAvatarFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordFeedback, setPasswordFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const [signingOut, setSigningOut] = useState(false);

  useEffect(() => {
    setFullName(profile?.full_name ?? "");
  }, [profile?.full_name]);

  useEffect(() => {
    setAvatarImgFailed(false);
  }, [avatarUrl]);

  const passwordCheck = useMemo(
    () => evaluatePasswordStrength(newPassword),
    [newPassword]
  );
  const passwordsMatch =
    confirmPassword.length > 0 && newPassword === confirmPassword;

  const handleAvatarFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    setAvatarFeedback(null);
    const validation = validateAvatarFile(file);
    if (!validation.valid) {
      setAvatarFeedback({
        type: "error",
        text: validation.error ?? "Arquivo inválido.",
      });
      return;
    }

    setUploadingAvatar(true);
    try {
      await uploadAvatar(file);
      setAvatarImgFailed(false);
      setAvatarFeedback({
        type: "success",
        text: "Foto de perfil atualizada com segurança.",
      });
    } catch (error) {
      setAvatarFeedback({
        type: "error",
        text:
          error instanceof Error
            ? error.message
            : "Não foi possível enviar a foto de perfil.",
      });
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleRemoveAvatar = async () => {
    if (!profile?.avatar_path) return;
    setAvatarFeedback(null);
    setRemovingAvatar(true);
    try {
      await removeAvatar();
      setAvatarFeedback({
        type: "success",
        text: "Foto de perfil removida.",
      });
    } catch (error) {
      setAvatarFeedback({
        type: "error",
        text:
          error instanceof Error
            ? error.message
            : "Não foi possível remover a foto de perfil.",
      });
    } finally {
      setRemovingAvatar(false);
    }
  };

  const handleAvatarImageError = async () => {
    const refreshed = await refreshAvatarUrl();
    if (!refreshed) {
      setAvatarImgFailed(true);
    }
  };

  const handleSaveName = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (savingName) return;

    setNameFeedback(null);
    const trimmed = fullName.trim();
    if (!trimmed) {
      setNameFeedback({ type: "error", text: "Informe seu nome completo." });
      return;
    }

    setSavingName(true);
    try {
      await updateProfileName(trimmed);
      setNameFeedback({
        type: "success",
        text: "Nome atualizado com sucesso.",
      });
    } catch (error) {
      setNameFeedback({
        type: "error",
        text:
          error instanceof Error
            ? error.message
            : "Não foi possível atualizar seu nome.",
      });
    } finally {
      setSavingName(false);
    }
  };

  const handleChangePassword = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (savingPassword) return;

    setPasswordFeedback(null);
    if (!passwordCheck.isValid) {
      setPasswordFeedback({
        type: "error",
        text: "A nova senha não atende a todos os critérios de segurança.",
      });
      return;
    }

    if (!passwordsMatch) {
      setPasswordFeedback({
        type: "error",
        text: "A confirmação de senha não coincide com a nova senha.",
      });
      return;
    }

    setSavingPassword(true);
    try {
      await changePassword(newPassword);
      setNewPassword("");
      setConfirmPassword("");
      setPasswordFeedback({
        type: "success",
        text: "Senha alterada com sucesso.",
      });
    } catch (error) {
      setPasswordFeedback({
        type: "error",
        text:
          error instanceof Error
            ? error.message
            : "Não foi possível alterar sua senha.",
      });
    } finally {
      setSavingPassword(false);
    }
  };

  const handleSignOut = async () => {
    setSigningOut(true);
    try {
      await signOut();
      navigate("/", { replace: true });
    } finally {
      setSigningOut(false);
    }
  };

  const inputClass =
    "w-full min-h-11 rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-base text-slate-900 outline-none transition focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/20 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 md:text-sm";

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-slate-100">
          Perfil do Usuário
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Gerencie suas informações pessoais, foto privada de perfil, senha e sessão. Os dados das
          suas obras ficam separados em Minhas Obras.
        </p>
      </div>

      {/* Foto de perfil (Storage privado user-avatars) */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-full border border-slate-200 bg-emerald-50 dark:border-slate-700 dark:bg-emerald-950/50">
              {avatarUrl && !avatarImgFailed ? (
                <img
                  src={avatarUrl}
                  alt={profile?.full_name ?? "Foto de perfil"}
                  onError={() => void handleAvatarImageError()}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center text-emerald-700 dark:text-emerald-400">
                  <UserRound className="h-9 w-9" />
                </div>
              )}
            </div>

            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Foto de perfil (opcional)
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                Armazenada em bucket privado com acesso exclusivo à sua conta. Formatos JPEG, PNG
                ou WebP até 2 MB.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={(e) => void handleAvatarFileChange(e)}
              className="hidden"
            />
            <button
              type="button"
              disabled={uploadingAvatar || removingAvatar}
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white transition hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-60 dark:bg-emerald-600 dark:hover:bg-emerald-500"
            >
              {uploadingAvatar ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Camera className="h-3.5 w-3.5" />
              )}
              {profile?.avatar_path ? "Substituir foto" : "Enviar foto"}
            </button>

            {profile?.avatar_path && (
              <button
                type="button"
                disabled={uploadingAvatar || removingAvatar}
                onClick={() => void handleRemoveAvatar()}
                className="inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-lg border border-slate-300 px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-60 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                {removingAvatar ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Trash2 className="h-3.5 w-3.5" />
                )}
                Excluir foto
              </button>
            )}
          </div>
        </div>

        {avatarFeedback && (
          <p
            className={`mt-4 rounded-lg p-3 text-xs font-medium ${
              avatarFeedback.type === "success"
                ? "bg-emerald-50 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300"
                : "bg-red-50 text-red-800 dark:bg-red-950/40 dark:text-red-200"
            }`}
            role={avatarFeedback.type === "error" ? "alert" : "status"}
          >
            {avatarFeedback.text}
          </p>
        )}
      </section>

      {/* Dados pessoais e informações da conta */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <form
          onSubmit={(e) => void handleSaveName(e)}
          className="space-y-5 rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900 lg:col-span-7"
        >
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Informações pessoais
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Seu nome aparece na saudação e no menu da conta.
            </p>
          </div>

          <div className="space-y-4">
            <div>
              <label htmlFor="profile-full-name" className="mb-1.5 block text-sm font-medium">
                Nome completo
              </label>
              <input
                id="profile-full-name"
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className={inputClass}
              />
            </div>

            <div>
              <label htmlFor="profile-email" className="mb-1.5 block text-sm font-medium">
                E-mail da conta
              </label>
              <input
                id="profile-email"
                type="email"
                disabled
                value={user?.email ?? ""}
                className={`${inputClass} cursor-not-allowed bg-slate-50 text-slate-500 dark:bg-slate-800/50 dark:text-slate-400`}
              />
            </div>
          </div>

          {nameFeedback && (
            <p
              className={`rounded-lg p-3 text-xs font-medium ${
                nameFeedback.type === "success"
                  ? "bg-emerald-50 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300"
                  : "bg-red-50 text-red-800 dark:bg-red-950/40 dark:text-red-200"
              }`}
              role={nameFeedback.type === "error" ? "alert" : "status"}
            >
              {nameFeedback.text}
            </p>
          )}

          <div className="flex justify-end border-t border-slate-100 pt-4 dark:border-slate-800">
            <button
              type="submit"
              disabled={savingName || !fullName.trim()}
              className="inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-lg bg-emerald-700 px-5 py-2 text-xs font-semibold text-white transition hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-60 dark:bg-emerald-600 dark:hover:bg-emerald-500"
            >
              {savingName ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <CheckCircle2 className="h-3.5 w-3.5" />
              )}
              Salvar nome
            </button>
          </div>
        </form>

        <section className="flex flex-col justify-between space-y-5 rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900 lg:col-span-5">
          <div className="space-y-4">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Informações da conta
            </h2>
            <dl className="space-y-3 text-sm">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2.5 dark:border-slate-800">
                <dt className="text-slate-500 dark:text-slate-400">Tipo de conta</dt>
                <dd className="font-medium text-slate-900 dark:text-slate-100">
                  Usuário comum (Beta)
                </dd>
              </div>
              <div className="flex items-center justify-between border-b border-slate-100 pb-2.5 dark:border-slate-800">
                <dt className="text-slate-500 dark:text-slate-400">Conta criada em</dt>
                <dd className="font-medium text-slate-900 dark:text-slate-100">
                  {formatAccountDate(profile?.created_at ?? user?.created_at)}
                </dd>
              </div>
              <div className="flex items-center justify-between pb-1">
                <dt className="text-slate-500 dark:text-slate-400">Obras cadastradas</dt>
                <dd className="font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                  {projectsCount}
                </dd>
              </div>
            </dl>
          </div>

          <div className="border-t border-slate-100 pt-4 dark:border-slate-800">
            <button
              type="button"
              onClick={() => void handleSignOut()}
              disabled={signingOut}
              className="inline-flex min-h-10 w-full cursor-pointer items-center justify-center gap-2 rounded-lg border border-red-200 bg-red-50 px-4 py-2 text-xs font-semibold text-red-800 transition hover:bg-red-100 disabled:opacity-60 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-200 dark:hover:bg-red-950/70"
            >
              {signingOut ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <LogOut className="h-3.5 w-3.5" />
              )}
              Encerrar sessão
            </button>
          </div>
        </section>
      </div>

      {/* Alteração de senha */}
      <form
        onSubmit={(e) => void handleChangePassword(e)}
        className="space-y-5 rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="flex items-center gap-2.5">
          <KeyRound className="h-4 w-4 text-emerald-700 dark:text-emerald-400" />
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Alterar senha
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Use uma senha forte para proteger o acesso às suas obras.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div>
            <label htmlFor="profile-new-password" className="mb-1.5 block text-sm font-medium">
              Nova senha
            </label>
            <input
              id="profile-new-password"
              type="password"
              autoComplete="new-password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Crie uma nova senha forte"
              className={inputClass}
            />
          </div>

          <div>
            <label htmlFor="profile-confirm-password" className="mb-1.5 block text-sm font-medium">
              Confirmar nova senha
            </label>
            <input
              id="profile-confirm-password"
              type="password"
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Repita a nova senha"
              className={inputClass}
            />
            {confirmPassword.length > 0 && !passwordsMatch && (
              <p className="mt-1 text-xs text-red-700 dark:text-red-400">
                As senhas ainda não coincidem.
              </p>
            )}
          </div>
        </div>

        <ul className="grid grid-cols-1 gap-1.5 rounded-lg bg-slate-50 p-3.5 text-xs dark:bg-slate-800/70 sm:grid-cols-2">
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

        {passwordFeedback && (
          <p
            className={`rounded-lg p-3 text-xs font-medium ${
              passwordFeedback.type === "success"
                ? "bg-emerald-50 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300"
                : "bg-red-50 text-red-800 dark:bg-red-950/40 dark:text-red-200"
            }`}
            role={passwordFeedback.type === "error" ? "alert" : "status"}
          >
            {passwordFeedback.text}
          </p>
        )}

        <div className="flex justify-end border-t border-slate-100 pt-4 dark:border-slate-800">
          <button
            type="submit"
            disabled={savingPassword || !passwordCheck.isValid || !passwordsMatch}
            className="inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-lg bg-emerald-700 px-5 py-2 text-xs font-semibold text-white transition hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-60 dark:bg-emerald-600 dark:hover:bg-emerald-500"
          >
            {savingPassword && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            Atualizar senha
          </button>
        </div>
      </form>
    </div>
  );
}
