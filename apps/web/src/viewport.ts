/** iOS/Android viewport handling: dynamic height (keyboard, URL bar), focus scrolling, orientation. */
export function startViewportSync() {
  const root = document.documentElement; const vv = window.visualViewport;
  let raf = 0;
  const apply = () => {
    raf = 0;
    // Nur die Tastatur verkleinert die UI (iOS ändert das Layout-Viewport nicht); sonst füllt CSS (inset:0) das sichtbare Fenster.
    const kb = vv && isTextField(document.activeElement) ? Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop)) : 0;
    root.style.setProperty('--kb', kb > 80 ? kb + 'px' : '0px');
    // iOS verschiebt bei offener Tastatur das Layout-Viewport; zurücksetzen verhindert "verrutschte" Seiten.
    if (vv && vv.offsetTop > 0 && !isTextField(document.activeElement)) window.scrollTo(0, 0);
  };
  const queue = () => { if (!raf) raf = requestAnimationFrame(apply); };
  vv?.addEventListener('resize', queue); vv?.addEventListener('scroll', queue);
  window.addEventListener('resize', queue); window.addEventListener('orientationchange', () => setTimeout(queue, 250));
  apply();
  // Fokussiertes Eingabefeld nach dem Einblenden der Tastatur sichtbar machen.
  document.addEventListener('focusout', queue); document.addEventListener('focusin', e => { queue();
    const el = e.target as HTMLElement; if (!isTextField(el)) return;
    setTimeout(() => { try { el.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch { /* ältere Browser */ } }, 320);
  });
  // Zoomgesten (Pinch/Doppeltipp) in Safari unterbinden, Karten-Gesten bleiben unberührt.
  for (const ev of ['gesturestart', 'gesturechange']) document.addEventListener(ev, e => e.preventDefault(), { passive: false } as any);
}
function isTextField(el: Element | null): boolean { return !!el && /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName); }
