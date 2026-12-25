"use client";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CURRENCY } from "@/lib/currency";
import { normalizeNumericInput } from "@/lib/utils";
import { Trash2, Plus } from "lucide-react";

/**
 * Shared variant editor for the product add/edit forms (Phase 2).
 *
 * A product can be "simple" (no variants → the storefront derives a synthetic
 * default variant from the base price, AD-9) or variant-backed, where each row
 * carries its own SKU / price / stock and becomes the AUTHORITATIVE source for
 * price and inventory (AD-4/AD-8). The server re-validates everything with
 * `variantInputSchema`; this UI only gathers intent.
 */

export interface VariantRow {
  /** Present only for already-persisted variants (edit flow) so the API can map updates. */
  id?: string;
  /** Stable client-side key for React lists (never sent). */
  key: string;
  sizeId: string | null;
  sizeName: string | null;
  color: string;
  colorHex: string;
  colorImage: string;
  colorImagePublicId: string;
  /** New colour photo to upload on save (never serialized to JSON). */
  colorImageFile: File | null;
  sku: string;
  price: string;
  weightKg: string;
  stockQuantity: string;
  lowStockThreshold: string;
  active: boolean;
}

export interface CategorySize {
  id: string;
  name: string;
}

let keyCounter = 0;
const nextKey = () => `v-${++keyCounter}`;

export function newVariantRow(): VariantRow {
  return {
    key: nextKey(),
    sizeId: null,
    sizeName: null,
    color: "",
    colorHex: "",
    colorImage: "",
    colorImagePublicId: "",
    colorImageFile: null,
    sku: "",
    price: "",
    weightKg: "0.5",
    stockQuantity: "0",
    lowStockThreshold: "5",
    active: true,
  };
}

/** Map persisted variants (edit flow) into editable rows. */
export function rowsFromVariants(
  variants: {
    id: string;
    sizeId?: string | null;
    sizeName?: string | null;
    color?: string | null;
    colorHex?: string | null;
    colorImage?: string | null;
    colorImagePublicId?: string | null;
    sku: string;
    price: number;
    weightKg?: number | null;
    stockQuantity: number;
    lowStockThreshold: number;
    active: boolean;
  }[]
): VariantRow[] {
  return variants.map((v) => ({
    id: v.id,
    key: nextKey(),
    sizeId: v.sizeId ?? null,
    sizeName: v.sizeName ?? null,
    color: v.color ?? "",
    colorHex: v.colorHex ?? "",
    colorImage: v.colorImage ?? "",
    colorImagePublicId: v.colorImagePublicId ?? "",
    colorImageFile: null,
    sku: v.sku,
    price: String(v.price ?? ""),
    weightKg: String(v.weightKg ?? 0.5),
    stockQuantity: String(v.stockQuantity ?? 0),
    lowStockThreshold: String(v.lowStockThreshold ?? 5),
    active: v.active !== false,
  }));
}

/** The payload shape the catalog API expects (see variantInputSchema). */
export interface SerializedVariant {
  id?: string;
  sizeId: string | null;
  sizeName: string | null;
  color: string | null;
  colorHex: string | null;
  colorImage: string | null;
  colorImagePublicId: string | null;
  sku: string;
  price: number;
  weightKg: number;
  stockQuantity: number;
  lowStockThreshold: number;
  active: boolean;
}

/** Convert rows → API payload. Drops fully-empty rows (no SKU and no price). */
export function serializeVariants(rows: VariantRow[]): SerializedVariant[] {
  return rows
    .filter((r) => r.sku.trim() !== "" || r.price.trim() !== "")
    .map((r) => ({
      ...(r.id ? { id: r.id } : {}),
      sizeId: r.sizeId || null,
      sizeName: r.sizeName?.trim() ? r.sizeName.trim() : null,
      color: r.color.trim() ? r.color.trim() : null,
      colorHex: r.colorHex.trim() ? r.colorHex.trim() : null,
      colorImage: r.colorImage.trim() ? r.colorImage.trim() : null,
      colorImagePublicId: r.colorImagePublicId.trim() ? r.colorImagePublicId.trim() : null,
      sku: r.sku.trim(),
      price: Number(r.price) || 0,
      weightKg: Number(r.weightKg) || 0.5,
      stockQuantity: Math.max(0, Math.trunc(Number(r.stockQuantity) || 0)),
      lowStockThreshold: Math.max(0, Math.trunc(Number(r.lowStockThreshold) || 0)),
      active: r.active,
    }));
}

/**
 * Append pending colour-photo uploads to the product FormData.
 * Key format `colorImage:<colour-lowercase>`; the API uploads to Cloudinary
 * and applies the image to every size row of that colour.
 */
export function appendColorImageFiles(formData: FormData, rows: VariantRow[]) {
  const seen = new Set<string>();
  for (const r of rows) {
    const color = r.color.trim().toLowerCase();
    if (!color || !r.colorImageFile || seen.has(color)) continue;
    seen.add(color);
    formData.append(`colorImage:${color}`, r.colorImageFile);
  }
}

/**
 * Client-side pre-validation mirroring the server rules — lets us block a
 * submit with a helpful message instead of a generic 400. Returns null if OK.
 */
export function validateVariants(rows: VariantRow[]): string | null {
  const serialized = serializeVariants(rows);
  const seen = new Set<string>();
  for (const v of serialized) {
    if (!v.sku) return "Every variant needs a SKU.";
    if (!/^[A-Za-z0-9._-]+$/.test(v.sku))
      return `SKU "${v.sku}" may only use letters, numbers, . _ -`;
    if (v.price <= 0) return `Variant "${v.sku}" needs a price greater than 0.`;
    if (!Number.isFinite(v.weightKg) || v.weightKg <= 0) return `Variant "${v.sku}" needs a weight greater than 0 KG.`;
    if (v.colorHex && !/^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(v.colorHex))
      return `Colour hex for "${v.sku}" must look like #RRGGBB.`;
    const key = v.sku.toLowerCase();
    if (seen.has(key)) return `Duplicate SKU "${v.sku}".`;
    seen.add(key);
  }
  return null;
}

interface VariantEditorProps {
  rows: VariantRow[];
  onChange: (rows: VariantRow[]) => void;
  categorySizes: CategorySize[];
}

const VariantEditor = ({ rows, onChange, categorySizes }: VariantEditorProps) => {
  const update = (key: string, patch: Partial<VariantRow>) => {
    onChange(rows.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  };

  const remove = (key: string) => {
    onChange(rows.filter((r) => r.key !== key));
  };

  const add = () => {
    onChange([...rows, newVariantRow()]);
  };

  return (
    <div className="rounded-md border p-4">
      <div className="mb-1 flex items-center justify-between gap-2">
        <div>
          <p className="font-semibold">Variants</p>
          <p className="text-xs text-neutral-500">
            Optional. Add size/colour rows with their own SKU, price and stock.
            Leave empty for a simple product priced at the base price above.
          </p>
        </div>
        <Button type="button" onClick={add} className="shrink-0 gap-1">
          <Plus size={16} /> Add variant
        </Button>
      </div>

      {rows.length === 0 ? (
        <p className="py-3 text-sm text-neutral-500">No variants yet.</p>
      ) : (
        <div className="mt-2 overflow-x-auto">
          <table className="w-full min-w-[760px] text-sm">
            <thead>
              <tr className="text-left text-neutral-500">
                <th className="p-2 font-medium">Size</th>
                <th className="p-2 font-medium">Colour</th>
                <th className="p-2 font-medium">SKU</th>
                <th className="p-2 font-medium">Price ({CURRENCY.symbol})</th>
                <th className="p-2 font-medium">Weight (KG)</th>
                <th className="p-2 font-medium">Stock</th>
                <th className="p-2 font-medium">Low‑stock</th>
                <th className="p-2 text-center font-medium">Active</th>
                <th className="p-2" />
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.key} className="border-t align-middle">
                  <td className="p-1">
                    <select
                      className="h-9 w-28 rounded-md border border-input bg-background px-2 text-sm"
                      value={r.sizeId ?? ""}
                      onChange={(e) => {
                        const id = e.target.value || null;
                        const name =
                          categorySizes.find((s) => s.id === id)?.name ?? null;
                        update(r.key, { sizeId: id, sizeName: name });
                      }}
                    >
                      <option value="">— none —</option>
                      {categorySizes.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="p-1">
                    <Input
                      className="h-9 w-28"
                      placeholder="e.g. Red"
                      value={r.color}
                      onChange={(e) => update(r.key, { color: e.target.value })}
                    />
                  </td>
                  <td className="p-1">
                    <Input
                      className="h-9 w-32"
                      placeholder="SKU-001"
                      value={r.sku}
                      onChange={(e) => update(r.key, { sku: e.target.value })}
                    />
                  </td>
                  <td className="p-1">
                    <Input
                      className="h-9 w-28"
                      type="number"
                      min={0}
                      value={r.price}
                      onChange={(e) => update(r.key, { price: normalizeNumericInput(e.target.value) })}
                    />
                  </td>
                  <td className="p-1">
                    <Input
                      className="h-9 w-24"
                      type="number"
                      step="0.01"
                      min={0.01}
                      value={r.weightKg}
                      onChange={(e) => update(r.key, { weightKg: normalizeNumericInput(e.target.value) })}
                    />
                  </td>
                  <td className="p-1">
                    <Input
                      className="h-9 w-20"
                      type="number"
                      min={0}
                      value={r.stockQuantity}
                      onChange={(e) =>
                        update(r.key, { stockQuantity: normalizeNumericInput(e.target.value) })
                      }
                    />
                  </td>
                  <td className="p-1">
                    <Input
                      className="h-9 w-20"
                      type="number"
                      min={0}
                      value={r.lowStockThreshold}
                      onChange={(e) =>
                        update(r.key, { lowStockThreshold: normalizeNumericInput(e.target.value) })
                      }
                    />
                  </td>
                  <td className="p-1 text-center">
                    <input
                      type="checkbox"
                      checked={r.active}
                      onChange={(e) => update(r.key, { active: e.target.checked })}
                      aria-label="Variant active"
                    />
                  </td>
                  <td className="p-1 text-center">
                    <button
                      type="button"
                      onClick={() => remove(r.key)}
                      aria-label="Remove variant"
                      className="text-red-600 hover:text-red-700"
                    >
                      <Trash2 size={16} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Colour icons: one hex + photo per colour, shared across its sizes.
          Card shows this photo when the colour icon is hovered/tapped;
          without it the card falls back to the main product photo. */}
      {(() => {
        const colours = Array.from(new Map(rows.filter(r=>r.color.trim()).map(r=>[r.color.trim().toLowerCase(), r])).values());
        if (colours.length === 0) return null;
        const patchColour = (name: string, patch: Partial<VariantRow>) =>
          onChange(rows.map(r => r.color.trim().toLowerCase() === name ? { ...r, ...patch } : r));
        return (
          <div className="mt-4 rounded-md border border-dashed p-3">
            <p className="text-sm font-semibold">Colour icons (card)</p>
            <p className="text-xs text-neutral-500">Photo + hex per colour. Applies to all sizes of that colour. No photo = main product photo is shown.</p>
            <div className="mt-2 space-y-2">
              {colours.map(r => {
                const name = r.color.trim().toLowerCase();
                const preview = r.colorImageFile ? URL.createObjectURL(r.colorImageFile) : r.colorImage;
                return (
                  <div key={name} className="flex flex-wrap items-center gap-2">
                    <span className="w-28 truncate text-sm font-medium capitalize">{r.color.trim()}</span>
                    {preview ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={preview} alt="" className="h-9 w-9 rounded-full border object-cover" />
                    ) : (
                      <span className="h-9 w-9 rounded-full border" style={{ backgroundColor: r.colorHex || "#e5e5e5" }} />
                    )}
                    <input type="color" aria-label={`${r.color} hex`} className="h-9 w-10 cursor-pointer rounded border"
                      value={/^#[0-9a-fA-F]{6}$/.test(r.colorHex) ? r.colorHex : "#000000"}
                      onChange={(e)=>patchColour(name,{colorHex:e.target.value})} />
                    <Input className="h-9 w-24" placeholder="#RRGGBB" value={r.colorHex}
                      onChange={(e)=>patchColour(name,{colorHex:e.target.value})} />
                    <Input className="h-9 w-56" placeholder="Colour photo URL (or upload →)" value={r.colorImage}
                      onChange={(e)=>patchColour(name,{colorImage:e.target.value, colorImagePublicId:""})} />
                    <input type="file" accept="image/*" aria-label={`Upload ${r.color} photo`} className="text-xs"
                      onChange={(e)=>patchColour(name,{colorImageFile:e.target.files?.[0] ?? null})} />
                  </div>
                );
              })}
            </div>
          </div>
        );
      })()}
    </div>
  );
};

export default VariantEditor;
