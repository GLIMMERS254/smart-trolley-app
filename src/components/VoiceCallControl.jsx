import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Phone, PhoneOff, Mic, MicOff } from 'lucide-react';
import { supabase } from '../lib/supabaseClient.js';

function createCallId() {
  return globalThis.crypto?.randomUUID?.() || `call-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

export default function VoiceCallControl({
  threadId,
  selfId,
  peerId,
  peerName = 'Contact',
  selfName = '',
  listenOnly = false
}) {
  const [callState, setCallState] = useState('idle');
  const [muted, setMuted] = useState(false);
  const [status, setStatus] = useState('');
  const [incomingCall, setIncomingCall] = useState(null);
  const channelRef = useRef(null);
  const peerConnectionRef = useRef(null);
  const localStreamRef = useRef(null);
  const remoteAudioRef = useRef(null);
  const activeCallRef = useRef(null);
  const pendingInviteRef = useRef(null);
  const pendingCandidatesRef = useRef([]);

  const sendSignal = useCallback((signal) => {
    if (!channelRef.current) return;
    void channelRef.current.send({
      type: 'broadcast',
      event: 'voice_signal',
      payload: { ...signal, threadId }
    });
  }, [threadId]);

  const closeCall = useCallback((message = '') => {
    peerConnectionRef.current?.close();
    peerConnectionRef.current = null;
    localStreamRef.current?.getTracks().forEach((track) => track.stop());
    localStreamRef.current = null;
    if (remoteAudioRef.current) remoteAudioRef.current.srcObject = null;
    activeCallRef.current = null;
    pendingInviteRef.current = null;
    pendingCandidatesRef.current = [];
    setIncomingCall(null);
    setCallState('idle');
    setMuted(false);
    setStatus(message);
  }, []);

  const addPendingCandidates = useCallback(async () => {
    const connection = peerConnectionRef.current;
    if (!connection?.remoteDescription) return;
    const candidates = pendingCandidatesRef.current.splice(0);
    for (const candidate of candidates) {
      await connection.addIceCandidate(new RTCIceCandidate(candidate));
    }
  }, []);

  const createPeerConnection = useCallback((callId, recipientId) => {
    const connection = new RTCPeerConnection({
      iceServers: [
        { urls: 'stun:stun.l.google.com:19302' },
        { urls: 'stun:stun.cloudflare.com:3478' }
      ]
    });
    peerConnectionRef.current = connection;
    connection.onicecandidate = ({ candidate }) => {
      if (candidate) {
        sendSignal({
          type: 'ice',
          callId,
          fromId: selfId,
          toId: recipientId,
          candidate: candidate.toJSON()
        });
      }
    };
    connection.ontrack = ({ streams }) => {
      if (remoteAudioRef.current && streams[0]) {
        remoteAudioRef.current.srcObject = streams[0];
        void remoteAudioRef.current.play().catch(() => {
          setStatus('Tap the call controls to enable audio playback.');
        });
      }
    };
    connection.onconnectionstatechange = () => {
      if (connection.connectionState === 'connected') {
        setCallState('active');
        setStatus('Voice call connected');
      } else if (['failed', 'disconnected'].includes(connection.connectionState)) {
        setStatus('Connection interrupted. Check your network or try calling again.');
      }
    };
    return connection;
  }, [selfId, sendSignal]);

  const getMicrophoneStream = async () => {
    if (!navigator.mediaDevices?.getUserMedia) {
      throw new Error('Voice calling is not supported by this browser.');
    }
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    localStreamRef.current = stream;
    return stream;
  };

  const startCall = async () => {
    if (!supabase || !threadId || !selfId || !peerId) {
      setStatus('Sign in and connect to the internet to make a voice call.');
      return;
    }
    try {
      setStatus('Requesting microphone access…');
      const stream = await getMicrophoneStream();
      const callId = createCallId();
      activeCallRef.current = { callId, peerId };
      const connection = createPeerConnection(callId, peerId);
      stream.getTracks().forEach((track) => connection.addTrack(track, stream));
      const offer = await connection.createOffer();
      await connection.setLocalDescription(offer);
      setCallState('calling');
      setStatus(`Calling ${peerName}…`);
      sendSignal({
        type: 'invite',
        callId,
        fromId: selfId,
        toId: peerId,
        fromName: selfName || 'Smart Trolley contact',
        offer: connection.localDescription
      });
    } catch (error) {
      closeCall(error?.message || 'Could not start the voice call.');
    }
  };

  const acceptCall = async () => {
    const invite = pendingInviteRef.current;
    if (!invite) return;
    try {
      setStatus('Connecting microphone…');
      const stream = await getMicrophoneStream();
      const connection = createPeerConnection(invite.callId, invite.fromId);
      stream.getTracks().forEach((track) => connection.addTrack(track, stream));
      await connection.setRemoteDescription(new RTCSessionDescription(invite.offer));
      await addPendingCandidates();
      const answer = await connection.createAnswer();
      await connection.setLocalDescription(answer);
      activeCallRef.current = { callId: invite.callId, peerId: invite.fromId };
      pendingInviteRef.current = null;
      setIncomingCall(null);
      setCallState('connecting');
      sendSignal({
        type: 'answer',
        callId: invite.callId,
        fromId: selfId,
        toId: invite.fromId,
        answer: connection.localDescription
      });
    } catch (error) {
      sendSignal({
        type: 'decline',
        callId: invite.callId,
        fromId: selfId,
        toId: invite.fromId
      });
      closeCall(error?.message || 'Could not accept the call.');
    }
  };

  const endCall = () => {
    if (activeCallRef.current) {
      sendSignal({
        type: 'hangup',
        callId: activeCallRef.current.callId,
        fromId: selfId,
        toId: activeCallRef.current.peerId
      });
    } else if (pendingInviteRef.current) {
      sendSignal({
        type: 'decline',
        callId: pendingInviteRef.current.callId,
        fromId: selfId,
        toId: pendingInviteRef.current.fromId
      });
    }
    closeCall('Call ended');
  };

  useEffect(() => {
    if (!supabase || !threadId || !selfId) return undefined;
    const channel = supabase
      .channel(`st-voice-${threadId}`, { config: { broadcast: { self: false } } })
      .on('broadcast', { event: 'voice_signal' }, async ({ payload }) => {
        if (
          !payload ||
          payload.threadId !== threadId ||
          payload.toId !== selfId ||
          payload.fromId !== peerId
        ) return;

        if (payload.type === 'invite' && !activeCallRef.current && !pendingInviteRef.current) {
          pendingInviteRef.current = payload;
          setIncomingCall(payload);
          setCallState('incoming');
          setStatus(`Incoming voice call from ${payload.fromName || peerName}`);
          return;
        }
        const activeCall = activeCallRef.current;
        if (
          !activeCall ||
          payload.callId !== activeCall.callId ||
          payload.fromId !== activeCall.peerId
        ) return;

        if (payload.type === 'answer' && peerConnectionRef.current) {
          await peerConnectionRef.current.setRemoteDescription(
            new RTCSessionDescription(payload.answer)
          );
          await addPendingCandidates();
          setCallState('connecting');
          setStatus('Connecting voice call…');
        } else if (payload.type === 'ice' && peerConnectionRef.current) {
          if (peerConnectionRef.current.remoteDescription) {
            await peerConnectionRef.current.addIceCandidate(
              new RTCIceCandidate(payload.candidate)
            );
          } else {
            pendingCandidatesRef.current.push(payload.candidate);
          }
        } else if (payload.type === 'decline') {
          closeCall(`${peerName} declined the call.`);
        } else if (payload.type === 'hangup') {
          closeCall(`${peerName} ended the call.`);
        }
      })
      .subscribe((state) => {
        if (state === 'CHANNEL_ERROR' || state === 'TIMED_OUT') {
          setStatus('Voice calling could not connect to the signaling service.');
        }
      });
    channelRef.current = channel;
    return () => {
      void supabase.removeChannel(channel);
      channelRef.current = null;
      peerConnectionRef.current?.close();
      localStreamRef.current?.getTracks().forEach((track) => track.stop());
      peerConnectionRef.current = null;
      localStreamRef.current = null;
    };
  }, [threadId, selfId, peerId, peerName, addPendingCandidates, closeCall]);

  return (
    <div className="flex items-center gap-1">
      <audio ref={remoteAudioRef} autoPlay playsInline />
      {incomingCall && callState === 'incoming' ? (
        <>
          <span className="text-[10px] font-bold text-white animate-pulse">Incoming call</span>
          <button type="button" onClick={acceptCall} aria-label="Accept call" title="Accept call"
            className="p-2 rounded-full bg-white text-[#4d8c32]">
            <Phone className="w-4 h-4" />
          </button>
          <button type="button" onClick={endCall} aria-label="Decline call" title="Decline call"
            className="p-2 rounded-full bg-rose-600 text-white">
            <PhoneOff className="w-4 h-4" />
          </button>
        </>
      ) : callState !== 'idle' ? (
        <>
          <span className="text-[10px] font-bold text-white">{status}</span>
          <button
            type="button"
            onClick={() => {
              const nextMuted = !muted;
              localStreamRef.current?.getAudioTracks().forEach((track) => {
                track.enabled = !nextMuted;
              });
              setMuted(nextMuted);
            }}
            aria-label={muted ? 'Unmute microphone' : 'Mute microphone'}
            className="p-2 rounded-full bg-white/20 text-white"
          >
            {muted ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
          </button>
          <button type="button" onClick={endCall} aria-label="End call" title="End call"
            className="p-2 rounded-full bg-rose-600 text-white">
            <PhoneOff className="w-4 h-4" />
          </button>
        </>
      ) : (
        listenOnly ? null : (
          <button
            type="button"
            onClick={() => void startCall()}
            disabled={!peerId || !supabase}
            aria-label={`Voice call ${peerName}`}
            title={supabase ? `Voice call ${peerName}` : 'Voice call requires Supabase realtime'}
            className="px-3 py-1.5 rounded-full bg-white text-[#4d8c32] text-[10px] font-extrabold flex items-center gap-1 disabled:opacity-50"
          >
            <Phone className="w-3.5 h-3.5" />
            Voice call
          </button>
        )
      )}
      {status && callState === 'idle' && (
        <span
          className="text-[10px] font-semibold text-white"
          role="status"
          aria-live="polite"
        >
          {status}
        </span>
      )}
    </div>
  );
}
