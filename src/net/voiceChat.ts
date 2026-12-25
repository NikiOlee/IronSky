import {
  arrayUnion,
  deleteDoc,
  doc,
  onSnapshot,
  setDoc,
  updateDoc,
  type Unsubscribe,
} from 'firebase/firestore';
import { db } from '../firebase/client';
import { setSetting, settings } from '../game/settings';
import {
  computeAudioLevel,
  isPeerAllowedByChannel,
  isVoiceInitiator,
  sanitizeIceCandidate,
  shouldTransmitMic,
  voicePairId,
  type VoiceChannel,
  type VoiceConnectionStatus,
  type VoiceContext,
  type VoiceInputMode,
  type VoiceParticipantInfo,
} from './voiceChatState';

const ICE_SERVERS: RTCConfiguration = {
  iceServers: [
    {
      urls: [
        'stun:stun.l.google.com:19302',
        'stun:stun1.l.google.com:19302',
        'stun:stun2.l.google.com:19302',
        'stun:stun.cloudflare.com:3478',
      ],
    },
  ],
};

interface VoiceSignalDoc {
  pairId: string;
  from: string;
  to: string;
  sessionEpoch: number;
  offer?: RTCSessionDescriptionInit | null;
  answer?: RTCSessionDescriptionInit | null;
  fromCandidates?: RTCIceCandidateInit[];
  toCandidates?: RTCIceCandidateInit[];
  updatedAt: number;
}

export interface VoicePeerSnapshot {
  uid: string;
  nickname: string;
  team: 'a' | 'b' | 'none';
  connected: boolean;
  speaking: boolean;
  level: number;
  mutedByMe: boolean;
  volume: number;
  audible: boolean;
}

export interface VoiceChatSnapshot {
  active: boolean;
  scope: 'party' | 'match' | null;
  mode: 'pvp' | 'coop' | 'party' | null;
  status: VoiceConnectionStatus;
  enabled: boolean;
  inputMode: VoiceInputMode;
  channel: VoiceChannel;
  micAvailable: boolean;
  micMuted: boolean;
  deafened: boolean;
  pttPressed: boolean;
  transmitting: boolean;
  localSpeaking: boolean;
  localLevel: number;
  voiceVolume: number;
  isMutedByAdmin: boolean;
  micError: string;
  signalError: string;
  peers: VoicePeerSnapshot[];
}

interface InternalPeer {
  info: VoiceParticipantInfo;
  pairId: string;
  signalRef: ReturnType<typeof doc>;
  initiator: boolean;
  sessionEpoch: number;
  remoteEpoch: number;
  pc: RTCPeerConnection;
  sender: RTCRtpSender | null;
  unsub: Unsubscribe | null;
  signalQueue: Promise<void>;
  seenRemoteCandidates: number;
  sentCandidatesCount: number;
  signalDocExists: boolean;
  pendingLocalCandidates: RTCIceCandidateInit[];
  lastOfferSdp: string;
  iceRestarted: boolean;
  iceRestartTimer: ReturnType<typeof setTimeout> | null;
  connected: boolean;
  remoteStream: MediaStream | null;
  audioEl: HTMLAudioElement | null;
  sourceNode: MediaStreamAudioSourceNode | null;
  analyser: AnalyserNode | null;
  samples: Uint8Array<ArrayBuffer> | null;
  speaking: boolean;
  speakingHoldUntilMs: number;
  level: number;
  closed: boolean;
}

class VoiceChatController {
  private listeners = new Set<(snap: VoiceChatSnapshot) => void>();
  private uid = '';
  private context: VoiceContext | null = null;
  private isMutedByAdmin = false;
  private deafened = false;
  private pttPressed = false;
  private pttChannel: VoiceChannel | null = null;
  private status: VoiceConnectionStatus = 'off';
  private micError = '';
  private signalError = '';

  private localStream: MediaStream | null = null;
  private localTrack: MediaStreamTrack | null = null;
  private micRequestInFlight: Promise<void> | null = null;
  private audioCtx: AudioContext | null = null;
  private localSource: MediaStreamAudioSourceNode | null = null;
  private localAnalyser: AnalyserNode | null = null;
  private localSamples: Uint8Array<ArrayBuffer> | null = null;
  private localSpeaking = false;
  private localSpeakingHoldUntilMs = 0;
  private localLevel = 0;

  private peers = new Map<string, InternalPeer>();
  private peerMuteMap = new Map<string, boolean>();
  private peerVolumeMap = new Map<string, number>();
  private meterTimer: ReturnType<typeof setInterval> | null = null;
  private currentScopeKey = '';

  getSnapshot(): VoiceChatSnapshot {
    const enabled = Boolean(settings.voiceEnabled);
    const inputMode: VoiceInputMode = settings.voiceInputMode === 'ptt' ? 'ptt' : 'vad';
    const baseChannel: VoiceChannel = settings.voiceChannel === 'all' ? 'all' : 'team';
    const channel: VoiceChannel =
      inputMode === 'ptt' && this.pttPressed && this.pttChannel ? this.pttChannel : baseChannel;
    const micMuted = Boolean(settings.micMuted);
    const voiceVolume = Math.max(0, Math.min(1, Number(settings.voiceVolume) || 0));
    const micAvailable = Boolean(this.localTrack && this.localTrack.readyState === 'live');
    const transmitting =
      Boolean(this.context) &&
      shouldTransmitMic({
        voiceEnabled: enabled,
        micAvailable,
        micMuted,
        deafened: this.deafened,
        inputMode,
        pttPressed: this.pttPressed,
        isMutedByAdmin: this.isMutedByAdmin,
      });

    const peerSnapshots: VoicePeerSnapshot[] = [];
    if (this.context) {
      for (const peerInfo of this.context.peers) {
        const p = this.peers.get(peerInfo.uid);
        const allowed = isPeerAllowedByChannel({
          scope: this.context.scope,
          matchMode: this.context.mode,
          channel,
          localTeam: this.context.localTeam,
          peerTeam: peerInfo.team,
        });
        const mutedByMe = Boolean(this.peerMuteMap.get(peerInfo.uid));
        const vol = this.peerVolumeMap.get(peerInfo.uid) ?? 1;
        peerSnapshots.push({
          uid: peerInfo.uid,
          nickname: peerInfo.nickname,
          team: peerInfo.team,
          connected: Boolean(p?.connected),
          speaking: Boolean(p?.speaking && allowed && !mutedByMe && !this.deafened),
          level: p?.level ?? 0,
          mutedByMe,
          volume: vol,
          audible: Boolean(allowed && !mutedByMe && !this.deafened && enabled),
        });
      }
    }

    return {
      active: Boolean(this.context),
      scope: this.context?.scope ?? null,
      mode: this.context?.mode ?? null,
      status: this.status,
      enabled,
      inputMode,
      channel,
      micAvailable,
      micMuted,
      deafened: this.deafened,
      pttPressed: this.pttPressed,
      transmitting,
      localSpeaking: transmitting && this.localSpeaking,
      localLevel: transmitting ? this.localLevel : 0,
      voiceVolume,
      isMutedByAdmin: this.isMutedByAdmin,
      micError: this.micError,
      signalError: this.signalError,
      peers: peerSnapshots,
    };
  }

  subscribe(fn: (snap: VoiceChatSnapshot) => void): () => void {
    this.listeners.add(fn);
    fn(this.getSnapshot());
    return () => {
      this.listeners.delete(fn);
    };
  }

  private emit(): void {
    const snap = this.getSnapshot();
    this.listeners.forEach((fn) => fn(snap));
  }

  updateConfig(params: {
    uid: string;
    context: VoiceContext | null;
    isMutedByAdmin: boolean;
  }): void {
    const prevMutedByAdmin = this.isMutedByAdmin;
    this.uid = params.uid;
    this.isMutedByAdmin = params.isMutedByAdmin;

    const nextKey = params.context
      ? `${params.context.scope}:${params.context.scopeId}`
      : '';

    const contextChanged = nextKey !== this.currentScopeKey;
    this.context = params.context;

    if (!params.uid || !params.context || !settings.voiceEnabled) {
      if (this.currentScopeKey || this.peers.size > 0 || this.localStream) {
        this.teardownSession();
      } else {
        this.status = 'off';
        this.emit();
      }
      this.currentScopeKey = nextKey;
      return;
    }

    if (contextChanged) {
      this.teardownPeersOnly();
      this.signalError = '';
      this.currentScopeKey = nextKey;
    }

    this.ensureSessionActive(prevMutedByAdmin !== this.isMutedByAdmin);
  }

  onSettingsChanged(): void {
    if (!this.uid || !this.context || !settings.voiceEnabled) {
      if (this.peers.size > 0 || this.localStream) {
        this.teardownSession();
      } else {
        this.status = 'off';
        this.emit();
      }
      return;
    }
    this.ensureSessionActive(false);
  }

  setPttPressed(pressed: boolean): void {
    this.setPttState(pressed);
  }

  setPttState(pressed: boolean, channel?: VoiceChannel): void {
    const nextChannel = pressed ? (channel ?? null) : null;
    if (this.pttPressed === pressed && this.pttChannel === nextChannel) return;
    this.pttPressed = pressed;
    this.pttChannel = nextChannel;
    this.syncAudioRouting();
    this.emit();
  }

  toggleMicMute(): void {
    setSetting('micMuted', !settings.micMuted);
    this.syncAudioRouting();
    this.emit();
  }

  setMicMuted(muted: boolean): void {
    setSetting('micMuted', muted);
    this.syncAudioRouting();
    this.emit();
  }

  toggleDeafen(): void {
    this.deafened = !this.deafened;
    this.syncAudioRouting();
    this.emit();
  }

  setDeafened(deaf: boolean): void {
    this.deafened = deaf;
    this.syncAudioRouting();
    this.emit();
  }

  setChannel(channel: VoiceChannel): void {
    setSetting('voiceChannel', channel);
    this.syncAudioRouting();
    this.emit();
  }

  setMasterVoiceVolume(vol: number): void {
    const clamped = Math.max(0, Math.min(1, Number(vol) || 0));
    setSetting('voiceVolume', clamped);
    this.syncAudioRouting();
    this.emit();
  }

  togglePeerMute(peerUid: string): void {
    const next = !this.peerMuteMap.get(peerUid);
    this.peerMuteMap.set(peerUid, next);
    this.syncAudioRouting();
    this.emit();
  }

  setPeerVolume(peerUid: string, vol: number): void {
    const clamped = Math.max(0, Math.min(1, Number(vol) || 0));
    this.peerVolumeMap.set(peerUid, clamped);
    this.syncAudioRouting();
    this.emit();
  }

  async retryMicrophone(): Promise<void> {
    this.micError = '';
    await this.acquireMicrophone();
    this.attachLocalTrackToPeers();
    this.syncAudioRouting();
    this.emit();
  }

  retryConnection(): void {
    if (!this.uid || !this.context || !settings.voiceEnabled) return;
    this.signalError = '';
    this.status = 'connecting';
    this.teardownPeersOnly();
    this.reconcilePeers();
    this.syncAudioRouting();
    this.emit();
  }

  stop(): void {
    this.context = null;
    this.currentScopeKey = '';
    this.teardownSession();
  }

  private gestureUnlockBound = false;

  private canStartAudioAfterGesture(): boolean {
    if (typeof navigator === 'undefined') return true;
    const ua = (navigator as Navigator & { userActivation?: { hasBeenActive?: boolean } }).userActivation;
    return !ua || ua.hasBeenActive !== false;
  }

  private bindGestureUnlock(): void {
    if (this.gestureUnlockBound || typeof window === 'undefined') return;
    this.gestureUnlockBound = true;
    const unlock = () => {
      this.gestureUnlockBound = false;
      window.removeEventListener('pointerdown', unlock, true);
      window.removeEventListener('keydown', unlock, true);
      if (this.audioCtx && this.audioCtx.state === 'suspended') {
        void this.audioCtx.resume().catch(() => undefined);
      }
      if (this.localStream && !this.localAnalyser) {
        this.setupLocalAnalyser(this.localStream);
      }
      for (const peer of this.peers.values()) {
        if (peer.remoteStream && !peer.analyser) {
          this.attachRemoteStream(peer, peer.remoteStream);
        }
        if (peer.audioEl && peer.audioEl.paused && !peer.audioEl.muted) {
          void peer.audioEl.play().catch(() => undefined);
        }
      }
      this.syncAudioRouting();
    };
    window.addEventListener('pointerdown', unlock, { capture: true, once: true });
    window.addEventListener('keydown', unlock, { capture: true, once: true });
  }

  private ensureAudioContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.audioCtx) {
      if (!this.canStartAudioAfterGesture()) {
        this.bindGestureUnlock();
        return null;
      }
      const Ctor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return null;
      this.audioCtx = new Ctor();
    }
    if (this.audioCtx.state === 'suspended' && this.canStartAudioAfterGesture()) {
      void this.audioCtx.resume().catch(() => undefined);
    }
    return this.audioCtx;
  }

  private ensureSessionActive(forceResyncTracks: boolean): void {
    if (!this.context || !this.uid) return;
    if (this.status === 'off') {
      this.status = 'connecting';
    }
    this.startMeterLoop();
    void this.acquireMicrophone().then(() => {
      if (!this.context || !settings.voiceEnabled) return;
      this.reconcilePeers();
      if (forceResyncTracks) {
        this.attachLocalTrackToPeers();
      }
      this.syncAudioRouting();
      this.emit();
    });
    this.reconcilePeers();
    this.syncAudioRouting();
    this.emit();
  }

  private async acquireMicrophone(): Promise<void> {
    if (this.localTrack && this.localTrack.readyState === 'live') {
      this.status = 'ready';
      return;
    }
    if (this.micRequestInFlight) {
      return this.micRequestInFlight;
    }
    this.micRequestInFlight = (async () => {
      if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
        this.micError = 'unsupported';
        this.status = 'listen_only';
        return;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
          },
          video: false,
        });
        const track = stream.getAudioTracks()[0] || null;
        this.localStream = stream;
        this.localTrack = track;
        this.micError = '';
        this.status = track ? 'ready' : 'listen_only';
        this.setupLocalAnalyser(stream);
        this.attachLocalTrackToPeers();
      } catch (err) {
        const name = err instanceof Error ? err.name : String(err);
        this.micError = name || 'denied';
        this.status = 'listen_only';
      } finally {
        this.micRequestInFlight = null;
      }
    })();
    return this.micRequestInFlight;
  }

  private setupLocalAnalyser(stream: MediaStream): void {
    const ctx = this.ensureAudioContext();
    if (!ctx) return;
    try {
      this.localSource?.disconnect();
      this.localAnalyser?.disconnect();
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      source.connect(analyser);
      this.localSource = source;
      this.localAnalyser = analyser;
      this.localSamples = new Uint8Array(new ArrayBuffer(analyser.fftSize));
    } catch {
      /* ignore audio context failures */
    }
  }

  private attachLocalTrackToPeers(): void {
    const ctx = this.context;
    if (!ctx) return;
    const inputMode: VoiceInputMode = settings.voiceInputMode === 'ptt' ? 'ptt' : 'vad';
    const baseChannel: VoiceChannel = settings.voiceChannel === 'all' ? 'all' : 'team';
    const channel: VoiceChannel =
      inputMode === 'ptt' && this.pttPressed && this.pttChannel ? this.pttChannel : baseChannel;
    const allowGlobal = shouldTransmitMic({
      voiceEnabled: Boolean(settings.voiceEnabled),
      micAvailable: Boolean(this.localTrack && this.localTrack.readyState === 'live'),
      micMuted: Boolean(settings.micMuted),
      deafened: this.deafened,
      inputMode: settings.voiceInputMode === 'ptt' ? 'ptt' : 'vad',
      pttPressed: this.pttPressed,
      isMutedByAdmin: this.isMutedByAdmin,
    });
    if (this.localTrack) {
      this.localTrack.enabled = allowGlobal;
    }

    for (const peer of this.peers.values()) {
      const peerAllowed = isPeerAllowedByChannel({
        scope: ctx.scope,
        matchMode: ctx.mode,
        channel,
        localTeam: ctx.localTeam,
        peerTeam: peer.info.team,
      });
      const trackToSend = allowGlobal && peerAllowed ? this.localTrack : null;
      if (peer.sender) {
        void peer.sender.replaceTrack(trackToSend).catch((err) => {
          console.warn('[voice] replaceTrack failed', peer.pairId, err);
        });
      } else if (this.localTrack && this.localStream) {
        try {
          peer.sender = peer.pc.addTrack(this.localTrack, this.localStream);
          if (!trackToSend) {
            void peer.sender.replaceTrack(null).catch(() => undefined);
          }
        } catch (err) {
          console.warn('[voice] addTrack failed', peer.pairId, err);
        }
      }
    }
  }

  private reconcilePeers(): void {
    const ctx = this.context;
    if (!ctx || !this.uid) return;

    const desiredMap = new Map<string, VoiceParticipantInfo>();
    for (const peerInfo of ctx.peers) {
      desiredMap.set(peerInfo.uid, peerInfo);
    }

    // Close removed peers
    for (const [peerUid, peer] of this.peers.entries()) {
      if (!desiredMap.has(peerUid)) {
        this.closePeer(peer, true);
        this.peers.delete(peerUid);
      }
    }

    // Create missing peers or update team info
    for (const [peerUid, peerInfo] of desiredMap.entries()) {
      const existing = this.peers.get(peerUid);
      if (existing) {
        existing.info = peerInfo;
        continue;
      }
      void this.createPeer(ctx, peerInfo);
    }
  }

  private signalDocRef(ctx: VoiceContext, pairId: string) {
    return ctx.scope === 'party'
      ? doc(db, 'parties', ctx.scopeId, 'voiceSignals', pairId)
      : doc(db, 'matches', ctx.scopeId, 'voiceSignals', pairId);
  }

  private async createPeer(ctx: VoiceContext, peerInfo: VoiceParticipantInfo): Promise<void> {
    const pairId = voicePairId(this.uid, peerInfo.uid);
    const initiator = isVoiceInitiator(this.uid, peerInfo.uid);
    const fromUid = initiator ? this.uid : peerInfo.uid;
    const toUid = initiator ? peerInfo.uid : this.uid;
    const sessionEpoch = Date.now();
    const ref = this.signalDocRef(ctx, pairId);

    const pc = new RTCPeerConnection(ICE_SERVERS);
    const peer: InternalPeer = {
      info: peerInfo,
      pairId,
      signalRef: ref,
      initiator,
      sessionEpoch,
      remoteEpoch: 0,
      pc,
      sender: null,
      unsub: null,
      signalQueue: Promise.resolve(),
      seenRemoteCandidates: 0,
      sentCandidatesCount: 0,
      signalDocExists: false,
      pendingLocalCandidates: [],
      lastOfferSdp: '',
      iceRestarted: false,
      iceRestartTimer: null,
      connected: false,
      remoteStream: null,
      audioEl: null,
      sourceNode: null,
      analyser: null,
      samples: null,
      speaking: false,
      speakingHoldUntilMs: 0,
      level: 0,
      closed: false,
    };
    this.peers.set(peerInfo.uid, peer);

    if (this.localTrack && this.localStream) {
      peer.sender = pc.addTrack(this.localTrack, this.localStream);
    } else {
      const trans = pc.addTransceiver('audio', { direction: 'sendrecv' });
      peer.sender = trans.sender;
    }

    pc.ontrack = (ev) => {
      if (peer.closed) return;
      const stream = ev.streams[0] || new MediaStream([ev.track]);
      this.attachRemoteStream(peer, stream);
    };

    const syncConnectionState = () => {
      if (peer.closed) return;
      const conn = pc.connectionState;
      const ice = pc.iceConnectionState;
      const isConnected = conn === 'connected' || ice === 'connected' || ice === 'completed';
      const wasConnected = peer.connected;
      peer.connected = isConnected;

      if (isConnected) {
        if (peer.iceRestartTimer) {
          clearTimeout(peer.iceRestartTimer);
          peer.iceRestartTimer = null;
        }
        peer.iceRestarted = false;
        this.signalError = '';
        this.status = this.localTrack && this.localTrack.readyState === 'live' ? 'ready' : 'listen_only';
        if (!wasConnected) {
          this.syncAudioRouting();
        }
      } else if (conn === 'failed' || ice === 'failed') {
        this.scheduleIceRestart(peer, fromUid, toUid, 100);
      } else if (conn === 'disconnected' || ice === 'disconnected') {
        this.scheduleIceRestart(peer, fromUid, toUid, 2500);
      }
      this.emit();
    };

    pc.onconnectionstatechange = syncConnectionState;
    pc.oniceconnectionstatechange = syncConnectionState;

    pc.onicecandidate = (ev) => {
      if (peer.closed || !ev.candidate || peer.sentCandidatesCount >= 100) return;
      const sanitized = sanitizeIceCandidate(ev.candidate);
      if (!sanitized) return;
      peer.sentCandidatesCount++;
      if (!peer.signalDocExists) {
        peer.pendingLocalCandidates.push(sanitized);
        return;
      }
      const field = initiator ? 'fromCandidates' : 'toCandidates';
      void updateDoc(ref, {
        [field]: arrayUnion(sanitized),
        updatedAt: Date.now(),
      }).catch((err) => {
        console.warn('[voice] failed to send ICE candidate', peer.pairId, err);
      });
    };

    peer.unsub = onSnapshot(
      ref,
      (snap) => {
        if (!snap.exists() || peer.closed) return;
        peer.signalDocExists = true;
        const data = snap.data() as VoiceSignalDoc;
        peer.signalQueue = peer.signalQueue
          .then(() => this.applySignal(peer, ref, data))
          .catch((err) => {
            console.warn('[voice] signal queue error', peer.pairId, err);
          });
      },
      (err) => {
        if (peer.closed) return;
        console.warn('[voice] signal listener error', peer.pairId, err);
        this.signalError = err instanceof Error ? err.message : String(err);
        this.status = 'error';
        this.emit();
      },
    );

    if (initiator) {
      await this.sendOffer(peer, fromUid, toUid, false);
    }
  }

  private scheduleIceRestart(
    peer: InternalPeer,
    fromUid: string,
    toUid: string,
    delayMs: number,
  ): void {
    if (!peer.initiator || peer.closed || peer.iceRestarted || peer.iceRestartTimer) return;
    peer.iceRestartTimer = setTimeout(() => {
      peer.iceRestartTimer = null;
      if (peer.closed || peer.connected) return;
      peer.iceRestarted = true;
      void this.sendOffer(peer, fromUid, toUid, true);
    }, delayMs);
  }

  private async sendOffer(
    peer: InternalPeer,
    fromUid: string,
    toUid: string,
    iceRestart: boolean,
  ): Promise<void> {
    if (peer.closed) return;
    try {
      const offer = await peer.pc.createOffer({ offerToReceiveAudio: true, iceRestart });
      if (peer.closed || !offer.sdp) return;
      await peer.pc.setLocalDescription(offer);
      peer.sessionEpoch = Date.now();
      peer.lastOfferSdp = offer.sdp;
      peer.seenRemoteCandidates = 0;
      peer.sentCandidatesCount = Math.min(peer.sentCandidatesCount, peer.pendingLocalCandidates.length);
      const buffered = peer.pendingLocalCandidates.splice(0, 100);
      peer.signalDocExists = false;
      await setDoc(peer.signalRef, {
        pairId: peer.pairId,
        from: fromUid,
        to: toUid,
        sessionEpoch: peer.sessionEpoch,
        offer: { type: offer.type, sdp: offer.sdp },
        answer: null,
        fromCandidates: buffered,
        toCandidates: [],
        updatedAt: Date.now(),
      } satisfies VoiceSignalDoc);
      peer.signalDocExists = true;
      if (peer.pendingLocalCandidates.length > 0 && !peer.closed) {
        const extra = peer.pendingLocalCandidates.splice(0, 100);
        void updateDoc(peer.signalRef, {
          fromCandidates: arrayUnion(...extra),
          updatedAt: Date.now(),
        }).catch((err) => {
          console.warn('[voice] failed to flush buffered ICE candidates', peer.pairId, err);
        });
      }
      if (this.signalError) {
        this.signalError = '';
        this.emit();
      }
    } catch (err) {
      if (peer.closed) return;
      console.warn('[voice] failed to create/send offer', peer.pairId, err);
      this.signalError = err instanceof Error ? err.message : String(err);
      this.status = 'error';
      this.emit();
    }
  }

  private async applySignal(
    peer: InternalPeer,
    ref: ReturnType<typeof doc>,
    data: VoiceSignalDoc,
  ): Promise<void> {
    if (peer.closed) return;
    const pc = peer.pc;

    if (peer.initiator) {
      if (data.sessionEpoch !== peer.sessionEpoch) {
        return;
      }
      if (data.answer?.sdp && pc.signalingState === 'have-local-offer' && !pc.remoteDescription) {
        try {
          await pc.setRemoteDescription(data.answer);
        } catch (err) {
          console.warn('[voice] failed to set remote answer', peer.pairId, err);
        }
      }
      if (pc.remoteDescription) {
        const incoming = data.toCandidates || [];
        for (; peer.seenRemoteCandidates < incoming.length; peer.seenRemoteCandidates++) {
          const cand = sanitizeIceCandidate(incoming[peer.seenRemoteCandidates]);
          if (!cand) continue;
          try {
            await pc.addIceCandidate(cand);
          } catch (err) {
            console.warn('[voice] failed to add remote ICE candidate', peer.pairId, err);
          }
        }
      }
    } else {
      const isNewOffer =
        Boolean(data.offer?.sdp) &&
        (data.offer!.sdp !== peer.lastOfferSdp || data.sessionEpoch !== peer.remoteEpoch);
      if (isNewOffer && data.offer?.sdp) {
        try {
          peer.remoteEpoch = data.sessionEpoch;
          peer.lastOfferSdp = data.offer.sdp;
          peer.seenRemoteCandidates = 0;
          peer.sentCandidatesCount = 0;
          await pc.setRemoteDescription(data.offer);
          const answer = await pc.createAnswer();
          if (peer.closed || !answer.sdp) return;
          await pc.setLocalDescription(answer);
          const buffered = peer.pendingLocalCandidates.splice(0, 100);
          const patch: Record<string, unknown> = {
            answer: { type: answer.type, sdp: answer.sdp },
            updatedAt: Date.now(),
          };
          if (buffered.length > 0) {
            patch.toCandidates = arrayUnion(...buffered);
          }
          await updateDoc(ref, patch);
          if (peer.pendingLocalCandidates.length > 0 && !peer.closed) {
            const extra = peer.pendingLocalCandidates.splice(0, 100);
            void updateDoc(ref, {
              toCandidates: arrayUnion(...extra),
              updatedAt: Date.now(),
            }).catch((err) => {
              console.warn('[voice] failed to flush responder ICE candidates', peer.pairId, err);
            });
          }
          if (this.signalError) {
            this.signalError = '';
            this.emit();
          }
        } catch (err) {
          console.warn('[voice] failed to answer offer', peer.pairId, err);
          this.signalError = err instanceof Error ? err.message : String(err);
          this.status = 'error';
          this.emit();
        }
      }
      if (pc.remoteDescription) {
        const incoming = data.fromCandidates || [];
        for (; peer.seenRemoteCandidates < incoming.length; peer.seenRemoteCandidates++) {
          const cand = sanitizeIceCandidate(incoming[peer.seenRemoteCandidates]);
          if (!cand) continue;
          try {
            await pc.addIceCandidate(cand);
          } catch (err) {
            console.warn('[voice] failed to add initiator ICE candidate', peer.pairId, err);
          }
        }
      }
    }
  }

  private attachRemoteStream(peer: InternalPeer, stream: MediaStream): void {
    peer.remoteStream = stream;
    if (typeof Audio !== 'undefined') {
      if (!peer.audioEl) {
        const el = new Audio();
        el.autoplay = true;
        el.setAttribute('playsinline', 'true');
        (el as HTMLAudioElement & { playsInline?: boolean }).playsInline = true;
        peer.audioEl = el;
      }
      peer.audioEl.srcObject = stream;
      if (this.canStartAudioAfterGesture()) {
        void peer.audioEl.play().catch(() => {
          this.bindGestureUnlock();
        });
      } else {
        this.bindGestureUnlock();
      }
    }

    const audioCtx = this.ensureAudioContext();
    if (audioCtx) {
      try {
        peer.sourceNode?.disconnect();
        peer.analyser?.disconnect();
        const src = audioCtx.createMediaStreamSource(stream);
        const analyser = audioCtx.createAnalyser();
        analyser.fftSize = 256;
        src.connect(analyser);
        peer.sourceNode = src;
        peer.analyser = analyser;
        peer.samples = new Uint8Array(new ArrayBuffer(analyser.fftSize));
      } catch {
        /* ignore analyser failure */
      }
    }

    this.syncAudioRouting();
    this.emit();
  }

  private syncAudioRouting(): void {
    const ctx = this.context;
    const inputMode: VoiceInputMode = settings.voiceInputMode === 'ptt' ? 'ptt' : 'vad';
    const baseChannel: VoiceChannel = settings.voiceChannel === 'all' ? 'all' : 'team';
    const channel: VoiceChannel =
      inputMode === 'ptt' && this.pttPressed && this.pttChannel ? this.pttChannel : baseChannel;
    const masterVoiceVol = Math.max(0, Math.min(1, Number(settings.voiceVolume) || 0));
    const voiceEnabled = Boolean(settings.voiceEnabled);

    const transmit =
      Boolean(ctx) &&
      shouldTransmitMic({
        voiceEnabled,
        micAvailable: Boolean(this.localTrack && this.localTrack.readyState === 'live'),
        micMuted: Boolean(settings.micMuted),
        deafened: this.deafened,
        inputMode: settings.voiceInputMode === 'ptt' ? 'ptt' : 'vad',
        pttPressed: this.pttPressed,
        isMutedByAdmin: this.isMutedByAdmin,
      });

    if (this.localTrack) {
      this.localTrack.enabled = transmit;
    }

    for (const peer of this.peers.values()) {
      const peerAllowed = ctx
        ? isPeerAllowedByChannel({
            scope: ctx.scope,
            matchMode: ctx.mode,
            channel,
            localTeam: ctx.localTeam,
            peerTeam: peer.info.team,
          })
        : false;

      if (peer.sender) {
        const targetTrack = transmit && peerAllowed ? this.localTrack : null;
        if (peer.sender.track !== targetTrack) {
          void peer.sender.replaceTrack(targetTrack).catch((err) => {
            console.warn('[voice] replaceTrack failed in syncAudioRouting', peer.pairId, err);
          });
        }
      }

      if (peer.audioEl) {
        const mutedByMe = Boolean(this.peerMuteMap.get(peer.info.uid));
        const peerVol = this.peerVolumeMap.get(peer.info.uid) ?? 1;
        const canHear = voiceEnabled && !this.deafened && !mutedByMe && peerAllowed;
        peer.audioEl.muted = !canHear;
        peer.audioEl.volume = canHear ? Math.max(0, Math.min(1, masterVoiceVol * peerVol)) : 0;
        if (canHear && peer.audioEl.paused) {
          if (this.canStartAudioAfterGesture()) {
            void peer.audioEl.play().catch(() => {
              this.bindGestureUnlock();
            });
          } else {
            this.bindGestureUnlock();
          }
        }
      }
    }
  }

  private startMeterLoop(): void {
    if (this.meterTimer) return;
    this.meterTimer = setInterval(() => {
      const now = Date.now();
      let changed = false;

      if (this.localAnalyser && this.localSamples && this.localTrack?.enabled) {
        this.localAnalyser.getByteTimeDomainData(this.localSamples);
        const lvl = computeAudioLevel(this.localSamples);
        if (lvl > 0.08) this.localSpeakingHoldUntilMs = now + 260;
        const speaking = now < this.localSpeakingHoldUntilMs;
        if (
          speaking !== this.localSpeaking ||
          Math.abs(lvl - this.localLevel) > 0.06
        ) {
          this.localSpeaking = speaking;
          this.localLevel = lvl;
          changed = true;
        }
      } else if (this.localSpeaking || this.localLevel > 0) {
        this.localSpeaking = false;
        this.localLevel = 0;
        changed = true;
      }

      for (const peer of this.peers.values()) {
        if (peer.analyser && peer.samples && peer.connected) {
          peer.analyser.getByteTimeDomainData(peer.samples);
          const lvl = computeAudioLevel(peer.samples);
          if (lvl > 0.08) peer.speakingHoldUntilMs = now + 260;
          const speaking = now < peer.speakingHoldUntilMs;
          if (speaking !== peer.speaking || Math.abs(lvl - peer.level) > 0.06) {
            peer.speaking = speaking;
            peer.level = lvl;
            changed = true;
          }
        } else if (peer.speaking || peer.level > 0) {
          peer.speaking = false;
          peer.level = 0;
          changed = true;
        }
      }

      if (changed) this.emit();
    }, 110);
  }

  private stopMeterLoop(): void {
    if (this.meterTimer) {
      clearInterval(this.meterTimer);
      this.meterTimer = null;
    }
  }

  private closePeer(peer: InternalPeer, deleteRemoteSignalDoc: boolean): void {
    if (peer.closed) return;
    peer.closed = true;
    if (peer.iceRestartTimer) {
      clearTimeout(peer.iceRestartTimer);
      peer.iceRestartTimer = null;
    }
    peer.unsub?.();
    peer.unsub = null;
    try {
      peer.sourceNode?.disconnect();
      peer.analyser?.disconnect();
    } catch {
      /* noop */
    }
    if (peer.audioEl) {
      try {
        peer.audioEl.pause();
        peer.audioEl.srcObject = null;
      } catch {
        /* noop */
      }
      peer.audioEl = null;
    }
    try {
      peer.pc.close();
    } catch {
      /* noop */
    }
    if (deleteRemoteSignalDoc && peer.initiator) {
      void deleteDoc(peer.signalRef).catch(() => undefined);
    }
  }

  private teardownPeersOnly(): void {
    for (const peer of this.peers.values()) {
      this.closePeer(peer, true);
    }
    this.peers.clear();
  }

  private teardownSession(): void {
    this.stopMeterLoop();
    this.teardownPeersOnly();
    try {
      this.localSource?.disconnect();
      this.localAnalyser?.disconnect();
    } catch {
      /* noop */
    }
    this.localSource = null;
    this.localAnalyser = null;
    this.localSamples = null;
    if (this.localStream) {
      for (const tr of this.localStream.getTracks()) {
        try {
          tr.stop();
        } catch {
          /* noop */
        }
      }
      this.localStream = null;
    }
    this.localTrack = null;
    this.localSpeaking = false;
    this.localLevel = 0;
    this.status = 'off';
    this.emit();
  }
}

let singleton: VoiceChatController | null = null;

export function getVoiceChat(): VoiceChatController {
  if (!singleton) {
    singleton = new VoiceChatController();
    if (typeof window !== 'undefined') {
      window.addEventListener('beforeunload', () => {
        singleton?.stop();
      });
    }
  }
  return singleton;
}
