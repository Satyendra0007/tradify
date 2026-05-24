/**
 * CallContext.jsx
 *
 * Global context managing all WebRTC peer connection logic + call state.
 * Provides methods for initiating, accepting, rejecting, and ending calls.
 *
 * KEY DESIGN: All socket event handlers are registered ONCE (when socket
 * connects) and never torn down mid-call. Volatile state (callState,
 * incomingCall, etc.) is read through stable refs so handlers always see
 * the latest value without needing to be re-registered.
 *
 * Call states:
 *   idle        → no active call
 *   ringing     → incoming call received, awaiting user action
 *   calling     → outbound call sent, waiting for answer
 *   connecting  → offer/answer exchanged, ICE negotiating
 *   active      → call established, media flowing
 *   ended       → call finished (clears automatically after 2s)
 *   rejected    → callee rejected (clears automatically after 2s)
 */

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import { useSocket } from './SocketContext';

const ICE_CONFIG = {
  // TEMPORARY DEBUGGING: Force TURN relay-only mode to verify Metered credentials and cross-network capabilities
  iceTransportPolicy: "relay",
  iceServers: [
    { 
      urls: [
        'stun:stun.l.google.com:19302',
        'stun:stun1.l.google.com:19302'
      ] 
    },
    // Metered.ca TURN server fallback
    ...(import.meta.env.VITE_METERED_TURN_USERNAME && import.meta.env.VITE_METERED_TURN_CREDENTIAL ? [{
      urls: [
        "turn:global.relay.metered.ca:80",
        "turn:global.relay.metered.ca:80?transport=tcp",
        "turn:global.relay.metered.ca:443",
        "turns:global.relay.metered.ca:443?transport=tcp"
      ],
      username: import.meta.env.VITE_METERED_TURN_USERNAME,
      credential: import.meta.env.VITE_METERED_TURN_CREDENTIAL
    }] : [])
  ],
};

// ─── Context ──────────────────────────────────────────────────────────────────
// eslint-disable-next-line react-refresh/only-export-components
export const CallContext = createContext(null);

// ─── Provider ─────────────────────────────────────────────────────────────────
export function CallProvider({ children }) {
  const { socket } = useSocket();

  // ── Reactive state (drives UI) ─────────────────────────────────────────────
  const [callState,    setCallState]    = useState('idle');
  const [callType,     setCallType]     = useState('audio');
  const [callId,       setCallId]       = useState(null);
  const [callerId,     setCallerId]     = useState(null);
  const [calleeId,     setCalleeId]     = useState(null);
  const [dealId,       setDealId]       = useState(null);
  const [incomingCall, setIncomingCall] = useState(null);
  const [localStream,  setLocalStream]  = useState(null);
  const [remoteStream, setRemoteStream] = useState(null);
  const [isMuted,      setIsMuted]      = useState(false);
  const [isCameraOff,  setIsCameraOff]  = useState(false);

  // ── Stable refs — socket handlers always read the latest value ─────────────
  // This is the key fix: refs let us read current state inside socket handlers
  // that are registered only ONCE, without putting state in the effect deps.
  const callStateRef    = useRef('idle');
  const callIdRef       = useRef(null);
  const calleeIdRef     = useRef(null);
  const callerIdRef     = useRef(null);
  const callTypeRef     = useRef('audio');
  const incomingCallRef = useRef(null);

  // Keep refs in sync with state
  useEffect(() => { callStateRef.current    = callState;    }, [callState]);
  useEffect(() => { callIdRef.current       = callId;       }, [callId]);
  useEffect(() => { calleeIdRef.current     = calleeId;     }, [calleeId]);
  useEffect(() => { callerIdRef.current     = callerId;     }, [callerId]);
  useEffect(() => { callTypeRef.current     = callType;     }, [callType]);
  useEffect(() => { incomingCallRef.current = incomingCall; }, [incomingCall]);

  // ── WebRTC refs ────────────────────────────────────────────────────────────
  const peerRef             = useRef(null);
  const localStreamRef        = useRef(null);
  const pendingCandidates     = useRef([]);
  const isInitializingMedia   = useRef(false);
  const isRemoteDescrSet      = useRef(false);

  // ─── Cleanup helper ─────────────────────────────────────────────────────────
  const cleanup = useCallback(() => {
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((t) => t.stop());
      localStreamRef.current = null;
    }
    if (peerRef.current) {
      peerRef.current.onicecandidate             = null;
      peerRef.current.ontrack                    = null;
      peerRef.current.oniceconnectionstatechange = null;
      peerRef.current.onconnectionstatechange    = null;
      peerRef.current.onsignalingstatechange     = null;
      peerRef.current.close();
      peerRef.current = null;
    }
    pendingCandidates.current = [];
    isRemoteDescrSet.current = false;
    setLocalStream(null);
    setRemoteStream(null);
    setIsMuted(false);
    setIsCameraOff(false);
    setCallId(null);
    setCallerId(null);
    setCalleeId(null);
    setDealId(null);
    setIncomingCall(null);
  }, []);

  const resetToIdle = useCallback(() => {
    cleanup();
    setCallState('idle');
  }, [cleanup]);

  // ─── Get user media ──────────────────────────────────────────────────────────
  const getMedia = useCallback(async (type) => {
    // 1. Singleton check: return existing stream if it meets requirements
    if (localStreamRef.current) {
      const hasVideo = localStreamRef.current.getVideoTracks().length > 0;
      if ((type === 'video' && hasVideo) || type === 'audio') {
        return localStreamRef.current;
      }
    }

    // 2. Lock check: wait if already initializing to prevent AbortError/duplicates
    if (isInitializingMedia.current) {
      return new Promise((resolve) => {
        const interval = setInterval(() => {
          if (!isInitializingMedia.current) {
            clearInterval(interval);
            resolve(localStreamRef.current);
          }
        }, 100);
      });
    }

    isInitializingMedia.current = true;
    try {
      const constraints = {
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
        video: type === 'video' ? {
          width: { ideal: 640, max: 1280 },
          height: { ideal: 360, max: 720 },
          frameRate: { ideal: 15, max: 24 },
        } : false,
      };
      
      const stream = await navigator.mediaDevices.getUserMedia(constraints);
      
      // Zombie track prevention: if call was canceled during camera startup
      if (callStateRef.current === 'idle') {
        stream.getTracks().forEach((t) => t.stop());
        return null;
      }

      // Cleanup old stream if replacing (e.g. audio -> video)
      if (localStreamRef.current) {
        localStreamRef.current.getTracks().forEach((t) => t.stop());
      }

      localStreamRef.current = stream;
      setLocalStream(stream);
      return stream;
    } catch (err) {
      console.error('[WebRTC] Media initialization failed:', err);
      throw err;
    } finally {
      isInitializingMedia.current = false;
    }
  }, []);

  // ─── Flush pending ICE candidates ────────────────────────────────────────────
  const flushPendingCandidates = useCallback(async () => {
    if (!peerRef.current) return;
    if (pendingCandidates.current.length > 0) {
      console.log(`[WebRTC] Flushing ${pendingCandidates.current.length} queued ICE candidates`);
    }
    for (const c of pendingCandidates.current) {
      try {
        await peerRef.current.addIceCandidate(new RTCIceCandidate(c));
        console.log('[WebRTC] Queued addIceCandidate success');
      } catch (e) {
        console.error(`[WebRTC] Queued addIceCandidate failed: ${e.name} - ${e.message}`);
      }
    }
    pendingCandidates.current = [];
  }, []);

  // ─── RTCPeerConnection factory ───────────────────────────────────────────────
  const createPeer = useCallback((remoteUserId, activeCallId, type) => {
    const pc = new RTCPeerConnection(ICE_CONFIG);

    pc.onicecandidate = ({ candidate }) => {
      if (candidate && socket && remoteUserId) {
        socket.emit('call:ice_candidate', {
          callId: activeCallId,
          targetUserId: remoteUserId,
          candidate,
        });
      }
    };

    pc.ontrack = ({ streams }) => {
      if (streams?.[0]) {
        setRemoteStream(streams[0]);
        setCallState('active');
      }
    };

    pc.onconnectionstatechange = () => {
      console.log(`[WebRTC] connectionstatechange: ${pc.connectionState}`);
    };

    pc.onsignalingstatechange = () => {
      console.log(`[WebRTC] signalingstatechange: ${pc.signalingState}`);
    };

    pc.oniceconnectionstatechange = async () => {
      console.log(`[WebRTC] iceconnectionstatechange: ${pc.iceConnectionState}`);
      
      // Detailed candidate pair debugging
      try {
        const stats = await pc.getStats();
        stats.forEach((report) => {
          if (report.type === 'candidate-pair') {
            if (report.state === 'succeeded' || report.state === 'in-progress' || report.state === 'failed') {
               console.log(`[WebRTC Stats] Pair [${report.state}] - Local: ${report.localCandidateId}, Remote: ${report.remoteCandidateId}`);
            }
          }
        });
      } catch (e) {
        console.warn('[WebRTC] Failed to fetch stats', e);
      }

      if (['failed', 'closed'].includes(pc.iceConnectionState)) {
        console.error(`[WebRTC] ICE negotiation ${pc.iceConnectionState}. Waiting 5 seconds for stabilization...`);
        // Provide a 5-second stabilization window before declaring terminal failure
        setTimeout(() => {
          if (pc && ['failed', 'closed'].includes(pc.iceConnectionState)) {
            console.error(`[WebRTC] ICE failure confirmed after 5s window. Ending call.`);
            resetToIdle();
          } else {
            console.log(`[WebRTC] ICE recovered! Current state: ${pc.iceConnectionState}`);
          }
        }, 5000);
      }
    };

    return pc;
  }, [socket, resetToIdle]);

  // ─── PUBLIC: initiateCall ────────────────────────────────────────────────────
  const initiateCall = useCallback(async (targetCalleeId, targetDealId, type = 'audio') => {
    if (!socket) {
      console.warn('[CallContext] Cannot initiate: socket is null');
      return;
    }
    if (callStateRef.current !== 'idle') {
      console.warn(`[CallContext] Cannot initiate: call state is currently ${callStateRef.current}`);
      return;
    }

    console.log(`[CallContext] Initiating ${type} call to ${targetCalleeId} for deal ${targetDealId}`);

    setCallType(type);
    setCalleeId(targetCalleeId);
    setDealId(targetDealId);
    setCallState('calling');

    socket.emit('call:initiate', {
      calleeId: targetCalleeId,
      dealId: targetDealId,
      callType: type,
    });
  }, [socket]);

  // ─── PUBLIC: acceptCall ──────────────────────────────────────────────────────
  const acceptCall = useCallback(async () => {
    const ic = incomingCallRef.current;
    if (!socket || !ic) return;

    const { callId: activeCallId, callerId: activeCallerId, callType: activeCallType } = ic;

    setCallState('connecting');
    setCallId(activeCallId);
    setCallerId(activeCallerId);
    setCallType(activeCallType);
    setIncomingCall(null);

    socket.emit('call:accept', {
      callId: activeCallId,
      callerId: activeCallerId,
    });
  }, [socket]);

  // ─── PUBLIC: rejectCall ──────────────────────────────────────────────────────
  const rejectCall = useCallback(() => {
    const ic = incomingCallRef.current;
    if (!socket || !ic) return;

    socket.emit('call:reject', {
      callId: ic.callId,
      callerId: ic.callerId,
    });
    setIncomingCall(null);
    setCallState('idle');
  }, [socket]);

  // ─── PUBLIC: endCall ─────────────────────────────────────────────────────────
  const endCall = useCallback(() => {
    if (!socket) return;
    const targetId = calleeIdRef.current || callerIdRef.current;
    if (targetId && callIdRef.current) {
      socket.emit('call:end', { callId: callIdRef.current, targetUserId: targetId });
    }
    cleanup();
    setCallState('ended');
    setTimeout(() => setCallState('idle'), 2000);
  }, [socket, cleanup]);

  // ─── PUBLIC: toggleMute ──────────────────────────────────────────────────────
  const toggleMute = useCallback(() => {
    if (!localStreamRef.current) return;
    localStreamRef.current.getAudioTracks().forEach((t) => { t.enabled = !t.enabled; });
    setIsMuted((prev) => !prev);
  }, []);

  // ─── PUBLIC: toggleCamera ────────────────────────────────────────────────────
  const toggleCamera = useCallback(() => {
    if (!localStreamRef.current) return;
    localStreamRef.current.getVideoTracks().forEach((t) => { t.enabled = !t.enabled; });
    setIsCameraOff((prev) => !prev);
  }, []);

  // ─── Socket event listeners ──────────────────────────────────────────────────
  // CRITICAL: This effect depends ONLY on `socket`. It must never re-run due to
  // call state changes. All dynamic values are read through stable refs.
  useEffect(() => {
    if (!socket) return;

    // ── call:incoming ──────────────────────────────────────────────────────────
    const onIncoming = (data) => {
      if (callStateRef.current !== 'idle') {
        socket.emit('call:reject', { callId: data.callId, callerId: data.callerId });
        return;
      }
      setIncomingCall(data);
      setCallState('ringing');
    };

    // ── call:ringing (caller feedback) ────────────────────────────────────────
    const onRinging = ({ callId: ringingCallId }) => {
      setCallId(ringingCallId);
    };

    // ── call:accepted — caller creates offer ───────────────────────────────────
    const onAccepted = async ({ callId: acceptedCallId, calleeId: remoteCalleeId }) => {
      try {
        setCallId(acceptedCallId);
        setCallState('connecting');

        const type   = callTypeRef.current;
        const stream = await getMedia(type);
        if (!stream) return; // Call was likely canceled during media startup
        
        // Strict readiness check: ensure tracks are live before SDP negotiation
        const hasActiveTracks = stream.getTracks().some((t) => t.readyState === 'live');
        if (!hasActiveTracks) throw new Error('Media stream tracks are not live');

        // Prevent duplicate peer connections
        if (peerRef.current) {
          peerRef.current.close();
        }

        const pc = createPeer(remoteCalleeId, acceptedCallId, type);
        peerRef.current = pc;

        stream.getTracks().forEach((t) => {
          const sender = pc.addTrack(t, stream);
          if (t.kind === 'video') {
            const params = sender.getParameters();
            if (!params.encodings) params.encodings = [{}];
            params.encodings[0].maxBitrate = 500000; // Cap video bitrate at 500 kbps for operational stability
            sender.setParameters(params).catch((e) => console.warn('[WebRTC] Could not optimize video sender', e));
          }
        });

        const offer = await pc.createOffer();
        await pc.setLocalDescription(offer);

        socket.emit('call:offer', {
          callId:   acceptedCallId,
          calleeId: remoteCalleeId,
          offer,
        });
      } catch (err) {
        console.error('[onAccepted]', err);
        resetToIdle();
      }
    };

    // ── call:offer — callee creates answer ─────────────────────────────────────
    const onOffer = async ({ callId: offeredCallId, offer, callerId: remoteCallerId }) => {
      try {
        const type   = incomingCallRef.current?.callType || callTypeRef.current;
        const stream = await getMedia(type);
        if (!stream) return; // Call was likely canceled during media startup
        
        // Strict readiness check: ensure tracks are live before SDP negotiation
        const hasActiveTracks = stream.getTracks().some((t) => t.readyState === 'live');
        if (!hasActiveTracks) throw new Error('Media stream tracks are not live');

        // Prevent duplicate peer connections
        if (peerRef.current) {
          peerRef.current.close();
        }

        const pc = createPeer(remoteCallerId, offeredCallId, type);
        peerRef.current = pc;

        stream.getTracks().forEach((t) => {
          const sender = pc.addTrack(t, stream);
          if (t.kind === 'video') {
            const params = sender.getParameters();
            if (!params.encodings) params.encodings = [{}];
            params.encodings[0].maxBitrate = 500000;
            sender.setParameters(params).catch((e) => console.warn('[WebRTC] Could not optimize video sender', e));
          }
        });

        await pc.setRemoteDescription(new RTCSessionDescription(offer));
        isRemoteDescrSet.current = true;
        await flushPendingCandidates();

        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);

        socket.emit('call:answer', {
          callId:   offeredCallId,
          callerId: remoteCallerId,
          answer,
        });
      } catch (err) {
        console.error('[onOffer]', err);
        resetToIdle();
      }
    };

    // ── call:answer — caller sets remote description ───────────────────────────
    const onAnswer = async ({ answer }) => {
      try {
        if (!peerRef.current) return;
        await peerRef.current.setRemoteDescription(new RTCSessionDescription(answer));
        isRemoteDescrSet.current = true;
        await flushPendingCandidates();
      } catch (err) {
        console.error('[onAnswer]', err);
      }
    };

    // ── call:ice_candidate ─────────────────────────────────────────────────────
    const onIceCandidate = async ({ candidate }) => {
      try {
        if (!peerRef.current || !candidate) return;
        
        // CRITICAL: Only add candidate if setRemoteDescription has FULLY resolved.
        // Relying on pc.remoteDescription object existence causes race conditions 
        // if the browser is still actively parsing the SDP offer/answer.
        if (isRemoteDescrSet.current) {
          try {
            await peerRef.current.addIceCandidate(new RTCIceCandidate(candidate));
            console.log('[WebRTC] addIceCandidate success');
          } catch (e) {
            console.error(`[WebRTC] addIceCandidate failed: ${e.name} - ${e.message}`);
          }
        } else {
          console.log('[WebRTC] Queueing ICE candidate (remoteDescription not fully applied yet)');
          pendingCandidates.current.push(candidate);
        }
      } catch (err) {
        console.warn('[onIceCandidate]', err);
      }
    };

    // ── call:rejected ──────────────────────────────────────────────────────────
    const onRejected = () => {
      cleanup();
      setCallState('rejected');
      setTimeout(() => setCallState('idle'), 2500);
    };

    // ── call:ended ─────────────────────────────────────────────────────────────
    const onEnded = () => {
      cleanup();
      setCallState('ended');
      setTimeout(() => setCallState('idle'), 2000);
    };

    // ── call:error ─────────────────────────────────────────────────────────────
    const onError = ({ message }) => {
      console.error('[call:error]', message);
      resetToIdle();
    };

    socket.on('call:incoming',      onIncoming);
    socket.on('call:ringing',       onRinging);
    socket.on('call:accepted',      onAccepted);
    socket.on('call:offer',         onOffer);
    socket.on('call:answer',        onAnswer);
    socket.on('call:ice_candidate', onIceCandidate);
    socket.on('call:rejected',      onRejected);
    socket.on('call:ended',         onEnded);
    socket.on('call:error',         onError);

    return () => {
      socket.off('call:incoming',      onIncoming);
      socket.off('call:ringing',       onRinging);
      socket.off('call:accepted',      onAccepted);
      socket.off('call:offer',         onOffer);
      socket.off('call:answer',        onAnswer);
      socket.off('call:ice_candidate', onIceCandidate);
      socket.off('call:rejected',      onRejected);
      socket.off('call:ended',         onEnded);
      socket.off('call:error',         onError);
    };
  // ⚠️ INTENTIONALLY only socket — never put callState/incomingCall here!
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [socket]);

  // ─── Context value ───────────────────────────────────────────────────────────
  const value = {
    callState, callType, callId, callerId, calleeId, dealId,
    incomingCall, localStream, remoteStream, isMuted, isCameraOff,
    initiateCall, acceptCall, rejectCall, endCall, toggleMute, toggleCamera,
  };

  return (
    <CallContext.Provider value={value}>
      {children}
    </CallContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export const useCall = () => useContext(CallContext);
