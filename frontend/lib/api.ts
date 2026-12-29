const API_BASE =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") ?? "http://localhost:4000";

export type ApiErrorBody = {
  error?: string;
  message?: string;
  details?: {
    fieldErrors?: Record<string, string[] | undefined>;
    formErrors?: string[];
  };
};

export async function apiFetch<T>(
  path: string,
  init: RequestInit = {},
): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${API_BASE}${path}`, {
      ...init,
      headers: {
        "Content-Type": "application/json",
        ...(init.headers ?? {}),
      },
    });
  } catch (error) {
    const detail =
      error instanceof Error && error.message && error.message !== "Failed to fetch"
        ? ` (${error.message})`
        : "";
    throw new Error(
      `Cannot reach ClipForge API at ${API_BASE}. Start the backend (port 4000) and try again${detail}.`,
    );
  }

  const data = (await res.json().catch(() => ({}))) as T & ApiErrorBody;
  if (!res.ok) {
    const fieldMessage = firstFieldError(data.details?.fieldErrors);
    throw new Error(
      humanizeApiError(
        fieldMessage ?? data.error ?? data.message,
        res.status,
      ),
    );
  }
  return data;
}

function firstFieldError(
  fieldErrors?: Record<string, string[] | undefined>,
): string | undefined {
  if (!fieldErrors) return undefined;
  for (const messages of Object.values(fieldErrors)) {
    const first = messages?.find((msg) => Boolean(msg?.trim()));
    if (first) return first.trim();
  }
  return undefined;
}

/** Unwrap nested OpenRouter/API JSON blobs into a short user-facing message. */
function humanizeApiError(raw: string | undefined, status: number): string {
  if (!raw || !raw.trim()) return `Request failed (${status})`;
  let text = raw.trim();
  // Sometimes the backend/error body is stringified JSON
  for (let i = 0; i < 2; i++) {
    if (!text.startsWith("{")) break;
    try {
      const parsed = JSON.parse(text) as {
        error?: { message?: string; metadata?: { reason?: string } } | string;
        message?: string;
      };
      const nested =
        (typeof parsed.error === "object" && parsed.error?.message) ||
        (typeof parsed.error === "string" ? parsed.error : null) ||
        parsed.message;
      if (nested && nested.trim()) {
        text = nested.trim();
        continue;
      }
    } catch {
      break;
    }
  }
  if (
    status === 402 ||
    /credits|budget|payment|billing|weight_exceeds/i.test(text)
  ) {
    // Prefer the backend’s concrete message when it already mentions Groq/fallback.
    if (/groq|CAPTIONS_PROVIDER|fallback/i.test(text)) {
      return text.slice(0, 280);
    }
    return "OpenRouter caption credits ran out. ClipForge should use Groq next — set CAPTIONS_PROVIDER=groq in backend/.env if this keeps failing.";
  }
  return text.slice(0, 280);
}

export type RegisterPayload = {
  email: string;
  password: string;
  phone: string;
  /** Optional; kept for profile compatibility. */
  address?: string;
  firstName?: string;
  lastName?: string;
  displayName?: string;
};

export type AspectPreference = "9:16" | "1:1" | "16:9" | "4:5";

export type UserPreferences = {
  defaultAspect: AspectPreference;
  defaultCaptionPackId: string;
  autoCaptionsOnClip: boolean;
  notifications: {
    clipReady: boolean;
    weeklyReport: boolean;
    marketingEmails: boolean;
  };
};

export type PlanId = "free" | "creator" | "studio";

export type UserProfile = {
  uid: string;
  email: string;
  address: string;
  phone: string;
  displayName?: string;
  photoURL?: string;
  provider?: string;
  workspaceName?: string;
  plan?: PlanId;
  preferences?: UserPreferences;
  createdAt: string;
  updatedAt: string;
};

export type StorageQuotaSnapshot = {
  planId: PlanId;
  planLabel: string;
  storageBytesUsed: number;
  storageBytesLimit: number;
  storagePercent: number;
  uploadsUsed: number;
  uploadsLimit: number;
  breakdown: {
    uploadsBytes: number;
    uploadCount: number;
    readyUploadCount: number;
    failedUploadCount: number;
    clipCount: number;
  };
  plans: Array<{
    id: PlanId;
    label: string;
    storageBytesLimit: number;
    maxUploads: number;
    priceLabel: string;
    blurb: string;
    current: boolean;
  }>;
};

export type UpdateSettingsPayload = {
  displayName?: string;
  address?: string;
  phone?: string;
  workspaceName?: string;
  preferences?: Partial<UserPreferences> & {
    notifications?: Partial<UserPreferences["notifications"]>;
  };
};

export const DEFAULT_USER_PREFERENCES: UserPreferences = {
  defaultAspect: "9:16",
  defaultCaptionPackId: "ali-abdaal",
  autoCaptionsOnClip: true,
  notifications: {
    clipReady: true,
    weeklyReport: true,
    marketingEmails: false,
  },
};

export function registerUser(payload: RegisterPayload) {
  return apiFetch<{ user: UserProfile; message: string }>("/auth/register", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function fetchMe(idToken: string) {
  return apiFetch<{ user: UserProfile }>("/auth/me", {
    headers: { Authorization: `Bearer ${idToken}` },
  });
}

export function updateSettings(idToken: string, payload: UpdateSettingsPayload) {
  return apiFetch<{ user: UserProfile }>("/auth/me", {
    method: "PATCH",
    headers: { Authorization: `Bearer ${idToken}` },
    body: JSON.stringify(payload),
  });
}

export function syncProfile(
  idToken: string,
  body: { displayName?: string; photoURL?: string; provider?: string } = {},
) {
  return apiFetch<{ user: UserProfile }>("/auth/sync", {
    method: "POST",
    headers: { Authorization: `Bearer ${idToken}` },
    body: JSON.stringify(body),
  });
}

export function fetchStorageQuota(idToken: string) {
  return apiFetch<{ storage: StorageQuotaSnapshot }>("/auth/storage", {
    headers: { Authorization: `Bearer ${idToken}` },
  });
}

export function upgradeStoragePlan(idToken: string, planId: PlanId) {
  return apiFetch<{ user: UserProfile; storage: StorageQuotaSnapshot }>(
    "/auth/storage/plan",
    {
      method: "POST",
      headers: { Authorization: `Bearer ${idToken}` },
      body: JSON.stringify({ planId }),
    },
  );
}

/** Creates a Paddle Billing transaction — shows up in the sandbox/live dashboard. */
export function createPaddleCheckout(
  idToken: string,
  planId: Exclude<PlanId, "free">,
  email?: string,
) {
  return apiFetch<{
    transactionId: string;
    planId: Exclude<PlanId, "free">;
    environment: string;
  }>("/billing/paddle/checkout", {
    method: "POST",
    headers: { Authorization: `Bearer ${idToken}` },
    body: JSON.stringify({ planId, ...(email ? { email } : {}) }),
  });
}

/** Unlock plan after checkout.completed by verifying the txn with Paddle API. */
export function confirmPaddleCheckout(idToken: string, transactionId: string) {
  return apiFetch<{
    ok: boolean;
    planId: Exclude<PlanId, "free">;
    transactionId: string;
    user: UserProfile;
    storage: StorageQuotaSnapshot;
  }>("/billing/paddle/confirm", {
    method: "POST",
    headers: { Authorization: `Bearer ${idToken}` },
    body: JSON.stringify({ transactionId }),
  });
}

/** Find latest completed Paddle payment for this user and unlock the plan. */
export function syncPaddlePlan(idToken: string) {
  return apiFetch<{
    ok: boolean;
    planId: Exclude<PlanId, "free">;
    transactionId: string;
    user: UserProfile;
    storage: StorageQuotaSnapshot;
  }>("/billing/paddle/sync", {
    method: "POST",
    headers: { Authorization: `Bearer ${idToken}` },
    body: JSON.stringify({}),
  });
}
