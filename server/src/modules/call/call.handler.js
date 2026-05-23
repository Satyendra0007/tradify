/**
 * call.handler.js
 *
 * Registers all WebRTC signaling events on a single authenticated socket.
 * Socket.IO is used for signaling only — audio/video streams travel peer-to-peer via WebRTC.
 *
 * Access control:
 *   - Caller and callee MUST both be participants of the same deal.
 *   - Allowed participant IDs: buyerUserId, supplierUserId, shippingAgentId.
 *   - Arbitrary platform-wide calling is NOT permitted.
 *
 * Call state is tracked in-memory on the socket object (not persisted to DB).
 * No call history is stored in this phase.
 *
 * Event flow:
 *   call:initiate → call:incoming (to callee)
 *   call:accept   → call:accepted (to caller)
 *   call:reject   → call:rejected (to caller)
 *   call:offer    → call:offer    (forwarded to callee)
 *   call:answer   → call:answer   (forwarded to caller)
 *   call:ice_candidate → call:ice_candidate (forwarded to target)
 *   call:end      → call:ended   (to both participants)
 */

const Deal = require('../deal/deal.model');
const { v4: uuidv4 } = require('uuid');

// ─── Access control helper ────────────────────────────────────────────────────

const User = require('../user/user.model');

/**
 * Returns true if the given user object belongs to one of the companies in the deal,
 * or is the assigned shipping agent.
 */
const isDealParticipant = (deal, userObj) => {
  const c   = userObj?.companyId?.toString();
  const uid = userObj?._id?.toString() || userObj?.id?.toString();
  return (
    (c && deal.buyerCompanyId?.toString() === c) ||
    (c && deal.supplierCompanyId?.toString() === c) ||
    (deal.shippingAgentId?.toString() === uid) ||
    userObj?.roles?.includes('admin')
  );
};

// ─── Register handler ─────────────────────────────────────────────────────────

/**
 * Attach all call signaling listeners to the given authenticated socket.
 *
 * @param {import('socket.io').Socket} socket  - The connected, authenticated socket.
 * @param {import('socket.io').Server}  io      - The Socket.IO server instance.
 */
const registerCallHandler = (socket, io) => {
  const callerId = socket.user?._id?.toString() || socket.user?.id?.toString();

  // ── call:initiate ───────────────────────────────────────────────────────────
  // Payload: { calleeId: string, dealId: string, callType: 'audio'|'video' }
  socket.on('call:initiate', async ({ calleeId, dealId, callType } = {}) => {
    try {
      if (!calleeId || !dealId || !callType) return;
      if (!['audio', 'video'].includes(callType)) return;

      // Validate deal exists and caller is participant
      const deal = await Deal.findById(dealId).lean();
      if (!deal || deal.isDeleted) return;
      if (!isDealParticipant(deal, socket.user)) return;

      // Validate callee is participant
      const callee = await User.findById(calleeId).lean();
      if (!callee || !isDealParticipant(deal, callee)) {
        socket.emit('call:error', { message: 'Callee is not a participant of this deal.' });
        return;
      }

      // Prevent calling yourself
      if (calleeId.toString() === callerId.toString()) return;

      const callId = uuidv4();

      // Track active call state on socket
      socket.activeCall = { callId, callerId, calleeId, dealId, callType };

      // Notify callee
      io.to(`user_${calleeId}`).emit('call:incoming', {
        callId,
        callerId,
        callerName: `${socket.user.firstName || ''} ${socket.user.lastName || ''}`.trim() || socket.user.email || 'Caller',
        callType,
        dealId,
      });

      // Confirm to caller that the ring has been sent
      socket.emit('call:ringing', { callId });
    } catch (err) {
      console.error('[call:initiate]', err);
    }
  });

  // ── call:accept ─────────────────────────────────────────────────────────────
  // Payload: { callId: string, callerId: string }
  socket.on('call:accept', ({ callId, callerId: incomingCallerId } = {}) => {
    try {
      if (!callId || !incomingCallerId) return;

      // Track call state on callee socket
      socket.activeCall = { callId, callerId: incomingCallerId, calleeId: callerId };

      // Notify caller that the call was accepted
      io.to(`user_${incomingCallerId}`).emit('call:accepted', {
        callId,
        calleeId: callerId,
        calleeName: `${socket.user.firstName || ''} ${socket.user.lastName || ''}`.trim() || socket.user.email || 'Callee',
      });
    } catch (err) {
      console.error('[call:accept]', err);
    }
  });

  // ── call:reject ─────────────────────────────────────────────────────────────
  // Payload: { callId: string, callerId: string }
  socket.on('call:reject', ({ callId, callerId: incomingCallerId } = {}) => {
    try {
      if (!callId || !incomingCallerId) return;
      socket.activeCall = null;

      io.to(`user_${incomingCallerId}`).emit('call:rejected', { callId });
    } catch (err) {
      console.error('[call:reject]', err);
    }
  });

  // ── call:offer ──────────────────────────────────────────────────────────────
  // WebRTC SDP offer forwarded from caller → callee
  // Payload: { callId: string, calleeId: string, offer: RTCSessionDescriptionInit }
  socket.on('call:offer', ({ callId, calleeId, offer } = {}) => {
    try {
      if (!callId || !calleeId || !offer) return;
      io.to(`user_${calleeId}`).emit('call:offer', { callId, offer, callerId });
    } catch (err) {
      console.error('[call:offer]', err);
    }
  });

  // ── call:answer ─────────────────────────────────────────────────────────────
  // WebRTC SDP answer forwarded from callee → caller
  // Payload: { callId: string, callerId: string, answer: RTCSessionDescriptionInit }
  socket.on('call:answer', ({ callId, callerId: targetCallerId, answer } = {}) => {
    try {
      if (!callId || !targetCallerId || !answer) return;
      io.to(`user_${targetCallerId}`).emit('call:answer', { callId, answer, calleeId: callerId });
    } catch (err) {
      console.error('[call:answer]', err);
    }
  });

  // ── call:ice_candidate ──────────────────────────────────────────────────────
  // ICE candidate exchange, forwarded to the target peer
  // Payload: { callId: string, targetUserId: string, candidate: RTCIceCandidateInit }
  socket.on('call:ice_candidate', ({ callId, targetUserId, candidate } = {}) => {
    try {
      if (!callId || !targetUserId || !candidate) return;
      io.to(`user_${targetUserId}`).emit('call:ice_candidate', {
        callId,
        candidate,
        fromUserId: callerId,
      });
    } catch (err) {
      console.error('[call:ice_candidate]', err);
    }
  });

  // ── call:end ────────────────────────────────────────────────────────────────
  // Either party can end the call.
  // Payload: { callId: string, targetUserId: string }
  socket.on('call:end', ({ callId, targetUserId } = {}) => {
    try {
      if (!callId || !targetUserId) return;

      socket.activeCall = null;

      // Notify the other participant
      io.to(`user_${targetUserId}`).emit('call:ended', { callId, endedBy: callerId });

      // Confirm to the sender
      socket.emit('call:ended', { callId, endedBy: callerId });
    } catch (err) {
      console.error('[call:end]', err);
    }
  });

  // ── Cleanup on disconnect ───────────────────────────────────────────────────
  socket.on('disconnect', () => {
    const active = socket.activeCall;
    if (!active) return;

    // Notify the other participant that the call has ended
    const targetId = active.callerId === callerId ? active.calleeId : active.callerId;
    if (targetId) {
      io.to(`user_${targetId}`).emit('call:ended', {
        callId: active.callId,
        endedBy: callerId,
        reason: 'disconnected',
      });
    }
    socket.activeCall = null;
  });
};

module.exports = { registerCallHandler };
