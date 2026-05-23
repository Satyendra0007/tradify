/**
 * CallButton.jsx
 *
 * Compact audio + video call trigger buttons for the deal chat header.
 * Disabled when a call is already active or in any non-idle state.
 *
 * Props:
 *   calleeId   {string}  - The user ID of the person to call
 *   dealId     {string}  - The deal ID (enforces access control on server)
 *   calleeName {string}  - Display name shown in tooltips
 */

import React from 'react';
import { Phone, Video } from 'lucide-react';
import { useCall } from '../../context/CallContext';

export default function CallButton({ calleeId, dealId, calleeName = 'Participant' }) {
  const { callState, initiateCall } = useCall();
  const isIdle = callState === 'idle';

  const handleAudio = () => {
    if (!isIdle || !calleeId || !dealId) return;
    initiateCall(calleeId, dealId, 'audio');
  };

  const handleVideo = () => {
    if (!isIdle || !calleeId || !dealId) return;
    initiateCall(calleeId, dealId, 'video');
  };

  return (
    <div className="flex items-center gap-1.5" role="group" aria-label={`Call ${calleeName}`}>
      {/* Audio call */}
      <button
        type="button"
        id="call-btn-audio"
        onClick={handleAudio}
        disabled={!isIdle}
        title={isIdle ? `Audio call with ${calleeName}` : 'Call in progress'}
        aria-label={`Start audio call with ${calleeName}`}
        className="group relative flex h-9 w-9 items-center justify-center rounded-2xl border border-slate-200 bg-white text-slate-500 shadow-sm transition
          hover:border-emerald-200 hover:bg-emerald-50 hover:text-emerald-600 hover:shadow-md
          active:scale-95
          disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:border-slate-200 disabled:hover:bg-white disabled:hover:text-slate-500 disabled:hover:shadow-sm"
      >
        <Phone className="h-4 w-4 transition-transform group-hover:scale-110" />

        {/* Tooltip */}
        <span className="pointer-events-none absolute -bottom-9 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-xl border border-slate-100 bg-white px-2.5 py-1 text-[10px] font-semibold text-slate-600 opacity-0 shadow-md transition-opacity group-hover:opacity-100 group-disabled:opacity-0">
          Audio call
        </span>
      </button>

      {/* Video call */}
      <button
        type="button"
        id="call-btn-video"
        onClick={handleVideo}
        disabled={!isIdle}
        title={isIdle ? `Video call with ${calleeName}` : 'Call in progress'}
        aria-label={`Start video call with ${calleeName}`}
        className="group relative flex h-9 w-9 items-center justify-center rounded-2xl border border-slate-200 bg-white text-slate-500 shadow-sm transition
          hover:border-[#c7d8eb] hover:bg-[#edf5ff] hover:text-[#245c9d] hover:shadow-md
          active:scale-95
          disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:border-slate-200 disabled:hover:bg-white disabled:hover:text-slate-500 disabled:hover:shadow-sm"
      >
        <Video className="h-4 w-4 transition-transform group-hover:scale-110" />

        {/* Tooltip */}
        <span className="pointer-events-none absolute -bottom-9 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-xl border border-slate-100 bg-white px-2.5 py-1 text-[10px] font-semibold text-slate-600 opacity-0 shadow-md transition-opacity group-hover:opacity-100 group-disabled:opacity-0">
          Video call
        </span>
      </button>
    </div>
  );
}
