import 'server-only';
// Server-side reads of the same static files, so place pages render with real titles and previews.

import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { bucketOf } from './ids';
import type { DetailRec, Meta, Place } from './places';
import { toPlace } from './places';

const DATA = path.join(process.cwd(), 'public', 'data');
let metaP: Promise<Meta> | undefined;
const readJson = async <T,>(file: string): Promise<T> => JSON.parse(await readFile(path.join(DATA, file), 'utf8'));

export async function loadPlace(id: string): Promise<Place | null> {
  metaP ??= readJson<Meta>('meta.json');
  const [meta, bucket] = await Promise.all([metaP, readJson<Record<string, DetailRec>>(`p/${bucketOf(id)}.json`)]);
  const d = bucket[id];
  return d ? toPlace(meta, id, d) : null;
}
