import React, { useEffect } from 'react';
import { useS } from './store';
import { Auth, CodesScreen, CharSelect, CharCreate, OptionsScreen } from './ui/Screens';
import { Game } from './ui/Game';
import { applySettings } from './game';

export function App() {
  const screen = useS(s => s.screen);
  const codes = useS(s => s.newCodes);
  useEffect(() => applySettings(), []);
  if (codes) return <CodesScreen />;
  switch (screen) {
    case 'chars': return <CharSelect />;
    case 'create': return <CharCreate />;
    case 'options': return <OptionsScreen />;
    case 'game': return <Game />;
    default: return <Auth />;
  }
}
