import type { AuthResponse, User, AthleteProfile } from "@/types/auth";
import type {
  Assessment,
  PerformanceBenchmark,
  SportRecommendation,
  SquatSubmitPayload,
} from "@/types/assessment";

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || "http://localhost:8000/api/v1";

const ACCESS_KEY = "athletiq_access_token";
const REFRESH_KEY = "athletiq_refresh_token";

export const tokenStorage = {
  getAccess: () => localStorage.getItem(ACCESS_KEY),
  getRefresh: () => localStorage.getItem(REFRESH_KEY),
  setTokens: (access: string, refresh: string) => {
    localStorage.setItem(ACCESS_KEY, access);
    localStorage.setItem(REFRESH_KEY, refresh);
  },
  clear: () => {
    localStorage.removeItem(ACCESS_KEY);
    localStorage.removeItem(REFRESH_KEY);
  },
};

export class ApiError extends Error {
  status: number;
  data: unknown;

  constructor(status: number, message: string, data?: unknown) {
    super(message);
    this.status = status;
    this.data = data;
  }
}

async function refreshAccessToken(): Promise<string | null> {
  const refresh = tokenStorage.getRefresh();
  if (!refresh) return null;

  try {
    const res = await fetch(`${API_BASE_URL}/auth/token/refresh/`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refresh }),
    });
    if (!res.ok) {
      tokenStorage.clear();
      return null;
    }
    const data = (await res.json()) as { access: string; refresh?: string };
    tokenStorage.setTokens(data.access, data.refresh ?? refresh);
    return data.access;
  } catch {
    return null;
  }
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit = {},
  retryOnAuth = true
): Promise<T> {
  const access = tokenStorage.getAccess();
  const headers = new Headers(options.headers);
  if (!headers.has("Content-Type") && !(options.body instanceof FormData)) {
    headers.set("Content-Type", "application/json");
  }
  if (access) {
    headers.set("Authorization", `Bearer ${access}`);
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers,
  });

  if (response.status === 401 && retryOnAuth && tokenStorage.getRefresh()) {
    const newAccess = await refreshAccessToken();
    if (newAccess) {
      return apiRequest<T>(path, options, false);
    }
  }

  const text = await response.text();
  const data = text ? JSON.parse(text) : null;

  if (!response.ok) {
    const detail =
      data?.detail ||
      (typeof data === "object" && data !== null
        ? Object.values(data).flat().join(" ")
        : "Request failed");
    throw new ApiError(response.status, String(detail), data);
  }

  return data as T;
}

export const authApi = {
  register: (payload: {
    email: string;
    full_name: string;
    password: string;
    role: "ATHLETE" | "COACH";
    phone_number?: string;
    preferred_language?: string;
    consent_accepted: boolean;
  }) =>
    apiRequest<AuthResponse>("/auth/register/", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  login: (payload: { email: string; password: string }) =>
    apiRequest<AuthResponse>("/auth/login/", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  logout: (refresh: string) =>
    apiRequest<{ detail: string }>("/auth/logout/", {
      method: "POST",
      body: JSON.stringify({ refresh }),
    }),

  me: () => apiRequest<User>("/auth/me/"),
};

export const athleteApi = {
  getMyProfile: () => apiRequest<AthleteProfile>("/athletes/me/"),
  updateMyProfile: (payload: Partial<AthleteProfile>) =>
    apiRequest<AthleteProfile>("/athletes/me/", {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),
};

export const assessmentApi = {
  list: () =>
    apiRequest<{ count: number; results: Assessment[] }>("/assessments/"),
  get: (id: number) => apiRequest<Assessment>(`/assessments/${id}/`),
  submitSquat: (payload: SquatSubmitPayload) =>
    apiRequest<Assessment>("/assessments/squat/submit/", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  submitGeneric: (payload: Record<string, unknown>) =>
    apiRequest<Assessment>("/assessments/submit/", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  requestVerification: (id: number) =>
    apiRequest<Assessment>(`/assessments/${id}/request-verification/`, {
      method: "POST",
    }),
};

export const scoringApi = {
  getBenchmarks: () =>
    apiRequest<{ count: number; results: PerformanceBenchmark[] }>(
      "/scoring/benchmarks/"
    ),
  getMyRecommendations: () =>
    apiRequest<{ count: number; results: SportRecommendation[] }>(
      "/scoring/recommendations/"
    ),
};
