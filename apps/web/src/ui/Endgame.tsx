import { useEffect, useState } from 'react';
import { BAL } from '@nam/shared';
import { set } from '../store'; import { call } from '../game'; import { Win } from './kit';
interface Info { best: number; rush: number; runs: number; mark: number; rushTotal: number; eligible: boolean }
/** Endgame auf Stufe 100: Endlosturm und Bossansturm. */
export function EndgamePanel() {
  const [i, setI] = useState<Info | null>(null);
  useEffect(() => { void call('endlessInfo').then(r => r && setI(r as any)); }, []);
  const go = async (mode: string) => { const r = await call('endlessStart', { mode }); if (r) set({ panel: null }); };
  return <Win title="Endgame" icon="🗼" onClose={() => set({ panel: null })} w={460}><div className="col">
    {!i ? <div className="dim">Lade…</div> : <>
      <div className="card"><b>Endlosturm</b><div className="dim sm">Wellen mit stetig steigender Härte. Jede Welle gibt Gold, Trainings-EXP und gelegentlich Edelsteine, Wissensbände und Ausrüstung der höchsten Stufe. Du kannst jederzeit über die Karte gehen.</div>
        <div className="sm">Bestleistung: <b>Welle {i.best}</b> · Versuche: {i.runs} · Wellen gesamt: {i.mark}</div><button className="btn pri" disabled={!i.eligible} onClick={() => go('endless')}>Endlosturm betreten</button></div>
      <div className="card"><b>Bossansturm</b><div className="dim sm">Alle {i.rushTotal} Bosse und legendären Gegner nacheinander, jeder stärker als der vorige. Ab dem vierten Sieg winken legendäre Klassenwaffen.</div>
        <div className="sm">Bester Ansturm: <b>{i.rush}/{i.rushTotal}</b></div><button className="btn pri" disabled={!i.eligible} onClick={() => go('rush')}>Bossansturm starten</button></div>
      {!i.eligible && <div className="warn sm">Nur auf Stufe {BAL.maxLevel} verfügbar. Das Levellimit bleibt bei {BAL.maxLevel}; danach zählen Prestige, Zusatzpunkte und diese Herausforderungen.</div>}
    </>}</div></Win>;
}
