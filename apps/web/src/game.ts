import { PROTOCOL, type Msg, type StateMsgStrict } from '@nam/shared';
import type { Session } from '@supabase/supabase-js';
import { net } from './net';
import { state, set, toast, saveSettings, pushReward, loadRewards } from './store';
import { audio } from './audio';
import { perf, notifyPerf } from './perf';
import { buzz } from './haptic';
import { stepOf, TUTORIAL_LENGTH } from './tutorial';
import { accountRequest, initializeAccountClient, supabase, type AccountReply } from './account';

export const view = { snap: null as any, prev: null as any, snapAt: 0, me: '' as string, evts: [] as any[], mobs: new Map<string, any>() };
let session: Session | null = null;
let reconnecting = false;
let connecting: { user: string; result: Promise<string | null> } | undefined;
let connectedUser = '';

export function tryResume(): Promise<string | null> {
  const active = session;
  if (!active) return Promise.resolve('Bitte melde dich zuerst an.');
  if (connecting?.user === active.user.id) return connecting.result;
  if (connectedUser === active.user.id && net.open) return Promise.resolve(null);
  const result = resumeGame(active).finally(() => {
    if (connecting?.result === result) connecting = undefined;
  });
  connecting = { user: active.user.id, result };
  return result;
}

async function resumeGame(active: Session): Promise<string | null> {
  set({ conn: 'connecting' });
  try {
    await net.connect();
    if (session?.user.id !== active.user.id) return 'Anmeldung beendet.';
    const result = await net.req('resume', { token: active.access_token, proto: PROTOCOL });
    if (session?.user.id !== active.user.id) return 'Anmeldung beendet.';
    if (result.t === 'err') { if (/^Client veraltet/.test(result.err)) void import('./update').then(u => u.checkNow(true)); throw new Error(result.err); }
    // Server mit anderer Protokollversion (z. B. Client im Cache): Update sofort anstoßen, statt mit inkompatiblen Nachrichten weiterzuspielen.
    if (typeof result.proto === 'number' && result.proto !== PROTOCOL) void import('./update').then(u => u.checkNow(true));
    connectedUser = active.user.id;
    set({ conn: 'ok', user: result.user, chars: result.chars, admin: !!result.admin, recoveryCodes: result.recoveryCodes ?? 0 });
    return null;
  } catch (error) {
    if (session?.user.id === active.user.id) set({ conn: 'lost' });
    return error instanceof Error ? error.message : 'Der Spielserver ist nicht erreichbar.';
  }
}

function resetAccount() {
  connectedUser = '';
  connecting = undefined;
  net.close();
  view.snap = view.prev = null;
  view.evts = [];
  stopGameAudio();
  set({ screen: 'auth', conn: 'lost', user: '', admin: false, chars: [], char: null, chat: [],
    panel: null, dialog: null, snap: null, travel: null, died: null, inScene: false,
    party: null, guild: null, guildList: [], friends: [], market: null, houses: null,
    house: null, visitors: [], trade: null, profile: null, invites: [], createSlot: 0 });
}

/** Meldet über den Spielserver an/registriert/stellt wieder her und übernimmt die Sitzung (bleibt gespeichert und wird erneuert). */
export async function accountLogin(route: 'register' | 'login' | 'recover', body: Record<string, unknown>): Promise<string | null> {
  initializeAccountClient();
  if (!supabase) return 'Die Kontoanmeldung ist derzeit nicht konfiguriert.';
  const reply: AccountReply = await accountRequest(route, body);
  if (reply.err || !reply.session) return reply.err || 'Anmeldung fehlgeschlagen.';
  // Neue Codes müssen vor dem Wechsel zur Charakterauswahl sichtbar sein.
  if (reply.codes) set({ newCodes: reply.codes });
  const { error } = await supabase.auth.setSession({ access_token: reply.session.access_token, refresh_token: reply.session.refresh_token });
  if (error) { set({ newCodes: null }); return 'Die Sitzung konnte nicht gespeichert werden.'; }
  return null;
}
export async function renewRecoveryCodes(password: string): Promise<string | null> {
  const token = session?.access_token;
  if (!token) return 'Bitte melde dich zuerst an.';
  const reply = await accountRequest('codes', { password }, token);
  if (reply.err || !reply.codes) return reply.err || 'Codes konnten nicht erstellt werden.';
  set({ newCodes: reply.codes, recoveryCodes: reply.codes.length });
  return null;
}
export async function showCharacters() {
  let error = await tryResume();
  // Free hosts wake slowly and mobile networks drop: keep trying while the server itself is unreachable.
  for (let attempt = 0; error && !net.open && session && attempt < 6; attempt++) {
    await new Promise(resolve => setTimeout(resolve, 3000 + attempt * 1500));
    if (!session) break;
    error = await tryResume();
  }
  if (!error && session) set({ screen: 'chars' });
  return error;
}

export function startAccount() {
  initializeAccountClient();
  supabase?.auth.onAuthStateChange((event, next) => {
    const previousUser = session?.user.id;
    session = next;
    if (!next || (previousUser && previousUser !== next.user.id)) resetAccount();
    if (!next) return;
    if (connectedUser === next.user.id && net.open) {
      if (event === 'TOKEN_REFRESHED') {
        void net.req('refreshSession', { token: next.access_token }).then(result => {
          if (result.t === 'err' && session === next) resetAccount();
        });
      }
      return;
    }
    if (event === 'INITIAL_SESSION' || event === 'SIGNED_IN') {
      void showCharacters().then(error => {
        if (error && session === next) toast(error, 'moderation');
      });
    }
  });
}

export async function enterGame(id: string): Promise<string | null> {
  const r = await net.req('enter', { id }); if (r.t === 'err') return r.err; view.me = id; set({ char: r.char, tutorial: stepOf(r.char), tutorialReplay: false, loc: r.loc, screen: 'game', chat: [], dialog: null, panel: null, snap: null, died: null, travel: null, house: null, party: null, guild: null }); audio.startMusic(themeOf(r.loc)); net.send('guildInfo'); net.send('friends');
  if (r.away > 60000) toast(`Willkommen zurück! Du warst ${Math.round(r.away / 60000)} Min. weg.`); return null;
}
export async function logoutChar() { const r = await net.req('logout'); if (r.t === 'err') { toast(r.err); return false; } set({ screen: 'chars', chars: r.chars, char: null, snap: null, panel: null, dialog: null }); stopGameAudio(); return true; }
export async function logoutAccount(scope: 'local' | 'global' = 'local') {
  if (state.screen === 'game' && net.open && !await logoutChar()) return;
  session = null;
  resetAccount();
  const result = await supabase?.auth.signOut({ scope });
  if (result?.error) toast('Die Abmeldung konnte nicht bestätigt werden. Bitte versuche es erneut.', 'moderation');
}
function stopGameAudio() { audio.stopMusic(); audio.setAmbient('clear'); }
import { LOCS, MOBS } from '@nam/game-data';
export const themeOf = (loc: string) => LOCS[loc]?.theme || 'city';
export const act = (t: string, o: Record<string, any> = {}) => net.send(t, o);
export async function call(t: string, o: Record<string, any> = {}, quiet = false) { const r = await net.req(t, o); if (r.t === 'err') { if (!quiet) { toast(r.err, 'err'); audio.sfx('error'); } return null; } return r; }
export function pushChat(m: any) { set({ chat: [...state.chat.slice(-199), m] }); }
net.onClose = () => {
  if (state.screen !== 'game') {
    // A dropped connection on the character screens must not discard a still valid account session.
    if (session && (state.screen === 'chars' || state.screen === 'create') && !reconnecting) {
      reconnecting = true;
      set({ conn: 'lost' });
      void recoverCharacterScreen();
      return;
    }
    resetAccount();
    return;
  }
  if (!reconnecting) {
    reconnecting = true;
    set({ conn: 'lost' });
    void reconnectLoop();
  }
};
/** Nach Hintergrund, Netzwechsel oder Bildschirmsperre: tote Verbindungen sofort erkennen statt bis zu 70 s zu warten. */
export async function revive() {
  if (reconnecting || !session) return;
  if (state.screen !== 'game' && state.screen !== 'chars' && state.screen !== 'create') return;
  if (net.open && (await net.req('ping', {}, 4000)).t !== 'err') return;
  if (reconnecting) return;
  net.close(); net.onClose?.();
}
if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => { if (!document.hidden) void revive(); });
  window.addEventListener('online', () => void revive());
  window.addEventListener('pageshow', e => { if ((e as PageTransitionEvent).persisted) void revive(); });
}
async function recoverCharacterScreen() {
  const user = session?.user.id;
  try {
    for (let attempt = 0; attempt < 12 && session?.user.id === user && (state.screen === 'chars' || state.screen === 'create'); attempt++) {
      await new Promise(resolve => setTimeout(resolve, Math.min(5000, 800 + attempt * 600)));
      if (session?.user.id !== user || (state.screen !== 'chars' && state.screen !== 'create')) return;
      if (!await tryResume()) return;
    }
    if (state.screen === 'chars' || state.screen === 'create') {
      resetAccount();
      toast('Verbindung verloren', 'err');
    }
  } finally { reconnecting = false; }
}
async function reconnectLoop() {
  const id = state.char?.id;
  const user = session?.user.id;
  try {
    for (let attempt = 0; attempt < 20 && session?.user.id === user && state.screen === 'game'; attempt++) {
      await new Promise(resolve => setTimeout(resolve, Math.min(5000, 800 + attempt * 400)));
      if (session?.user.id !== user || state.screen !== 'game') return;
      if (await tryResume() || !id) continue;
      const result = await net.req('enter', { id });
      if (result.t === 'err') continue;
      set({ char: result.char, conn: 'ok', snap: null });
      toast('Verbindung wiederhergestellt', 'ok');
      return;
    }
    if (state.screen === 'game') {
      resetAccount();
      toast('Verbindung verloren', 'err');
    }
  } finally { reconnecting = false; }
}
const KIND_SFX: Record<string, string> = { crit: 'crit', dmg: 'hit', heal: 'heal', miss: 'miss', block: 'block' };
net.on((m: Msg) => {
  switch (m.t) {
    case 'sessionExpired':
      resetAccount();
      toast('Sitzung abgelaufen. Bitte melde dich erneut an.', 'moderation');
      break;
    case 'replaced':
      // Derselbe Charakter wurde auf einem anderen Gerät/Tab geöffnet: Fortschritt ist gespeichert, hier nicht automatisch zurückholen.
      set({ screen: 'chars', char: null, snap: null, panel: null, dialog: null, inScene: false, died: null });
      stopGameAudio();
      toast('Dieser Charakter wird jetzt auf einem anderen Gerät oder Tab gespielt.', 'moderation');
      break;
    case 'kicked':
      resetAccount();
      toast(m.banned ? 'Dein Account wurde gesperrt.' : 'Die Moderation hat deine Verbindung getrennt.', 'moderation');
      break;
    case 'state': {
      const snapshot = m as StateMsgStrict;
      view.prev = view.snap; view.snap = m; view.snapAt = performance.now();
      const player = snapshot.players.find(p => p.id === view.me);
      if (state.screen === 'game' && state.inScene && player && Math.hypot(player.dx - player.x, player.dy - player.y) > 1) audio.sfx('step');
      for (const e of snapshot.evts) {
        view.evts.push({ ...e, born: view.snapAt });
        if (state.screen !== 'game') continue;
        const ownCombat = e.id === view.me || e.from === view.me || (!!e.id && e.id === snapshot.me.target);
        const ownDefence = (e.k === 'miss' || e.k === 'block') && player &&
          Math.abs(e.x - player.x) < 1 && Math.abs(e.y - player.y + 9) <= 1;
        if (KIND_SFX[e.k] && (ownCombat || ownDefence)) audio.sfx(KIND_SFX[e.k]);
        if (e.k === 'fx' && e.id?.startsWith('cast_') && e.from === view.me) audio.sfx(e.id);
        if (e.k === 'loot' && e.id === view.me) audio.sfx('coin');
        if (e.k === 'crit' && ownCombat) buzz('crit');
        else if (e.k === 'dmg' && e.id === view.me) buzz('hit');
        if (e.k === 'lvl' && e.id === view.me) buzz('levelup');
        if (e.k === 'dmg' && ownCombat && e.id && e.id !== view.me && e.from === view.me) audio.sfx('mob_hurt');
        if (e.k === 'die' && e.id !== view.me && snapshot.me.target === e.id) audio.sfx('mob_die');
      }
      if (view.evts.length > 200) view.evts.splice(0, view.evts.length - 200);
      if (state.loc !== snapshot.loc) {
        set({ loc: snapshot.loc });
        if (state.screen === 'game') audio.startMusic(themeOf(snapshot.loc));
      }
      set({ snap: snapshot });
      if (state.screen === 'game') {
        audio.setAmbient(snapshot.weather);
        const boss = state.inScene && snapshot.mobs.some(mob => mob.hp > 0 && MOBS[mob.def]?.role === 'boss');
        audio.setCombat(state.inScene && (snapshot.me.combat || boss), boss);
      }
      break;
    }
    case 'geo': if (state.screen === 'game' && !state.inScene && m.me?.mode === 'virtual' && m.me?.dest) audio.sfx('step'); break;
    case 'char': if (state.char?.id !== m.c.id) set({ rewards: loadRewards(m.c.id), rewardPop: null }); set({ char: m.c, ...(state.tutorialReplay ? {} : { tutorial: stepOf(m.c) }) }); break;
    case 'enter': { view.snap = null; view.evts = []; set({ loc: m.loc, travel: null, dialog: null, died: null, house: null, inScene: false }); audio.startMusic(themeOf(m.loc)); break; }
    case 'scene': { if (m.on) { view.snap = null; view.evts = []; audio.sfx('travel'); } else audio.setCombat(false); set({ inScene: !!m.on, dialog: m.on ? null : state.dialog, panel: null }); break; }
    case 'chat': pushChat(m); if (m.ch === 'whisper' || m.ch === 'boss' || m.ch === 'party') audio.sfx(m.ch === 'boss' ? 'boss' : 'chat'); if (m.ch === 'loot') toast(m.text, 'loot'); if (m.ch === 'quest') toast(m.text, 'quest'); break;
    case 'quests': if (state.char) set({ char: { ...state.char, quests: m.q, questsDone: m.done } }); break;
    case 'questDone': audio.sfx('quest'); break;
    case 'weDone': toast(`Weltereignis abgeschlossen: ${m.title} – Belohnung im Ereignisfenster abholen!`, 'ok'); audio.sfx('quest'); break;
    case 'levelup': audio.sfx('levelup'); set({ levelUp: Date.now() }); toast(`Level ${m.level}!`, 'ok'); break;
    case 'dialog': set({ dialog: m }); audio.sfx('click'); break;
    case 'travel': set({ travel: { to: m.to, ms: m.ms, start: performance.now(), from: m.from }, dialog: null, panel: null }); audio.sfx('travel'); break;
    case 'died': set({ died: { until: m.until } }); audio.sfx('die'); buzz('die'); break;
    case 'respawn': set({ died: null, inScene: m.checkpoint === true }); break;
    case 'autoFarm': set({ autoFarm: m.on ? Date.now() + m.ms : 0 }); break;
    case 'invite': set({ invites: [...state.invites.filter(i => !(i.kind === m.kind && i.fromId === m.fromId)), { ...m, at: Date.now() }] }); audio.sfx('notify'); setTimeout(() => set({ invites: state.invites.filter(i => Date.now() - i.at < 59000) }), 60000); break;
    case 'partyInfo': set({ party: m.id ? m : null }); break;
    case 'guild': set({ guild: m.g, guildList: m.list || state.guildList }); break;
    case 'friends': set({ friends: m.list }); break;
    case 'market': set({ market: m }); break;
    case 'houses': set({ houses: m }); break;
    case 'house': set({ house: m.h, visitors: m.visitors }); break;
    case 'houseVisitors': set({ visitors: m.visitors }); break;
    case 'trade': if (m.done) set({ trade: null, panel: state.panel === 'trade' ? null : state.panel }); else set({ trade: m, panel: 'trade' }); break;
    case 'profile': set({ profile: m.p, panel: 'profile' }); break;
    case 'loot': audio.sfx('loot'); break;
    case 'reward': pushReward(m as any); break;
    case 'profUp': audio.sfx('levelup'); break;
    case 'duelEnd': toast(m.won ? 'Duell gewonnen!' : 'Duell verloren.', m.won ? 'ok' : 'err'); break;
    case 'petHatched': audio.sfx('pet'); audio.sfx('levelup'); break;
    case 'gather': audio.sfx('gather'); break;
  }
});
export function applySettings() { const s = state.settings; audio.setVolumes({ master: s.master, music: s.music, ambience: s.ambience, sfx: s.sfx, ui: s.ui }); audio.muted = s.muted; perf.setUserSaver(s.saver); notifyPerf(); saveSettings(); }
export function toggleMute() { audio.unlock(); set({ settings: { ...state.settings, muted: !state.settings.muted } }); applySettings(); }
// Gespeicherte Einstellungen gelten schon vor dem ersten Tippen (Entsperren folgt per Geste).
{ const s = state.settings; audio.setVolumes({ master: s.master, music: s.music, ambience: s.ambience, sfx: s.sfx, ui: s.ui }); audio.muted = s.muted; perf.setUserSaver(s.saver); }

/** Einführung: Schritt speichern (Server, geräteübergreifend) oder beenden/überspringen. Wiederholung läuft nur lokal und ohne Belohnungen. */
export function tutorialGo(n: number, skip = false) {
  if (state.tutorialReplay) { set({ tutorial: n, tutorialReplay: n >= 0 }); return; }
  set({ tutorial: n });
  if (skip) act('tutSkip'); else act('tutStep', { step: n < 0 ? TUTORIAL_LENGTH : n });
}
export function tutorialReplay() { set({ tutorial: 0, tutorialReplay: true, panel: null, navPanel: '' }); }
