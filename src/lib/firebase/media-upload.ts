import { getDownloadURL, ref, uploadBytesResumable } from "firebase/storage";
import { getFirebaseAuth, getFirebaseStorage } from "@/lib/firebase/client";
import { useFirebaseEmulators } from "@/lib/firebase/config";
import { validateVideoDurationLimit } from "@/lib/validators/videos-notifications";

async function compressImageToSparkLimit(file: File): Promise<Blob> {
  if (!file.type.startsWith("image/") || file.size <= 550 * 1024) {
    return file;
  }

  if (typeof document === "undefined") {
    return file;
  }

  const bitmap = await createImageBitmap(file);
  const maxDim = 1280;
  const scale = Math.min(1, maxDim / Math.max(bitmap.width, bitmap.height));
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    bitmap.close();
    return file;
  }
  ctx.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();

  const qualities = [0.82, 0.68, 0.52, 0.38];
  for (const q of qualities) {
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/webp", q)
    );
    if (blob && blob.size <= 620 * 1024) {
      return blob;
    }
  }

  const fallback = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, "image/jpeg", 0.5)
  );
  return fallback ?? file;
}

/**
 * Envia arquivos de mídia de forma compatível com:
 * 1) Emuladores Firebase ou Firebase Storage (Blaze) quando habilitados;
 * 2) Cloudinary (plano gratuito sem cartão) se configurado;
 * 3) Fallback nativo Spark via Next.js `/api/media/upload` para imagens otimizadas (<= 650 KB).
 */
export async function uploadScopedMediaFile(params: {
  orgId: string;
  scope: "brand" | "dogs" | "evaluations" | "exercises" | "services" | "tasks" | "videos";
  storagePath: string;
  file: Blob;
  fileName: string;
  contentType: string;
  tutorId?: string | null;
  onProgress?: (percent: number) => void;
}): Promise<{ url: string; storagePath: string }> {
  if (params.contentType.startsWith("video/")) {
    const durationError = await validateVideoDurationLimit(params.file, 60);
    if (durationError) {
      throw new Error(durationError);
    }
  }

  const enableFirebaseStorage =
    useFirebaseEmulators ||
    process.env.NEXT_PUBLIC_STORAGE_PROVIDER === "firebase";

  if (enableFirebaseStorage) {
    const storage = getFirebaseStorage();
    const storageRef = ref(storage, params.storagePath);

    await new Promise<void>((resolve, reject) => {
      const task = uploadBytesResumable(storageRef, params.file, {
        contentType: params.contentType,
      });
      task.on(
        "state_changed",
        (snapshot) => {
          if (snapshot.totalBytes > 0 && params.onProgress) {
            params.onProgress(
              Math.round((snapshot.bytesTransferred / snapshot.totalBytes) * 100)
            );
          }
        },
        reject,
        () => resolve()
      );
    });

    const url = await getDownloadURL(storageRef);
    return { url, storagePath: params.storagePath };
  }

  const cloudName = process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME?.trim();
  const uploadPreset = process.env.NEXT_PUBLIC_CLOUDINARY_UPLOAD_PRESET?.trim();
  if (cloudName && uploadPreset) {
    params.onProgress?.(25);
    const form = new FormData();
    form.append("file", params.file, params.fileName);
    form.append("upload_preset", uploadPreset);
    form.append("folder", `jhon-dog-trainer/${params.orgId}/${params.scope}`);

    const res = await fetch(
      `https://api.cloudinary.com/v1_1/${cloudName}/auto/upload`,
      { method: "POST", body: form }
    );
    const data = (await res.json().catch(() => ({}))) as {
      secure_url?: string;
      error?: { message?: string };
    };
    if (!res.ok || !data.secure_url) {
      throw new Error(
        data.error?.message || "Falha ao enviar mídia para o serviço externo."
      );
    }
    params.onProgress?.(100);
    return { url: data.secure_url, storagePath: params.storagePath };
  }

  // Fallback gratuito 100% no Plano Spark para imagens e pequenos clipes
  const isImage = params.contentType.startsWith("image/");
  if (!isImage && params.file.size > 650 * 1024) {
    throw new Error(
      "O envio de vídeos precisa estar com o armazenamento de mídia ativado. Solicite ao administrador a ativação do serviço de vídeos."
    );
  }

  const token = await getFirebaseAuth().currentUser?.getIdToken();
  if (!token) {
    throw new Error("Sessão não autenticada para envio de arquivo.");
  }

  const uploadBlob =
    isImage && params.file instanceof File
      ? await compressImageToSparkLimit(params.file)
      : params.file;

  if (uploadBlob.size > 680 * 1024) {
    throw new Error("Arquivo excede o limite de 680 KB para armazenamento gratuito.");
  }

  params.onProgress?.(45);
  const formData = new FormData();
  formData.append("file", uploadBlob, params.fileName);
  formData.append("scope", params.scope);
  formData.append("storagePath", params.storagePath);
  if (params.tutorId) {
    formData.append("tutorId", params.tutorId);
  }

  const res = await fetch("/api/media/upload", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
    },
    body: formData,
  });

  const payload = (await res.json().catch(() => ({}))) as {
    url?: string;
    storagePath?: string;
    error?: string;
  };
  if (!res.ok || !payload.url) {
    throw new Error(
      payload.error || "Não foi possível armazenar o arquivo no servidor."
    );
  }

  params.onProgress?.(100);
  return {
    url: payload.url,
    storagePath: payload.storagePath ?? params.storagePath,
  };
}
