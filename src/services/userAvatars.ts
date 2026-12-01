import { supabase } from "../lib/supabase";
import { updateUserProfile } from "../repositories/profileRepository";

export const USER_AVATARS_BUCKET = "user-avatars";
export const MAX_AVATAR_BYTES = 2 * 1024 * 1024; // 2 MB
export const ALLOWED_AVATAR_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
] as const;

export type AllowedAvatarMimeType = (typeof ALLOWED_AVATAR_MIME_TYPES)[number];

const MIME_TO_EXT: Record<AllowedAvatarMimeType, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

export interface AvatarValidationResult {
  valid: boolean;
  error?: string;
  extension?: string;
}

export function validateAvatarFile(file: {
  size: number;
  type: string;
}): AvatarValidationResult {
  if (!ALLOWED_AVATAR_MIME_TYPES.includes(file.type as AllowedAvatarMimeType)) {
    return {
      valid: false,
      error: "Formato não suportado. Envie uma imagem JPEG, PNG ou WebP.",
    };
  }

  if (file.size <= 0) {
    return {
      valid: false,
      error: "O arquivo selecionado está vazio.",
    };
  }

  if (file.size > MAX_AVATAR_BYTES) {
    return {
      valid: false,
      error: "A foto de perfil deve ter no máximo 2 MB.",
    };
  }

  return {
    valid: true,
    extension: MIME_TO_EXT[file.type as AllowedAvatarMimeType],
  };
}

export function buildAvatarPath(userId: string, extension: string): string {
  return `${userId}/avatar.${extension}`;
}

export async function createAvatarSignedUrl(
  avatarPath: string,
  expiresInSeconds = 3600
): Promise<string | null> {
  if (!avatarPath || avatarPath.startsWith("data:")) {
    return null;
  }

  const { data, error } = await supabase.storage
    .from(USER_AVATARS_BUCKET)
    .createSignedUrl(avatarPath, expiresInSeconds);

  if (error || !data?.signedUrl) {
    return null;
  }

  return data.signedUrl;
}

/**
 * Safe avatar upload / replacement flow:
 * 1. Validate MIME & size (<= 2 MB, never Base64).
 * 2. Upload new file first (upsert: true).
 * 3. Update profiles.avatar_path in database.
 *    - If DB update fails and a different path was uploaded, remove the new file (rollback).
 * 4. Only after DB confirmation, remove the old file if its extension/path changed.
 */
export async function uploadOrReplaceUserAvatar(
  userId: string,
  file: File,
  previousAvatarPath: string | null
): Promise<{ avatarPath: string; signedUrl: string | null }> {
  const validation = validateAvatarFile(file);
  if (!validation.valid || !validation.extension) {
    throw new Error(validation.error ?? "Arquivo de foto inválido.");
  }

  const nextPath = buildAvatarPath(userId, validation.extension);

  const { error: uploadError } = await supabase.storage
    .from(USER_AVATARS_BUCKET)
    .upload(nextPath, file, {
      contentType: file.type,
      upsert: true,
      cacheControl: "3600",
    });

  if (uploadError) {
    throw new Error(
      "Não foi possível enviar sua foto de perfil. Tente novamente."
    );
  }

  try {
    await updateUserProfile(userId, { avatar_path: nextPath });
  } catch (dbErr) {
    if (nextPath !== previousAvatarPath) {
      await supabase.storage
        .from(USER_AVATARS_BUCKET)
        .remove([nextPath])
        .catch(() => {});
    }
    throw dbErr instanceof Error
      ? dbErr
      : new Error("Não foi possível salvar o caminho da foto no perfil.");
  }

  if (previousAvatarPath && previousAvatarPath !== nextPath) {
    await supabase.storage
      .from(USER_AVATARS_BUCKET)
      .remove([previousAvatarPath])
      .catch(() => {});
  }

  const signedUrl = await createAvatarSignedUrl(nextPath, 3600);
  return { avatarPath: nextPath, signedUrl };
}

/**
 * Deletes the user's avatar cleanly: clears profiles.avatar_path first, then deletes Storage file.
 */
export async function deleteUserAvatar(
  userId: string,
  currentAvatarPath: string | null
): Promise<void> {
  await updateUserProfile(userId, { avatar_path: null });

  if (currentAvatarPath) {
    const { error } = await supabase.storage
      .from(USER_AVATARS_BUCKET)
      .remove([currentAvatarPath]);
    if (error) {
      console.warn("Aviso ao remover arquivo antigo de avatar no Storage:", error.message);
    }
  }
}
