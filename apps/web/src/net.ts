import type { Msg } from '@nam/shared';

type Listener = (message: Msg) => void;

function serverUrl(): string {
  const configured = import.meta.env?.VITE_DEFAULT_SERVER;
  if (configured) return configured;
  if (['localhost', '127.0.0.1'].includes(location.hostname) && location.port === '5173') {
    return 'ws://' + location.hostname + ':8080';
  }
  if (!location.protocol.startsWith('http') || location.hostname.endsWith('github.io')) {
    throw new Error('Der Spielserver ist nicht konfiguriert.');
  }
  return (location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host;
}

/** HTTP-Basis des Spielservers (Konten-API), abgeleitet vom WebSocket-Ziel. */
export const serverHttpUrl = () => serverUrl().replace(/^ws/, 'http').replace(/\/+$/, '');

class Net {
  private socket: WebSocket | null = null;
  private cancelConnect?: () => void;
  private rid = 0;
  private readonly pending = new Map<number, Listener>();
  private readonly listeners = new Set<Listener>();
  onClose: (() => void) | null = null;

  get open() { return this.socket?.readyState === WebSocket.OPEN; }
  get hasRequests() { return this.pending.size > 0; }

  async connect(): Promise<void> {
    this.close();
    const socket = new WebSocket(serverUrl());
    this.socket = socket;
    return new Promise((resolve, reject) => {
      const finish = (error?: Error) => {
        clearTimeout(timeout);
        this.cancelConnect = undefined;
        if (error) reject(error);
        else resolve();
      };
      this.cancelConnect = () => finish(new Error('Verbindung getrennt'));
      const timeout = setTimeout(() => {
        finish(new Error('Zeitüberschreitung – Spielserver nicht erreichbar'));
        this.close();
      }, 10000);

      socket.onopen = () => finish();
      socket.onerror = () => {
        if (!this.cancelConnect) return;
        finish(new Error('Spielserver nicht erreichbar'));
        this.close();
      };
      socket.onclose = () => {
        if (this.socket !== socket) return;
        this.close();
        this.onClose?.();
      };
      socket.onmessage = event => {
        if (this.socket !== socket) return;
        let message: Msg;
        try { message = JSON.parse(event.data); } catch { return; }
        if (message.rid) this.pending.get(message.rid)?.(message);
        for (const listener of this.listeners) listener(message);
      };
    });
  }

  close() {
    this.cancelConnect?.();
    const socket = this.socket;
    this.socket = null;
    if (socket) {
      socket.onopen = socket.onerror = socket.onmessage = socket.onclose = null;
      socket.close();
    }
    for (const resolve of this.pending.values()) resolve({ t: 'err', err: 'Verbindung getrennt' });
  }

  send(t: string, fields: Record<string, unknown> = {}) {
    if (this.open) this.socket!.send(JSON.stringify({ t, rid: ++this.rid, ...fields }));
  }

  req(t: string, fields: Record<string, unknown> = {}, timeoutMs = 10000): Promise<Msg> {
    return new Promise(resolve => {
      if (!this.open) return resolve({ t: 'err', err: 'Nicht verbunden' });
      const rid = ++this.rid;
      const finish = (message: Msg) => {
        clearTimeout(timeout);
        this.pending.delete(rid);
        resolve(message);
      };
      const timeout = setTimeout(() => finish({ t: 'err', err: 'Zeitüberschreitung' }), timeoutMs);
      this.pending.set(rid, finish);
      this.socket!.send(JSON.stringify({ t, rid, ...fields }));
    });
  }

  on(listener: Listener) {
    this.listeners.add(listener);
    return () => { this.listeners.delete(listener); };
  }
}

export const net = new Net();
