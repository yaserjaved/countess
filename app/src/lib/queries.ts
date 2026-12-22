"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { api } from "./api";
import type { CountLine, Invoice, Product } from "./compare";
import { supabase, type Tables } from "./supabase/client";

export type Session = Tables<"count_sessions">;
export type Photo = Tables<"photos">;
export type Detection = Tables<"detections">;
export type StockLevel = Tables<"stock_levels">;

export type SessionListItem = Session & {
  count_lines: { count: number }[];
  invoices: { supplier: string | null }[];
};

export const keys = {
  sessions: ["sessions"] as const,
  session: (id: string) => ["session", id] as const,
  detections: (photoIds: string[]) => ["detections", ...photoIds] as const,
  urls: (paths: string[]) => ["signed-urls", ...paths] as const,
  stock: ["stock"] as const,
  useFirst: ["use-first"] as const,
  stockLoss: ["stock-loss"] as const,
  salesInfo: ["sales-info"] as const,
};

function must<T>(result: { data: T | null; error: { message: string } | null }): T {
  if (result.error) throw new Error(result.error.message);
  return result.data as T;
}

export function useSessions() {
  return useQuery({
    queryKey: keys.sessions,
    queryFn: async () =>
      must(
        await supabase()
          .from("count_sessions")
          .select("*, count_lines(count), invoices(supplier)")
          .order("created_at", { ascending: false })
          .limit(60),
      ) as SessionListItem[],
  });
}

export type Supplier = Tables<"suppliers">;
export type DamageReport = Tables<"damage_reports">;
export type Batch = Tables<"product_batches">;
export type BatchWithProduct = Batch & { products: Product | null };

export interface SessionDetail {
  session: Session | null;
  lines: CountLine[];
  invoice: Invoice | null;
  photos: Photo[];
  supplier: Supplier | null;
  contracts: Record<string, number>; // product_id -> contract price per counted unit
  damage: DamageReport[];
  batches: Batch[];
}

export function useSessionDetail(id: string | null) {
  return useQuery({
    queryKey: keys.session(id ?? ""),
    enabled: !!id,
    queryFn: async (): Promise<SessionDetail> => {
      const sb = supabase();
      const [session, lines, invoices, photos, damage, batches] = await Promise.all([
        sb.from("count_sessions").select("*").eq("id", id!).maybeSingle(),
        sb.from("count_lines").select("*, products(*)").eq("session_id", id!),
        sb
          .from("invoices")
          .select("*, invoice_lines(*)")
          .eq("session_id", id!)
          .order("created_at", { ascending: false })
          .limit(1),
        sb.from("photos").select("*").eq("session_id", id!).order("created_at"),
        sb.from("damage_reports").select("*").eq("session_id", id!).order("created_at"),
        sb.from("product_batches").select("*").eq("session_id", id!).order("best_before"),
      ]);
      const row = must(session);
      let supplier: Supplier | null = null;
      const contracts: Record<string, number> = {};
      if (row?.supplier_id) {
        const [sup, prices] = await Promise.all([
          sb.from("suppliers").select("*").eq("id", row.supplier_id).maybeSingle(),
          sb.from("contract_prices").select("product_id, unit_price").eq("supplier_id", row.supplier_id),
        ]);
        supplier = must(sup);
        for (const p of must(prices)) contracts[p.product_id] = Number(p.unit_price);
      }
      return {
        session: row,
        lines: must(lines) as CountLine[],
        invoice: (must(invoices) as Invoice[])[0] ?? null,
        photos: must(photos),
        supplier,
        contracts,
        damage: must(damage),
        batches: must(batches),
      };
    },
    // Poll while the server is still working on it.
    refetchInterval: (query) => {
      const d = query.state.data;
      if (!d) return 4000;
      const busy =
        !d.session ||
        d.session.status === "open" ||
        d.session.status === "processing" ||
        d.invoice?.status === "pending" ||
        d.invoice?.status === "reading";
      // Realtime (useSessionLive) brings changes instantly; this is only the fallback.
      return busy ? 6000 : false;
    },
    placeholderData: keepPreviousData,
  });
}

/** Signed URLs for private photos, cached for most of their one-hour life. */
export function useSignedUrls(bucket: "photos" | "invoices", paths: string[]) {
  return useQuery({
    queryKey: [...keys.urls(paths), bucket],
    enabled: paths.length > 0,
    staleTime: 50 * 60 * 1000,
    queryFn: async () => {
      const data = must(await supabase().storage.from(bucket).createSignedUrls(paths, 3600));
      return Object.fromEntries(data.map((d) => [d.path ?? "", d.signedUrl]));
    },
  });
}

export function useDetections(photoIds: string[]) {
  return useQuery({
    queryKey: keys.detections(photoIds),
    enabled: photoIds.length > 0,
    queryFn: async () => must(await supabase().from("detections").select("*").in("photo_id", photoIds)) as Detection[],
  });
}

/** Staff correct a count with the stepper: the screen updates at once, the save follows. */
export function useSetCount(sessionId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ lineId, count }: { lineId: string; count: number }) =>
      must(await supabase().from("count_lines").update({ user_count: count }).eq("id", lineId).select("id")),
    onMutate: async ({ lineId, count }) => {
      await qc.cancelQueries({ queryKey: keys.session(sessionId) });
      const previous = qc.getQueryData<SessionDetail>(keys.session(sessionId));
      if (previous) {
        qc.setQueryData<SessionDetail>(keys.session(sessionId), {
          ...previous,
          lines: previous.lines.map((l) => (l.id === lineId ? { ...l, user_count: count } : l)),
        });
      }
      return { previous };
    },
    onError: (_err, _vars, context) => {
      if (context?.previous) qc.setQueryData(keys.session(sessionId), context.previous);
    },
    onSettled: () => qc.invalidateQueries({ queryKey: keys.session(sessionId) }),
  });
}

export function useSetSessionStatus(sessionId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (status: "confirmed" | "review") =>
      must(
        await supabase()
          .from("count_sessions")
          .update({ status, confirmed_at: status === "confirmed" ? new Date().toISOString() : null })
          .eq("id", sessionId)
          .select("id"),
      ),
    onMutate: async (status) => {
      const previous = qc.getQueryData<SessionDetail>(keys.session(sessionId));
      if (previous?.session) {
        qc.setQueryData<SessionDetail>(keys.session(sessionId), { ...previous, session: { ...previous.session, status } });
      }
      return { previous };
    },
    onError: (_e, _v, context) => context?.previous && qc.setQueryData(keys.session(sessionId), context.previous),
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: keys.session(sessionId) });
      void qc.invalidateQueries({ queryKey: keys.sessions });
      void qc.invalidateQueries({ queryKey: keys.stock });
    },
  });
}

export function useRetry(sessionId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (what: "count" | "invoice") => (what === "count" ? api.count(sessionId) : api.invoice(sessionId)),
    onMutate: async (what) => {
      const previous = qc.getQueryData<SessionDetail>(keys.session(sessionId));
      if (previous?.session && what === "count") {
        qc.setQueryData<SessionDetail>(keys.session(sessionId), {
          ...previous,
          session: { ...previous.session, status: "processing", error: null },
        });
      }
      if (previous?.invoice && what === "invoice") {
        qc.setQueryData<SessionDetail>(keys.session(sessionId), {
          ...previous,
          invoice: { ...previous.invoice, status: "pending", error: null },
        });
      }
    },
    onSettled: () => qc.invalidateQueries({ queryKey: keys.session(sessionId) }),
  });
}

// --- Stock -------------------------------------------------------------------------------------

export interface StockItem {
  product: Product;
  count: number | null; // latest stock-take count
  countedAt: string | null;
  level: StockLevel | null;
}

export function useStock() {
  return useQuery({
    queryKey: keys.stock,
    queryFn: async (): Promise<StockItem[]> => {
      const sb = supabase();
      const [lines, levels] = await Promise.all([
        sb
          .from("count_lines")
          .select("final_count, user_count, products(*), count_sessions!inner(kind, status, created_at)")
          .eq("count_sessions.kind", "stocktake")
          .in("count_sessions.status", ["review", "confirmed"])
          .order("created_at", { ascending: false })
          .limit(1000),
        sb.from("stock_levels").select("*"),
      ]);
      type Row = {
        final_count: number | null;
        user_count: number | null;
        products: Product | null;
        count_sessions: { created_at: string };
      };
      const items = new Map<string, StockItem>();
      for (const row of must(lines) as Row[]) {
        if (!row.products) continue;
        const existing = items.get(row.products.id);
        const at = row.count_sessions.created_at;
        if (existing && existing.countedAt && existing.countedAt >= at) continue;
        items.set(row.products.id, {
          product: row.products,
          count: row.user_count ?? row.final_count ?? 0,
          countedAt: at,
          level: null,
        });
      }
      for (const level of must(levels)) {
        const item = items.get(level.product_id);
        if (item) item.level = level;
      }
      return [...items.values()].sort((a, b) => a.product.name.localeCompare(b.product.name));
    },
  });
}

export function useSetLevel() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (level: { product_id: string; min_level: number; par_level: number }) =>
      must(
        await supabase()
          .from("stock_levels")
          .upsert({ ...level, updated_at: new Date().toISOString() }, { onConflict: "user_id,product_id" })
          .select("product_id"),
      ),
    onMutate: async (level) => {
      await qc.cancelQueries({ queryKey: keys.stock });
      const previous = qc.getQueryData<StockItem[]>(keys.stock);
      if (previous) {
        qc.setQueryData<StockItem[]>(
          keys.stock,
          previous.map((item) =>
            item.product.id === level.product_id
              ? {
                  ...item,
                  level: { user_id: item.level?.user_id ?? "", updated_at: new Date().toISOString(), ...level },
                }
              : item,
          ),
        );
      }
      return { previous };
    },
    onError: (_e, _v, context) => context?.previous && qc.setQueryData(keys.stock, context.previous),
    onSettled: () => qc.invalidateQueries({ queryKey: keys.stock }),
  });
}

/** One tap makes a price the contract price for this supplier and product. */
export function useSetContractPrice(sessionId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (v: { supplier_id: string; product_id: string; unit_price: number | null }) => {
      const sb = supabase();
      if (v.unit_price === null) {
        return must(await sb.from("contract_prices").delete().eq("supplier_id", v.supplier_id).eq("product_id", v.product_id).select("id"));
      }
      return must(
        await sb
          .from("contract_prices")
          .upsert(
            { supplier_id: v.supplier_id, product_id: v.product_id, unit_price: v.unit_price, updated_at: new Date().toISOString() },
            { onConflict: "supplier_id,product_id" },
          )
          .select("id"),
      );
    },
    onMutate: async (v) => {
      await qc.cancelQueries({ queryKey: keys.session(sessionId) });
      const previous = qc.getQueryData<SessionDetail>(keys.session(sessionId));
      if (previous) {
        const contracts = { ...previous.contracts };
        if (v.unit_price === null) delete contracts[v.product_id];
        else contracts[v.product_id] = v.unit_price;
        qc.setQueryData<SessionDetail>(keys.session(sessionId), { ...previous, contracts });
      }
      return { previous };
    },
    onError: (_e, _v, context) => context?.previous && qc.setQueryData(keys.session(sessionId), context.previous),
    onSettled: () => qc.invalidateQueries({ queryKey: keys.session(sessionId) }),
  });
}

export function useSetSupplierEmail(sessionId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (v: { id: string; email: string }) =>
      must(await supabase().from("suppliers").update({ email: v.email || null }).eq("id", v.id).select("id")),
    onSettled: () => qc.invalidateQueries({ queryKey: keys.session(sessionId) }),
  });
}

/** Dismiss a damage report that isn't real damage (or restore it). */
export function useSetDamageStatus(sessionId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (v: { id: string; status: "open" | "dismissed" }) =>
      must(await supabase().from("damage_reports").update({ status: v.status }).eq("id", v.id).select("id")),
    onMutate: async (v) => {
      await qc.cancelQueries({ queryKey: keys.session(sessionId) });
      const previous = qc.getQueryData<SessionDetail>(keys.session(sessionId));
      if (previous) {
        qc.setQueryData<SessionDetail>(keys.session(sessionId), {
          ...previous,
          damage: previous.damage.map((d) => (d.id === v.id ? { ...d, status: v.status } : d)),
        });
      }
      return { previous };
    },
    onError: (_e, _v, context) => context?.previous && qc.setQueryData(keys.session(sessionId), context.previous),
    onSettled: () => qc.invalidateQueries({ queryKey: keys.session(sessionId) }),
  });
}

// --- Expiry dates -----------------------------------------------------------------------------

export const USE_FIRST_DAYS = 7;

/** Open batches that expire within a week (or already have), soonest first. */
export function useUseFirst() {
  return useQuery({
    queryKey: keys.useFirst,
    queryFn: async () => {
      const until = new Date(Date.now() + USE_FIRST_DAYS * 86_400_000).toISOString().slice(0, 10);
      return must(
        await supabase()
          .from("product_batches")
          .select("*, products(*)")
          .eq("status", "open")
          .lte("best_before", until)
          .order("best_before")
          .limit(30),
      ) as BatchWithProduct[];
    },
  });
}

export function useMarkBatchUsed() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (v: { id: string; status: "used" | "open" }) =>
      must(await supabase().from("product_batches").update({ status: v.status }).eq("id", v.id).select("id")),
    onMutate: async (v) => {
      await qc.cancelQueries({ queryKey: keys.useFirst });
      const previous = qc.getQueryData<BatchWithProduct[]>(keys.useFirst);
      if (previous && v.status === "used") qc.setQueryData(keys.useFirst, previous.filter((b) => b.id !== v.id));
      return { previous };
    },
    onError: (_e, _v, context) => context?.previous && qc.setQueryData(keys.useFirst, context.previous),
    onSettled: () => qc.invalidateQueries({ queryKey: keys.useFirst }),
  });
}

// --- Stock loss --------------------------------------------------------------------------------

export interface LossRow {
  product_id: string;
  name: string;
  pack_type: string;
  previous_count: number;
  previous_at: string;
  delivered: number;
  sold: number;
  expected: number;
  counted: number;
  counted_at: string;
  gap: number;
  unit_price: number | null;
  gap_value: number | null;
  simulated: boolean;
}

/** Expected (previous stock-take + deliveries − sales) against the latest stock-take, per product. */
export function useStockLoss() {
  return useQuery({
    queryKey: keys.stockLoss,
    queryFn: async () =>
      (must(await supabase().rpc("stock_loss")) as LossRow[]).map((r) => ({
        ...r,
        previous_count: Number(r.previous_count),
        delivered: Number(r.delivered),
        sold: Number(r.sold),
        expected: Number(r.expected),
        counted: Number(r.counted),
        gap: Number(r.gap),
        unit_price: r.unit_price === null ? null : Number(r.unit_price),
        gap_value: r.gap_value === null ? null : Number(r.gap_value),
      })),
  });
}

/** How much sales data there is, and whether it's simulated. */
export function useSalesInfo() {
  return useQuery({
    queryKey: keys.salesInfo,
    queryFn: async () => {
      const sb = supabase();
      const [count, first, last, simulated] = await Promise.all([
        sb.from("sales").select("id", { count: "exact", head: true }),
        sb.from("sales").select("sold_on").order("sold_on").limit(1),
        sb.from("sales").select("sold_on").order("sold_on", { ascending: false }).limit(1),
        sb.from("sales").select("id", { count: "exact", head: true }).eq("source", "simulated"),
      ]);
      return {
        rows: count.count ?? 0,
        simulatedRows: simulated.count ?? 0,
        start: (first.data?.[0]?.sold_on as string | undefined) ?? null,
        end: (last.data?.[0]?.sold_on as string | undefined) ?? null,
      };
    },
  });
}

export function useSalesMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (v: { kind: "simulate" } | { kind: "import"; csv: string }) =>
      v.kind === "simulate" ? api.simulateSales() : api.importSales(v.csv),
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: keys.stockLoss });
      void qc.invalidateQueries({ queryKey: keys.salesInfo });
    },
  });
}

/** While the server works on a session, listen for its changes (status, progress, invoice) and
 *  refresh at once instead of waiting for the next poll. */
export function useSessionLive(id: string | null, busy: boolean) {
  const qc = useQueryClient();
  useEffect(() => {
    if (!id || !busy) return;
    const sb = supabase();
    const refresh = () => void qc.invalidateQueries({ queryKey: keys.session(id) });
    const channel = sb
      .channel(`session-${id}`)
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "count_sessions", filter: `id=eq.${id}` }, refresh)
      .on("postgres_changes", { event: "*", schema: "public", table: "invoices", filter: `session_id=eq.${id}` }, refresh)
      .subscribe();
    return () => void sb.removeChannel(channel);
  }, [id, busy, qc]);
}
