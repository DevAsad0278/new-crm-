/** Serialization helpers so API output matches the frontend types (ISO strings, YYYY-MM-DD dates, numbers). */
export const iso = (d: Date | null | undefined): string | undefined => (d ? d.toISOString() : undefined);
export const dateOnly = (d: Date | null | undefined): string | undefined => (d ? d.toISOString().slice(0, 10) : undefined);
export const num = (v: unknown): number => (v === null || v === undefined ? 0 : Number(v));
export const parseDate = (s: string | Date | null | undefined): Date | undefined => {
  if (!s) return undefined;
  const d = s instanceof Date ? s : new Date(s);
  return isNaN(d.getTime()) ? undefined : d;
};
/** Remove keys whose value is null so JSON matches optional (`?:`) TS fields. */
export function stripNull<T extends Record<string, any>>(o: T): T {
  const out: any = {};
  for (const [k, v] of Object.entries(o)) if (v !== null && v !== undefined) out[k] = v;
  return out;
}
