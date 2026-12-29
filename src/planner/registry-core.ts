import { Capability, CapStatus, Registry, Runtime } from './types';
const STATUSES: CapStatus[] = ['available', 'partially_available', 'planned', 'unavailable', 'deprecated'];
export function validateRegistry(r: Registry): string[] {
  const e: string[] = [], ids = new Set<string>();
  if (!/^\d+\.\d+\.\d+\+[0-9a-f]{10}$/.test(r.registryVersion)) e.push('bad registryVersion');
  for (const c of r.capabilities) {
    if (ids.has(c.id)) e.push('duplicate id ' + c.id); ids.add(c.id);
    if (!STATUSES.includes(c.status)) e.push(c.id + ': bad status');
    if (c.status === 'available' && c.runtimes.server !== 'available' && !c.declaredOnly) e.push(c.id + ': "available" requires server runtime (use partially_available for prototype-only)');
    if (c.status === 'available' && !c.verification) e.push(c.id + ': available capability needs verification evidence');
    if (c.status !== 'available' && c.status !== 'partially_available' && (c.variants?.length || 0) > 0) e.push(c.id + ': planned/unavailable capability must not expose variants');
    if (!c.declaredOnly && c.status === 'available' && !c.configContract) e.push(c.id + ': needs configContract');
  }
  return e;
}
/** A capability may be used for an executable task only if it is available (or partially available on the requested runtime). */
export function usableOn(c: Capability, runtime: Runtime): boolean {
  if (c.declaredOnly) return false;
  return c.runtimes[runtime] === 'available' && (c.status === 'available' || (c.status === 'partially_available' && runtime === 'prototype'));
}
