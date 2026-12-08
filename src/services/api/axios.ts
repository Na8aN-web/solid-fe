import axios, { AxiosError, AxiosResponse } from "axios";

/**
 * SOLID API client (NestJS backend).
 *
 * REACT_APP_BASE_URL must point at the API prefix, e.g.
 *   https://solid-api.talentfactory.africa/api/v2
 *
 * Every API response is wrapped in an envelope:
 *   success: { success: true, message?, data, meta? }
 *   error:   { success: false, message, code, details? }
 *
 * The response interceptor unwraps it, so callers read the payload straight
 * from `response.data`, and lists read pagination from `response.meta`.
 * Error responses are left as they are: `error.response.data` is the error
 * envelope ({ message, code, details }). Use `getApiErrorMessage` to turn one
 * into text for the user.
 */

export const API_BASE_URL = (process.env.REACT_APP_BASE_URL || "").replace(
  /\/+$/,
  ""
);

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasMore: boolean;
}

export interface ApiMeta {
  pagination?: PaginationMeta;
  filters?: any;
  [key: string]: any;
}

declare module "axios" {
  interface AxiosResponse {
    /** `meta` of the response envelope (pagination, filters), when present. */
    meta?: ApiMeta;
    /** `message` of the response envelope, when present. */
    message?: string;
  }
}

const axiosInstance = axios.create({
  baseURL: API_BASE_URL,
  // The session cookie carries a guest's cart and the Google sign-in state.
  withCredentials: true,
  headers: {
    "Content-Type": "application/json",
  },
});

axiosInstance.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem("authToken");
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    // Let the browser set the multipart boundary itself.
    if (typeof FormData !== "undefined" && config.data instanceof FormData) {
      delete (config.headers as any)["Content-Type"];
    }
    return config;
  },
  (error) => Promise.reject(error)
);

const isEnvelope = (body: any) =>
  body !== null &&
  typeof body === "object" &&
  !Array.isArray(body) &&
  typeof body.success === "boolean" &&
  "data" in body;

axiosInstance.interceptors.response.use(
  (response: AxiosResponse) => {
    const body = response.data;
    if (isEnvelope(body)) {
      response.meta = body.meta;
      response.message = body.message;
      response.data = body.data;
    }
    return response;
  },
  (error: AxiosError<any>) => {
    const { response } = error;
    if (response && response.status === 401) {
      const wasLoggedIn = !!localStorage.getItem("authToken");
      localStorage.removeItem("authToken");
      localStorage.removeItem("user");

      if (wasLoggedIn && !window.location.pathname.startsWith("/login")) {
        sessionStorage.setItem(
          "sessionExpiredMessage",
          "Your session has expired. Please log in again."
        );
        window.location.href = "/login";
      }
    }
    return Promise.reject(error);
  }
);

/** The `code` of an API error (VALIDATION_ERROR, CONFLICT, ...), if any. */
export const getApiErrorCode = (error: any): string | undefined =>
  error?.response?.data?.code;

/**
 * A message for the user from an API error: the first field problem for a
 * VALIDATION_ERROR, else the error's message, else `fallback`.
 */
export const getApiErrorMessage = (
  error: any,
  fallback = "Something went wrong. Please try again."
): string => {
  if (!error?.response) {
    return error?.message === "Network Error" || !error?.message
      ? "Network error. Please check your connection and try again."
      : fallback;
  }
  const body = error.response.data;
  const detail = Array.isArray(body?.details) ? body.details[0] : undefined;
  if (detail?.message) {
    return detail.path ? `${detail.path}: ${detail.message}` : detail.message;
  }
  return body?.message || fallback;
};

export default axiosInstance;
