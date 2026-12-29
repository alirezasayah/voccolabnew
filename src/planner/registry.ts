import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { Registry, Capability } from './types';
import { validateRegistry } from './registry-core';
export * from './registry-core';
export function loadRegistry(path = new URL('./registry/capabilities.generated.json', import.meta.url).pathname): Registry {
  const r = JSON.parse(readFileSync(path, 'utf8')) as Registry;
  const errs = validateRegistry(r); if (errs.length) throw new Error('invalid registry: ' + errs.join('; '));
  return r;
}
/** Register a new capability. It only becomes "available" when verification evidence for the server runtime is given. Version bumps. */
export function registerCapability(r: Registry, cap: Capability): Registry {
  const next: Registry = { ...r, capabilities: r.capabilities.filter(c => c.id !== cap.id).concat(cap) };
  const errs = validateRegistry({ ...next, registryVersion: r.registryVersion }); if (errs.length) throw new Error('rejected: ' + errs.join('; '));
  const [maj, min] = r.registryVersion.split('+')[0].split('.').map(Number);
  const hash = createHash('sha256').update(JSON.stringify(next.capabilities)).digest('hex').slice(0, 10);
  next.registryVersion = `${maj}.${min + 1}.0+${hash}`;
  return next;
}
