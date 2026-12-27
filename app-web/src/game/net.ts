// Real WebRTC P2P DataChannel manager with WebSocket signaling and transparent relay fallback.

import type { GameMode, RemoteSyncPayload, RoomSnapshot, TransportKind } from './types';

export interface NetCallbacks {
  onRoomUpdated: (room: RoomSnapshot | null, peerId: string | null) => void;
  onMatchStarted: (room: RoomSnapshot, seed: number, mode: GameMode) => void;
  onGameMessage: (fromId: string, payload: RemoteSyncPayload) => void;
  onError: (message: string) => void;
  onTransportChanged: (peerId: string, kind: TransportKind) => void;
}

const RTC_CONFIG: RTCConfiguration = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ],
};

export class NetworkManager {
  private ws: WebSocket | null = null;
  private peerId: string | null = null;
  private room: RoomSnapshot | null = null;
  private callbacks: NetCallbacks;
  private pcs = new Map<string, RTCPeerConnection>();
  private dcs = new Map<string, RTCDataChannel>();
  private transports = new Map<string, TransportKind>();
  private pingTimer: number | null = null;
  private connectPromise: Promise<void> | null = null;

  constructor(callbacks: NetCallbacks) {
    this.callbacks = callbacks;
  }

  getPeerId(): string | null {
    return this.peerId;
  }

  getRoom(): RoomSnapshot | null {
    return this.room;
  }

  isHost(): boolean {
    if (!this.room || !this.peerId) return false;
    return this.room.hostId === this.peerId;
  }

  getPrimaryTransportLabel(): string | null {
    if (!this.room || this.room.members.length <= 1) return null;
    let anyP2P = false;
    for (const kind of this.transports.values()) {
      if (kind === 'p2p') anyP2P = true;
    }
    return anyP2P ? 'P2P' : 'Реле';
  }

  async ensureConnected(): Promise<void> {
    if (this.ws && this.ws.readyState === WebSocket.OPEN && this.peerId) {
      return;
    }
    if (this.connectPromise) return this.connectPromise;

    this.connectPromise = new Promise<void>((resolve, reject) => {
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      // В APK страница открывается из assets, адреса сервера нет.
      // Адрес можно задать снаружи через window.ELKA_SIGNAL_URL.
      const custom = (window as unknown as { ELKA_SIGNAL_URL?: string }).ELKA_SIGNAL_URL;
      const url = custom || (window.location.host ? `${protocol}//${window.location.host}/ws` : '');
      if (!url) {
        this.connectPromise = null;
        reject(new Error('Нет сервера для сетевой игры'));
        return;
      }
      const ws = new WebSocket(url);
      this.ws = ws;

      const timeout = window.setTimeout(() => {
        this.connectPromise = null;
        reject(new Error('Таймаут подключения к серверу'));
      }, 6000);

      ws.onmessage = (event) => {
        let msg: Record<string, unknown>;
        try {
          msg = JSON.parse(String(event.data));
        } catch {
          return;
        }
        const type = String(msg.type || '');
        if (type === 'welcome' && typeof msg.peerId === 'string') {
          this.peerId = msg.peerId;
          window.clearTimeout(timeout);
          this.connectPromise = null;
          resolve();
          return;
        }
        this.handleServerMessage(msg);
      };

      ws.onerror = () => {
        window.clearTimeout(timeout);
        this.connectPromise = null;
        reject(new Error('Не удалось подключиться к игровому серверу'));
      };

      ws.onclose = () => {
        this.ws = null;
        this.connectPromise = null;
        this.cleanupPeers();
        if (this.pingTimer !== null) {
          window.clearInterval(this.pingTimer);
          this.pingTimer = null;
        }
      };

      this.pingTimer = window.setInterval(() => {
        this.sendWs({ type: 'ping', ts: Date.now() });
      }, 20_000);
    });

    return this.connectPromise;
  }

  private sendWs(payload: Record<string, unknown>): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(payload));
    }
  }

  private decorateRoom(raw: RoomSnapshot): RoomSnapshot {
    return {
      ...raw,
      members: raw.members.map((m) => ({
        ...m,
        transport: m.id === this.peerId ? undefined : this.transports.get(m.id) ?? 'relay',
      })),
    };
  }

  private handleServerMessage(msg: Record<string, unknown>): void {
    const type = String(msg.type || '');

    if (type === 'error') {
      this.callbacks.onError(String(msg.message || 'Ошибка соединения'));
      return;
    }

    if (type === 'room-joined') {
      this.peerId = String(msg.peerId || this.peerId);
      const room = msg.room as RoomSnapshot;
      this.room = this.decorateRoom(room);
      this.syncPeerConnections();
      this.callbacks.onRoomUpdated(this.room, this.peerId);
      return;
    }

    if (type === 'room-updated') {
      const room = msg.room as RoomSnapshot;
      this.room = this.decorateRoom(room);
      this.syncPeerConnections();
      this.callbacks.onRoomUpdated(this.room, this.peerId);
      return;
    }

    if (type === 'match-started') {
      const room = msg.room as RoomSnapshot;
      this.room = this.decorateRoom(room);
      this.callbacks.onMatchStarted(this.room, Number(msg.seed || 1), (msg.mode as GameMode) || 'coop');
      return;
    }

    if (type === 'rtc-signal') {
      const fromId = String(msg.fromId || '');
      const signal = msg.signal as Record<string, unknown>;
      if (fromId && signal) {
        this.handleRtcSignal(fromId, signal).catch(() => {});
      }
      return;
    }

    if (type === 'game-relay') {
      const fromId = String(msg.fromId || '');
      const payload = msg.payload as RemoteSyncPayload;
      if (fromId && payload) {
        this.callbacks.onGameMessage(fromId, payload);
      }
    }
  }

  private syncPeerConnections(): void {
    if (!this.room || !this.peerId) return;
    const validIds = new Set(this.room.members.map((m) => m.id));

    for (const oldId of this.pcs.keys()) {
      if (!validIds.has(oldId)) {
        this.closePeer(oldId);
      }
    }

    // Deterministic polite/impolite pairing: lexicographically lower peerId initiates offer
    for (const m of this.room.members) {
      if (m.id === this.peerId) continue;
      if (!this.pcs.has(m.id) && typeof RTCPeerConnection !== 'undefined') {
        const initiator = this.peerId < m.id;
        this.createPeerConnection(m.id, initiator);
      }
    }
  }

  private createPeerConnection(remoteId: string, initiator: boolean): RTCPeerConnection {
    const pc = new RTCPeerConnection(RTC_CONFIG);
    this.pcs.set(remoteId, pc);
    this.transports.set(remoteId, 'connecting');
    this.callbacks.onTransportChanged(remoteId, 'connecting');

    pc.onicecandidate = (e) => {
      if (e.candidate) {
        this.sendWs({
          type: 'rtc-signal',
          targetId: remoteId,
          signal: { candidate: e.candidate },
        });
      }
    };

    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'connected') {
        const dc = this.dcs.get(remoteId);
        if (dc && dc.readyState === 'open') {
          this.setTransport(remoteId, 'p2p');
        }
      } else if (pc.connectionState === 'failed' || pc.connectionState === 'disconnected' || pc.connectionState === 'closed') {
        this.setTransport(remoteId, 'relay');
      }
    };

    const bindChannel = (dc: RTCDataChannel) => {
      this.dcs.set(remoteId, dc);
      dc.onopen = () => {
        this.setTransport(remoteId, 'p2p');
      };
      dc.onclose = () => {
        this.setTransport(remoteId, 'relay');
      };
      dc.onerror = () => {
        this.setTransport(remoteId, 'relay');
      };
      dc.onmessage = (ev) => {
        try {
          const parsed = JSON.parse(String(ev.data)) as RemoteSyncPayload;
          this.callbacks.onGameMessage(remoteId, parsed);
        } catch {
          // ignore malformed packet
        }
      };
    };

    if (initiator) {
      const dc = pc.createDataChannel('game', { ordered: false, maxRetransmits: 0 });
      bindChannel(dc);
      pc.createOffer()
        .then((offer) => pc.setLocalDescription(offer))
        .then(() => {
          this.sendWs({
            type: 'rtc-signal',
            targetId: remoteId,
            signal: { sdp: pc.localDescription },
          });
        })
        .catch(() => {
          this.setTransport(remoteId, 'relay');
        });
    } else {
      pc.ondatachannel = (ev) => {
        bindChannel(ev.channel);
      };
    }

    return pc;
  }

  private async handleRtcSignal(fromId: string, signal: Record<string, unknown>): Promise<void> {
    if (typeof RTCPeerConnection === 'undefined') return;
    let pc = this.pcs.get(fromId);
    if (!pc) {
      pc = this.createPeerConnection(fromId, false);
    }

    if (signal.sdp) {
      const desc = new RTCSessionDescription(signal.sdp as RTCSessionDescriptionInit);
      await pc.setRemoteDescription(desc);
      if (desc.type === 'offer') {
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        this.sendWs({
          type: 'rtc-signal',
          targetId: fromId,
          signal: { sdp: pc.localDescription },
        });
      }
    } else if (signal.candidate) {
      await pc.addIceCandidate(new RTCIceCandidate(signal.candidate as RTCIceCandidateInit));
    }
  }

  private setTransport(remoteId: string, kind: TransportKind): void {
    this.transports.set(remoteId, kind);
    if (this.room) {
      this.room = this.decorateRoom(this.room);
      this.callbacks.onRoomUpdated(this.room, this.peerId);
    }
    this.callbacks.onTransportChanged(remoteId, kind);
  }

  private closePeer(id: string): void {
    this.dcs.get(id)?.close();
    this.dcs.delete(id);
    this.pcs.get(id)?.close();
    this.pcs.delete(id);
    this.transports.delete(id);
  }

  private cleanupPeers(): void {
    for (const id of Array.from(this.pcs.keys())) {
      this.closePeer(id);
    }
  }

  async createRoom(name: string, mode: GameMode): Promise<void> {
    await this.ensureConnected();
    this.sendWs({ type: 'create-room', name, mode });
  }

  async joinRoom(code: string, name: string): Promise<void> {
    await this.ensureConnected();
    this.sendWs({ type: 'join-room', code, name });
  }

  setMode(mode: GameMode): void {
    this.sendWs({ type: 'set-mode', mode });
  }

  toggleReady(): void {
    this.sendWs({ type: 'toggle-ready' });
  }

  startMatch(): void {
    this.sendWs({ type: 'start-match' });
  }

  returnToLobby(): void {
    this.sendWs({ type: 'return-lobby' });
  }

  leaveRoom(): void {
    this.sendWs({ type: 'leave-room' });
    this.cleanupPeers();
    this.room = null;
    this.callbacks.onRoomUpdated(null, this.peerId);
  }

  /** Sends game payload directly via WebRTC DataChannel when open, otherwise transparently relays via WS */
  sendToPeer(targetId: string, payload: RemoteSyncPayload): void {
    const dc = this.dcs.get(targetId);
    if (dc && dc.readyState === 'open') {
      try {
        dc.send(JSON.stringify(payload));
        return;
      } catch {
        // fallback below
      }
    }
    this.sendWs({ type: 'game-relay', targetId, payload });
  }

  broadcast(payload: RemoteSyncPayload): void {
    if (!this.room || !this.peerId) return;
    for (const m of this.room.members) {
      if (m.id === this.peerId) continue;
      this.sendToPeer(m.id, payload);
    }
  }

  destroy(): void {
    this.leaveRoom();
    if (this.pingTimer !== null) {
      window.clearInterval(this.pingTimer);
      this.pingTimer = null;
    }
    this.ws?.close();
    this.ws = null;
  }
}
