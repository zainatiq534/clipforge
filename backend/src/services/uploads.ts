import { FieldValue } from "firebase-admin/firestore";
import { randomUUID } from "node:crypto";
import { db } from "../config/firebase.js";
import {
  deleteR2Object,
  keyFromStorageId,
  objectKeyFromParts,
} from "../config/r2.js";
import type { UploadStatus, VideoUpload } from "../types/upload.js";

export const UPLOADS_COLLECTION = "uploads";

type CreateUploadInput = {
  uid: string;
  name: string;
  sizeBytes: number;
  contentType: string;
};

export async function createUploadRecord(
  input: CreateUploadInput,
): Promise<VideoUpload> {
  const id = randomUUID();
  const now = new Date().toISOString();
  const folder = `clipforge/${input.uid}`;
  const publicId = `${id}`;

  const record: VideoUpload = {
    id,
    uid: input.uid,
    name: input.name,
    sizeBytes: input.sizeBytes,
    contentType: input.contentType,
    status: "uploading",
    folder,
    publicId,
    createdAt: now,
    updatedAt: now,
  };

  await db.collection(UPLOADS_COLLECTION).doc(id).set({
    ...record,
    createdAtServer: FieldValue.serverTimestamp(),
    updatedAtServer: FieldValue.serverTimestamp(),
  });

  return record;
}

export async function getUploadForUser(
  id: string,
  uid: string,
): Promise<VideoUpload | null> {
  const snap = await db.collection(UPLOADS_COLLECTION).doc(id).get();
  if (!snap.exists) return null;
  const data = snap.data() as VideoUpload;
  if (data.uid !== uid) return null;
  return data;
}

function isOrphanUpload(upload: VideoUpload): boolean {
  // Incomplete / cancelled / failed with no usable media — hide and purge.
  if (upload.status === "failed") return true;
  if (upload.status === "uploading" && !upload.secureUrl) return true;
  if (
    upload.status === "ready" &&
    !upload.secureUrl &&
    !upload.sourcePurged &&
    !upload.latestClipUrl
  ) {
    return true;
  }
  return false;
}

export async function listUploadsForUser(uid: string, limit = 20) {
  // Filter only (no orderBy) so we don't require a composite index to start.
  const snap = await db
    .collection(UPLOADS_COLLECTION)
    .where("uid", "==", uid)
    .get();

  const all = snap.docs.map((doc) => doc.data() as VideoUpload);
  // Hide incomplete leftovers. Do not cascade-delete on the list path —
  // that made every dashboard page open wait on R2 + Firestore deletes.
  const keep = all.filter((u) => !isOrphanUpload(u));

  return keep
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, limit);
}

export async function completeUpload(input: {
  id: string;
  uid: string;
  secureUrl: string;
  cloudinaryPublicId: string;
  bytes?: number;
  durationSec?: number;
}): Promise<VideoUpload> {
  const existing = await getUploadForUser(input.id, input.uid);
  if (!existing) {
    throw Object.assign(new Error("Upload not found"), { status: 404 });
  }

  const now = new Date().toISOString();
  const next: VideoUpload = {
    ...existing,
    status: "ready",
    secureUrl: input.secureUrl,
    cloudinaryPublicId: input.cloudinaryPublicId,
    bytes: input.bytes ?? existing.sizeBytes,
    updatedAt: now,
  };

  await db.collection(UPLOADS_COLLECTION).doc(input.id).set(
    {
      ...next,
      ...(typeof input.durationSec === "number"
        ? { durationSec: input.durationSec }
        : {}),
      updatedAtServer: FieldValue.serverTimestamp(),
    },
    { merge: true },
  );

  return next;
}

export async function markUploadFailed(id: string, uid: string) {
  const existing = await getUploadForUser(id, uid);
  if (!existing) return null;
  const now = new Date().toISOString();
  const next: VideoUpload = {
    ...existing,
    status: "failed" as UploadStatus,
    updatedAt: now,
  };
  await db.collection(UPLOADS_COLLECTION).doc(id).set(
    {
      status: "failed",
      updatedAt: now,
      updatedAtServer: FieldValue.serverTimestamp(),
    },
    { merge: true },
  );
  return next;
}

function sourceObjectKey(upload: VideoUpload): string | null {
  if (upload.cloudinaryPublicId) {
    return keyFromStorageId(upload.cloudinaryPublicId, "mp4");
  }
  if (upload.folder && upload.publicId) {
    return objectKeyFromParts(upload.folder, upload.publicId, "mp4");
  }
  return null;
}

/** Delete long-form source from R2; keep Firestore metadata + clips. */
export async function purgeUploadSource(id: string, uid: string) {
  const existing = await getUploadForUser(id, uid);
  if (!existing || existing.sourcePurged) return existing;

  const key = sourceObjectKey(existing);
  if (key) {
    await deleteR2Object(key).catch((error) => {
      console.warn("[uploads/purgeSource] R2 delete skipped", key, error);
    });
  }

  const now = new Date().toISOString();
  await db.collection(UPLOADS_COLLECTION).doc(id).set(
    {
      sourcePurged: true,
      secureUrl: FieldValue.delete(),
      updatedAt: now,
      updatedAtServer: FieldValue.serverTimestamp(),
    },
    { merge: true },
  );

  return {
    ...existing,
    sourcePurged: true,
    secureUrl: undefined,
    updatedAt: now,
  } satisfies VideoUpload;
}

function clipObjectKey(folder: string, clipId: string) {
  const cleanFolder = folder.replace(/^\/+|\/+$/g, "") || "clipforge";
  return `${cleanFolder}/clips/${clipId}.mp4`;
}

/**
 * Deletes the upload + all of its clips (Firestore + R2).
 * Storage quota is recomputed from remaining upload bytes — this only frees
 * this project's bytes, it does not wipe the user's plan quota.
 */
export async function deleteUploadRecord(id: string, uid: string) {
  const existing = await getUploadForUser(id, uid);
  if (!existing) {
    throw Object.assign(new Error("Upload not found"), { status: 404 });
  }

  const clipsSnap = await db
    .collection("clips")
    .where("uploadId", "==", id)
    .get();

  const owned = clipsSnap.docs.filter((d) => d.data()?.uid === uid);
  for (const doc of owned) {
    await deleteR2Object(clipObjectKey(existing.folder, doc.id)).catch(
      (error) => {
        console.warn("[uploads/delete] R2 clip delete skipped", doc.id, error);
      },
    );
  }

  // Firestore batches max 500 ops
  for (let i = 0; i < owned.length; i += 450) {
    const batch = db.batch();
    for (const doc of owned.slice(i, i + 450)) {
      batch.delete(doc.ref);
    }
    await batch.commit();
  }

  const key = sourceObjectKey(existing);
  if (key) {
    await deleteR2Object(key).catch((error) => {
      console.warn("[uploads/delete] R2 source delete skipped", key, error);
    });
  }

  await db.collection(UPLOADS_COLLECTION).doc(id).delete();
  return existing;
}
