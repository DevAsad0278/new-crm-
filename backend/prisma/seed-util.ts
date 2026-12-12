import { readFileSync } from 'fs';
import { join } from 'path';

/** Load a fixture dumped from the frontend demo store (prisma/seed-data/<name>.json). */
export function loadSeed<T = any>(name: string): T {
  return JSON.parse(readFileSync(join(__dirname, 'seed-data', `${name}.json`), 'utf8')) as T;
}
export const d = (s?: string | null): Date | undefined => (s ? new Date(s) : undefined);
