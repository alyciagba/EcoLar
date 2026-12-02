import { supabase } from "../lib/supabase";

const AVATAR_BUCKET = "user-avatars";
const DIARY_BUCKET = "diary-photos";
const REMOVE_BATCH_SIZE = 50;
export const ACCOUNT_DELETED_FLAG_KEY = "ecolar_account_deleted_v1";

async function removePathsInBatches(bucket: string, paths: string[]): Promise<void> {
  const uniquePaths = Array.from(
    new Set(paths.map((p) => p.trim()).filter((p) => p.length > 0))
  );
  if (uniquePaths.length === 0) return;

  for (let i = 0; i < uniquePaths.length; i += REMOVE_BATCH_SIZE) {
    const batch = uniquePaths.slice(i, i + REMOVE_BATCH_SIZE);
    const { error } = await supabase.storage.from(bucket).remove(batch);
    if (error) {
      throw new Error(
        `Não foi possível remover seus arquivos privados (${bucket}). Verifique sua conexão e tente novamente.`
      );
    }
  }
}

async function listUserAvatarPaths(
  userId: string,
  knownAvatarPath?: string | null
): Promise<string[]> {
  const paths: string[] = [];
  if (knownAvatarPath && knownAvatarPath.startsWith(`${userId}/`)) {
    paths.push(knownAvatarPath);
  }

  const { data, error } = await supabase.storage
    .from(AVATAR_BUCKET)
    .list(userId, { limit: 100 });

  if (!error && data) {
    for (const item of data) {
      if (item.name && item.id !== null) {
        paths.push(`${userId}/${item.name}`);
      }
    }
  }

  return paths;
}

async function listUserDiaryPhotoPaths(userId: string): Promise<string[]> {
  const paths: string[] = [];

  // 1. Caminhos registrados nas entradas do diário do usuário
  const { data: diaryRows } = await supabase
    .from("diary_entries")
    .select("photo_path")
    .eq("user_id", userId)
    .not("photo_path", "is", null);

  if (diaryRows) {
    for (const row of diaryRows) {
      if (row.photo_path && row.photo_path.startsWith(`${userId}/`)) {
        paths.push(row.photo_path);
      }
    }
  }

  // 2. Varredura no bucket ({user_id}/{project_id}/{entry_id}.{ext}) para remover eventuais arquivos órfãos
  const { data: topLevel, error: topError } = await supabase.storage
    .from(DIARY_BUCKET)
    .list(userId, { limit: 100 });

  if (!topError && topLevel) {
    for (const entry of topLevel) {
      if (!entry.name) continue;
      if (entry.id !== null) {
        paths.push(`${userId}/${entry.name}`);
      } else {
        const folderPath = `${userId}/${entry.name}`;
        const { data: nestedFiles } = await supabase.storage
          .from(DIARY_BUCKET)
          .list(folderPath, { limit: 200 });
        if (nestedFiles) {
          for (const file of nestedFiles) {
            if (file.name && file.id !== null) {
              paths.push(`${folderPath}/${file.name}`);
            }
          }
        }
      }
    }
  }

  return paths;
}

function clearLocalEcoLarStorage(): void {
  try {
    const keysToRemove: string[] = [];
    for (let i = 0; i < localStorage.length; i += 1) {
      const key = localStorage.key(i);
      if (key && (key.startsWith("ecolar_") || key.startsWith("sb-"))) {
        keysToRemove.push(key);
      }
    }
    for (const key of keysToRemove) {
      localStorage.removeItem(key);
    }
  } catch {
    // ignore storage access errors
  }

  try {
    sessionStorage.clear();
  } catch {
    // ignore storage access errors
  }
}

function mapDeleteAccountError(error: { message?: string; code?: string }): string {
  const message = (error.message ?? "").toLowerCase();
  const code = (error.code ?? "").toUpperCase();

  if (
    code === "PGRST202" ||
    code === "42883" ||
    message.includes("could not find the function") ||
    message.includes("delete_own_user")
  ) {
    return "A função de exclusão de conta ainda não foi ativada no Supabase Beta. Execute a migration delete_own_user_rpc no SQL Editor e tente novamente.";
  }

  if (code === "42501" || message.includes("não autenticado") || message.includes("jwt")) {
    return "Sua sessão expirou. Faça login novamente antes de excluir a conta.";
  }

  if (message.includes("fetch") || message.includes("network") || message.includes("failed to fetch")) {
    return "Erro de conexão ao tentar excluir sua conta. Verifique sua internet e tente novamente.";
  }

  return "Não foi possível excluir sua conta agora. Tente novamente em instantes.";
}

/**
 * Remove arquivos privados do usuário no Supabase Storage (avatar e fotos do diário),
 * executa a RPC segura `delete_own_user()` que apaga definitivamente `auth.users` e todos
 * os registros em cascata, encerra a sessão local e limpa caches do navegador.
 */
export async function deleteOwnAccountAndData(
  userId: string,
  knownAvatarPath?: string | null
): Promise<void> {
  // 1. Limpeza de arquivos privados nos buckets antes de apagar a conta/RLS
  const [avatarPaths, diaryPaths] = await Promise.all([
    listUserAvatarPaths(userId, knownAvatarPath),
    listUserDiaryPhotoPaths(userId),
  ]);

  await Promise.all([
    removePathsInBatches(AVATAR_BUCKET, avatarPaths),
    removePathsInBatches(DIARY_BUCKET, diaryPaths),
  ]);

  // 2. Exclusão definitiva do usuário (auth.users + cascata em todas as tabelas)
  const { error } = await supabase.rpc("delete_own_user");
  if (error) {
    throw new Error(mapDeleteAccountError(error));
  }

  // 3. Encerra sessão local (auth.sessions já foi removida em cascata no servidor)
  try {
    await supabase.auth.signOut({ scope: "local" });
  } catch {
    // Sessão local pode já estar invalidada após a exclusão do usuário
  }

  clearLocalEcoLarStorage();

  // Flag efêmera lida pela LandingPage/ProtectedRoute para garantir redirecionamento limpo para "/"
  try {
    sessionStorage.setItem(ACCOUNT_DELETED_FLAG_KEY, "1");
  } catch {
    // ignore storage errors
  }
}
