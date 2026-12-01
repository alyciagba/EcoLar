export const DIARY_PHOTOS_BUCKET = "diary-photos";
export const MAX_DIARY_PHOTO_BYTES = 5 * 1024 * 1024; // 5 MB
export const ALLOWED_DIARY_PHOTO_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
] as const;

export type AllowedDiaryPhotoMimeType =
  (typeof ALLOWED_DIARY_PHOTO_MIME_TYPES)[number];

const MIME_TO_EXT: Record<AllowedDiaryPhotoMimeType, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

const VALID_PHOTO_PATH_REGEX =
  /^[0-9a-f-]+\/[0-9a-f-]+\/[0-9a-f-]+\.(jpg|jpeg|png|webp)$/i;

export interface DiaryPhotoValidationResult {
  valid: boolean;
  error?: string;
  extension?: string;
}

export function validateDiaryPhotoFile(file: {
  size: number;
  type: string;
}): DiaryPhotoValidationResult {
  if (
    !ALLOWED_DIARY_PHOTO_MIME_TYPES.includes(
      file.type as AllowedDiaryPhotoMimeType
    )
  ) {
    return {
      valid: false,
      error: "Formato não suportado. Envie uma fotografia JPEG, PNG ou WebP.",
    };
  }

  if (file.size <= 0) {
    return {
      valid: false,
      error: "O arquivo selecionado está vazio.",
    };
  }

  if (file.size > MAX_DIARY_PHOTO_BYTES) {
    return {
      valid: false,
      error: "A fotografia do Diário deve ter no máximo 5 MB.",
    };
  }

  return {
    valid: true,
    extension: MIME_TO_EXT[file.type as AllowedDiaryPhotoMimeType],
  };
}

export function isValidDiaryPhotoPath(path: string | null | undefined): boolean {
  if (!path) return false;
  if (path.startsWith("data:")) return false;
  return VALID_PHOTO_PATH_REGEX.test(path);
}

export function buildDiaryPhotoPath(
  userId: string,
  projectId: string,
  diaryEntryId: string,
  extension: string
): string {
  return `${userId}/${projectId}/${diaryEntryId}.${extension}`;
}
