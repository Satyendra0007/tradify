/**
 * IncomingCallModal.jsx
 *
 * Full-screen overlay displayed when callState === 'ringing'.
 * Shows caller information, call type, and accept/reject buttons.
 *
 * Rendered at app root level (via CallProvider) so it appears above all other UI.
 */

import React, { useEffect, useRef } from 'react';
import { Phone, PhoneOff, Video } from 'lucide-react';
import { useCall } from '../../context/CallContext';

// Generate initials from a name string
const getInitials = (name = '') =>
  String(name)
    .trim()
    .split(/\s+/)
    .map((p) => p[0])
    .filter(Boolean)
    .slice(0, 2)
    .join('')
    .toUpperCase() || '?';

export default function IncomingCallModal() {
  const { callState, incomingCall, acceptCall, rejectCall } = useCall();
  const ringRef = useRef(null);

  // Play a subtle audio pulse via Web Audio API (no external file needed)
  useEffect(() => {
    if (callState !== 'ringing') return;

    let ctx;
    let intervalId;

    const playTone = () => {
      try {
        ctx = new (window.AudioContext || window.webkitAudioContext)();
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.type = 'sine';
        osc.frequency.value = 440;
        gain.gain.setValueAtTime(0, ctx.currentTime);
        gain.gain.linearRampToValueAtTime(0.15, ctx.currentTime + 0.05);
        gain.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.4);
        osc.start(ctx.currentTime);
        osc.stop(ctx.currentTime + 0.45);
      } catch {
        // AudioContext not available — silent fallback
      }
    };

    playTone();
    intervalId = setInterval(playTone, 1800);

    return () => {
      clearInterval(intervalId);
      try { ctx?.close(); } catch { /* ignore */ }
    };
  }, [callState]);

  if (callState !== 'ringing' || !incomingCall) return null;

  const { callerName, callType } = incomingCall;
  const isVideo = callType === 'video';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Incoming call"
      className="fixed inset-0 z-[9999] flex items-center justify-center bg-[#0a1628]/80 backdrop-blur-sm"
      style={{ animation: 'fadeIn 0.2s ease' }}
    >
      {/* Card */}
      <div className="relative w-full max-w-sm overflow-hidden rounded-[32px] bg-white shadow-[0_40px_100px_rgba(0,0,0,0.35)]">

        {/* Gradient top bar */}
        <div className={`h-1.5 w-full ${isVideo ? 'bg-gradient-to-r from-[#173b67] to-[#245c9d]' : 'bg-gradient-to-r from-emerald-500 to-teal-500'}`} />

        <div className="px-8 py-8 text-center">

          {/* Pulse ring + avatar */}
          <div className="relative mx-auto mb-6 flex h-24 w-24 items-center justify-center" ref={ringRef}>
            {/* Outer pulse rings */}
            <span className="absolute inset-0 rounded-full bg-emerald-100 opacity-70 animate-[ping_1.4s_cubic-bezier(0,0,0.2,1)_infinite]" />
            <span className="absolute inset-2 rounded-full bg-emerald-100 opacity-50 animate-[ping_1.4s_0.3s_cubic-bezier(0,0,0.2,1)_infinite]" />

            {/* Avatar */}
            <div className={`relative z-10 flex h-20 w-20 items-center justify-center rounded-full text-2xl font-black text-white shadow-lg ${isVideo ? 'bg-gradient-to-br from-[#173b67] to-[#245c9d]' : 'bg-gradient-to-br from-emerald-500 to-teal-500'}`}>
              {getInitials(callerName)}
            </div>
          </div>

          {/* Call type badge */}
          <div className={`mx-auto mb-3 inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-bold uppercase tracking-widest ${isVideo ? 'bg-[#edf5ff] text-[#245c9d]' : 'bg-emerald-50 text-emerald-700'}`}>
            {isVideo ? <Video className="h-3 w-3" /> : <Phone className="h-3 w-3" />}
            {isVideo ? 'Video Call' : 'Audio Call'}
          </div>

          {/* Caller name */}
          <h2 className="text-xl font-bold text-[#143a6a]">{callerName}</h2>
          <p className="mt-1 text-sm text-slate-400">Incoming call from deal workspace</p>

          {/* Action buttons */}
          <div className="mt-8 flex items-center justify-center gap-6">

            {/* Reject */}
            <button
              id="call-reject-btn"
              type="button"
              onClick={rejectCall}
              aria-label="Reject call"
              className="group flex flex-col items-center gap-2"
            >
              <span className="flex h-16 w-16 items-center justify-center rounded-full bg-rose-50 border-2 border-rose-200 text-rose-600 shadow-sm transition
                hover:bg-rose-500 hover:text-white hover:border-rose-500 hover:shadow-lg active:scale-95">
                <PhoneOff className="h-6 w-6" />
              </span>
              <span className="text-xs font-semibold text-slate-500 group-hover:text-rose-600">Decline</span>
            </button>

            {/* Accept */}
            <button
              id="call-accept-btn"
              type="button"
              onClick={acceptCall}
              aria-label="Accept call"
              className="group flex flex-col items-center gap-2"
            >
              <span className={`flex h-16 w-16 items-center justify-center rounded-full border-2 shadow-sm transition active:scale-95
                ${isVideo
                  ? 'bg-[#edf5ff] border-[#c7d8eb] text-[#245c9d] hover:bg-[#245c9d] hover:text-white hover:border-[#245c9d] hover:shadow-lg'
                  : 'bg-emerald-50 border-emerald-200 text-emerald-600 hover:bg-emerald-500 hover:text-white hover:border-emerald-500 hover:shadow-lg'
                }`}>
                <Phone className="h-6 w-6" />
              </span>
              <span className={`text-xs font-semibold ${isVideo ? 'text-slate-500 group-hover:text-[#245c9d]' : 'text-slate-500 group-hover:text-emerald-600'}`}>
                Accept
              </span>
            </button>
          </div>
        </div>
      </div>

      <style>{`
        @keyframes fadeIn {
          from { opacity: 0; transform: scale(0.95); }
          to   { opacity: 1; transform: scale(1); }
        }
      `}</style>
    </div>
  );
}
