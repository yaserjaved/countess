"use client";

import { useQueryClient } from "@tanstack/react-query";
import { Check, Info } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Sheet } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { Pill, StatusPill, TONE_TEXT } from "@/components/ui/status";
import { Stepper } from "@/components/ui/stepper";
import { displayCount, type Row } from "@/lib/compare";
import { capitalize, expiryLabel, formatDate, formatMoney, formatQty, plural, unitLabel } from "@/lib/format";
import {
  keys,
  useDetections,
  useSetContractPrice,
  useSetCount,
  useSetDamageStatus,
  useSignedUrls,
  type Batch,
  type DamageReport,
  type Detection,
  type Photo,
} from "@/lib/queries";
import { supabase } from "@/lib/supabase/client";
import type { Json } from "@/lib/supabase/database.types";
import { cn } from "@/lib/utils";

type Point = [number, number];

export function ProductSheet({
  sessionId,
  row,
  photos,
  currency,
  supplierId,
  damage,
  batches,
  onClose,
}: {
  damage: DamageReport[]; // every damage report in the session (open and dismissed)
  batches: Batch[];
  sessionId: string;
  row: Row | null;
  photos: Photo[];
  currency: string;
  supplierId: string | null;
  onClose: () => void;
}) {
  const line = row?.line ?? null;
  const setDamage = useSetDamageStatus(sessionId);
  const productBatches = useMemo(() => (line ? batches.filter((b) => b.product_id === line.product_id) : []), [batches, line]);
  const productDamage = useMemo(
    () => (line ? damage.filter((d) => d.product_id === line.product_id) : []),
    [damage, line],
  );
  const setCount = useSetCount(sessionId);
  const linePhotos = useMemo(() => (line ? photos.filter((p) => line.photo_ids.includes(p.id)) : []), [line, photos]);
  const photoIds = useMemo(() => linePhotos.map((p) => p.id), [linePhotos]);
  // The 1024 px preview when there is one: the sheet opens with the photo in a fraction of the time.
  const viewPath = (p: Photo) => p.preview_path ?? p.storage_path;
  const urls = useSignedUrls("photos", linePhotos.map(viewPath));
  const detections = useDetections(row ? photoIds : []);
  const qc = useQueryClient();

  const mine = (detections.data ?? []).filter((d) => d.product_id === line?.product_id);
  const count = line ? displayCount(line) : 0;

  const change = (next: number) => line && setCount.mutate({ lineId: line.id, count: next }, { onError: () => toast.error("Couldn't save the count") });

  /** Tap an outline to remove it, or tap an item without one to add it. Each correction is kept:
   *  it becomes training data for the on-device model. */
  async function removeOutline(det: Detection) {
    if (!line) return;
    qc.setQueryData<Detection[]>(keys.detections(photoIds), (old) => old?.filter((d) => d.id !== det.id));
    change(Math.max(0, count - 1));
    const sb = supabase();
    const [del, cor] = await Promise.all([
      sb.from("detections").delete().eq("id", det.id),
      sb.from("corrections").insert({ photo_id: det.photo_id, product_id: line.product_id, action: "removed", polygon: det.polygon }),
    ]);
    if (del.error || cor.error) toast.error("Couldn't save that correction");
  }

  async function addOutline(photo: Photo, at: Point) {
    if (!line) return;
    const size = typicalSize(mine.filter((d) => d.photo_id === photo.id)) ?? Math.max(photo.width ?? 1000, photo.height ?? 1000) * 0.06;
    const [x, y] = at;
    const half = size / 2;
    const polygon = [
      [
        [Math.round(x - half), Math.round(y - half)],
        [Math.round(x + half), Math.round(y - half)],
        [Math.round(x + half), Math.round(y + half)],
        [Math.round(x - half), Math.round(y + half)],
      ],
    ];
    const optimistic: Detection = {
      id: `tmp-${crypto.randomUUID()}`,
      photo_id: photo.id,
      product_id: line.product_id,
      polygon,
      score: 1,
      source: "user",
      created_at: new Date().toISOString(),
    };
    qc.setQueryData<Detection[]>(keys.detections(photoIds), (old) => [...(old ?? []), optimistic]);
    change(count + 1);
    const sb = supabase();
    const [ins, cor] = await Promise.all([
      sb.from("detections").insert({ photo_id: photo.id, product_id: line.product_id, polygon, score: 1, source: "user" }).select().single(),
      sb.from("corrections").insert({ photo_id: photo.id, product_id: line.product_id, action: "added", polygon }),
    ]);
    if (ins.error || cor.error) return toast.error("Couldn't save that correction");
    qc.setQueryData<Detection[]>(keys.detections(photoIds), (old) => old?.map((d) => (d.id === optimistic.id ? ins.data : d)));
  }

  return (
    <Sheet
      open={!!row}
      onOpenChange={(open) => !open && onClose()}
      title={row?.name ?? ""}
      description={row && `${capitalize(row.category)} · counted in ${unitLabel(row.packType, 2)}`}
      footer={
        line && row?.needsCheck ? (
          <Button size="xl" onClick={() => change(count)}>
            <Check /> The count is right
          </Button>
        ) : undefined
      }
    >
      {row && (
        <div className="space-y-4">
          <div className="flex items-center justify-between rounded-[20px] border border-border bg-card p-4">
            <div>
              <div className="text-[13px] text-muted-foreground">{row.expected !== null ? `Invoiced ${formatQty(row.expected)}` : "Counted"}</div>
              <div className="mt-1">
                <StatusPill status={row.status} />
              </div>
            </div>
            {line ? (
              <Stepper value={count} onChange={change} label={unitLabel(row.packType, 2)} size="lg" />
            ) : (
              <span className="text-[44px] font-bold tabular">0</span>
            )}
          </div>

          {line?.flagged && (
            <div className="flex gap-3 rounded-[14px] bg-warn/12 p-4 text-[15px]">
              <Info className="mt-0.5 size-5 shrink-0 text-warn" />
              <div>
                <div className="font-semibold">Please check this one</div>
                <div className="text-muted-foreground">
                  {line.flag_reason ? `${capitalize(line.flag_reason)}. ` : ""}Check the photo and set the right number.
                </div>
              </div>
            </div>
          )}

          {productDamage.map((d) => (
            <div
              key={d.id}
              className={cn(
                "flex items-start gap-3 rounded-[20px] border p-4",
                d.status === "open" ? "border-short/40 bg-short/8" : "border-border bg-card opacity-60",
              )}
            >
              <div className="min-w-0 flex-1">
                <div className={cn("label-mono", d.status === "open" ? "text-short" : "text-muted-foreground")}>
                  {d.status === "open" ? `Damaged · ${d.damage_type}` : "Marked not damaged"}
                </div>
                <div className="mt-1 text-[15px]">
                  {d.description ? capitalize(d.description) : capitalize(d.damage_type)} · {plural(d.units, unitLabel(row.packType, 1), unitLabel(row.packType, 2))}
                </div>
                {d.status === "open" && <div className="mt-0.5 text-[13px] text-muted-foreground">Not accepted. The photo goes with the claim.</div>}
              </div>
              <Button
                size="touch"
                variant={d.status === "open" ? "secondary" : "outline"}
                onClick={() =>
                  setDamage.mutate(
                    { id: d.id, status: d.status === "open" ? "dismissed" : "open" },
                    { onError: () => toast.error("Couldn't save that") },
                  )
                }
              >
                {d.status === "open" ? "Not damaged" : "Restore"}
              </Button>
            </div>
          ))}

          {productBatches.length > 0 && (
            <div className="rounded-[20px] border border-border bg-card p-4">
              <div className="label-mono text-muted-foreground">Best before</div>
              <ul className="mt-2 space-y-1.5">
                {productBatches.map((b) => {
                  const when = expiryLabel(b.best_before);
                  return (
                    <li key={b.id} className="flex items-baseline justify-between gap-3 text-[15px]">
                      <span className={cn("font-medium", TONE_TEXT[when.tone])}>
                        {formatDate(b.best_before)} · {when.text}
                      </span>
                      {b.batch && <span className="label-mono truncate text-muted-foreground">{b.batch}</span>}
                    </li>
                  );
                })}
              </ul>
            </div>
          )}

          {row.invoiceLine && (
            <div className="rounded-[20px] border border-border bg-card p-4 text-[15px]">
              <div className="text-[13px] text-muted-foreground">On the invoice</div>
              <div className="mt-0.5 font-semibold">{row.invoiceLine.description}</div>
              <div className="text-muted-foreground">
                {formatQty(row.invoiceLine.quantity)} {row.invoiceLine.unit ? unitLabel(row.invoiceLine.unit, row.invoiceLine.quantity) : ""}
                {row.unitPrice !== null && ` · ${formatMoney(row.unitPrice, currency)} per ${unitLabel(row.packType, 1)}`}
              </div>
              {row.invoiceLine.match_note && <div className="mt-1 text-[13px] text-muted-foreground">{row.invoiceLine.match_note}</div>}
            </div>
          )}

          {row.invoiceLine && row.unitPrice !== null && (
            <PriceCheck key={row.key} sessionId={sessionId} row={row} currency={currency} supplierId={supplierId} />
          )}

          {!line && (
            <p className="rounded-[20px] border border-border bg-card p-4 text-[15px] text-muted-foreground">
              Not found in the photos. If it was delivered, photograph it in a new count, or note it on the delivery slip.
            </p>
          )}

          {linePhotos.map((photo) => (
            <OutlinePhoto
              key={photo.id}
              photo={photo}
              url={urls.data?.[viewPath(photo)] ?? undefined}
              detections={mine.filter((d) => d.photo_id === photo.id)}
              damage={productDamage.filter((d) => d.photo_id === photo.id && d.status === "open")}
              loading={detections.isPending}
              onRemove={removeOutline}
              onAdd={(at) => void addOutline(photo, at)}
            />
          ))}
          {linePhotos.length > 0 && (
            <p className="text-center text-[13px] text-muted-foreground">Tap an outline to remove it. Tap an item without one to add it.</p>
          )}
        </div>
      )}
    </Sheet>
  );
}

function OutlinePhoto({
  photo,
  url,
  detections,
  damage,
  loading,
  onRemove,
  onAdd,
}: {
  damage: DamageReport[];
  photo: Photo;
  url: string | undefined;
  detections: Detection[];
  loading: boolean;
  onRemove: (d: Detection) => void;
  onAdd: (at: Point) => void;
}) {
  const w = photo.width ?? 1000;
  const h = photo.height ?? 1000;
  return (
    <div className="relative overflow-hidden rounded-2xl bg-muted" style={{ aspectRatio: `${w} / ${h}` }}>
      {url ? (
        // eslint-disable-next-line @next/next/no-img-element -- short-lived signed URL of a private photo
        <img src={url} alt="" className="absolute inset-0 size-full object-cover" />
      ) : (
        <Skeleton className="absolute inset-0 rounded-none" />
      )}
      {!loading && (
        <svg
          viewBox={`0 0 ${w} ${h}`}
          className="absolute inset-0 size-full touch-manipulation"
          onClick={(e) => {
            const svg = e.currentTarget;
            const pt = svg.createSVGPoint();
            pt.x = e.clientX;
            pt.y = e.clientY;
            const p = pt.matrixTransform(svg.getScreenCTM()?.inverse());
            onAdd([p.x, p.y]);
          }}
        >
          {detections.map((d) =>
            pieces(d.polygon).map((piece, i) => (
              <polygon
                key={`${d.id}-${i}`}
                points={piece.map((p) => p.join(",")).join(" ")}
                className={d.source === "user" ? "fill-ok/25 stroke-ok" : "fill-primary/25 stroke-primary"}
                strokeWidth={Math.max(w, h) / 280}
                strokeLinejoin="round"
                onClick={(e) => {
                  e.stopPropagation();
                  onRemove(d);
                }}
              />
            )),
          )}
          {/* Damage: red, on top, not tappable (dismiss it from the card above). */}
          {damage.map((d) => {
            const outline = pieces(d.polygon);
            const [x1, y1, x2, y2] = (d.box as number[]) ?? [0, 0, 0, 0];
            const shapes = outline.length ? outline : [[[x1, y1], [x2, y1], [x2, y2], [x1, y2]] as Point[]];
            return shapes.map((piece, i) => (
              <polygon
                key={`dmg-${d.id}-${i}`}
                points={piece.map((p) => p.join(",")).join(" ")}
                className="pointer-events-none fill-short/30 stroke-short"
                strokeWidth={Math.max(w, h) / 180}
                strokeDasharray={`${Math.max(w, h) / 60} ${Math.max(w, h) / 120}`}
                strokeLinejoin="round"
              />
            ));
          })}
        </svg>
      )}
      <span className="glass absolute top-2 left-2 rounded-full px-2.5 py-1 text-[13px] font-semibold tabular">{detections.length} outlined</span>
    </div>
  );
}

function pieces(polygon: Json): Point[][] {
  return Array.isArray(polygon) ? (polygon as unknown as Point[][]).filter((p) => Array.isArray(p) && p.length >= 3) : [];
}

function typicalSize(dets: Detection[]): number | null {
  const sizes = dets
    .flatMap((d) => pieces(d.polygon).slice(0, 1))
    .map((piece) => {
      const xs = piece.map((p) => p[0]);
      const ys = piece.map((p) => p[1]);
      return Math.sqrt((Math.max(...xs) - Math.min(...xs)) * (Math.max(...ys) - Math.min(...ys)));
    })
    .sort((a, b) => a - b);
  return sizes.length ? sizes[Math.floor(sizes.length / 2)] : null;
}

/** Charged vs agreed (or last paid) price, and one tap to make a price the agreed one. */
function PriceCheck({ sessionId, row, currency, supplierId }: { sessionId: string; row: Row; currency: string; supplierId: string | null }) {
  const setContract = useSetContractPrice(sessionId);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");
  const productId = row.invoiceLine?.product_id ?? null;
  const unit = unitLabel(row.packType, 1);
  const paid = row.unitPrice!;
  const canAgree = !!supplierId && !!productId;

  function save(price: number | null) {
    if (!supplierId || !productId) return;
    setContract.mutate(
      { supplier_id: supplierId, product_id: productId, unit_price: price },
      { onError: () => toast.error("Couldn't save the agreed price") },
    );
    setEditing(false);
  }

  return (
    <div className="rounded-[20px] border border-border bg-card p-4">
      <div className="flex items-baseline justify-between gap-3">
        <span className="label-mono text-muted-foreground">Price per {unit}</span>
        {row.priceFlag && row.priceDiffPct !== null && <Pill tone="short">+{Math.round(row.priceDiffPct * 100)}%</Pill>}
      </div>
      <div className="mt-2 grid grid-cols-2 gap-4">
        <div>
          <div className={cn("text-[26px] tracking-[-0.03em] tabular", row.priceFlag && "text-short")}>{formatMoney(paid, currency)}</div>
          <div className="text-[13px] text-muted-foreground">Charged</div>
        </div>
        <div>
          <div className="text-[26px] tracking-[-0.03em] tabular">{row.referencePrice !== null ? formatMoney(row.referencePrice, currency) : "–"}</div>
          <div className="text-[13px] text-muted-foreground">
            {row.referenceSource === "contract" ? "Agreed" : row.referenceSource === "last_paid" ? "Last time" : "No agreed price"}
          </div>
        </div>
      </div>
      {row.priceFlag && (
        <p className="mt-3 text-[15px] text-short">
          {formatMoney(row.overcharge, currency)} more than {row.referenceSource === "contract" ? "agreed" : "last time"}. It&apos;s in the claim email.
        </p>
      )}
      {canAgree &&
        (editing ? (
          <form
            className="mt-3 flex items-center gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              const value = Number(draft.replace(",", "."));
              if (!Number.isFinite(value) || value < 0) return toast.error("Enter a price like 21.90");
              save(Math.round(value * 100) / 100);
            }}
          >
            <span className="text-[17px] text-muted-foreground">€</span>
            <input
              autoFocus
              inputMode="decimal"
              placeholder="21.90"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              className="h-11 min-w-0 flex-1 rounded-full border border-input bg-transparent px-4 text-[17px] tabular outline-none focus:border-foreground"
            />
            <Button type="submit" size="touch">
              Save
            </Button>
          </form>
        ) : (
          <div className="mt-3 flex flex-wrap gap-2">
            {row.referenceSource !== "contract" && (
              <Button size="touch" variant="outline" onClick={() => save(Math.round(paid * 100) / 100)}>
                Agree {formatMoney(paid, currency)}
              </Button>
            )}
            <Button
              size="touch"
              variant="secondary"
              onClick={() => {
                setDraft(row.referenceSource === "contract" && row.referencePrice !== null ? row.referencePrice.toFixed(2) : "");
                setEditing(true);
              }}
            >
              {row.referenceSource === "contract" ? "Change agreed price" : "Type the agreed price"}
            </Button>
          </div>
        ))}
    </div>
  );
}
