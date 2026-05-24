/**
 * ActiveCallOverlay.jsx
 *
 * Floating in-call panel shown when callState is 'connecting' or 'active'.
 * Renders local/remote video streams for video calls; audio-only indicator for audio calls.
 * Provides mute, camera toggle, and end call controls.
 *
 * Positioned as a fixed overlay so it persists across navigation within the app.
 */

import React, { useEffect, useRef, useState } from 'react';
import { Mic, MicOff, Video, VideoOff, PhoneOff, Loader2, Signal } from 'lucide-react';
import { useCall } from '../../context/CallContext';

// ── Duration timer ─────────────────────────────────────────────────────────────
function useDuration(active) {
  const [seconds, setSeconds] = useState(0);

  useEffect(() => {
    if (!active) { setSeconds(0); return; }
    const id = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(id);
  }, [active]);

  const mm = String(Math.floor(seconds / 60)).padStart(2, '0');
  const ss = String(seconds % 60).padStart(2, '0');
  return `${mm}:${ss}`;
}

// ── Initials helper ────────────────────────────────────────────────────────────
const getInitials = (id = '') =>
  String(id).slice(-4).toUpperCase() || 'PEER';

export default function ActiveCallOverlay() {
  const {
    callState,
    callType,
    calleeId,
    callerId,
    localStream,
    remoteStream,
    isMuted,
    isCameraOff,
    toggleMute,
    toggleCamera,
    endCall,
  } = useCall();

  const localVideoRef  = useRef(null);
  const remoteVideoRef = useRef(null);
  const duration       = useDuration(callState === 'active');
  const isVideo        = callType === 'video';
  const isConnecting   = callState === 'connecting';
  const isActive       = callState === 'active';
  const isCalling      = callState === 'calling';
  const visible        = isCalling || isConnecting || isActive;

  // Attach streams to video elements
  useEffect(() => {
    if (localVideoRef.current && localStream && !isCameraOff) {
      localVideoRef.current.srcObject = localStream;
    }
  }, [localStream, isCameraOff]);

  useEffect(() => {
    if (remoteVideoRef.current && remoteStream) {
      remoteVideoRef.current.srcObject = remoteStream;
    }
  }, [remoteStream]);

  if (!visible) return null;

  const peerId = calleeId || callerId || '';

  return (
    <div
      role="dialog"
      aria-label="Active call"
      aria-modal="true"
      className="fixed bottom-6 right-6 z-[9998] flex flex-col overflow-hidden rounded-[28px] border border-[#d0daea] bg-white shadow-[0_30px_80px_rgba(10,22,40,0.22)]"
      style={{ 
        width: isVideo ? 360 : 280, 
        minHeight: isVideo ? 360 : 'auto',
        resize: 'both', 
        animation: 'slideUp 0.25s ease' 
      }}
    >
      {/* Top bar */}
      <div className={`flex items-center justify-between px-4 py-3 ${isVideo ? 'bg-[#0e1f3b]' : 'bg-gradient-to-r from-[#173b67] to-[#245c9d]'}`}>
        <div className="flex items-center gap-2">
          {isConnecting ? (
            <Loader2 className="h-4 w-4 animate-spin text-white/70" />
          ) : (
            <Signal className="h-4 w-4 text-emerald-400" />
          )}
          <span className="text-sm font-semibold text-white">
            {isCalling ? 'Ringing…' : isConnecting ? 'Connecting…' : duration}
          </span>
        </div>
        <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-widest ${isVideo ? 'bg-[#245c9d]/60 text-white/80' : 'bg-white/15 text-white'}`}>
          {isVideo ? 'Video' : 'Audio'}
        </span>
      </div>

      {/* Video area (video calls only) */}
      {isVideo && (
        <div className="relative flex-1 bg-[#0a1628] min-h-[200px]">
          {/* Remote video */}
          {remoteStream ? (
            <video
              ref={remoteVideoRef}
              autoPlay
              playsInline
              className="h-full w-full object-cover"
              aria-label="Remote video"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center">
              <div className="flex h-16 w-16 items-center justify-center rounded-full bg-[#173b67] text-lg font-black text-white">
                {getInitials(peerId)}
              </div>
            </div>
          )}

          {/* Local video PiP */}
          <div className="absolute bottom-3 right-3 h-20 w-16 overflow-hidden rounded-[14px] border-2 border-white/20 bg-[#0e1f3b] shadow-lg">
            {localStream && !isCameraOff ? (
              <video
                ref={localVideoRef}
                autoPlay
                playsInline
                muted
                className="h-full w-full object-cover"
                aria-label="Local video preview"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center">
                <VideoOff className="h-5 w-5 text-white/40" />
              </div>
            )}
          </div>
        </div>
      )}

      {/* Audio call — peer avatar */}
      {!isVideo && (
        <div className="flex flex-col items-center py-6">
          <div className="flex h-16 w-16 items-center justify-center rounded-full bg-gradient-to-br from-[#173b67] to-[#245c9d] text-base font-black text-white shadow-md">
            {getInitials(peerId)}
          </div>
          <p className="mt-3 text-sm font-semibold text-slate-700">
            {isCalling ? 'Ringing…' : isConnecting ? 'Connecting…' : 'Call active'}
          </p>
          {isActive && (
            <p className="mt-0.5 text-xs text-slate-400">{duration}</p>
          )}
          {/* CRITICAL: Hidden audio element to actually play the remote audio stream */}
          <audio ref={remoteVideoRef} autoPlay playsInline className="opacity-0 absolute w-0 h-0 pointer-events-none" aria-hidden="true" />
        </div>
      )}

      {/* Controls */}
      <div className="flex items-center justify-center gap-4 border-t border-slate-100 px-5 py-4">

        {/* Mute */}
        <button
          id="call-toggle-mute"
          type="button"
          onClick={toggleMute}
          aria-label={isMuted ? 'Unmute microphone' : 'Mute microphone'}
          className={`flex h-12 w-12 items-center justify-center rounded-2xl border transition active:scale-95 ${
            isMuted
              ? 'border-rose-200 bg-rose-50 text-rose-600 hover:bg-rose-100'
              : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50'
          }`}
        >
          {isMuted ? <MicOff className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
        </button>

        {/* Camera toggle (video calls only) */}
        {isVideo && (
          <button
            id="call-toggle-camera"
            type="button"
            onClick={toggleCamera}
            aria-label={isCameraOff ? 'Turn on camera' : 'Turn off camera'}
            className={`flex h-12 w-12 items-center justify-center rounded-2xl border transition active:scale-95 ${
              isCameraOff
                ? 'border-rose-200 bg-rose-50 text-rose-600 hover:bg-rose-100'
                : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50'
            }`}
          >
            {isCameraOff ? <VideoOff className="h-5 w-5" /> : <Video className="h-5 w-5" />}
          </button>
        )}

        {/* End call */}
        <button
          id="call-end-btn"
          type="button"
          onClick={endCall}
          aria-label="End call"
          className="flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-500 text-white shadow-[0_6px_16px_rgba(239,68,68,0.35)] transition
            hover:bg-rose-600 hover:shadow-[0_8px_20px_rgba(239,68,68,0.45)] active:scale-95"
        >
          <PhoneOff className="h-5 w-5" />
        </button>
      </div>

      <style>{`
        @keyframes slideUp {
          from { opacity: 0; transform: translateY(20px); }
          to   { opacity: 1; transform: translateY(0); }
        }
      `}</style>
    </div>
  );
}
