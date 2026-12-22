"use client";

import { supabase } from "./supabase/client";

const API_URL = (process.env.NEXT_PUBLIC_API_URL ?? "").replace(/\/$/, "");

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

/** Thrown when the request never reached the server (no signal). Safe to retry later. */
export class OfflineError extends Error {}

export interface CountSummary {
  session_id: string;
  status: string;
  products: number;
  flagged: number;
  photos: number;
  seconds: number;
  cost_usd: number;
}

export interface InvoiceSummary {
  invoice_id: string;
  status: string;
  supplier: string | null;
  lines: number;
  matched: number;
}

async function post<T>(path: string, body: unknown): Promise<T> {
  const { data } = await supabase().auth.getSession();
  const token = data.session?.access_token;
  if (!token) throw new ApiError("Sign in first", 401);

  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify(body),
    });
  } catch {
    throw new OfflineError("No connection");
  }
  if (!response.ok) {
    const detail = await response
      .json()
      .then((j: { detail?: unknown }) => (typeof j.detail === "string" ? j.detail : null))
      .catch(() => null);
    throw new ApiError(detail ?? `The server answered ${response.status}`, response.status);
  }
  return (await response.json()) as T;
}

export interface SalesSummary {
  rows: number;
  products: number;
  unknown: string[];
  start: string | null;
  end: string | null;
  simulated: boolean;
  csv: string | null;
}

export const api = {
  count: (sessionId: string) => post<CountSummary>("/count", { session_id: sessionId }),
  invoice: (sessionId: string) => post<InvoiceSummary>("/invoice", { session_id: sessionId }),
  simulateSales: () => post<SalesSummary>("/sales/simulate", {}),
  importSales: (csv: string) => post<SalesSummary>("/sales/import", { csv }),
};
