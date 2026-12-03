import { H } from './handlers';
import { TUT_STEP_COUNT, finishTutorial } from './tutorial-camp';
const TUT_STEPS = TUT_STEP_COUNT;
// Fortschritt der geführten Karten (Client meldet nur den Schritt; Server bleibt maßgeblich für Lager, Quests und Belohnungen).
H.tutStep = (p, m) => {
  const t = p.c.tut; if (!t) return;
  const step = Math.floor(Number(m.step));
  if (!Number.isFinite(step) || step < 0 || step > TUT_STEPS) return 'Ungültiger Schritt';
  if (m.replay !== true && step < t.step && !t.done) return;
  if (step >= TUT_STEPS) { finishTutorial(p, false); return; }
  if (!t.done) t.step = step;
  p.dirty = true;
};
H.tutSkip = (p) => { if (!p.c.tut || p.c.tut.done) return; finishTutorial(p, true); };
