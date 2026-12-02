import fs from 'node:fs';
import path from 'node:path';
import type { Character } from '@nam/shared';
import type { Store } from '../src/store';
import { PgStore } from '../src/store-node';

class FileStore implements Store {
  kind = 'file'; data: Record<string, Record<string, any>> = {}; dirty = false; timer: NodeJS.Timeout | null = null;
  constructor(private dir: string) {}
  private f(c: string) { return path.join(this.dir, c + '.json'); }
  async init() {
    fs.mkdirSync(this.dir, { recursive: true });
    for (const filename of fs.readdirSync(this.dir).filter(name => name.endsWith('.json'))) {
      const collection = JSON.parse(fs.readFileSync(path.join(this.dir, filename), 'utf8'));
      if (!collection || typeof collection !== 'object' || Array.isArray(collection)) {
        throw new Error('Ungültige Spielstanddatei: ' + filename);
      }
      this.data[filename.slice(0, -5)] = collection;
    }
  }
  private touch(c: string) { (this.data[c] ||= {}); this.dirty = true; if (!this.timer) this.timer = setTimeout(() => { this.timer = null; void this.flush().catch(error => console.error('file_store_flush', error)); }, 1500); }
  async get(c: string, id: string) { const d = this.data[c]?.[id]; return d ? structuredClone(d) : null; }
  async put(c: string, id: string, doc: any) { this.touch(c); this.data[c][id] = structuredClone(doc); }
  async putCharacters(characters: readonly Character[]) {
    const docs = { ...this.data.chars };
    for (const character of characters) docs[character.id] = structuredClone(character);
    this.writeCollection('chars', docs);
    this.data.chars = docs;
  }
  async del(c: string, id: string) { this.touch(c); delete this.data[c][id]; }
  async all(c: string) { return Object.values(this.data[c] || {}).map(d => structuredClone(d)); }
  private writeCollection(collection: string, documents: unknown) {
    const file = this.f(collection);
    fs.writeFileSync(file + '.tmp', JSON.stringify(documents));
    fs.renameSync(file + '.tmp', file);
  }
  flushSync() { if (!this.dirty) return; for (const c in this.data) this.writeCollection(c, this.data[c]); this.dirty = false; }
  async flush() { this.flushSync(); }
  async backup() { const d = path.join(this.dir, 'backup', new Date().toISOString().replace(/[:.]/g, '-')); fs.mkdirSync(d, { recursive: true }); this.flushSync(); for (const c in this.data) fs.copyFileSync(this.f(c), path.join(d, c + '.json')); return d; }
}
export const makeStore = (): Store => process.env.DATABASE_URL
  ? new PgStore(process.env.DATABASE_URL)
  : new FileStore(process.env.DATA_DIR || path.resolve(process.cwd(), '../../data'));
