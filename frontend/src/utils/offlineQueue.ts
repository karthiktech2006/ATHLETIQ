import { assessmentApi } from "@/services/api";

export interface QueuedAssessment {
  id: string;
  endpoint: "squat" | "generic";
  payload: Record<string, unknown>;
  createdAt: string;
}

const DB_NAME = "athletiq_offline_db";
const STORE_NAME = "assessment_queue";

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("IndexedDB is not available"));
      return;
    }
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: "id" });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function enqueueAssessment(
  endpoint: "squat" | "generic",
  payload: Record<string, unknown>
): Promise<QueuedAssessment> {
  const item: QueuedAssessment = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    endpoint,
    payload,
    createdAt: new Date().toISOString(),
  };

  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      tx.objectStore(STORE_NAME).put(item);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Fallback to localStorage if IndexedDB is unavailable
    const existing = JSON.parse(
      localStorage.getItem("athletiq_offline_queue") || "[]"
    ) as QueuedAssessment[];
    existing.push(item);
    localStorage.setItem("athletiq_offline_queue", JSON.stringify(existing));
  }
  return item;
}

export async function getQueuedAssessments(): Promise<QueuedAssessment[]> {
  try {
    const db = await openDb();
    return await new Promise<QueuedAssessment[]>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readonly");
      const req = tx.objectStore(STORE_NAME).getAll();
      req.onsuccess = () => resolve((req.result as QueuedAssessment[]) || []);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return JSON.parse(
      localStorage.getItem("athletiq_offline_queue") || "[]"
    ) as QueuedAssessment[];
  }
}

export async function removeQueuedAssessment(id: string): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      tx.objectStore(STORE_NAME).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    const existing = JSON.parse(
      localStorage.getItem("athletiq_offline_queue") || "[]"
    ) as QueuedAssessment[];
    localStorage.setItem(
      "athletiq_offline_queue",
      JSON.stringify(existing.filter((x) => x.id !== id))
    );
  }
}

export async function syncQueuedAssessments(): Promise<{
  synced: number;
  failed: number;
}> {
  const items = await getQueuedAssessments();
  let synced = 0;
  let failed = 0;

  for (const item of items) {
    try {
      if (item.endpoint === "squat") {
        await assessmentApi.submitSquat(item.payload as never);
      } else {
        await assessmentApi.submitGeneric(item.payload);
      }
      await removeQueuedAssessment(item.id);
      synced += 1;
    } catch {
      failed += 1;
    }
  }
  return { synced, failed };
}
