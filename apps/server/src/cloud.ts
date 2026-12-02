import type { Character } from '@nam/shared';
import { G, type Account } from './state';
import { summary } from './chars';
import { pendingCharacterTransaction } from './character-save';
import { validCharacterDoc, validHouseDoc } from '../../web/src/solo/backup';

/** Cloud-Abgleich (Konto-Ebene): liefert die Charaktere des angemeldeten lokalen Kontos samt Heimat-Dokument und übernimmt validierte Cloud-Stände.
 *  Die Cloud selbst (Supabase) wird ausschließlich vom Client angesprochen; hier läuft nur die Prüfung, damit nie ungeprüfte Daten in den Spielstand gelangen. */
export const CLOUD_SCHEMA = 1;
export interface CloudEntry { char: Character; house?: unknown }
export const cloudExport = (acc: Account): CloudEntry[] => [...G.chars.values()].filter(c => c.accountId === acc.id).map(c => {
  const house = c.houseId ? G.houses.get(c.houseId) : undefined;
  return { char: structuredClone(c), ...(house && house.ownerId === c.id ? { house: structuredClone(house) } : {}) };
});
interface Skip { id: string; reason: string }
/** overwrite: Charakter-IDs, deren lokaler Stand ersetzt werden darf (ausdrückliche Entscheidung des Spielers). */
export async function cloudImport(acc: Account, entries: unknown, overwrite: unknown, schema: unknown) {
  const imported: string[] = [], skipped: Skip[] = [];
  if (typeof schema === 'number' && schema > CLOUD_SCHEMA) return { err: 'Der Cloud-Stand stammt aus einer neueren Spielversion. Bitte zuerst die App aktualisieren.' };
  if (!Array.isArray(entries) || entries.length > 12) return { err: 'Ungültige Cloud-Daten' };
  const ow = new Set(Array.isArray(overwrite) ? overwrite.filter((x): x is string => typeof x === 'string') : []);
  const occupied = new Set([...G.chars.values()].filter(c => c.accountId === acc.id && c.slot !== undefined).map(c => c.slot!));
  for (const raw of entries) {
    const e = raw as { char?: any; house?: any }; const id = String(e?.char?.id ?? '');
    try {
      if (!e?.char || !validCharacterDoc({ ...e.char, accountId: acc.id }, acc.id)) { skipped.push({ id, reason: 'Ungültiger oder beschädigter Spielstand' }); continue; }
      const incoming = { ...e.char, accountId: acc.id } as Character; const existing = G.chars.get(incoming.id);
      if (existing) {
        if (existing.accountId !== acc.id) { skipped.push({ id, reason: 'Gehört einem anderen lokalen Konto' }); continue; }
        if (!ow.has(id)) { skipped.push({ id, reason: 'Lokaler Stand vorhanden' }); continue; }
        if (G.players.has(id) || pendingCharacterTransaction(id)) { skipped.push({ id, reason: 'Charakter ist gerade im Spiel – erst abmelden' }); continue; }
        incoming.slot = existing.slot;
      } else {
        if ([...G.chars.values()].filter(c => c.accountId === acc.id).length >= 3) { skipped.push({ id, reason: 'Alle 3 Charakterplätze belegt' }); continue; }
        if ([...G.chars.values()].some(c => c.name.toLowerCase() === incoming.name.toLowerCase())) { skipped.push({ id, reason: 'Name bereits vergeben' }); continue; }
        const slot = [0, 1, 2].find(i => !occupied.has(i)); if (slot === undefined) { skipped.push({ id, reason: 'Kein freier Platz' }); continue; }
        incoming.slot = slot; occupied.add(slot);
      }
      const pid = incoming.geoProperty?.id ?? incoming.geoLease?.propertyId;
      if (pid && [...G.chars.values()].some(c => c.id !== incoming.id && (c.geoProperty?.id === pid || c.geoLease?.propertyId === pid))) { skipped.push({ id, reason: 'Immobilie ist bereits einem anderen Charakter zugeordnet' }); continue; }
      if (e.house !== undefined) {
        if (!validHouseDoc(e.house) || (e.house as any).ownerId !== incoming.id) { skipped.push({ id, reason: 'Ungültiges Hausdokument' }); continue; }
        const other = G.houses.get((e.house as any).id); if (other && other.ownerId !== incoming.id) { skipped.push({ id, reason: 'Haus gehört einem anderen Charakter' }); continue; }
        G.houses.set((e.house as any).id, e.house as any); await G.store.put('houses', (e.house as any).id, e.house);
      }
      G.chars.set(incoming.id, incoming); await G.store.putCharacters([incoming]); imported.push(id);
    } catch (error) { skipped.push({ id, reason: 'Fehler beim Übernehmen: ' + String((error as Error)?.message ?? error).slice(0, 80) }); }
  }
  await G.store.flush();
  return { imported, skipped, chars: [...G.chars.values()].filter(c => c.accountId === acc.id).map(summary) };
}
