import type { ApiErrorCode, ApiErrorPayload } from "@/types/core";

export class ApiClientError extends Error {
  status: number;
  code: ApiErrorCode;
  fieldErrors?: Record<string, string>;
  correlationId?: string;

  constructor(status: number, payload: ApiErrorPayload) {
    super(payload.message);
    this.name = "ApiClientError";
    this.status = status;
    this.code = payload.code;
    this.fieldErrors = payload.fieldErrors;
    this.correlationId = payload.correlationId;
  }
}

export type DemoDataStateSimulation = "normal" | "empty" | "error";

let currentDemoSimulation: DemoDataStateSimulation = "normal";

export function setDemoSimulationState(state: DemoDataStateSimulation): void {
  currentDemoSimulation = state;
}

export function getDemoSimulationState(): DemoDataStateSimulation {
  return currentDemoSimulation;
}

interface RequestOptions extends RequestInit {
  params?: Record<string, string | number | boolean | undefined | null>;
  skipSimulation?: boolean;
}

function buildUrl(path: string, params?: RequestOptions["params"]): string {
  const baseUrl = process.env.NEXT_PUBLIC_API_BASE_URL ?? "";
  const fullPath = path.startsWith("http") ? path : `${baseUrl}${path}`;
  if (!params) return fullPath;

  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== "") {
      search.set(key, String(value));
    }
  }
  const qs = search.toString();
  return qs ? `${fullPath}?${qs}` : fullPath;
}

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { params, headers, skipSimulation, ...init } = options;
  const url = buildUrl(path, params);

  const reqHeaders = new Headers(headers);
  if (!reqHeaders.has("Content-Type") && init.body && !(init.body instanceof FormData)) {
    reqHeaders.set("Content-Type", "application/json");
  }
  if (
    process.env.NEXT_PUBLIC_DEMO_MODE === "true" &&
    !skipSimulation &&
    currentDemoSimulation !== "normal"
  ) {
    reqHeaders.set("x-demo-state", currentDemoSimulation);
  }

  let response: Response;
  try {
    response = await fetch(url, {
      ...init,
      headers: reqHeaders,
      credentials: "include",
    });
  } catch {
    throw new ApiClientError(0, {
      code: "SERVER_ERROR",
      message: "Unable to reach the service. Check your connection and try again.",
    });
  }

  if (!response.ok) {
    let payload: ApiErrorPayload = {
      code: response.status === 401
        ? "UNAUTHENTICATED"
        : response.status === 403
          ? "ACCESS_DENIED"
          : response.status === 404
            ? "NOT_FOUND"
            : "SERVER_ERROR",
      message: `Request failed with status ${response.status}.`,
    };
    try {
      const parsed = (await response.json()) as Partial<ApiErrorPayload>;
      if (parsed && typeof parsed.message === "string") {
        payload = {
          code: parsed.code ?? payload.code,
          message: parsed.message,
          fieldErrors: parsed.fieldErrors,
          correlationId: parsed.correlationId,
        };
      }
    } catch {
      // Keep normalized fallback error
    }
    throw new ApiClientError(response.status, payload);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return (await response.json()) as T;
}

export const apiClient = {
  get: <T>(path: string, params?: RequestOptions["params"], options?: Omit<RequestOptions, "params" | "method">) =>
    apiRequest<T>(path, { ...options, method: "GET", params }),
  post: <T>(path: string, body?: unknown, options?: Omit<RequestOptions, "body" | "method">) =>
    apiRequest<T>(path, {
      ...options,
      method: "POST",
      body: body !== undefined ? JSON.stringify(body) : undefined,
    }),
  patch: <T>(path: string, body?: unknown, options?: Omit<RequestOptions, "body" | "method">) =>
    apiRequest<T>(path, {
      ...options,
      method: "PATCH",
      body: body !== undefined ? JSON.stringify(body) : undefined,
    }),
  delete: <T>(path: string, options?: Omit<RequestOptions, "method">) =>
    apiRequest<T>(path, { ...options, method: "DELETE" }),
};
