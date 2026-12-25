// Minimal JSON-Schema subset validator (type, required, properties, items, enum, minItems, minLength, additionalProperties:false).
// Deliberately small: no network or ajv available when this was written. Replace with ajv in the real build if desired.
export interface Schema { type?: string | string[]; required?: string[]; properties?: Record<string, Schema>; items?: Schema; enum?: unknown[]; minItems?: number; minLength?: number; additionalProperties?: boolean; minimum?: number }
const tname = (v: unknown) => v === null ? 'null' : Array.isArray(v) ? 'array' : typeof v === 'number' && Number.isInteger(v) ? 'integer' : typeof v;
export function validate(v: unknown, s: Schema, path = '$'): string[] {
  const e: string[] = [];
  if (s.type) { const ts = Array.isArray(s.type) ? s.type : [s.type]; const t = tname(v); if (!ts.some(x => x === t || (x === 'number' && t === 'integer'))) { e.push(`${path}: expected ${ts.join('|')}, got ${t}`); return e; } }
  if (s.enum && !s.enum.includes(v)) e.push(`${path}: value ${JSON.stringify(v)} not in enum`);
  if (typeof v === 'string' && s.minLength && v.length < s.minLength) e.push(`${path}: shorter than ${s.minLength}`);
  if (typeof v === 'number' && s.minimum !== undefined && v < s.minimum) e.push(`${path}: below minimum ${s.minimum}`);
  if (Array.isArray(v)) { if (s.minItems && v.length < s.minItems) e.push(`${path}: needs at least ${s.minItems} items`); if (s.items) v.forEach((x, i) => e.push(...validate(x, s.items!, `${path}[${i}]`))); }
  if (v && typeof v === 'object' && !Array.isArray(v)) {
    const o = v as Record<string, unknown>;
    (s.required || []).forEach(k => { if (!(k in o)) e.push(`${path}: missing required "${k}"`); });
    if (s.properties) for (const k of Object.keys(o)) { if (s.properties[k]) e.push(...validate(o[k], s.properties[k], `${path}.${k}`)); else if (s.additionalProperties === false) e.push(`${path}: unknown property "${k}"`); }
  }
  return e;
}
