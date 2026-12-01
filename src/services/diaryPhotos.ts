import { supabase } from "../lib/supabase";
import {
  DIARY_PHOTOS_BUCKET,
  MAX_DIARY_PHOTO_BYTES,
  ALLOWED_DIARY_PHOTO_MIME_TYPES,
  validateDiaryPhotoFile,
  isValidDiaryPhotoPath,
  buildDiaryPhotoPath,
  type AllowedDiaryPhotoMimeType,
  type DiaryPhotoValidationResult,
} from "../utils/diaryPhotoValidation";

export {
  DIARY_PHOTOS_BUCKET,
  MAX_DIARY_PHOTO_BYTES,
  ALLOWED_DIARY_PHOTO_MIME_TYPES,
  validateDiaryPhotoFile,
  isValidDiaryPhotoPath,
  buildDiaryPhotoPath,
  type AllowedDiaryPhotoMimeType,
  type DiaryPhotoValidationResult,
};

export async function uploadDiaryPhotoBinary(
  path: string,
  file: File | Blob,
  contentType: string
): Promise<void> {
  if (!isValidDiaryPhotoPath(path)) {
    throw new Error("Caminho de fotografia inválido para o bucket diary-photos.");
  }

  const { error } = await supabase.storage
    .from(DIARY_PHOTOS_BUCKET)
    .upload(path, file, {
      contentType,
      upsert: true,
      cacheControl: "3600",
    });

  if (error) {
    throw new Error(
      "Não foi possível enviar a fotografia do Diário. Tente novamente."
    );
  }
}

export async function removeDiaryPhotoBinary(path: string | null): Promise<void> {
  if (!path || !isValidDiaryPhotoPath(path)) return;
  const { error } = await supabase.storage
    .from(DIARY_PHOTOS_BUCKET)
    .remove([path]);
  if (error) {
    console.warn("Aviso ao remover foto do Diário no Storage:", error.message);
  }
}

export async function createDiaryPhotoSignedUrl(
  photoPath: string | null,
  expiresInSeconds = 3600
): Promise<string | null> {
  if (!photoPath || !isValidDiaryPhotoPath(photoPath)) {
    return null;
  }

  const { data, error } = await supabase.storage
    .from(DIARY_PHOTOS_BUCKET)
    .createSignedUrl(photoPath, expiresInSeconds);

  if (error || !data?.signedUrl) {
    return null;
  }

  return data.signedUrl;
}

export async function createDiaryPhotoSignedUrls(
  photoPaths: string[],
  expiresInSeconds = 3600
): Promise<Record<string, string>> {
  const validPaths = Array.from(
    new Set(photoPaths.filter((p) => isValidDiaryPhotoPath(p)))
  );
  if (validPaths.length === 0) return {};

  const { data, error } = await supabase.storage
    .from(DIARY_PHOTOS_BUCKET)
    .createSignedUrls(validPaths, expiresInSeconds);

  if (error || !data) {
    return {};
  }

  const map: Record<string, string> = {};
  for (const item of data) {
    if (item.path && item.signedUrl) {
      map[item.path] = item.signedUrl;
    }
  }
  return map;
}
