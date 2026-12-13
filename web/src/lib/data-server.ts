import 'server-only';
// Server-side reads of the same static files, so place pages render with real titles and previews.

import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { bucketOf } from './ids';
import type { DetailRec, Meta, Place } from './places';
import { toPlace } from './places';

const DATA = path.join(process.cwd(), 'public', 'data');
let metaP: Promise<Meta> | undefined;
let metaTime = 0;
const readJson = async <T,>(file: string): Promise<T> => JSON.parse(await readFile(path.join(DATA, file), 'utf8'));

/** meta.json, read again after a data rebuild so its type list matches the new detail files. */
async function getMeta(): Promise<Meta> {
  const t = (await stat(path.join(DATA, 'meta.json'))).mtimeMs;
  if (!metaP || t !== metaTime) { metaTime = t; metaP = readJson<Meta>('meta.json'); }
  return metaP;
}

export async function loadPlace(id: string): Promise<Place | null> {
  const [meta, bucket] = await Promise.all([
    getMeta(),
    readJson<Record<string, DetailRec>>(`p/${bucketOf(id)}.json`).catch(() => null), // missing mid-rebuild: not found
  ]);
  const d = bucket?.[id];
  return d ? toPlace(meta, id, d) : null;
}

/** "Berlin, Germany" from the prebuilt border (only areas the pipeline fetched; others get the default title). */
export async function areaLabel(osm: string): Promise<string | null> {
  const f = await readJson<{ features: { properties: { name?: string; address?: { country?: string } } }[] }>(`b/${osm}.json`)
    .then((g) => g.features[0]?.properties, () => undefined);
  if (!f?.name) return null;
  const country = f.address?.country;
  return country && country !== f.name ? `${f.name}, ${country}` : f.name;
}
