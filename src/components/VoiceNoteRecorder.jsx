import React, { useEffect, useRef, useState } from 'react';

const MAX_RECORDING_MS = 60_000;
const MAX_RECORDING_BYTES = 5 * 1024 * 1024;

export default function VoiceNoteRecorder({ onRecorded, onError }) {
  const recorderRef = useRef(null);
  const streamRef = useRef(null);
  const chunksRef = useRef([]);
  const startedAtRef = useRef(0);
  const timeoutRef = useRef(null);
  const [recording, setRecording] = useState(false);

  const stopRecording = () => {
    if (timeoutRef.current) clearTimeout(timeoutRef.current);
    timeoutRef.current = null;
    if (recorderRef.current?.state === 'recording') recorderRef.current.stop();
  };

  useEffect(
    () => () => {
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
      if (recorderRef.current?.state === 'recording') recorderRef.current.stop();
      streamRef.current?.getTracks().forEach((track) => track.stop());
    },
    []
  );

  const startRecording = async () => {
    if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {
      onError?.('Voice notes are not supported by this browser.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      chunksRef.current = [];
      startedAtRef.current = Date.now();
      const mimeType = ['audio/webm;codecs=opus', 'audio/ogg;codecs=opus', 'audio/mp4']
        .find((type) => MediaRecorder.isTypeSupported(type));
      const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
      recorderRef.current = recorder;
      recorder.ondataavailable = (event) => {
        if (event.data.size) chunksRef.current.push(event.data);
      };
      recorder.onerror = () => onError?.('The voice note could not be recorded.');
      recorder.onstop = () => {
        const durationMs = Math.min(Date.now() - startedAtRef.current, MAX_RECORDING_MS);
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        streamRef.current?.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
        setRecording(false);
        if (!blob.size) return;
        if (blob.size > MAX_RECORDING_BYTES) {
          onError?.('Voice notes must be 5 MB or smaller. Please record a shorter note.');
          return;
        }
        const reader = new FileReader();
        reader.onload = () => {
          if (typeof reader.result === 'string') {
            onRecorded?.({
              name: `voice-note.${blob.type.includes('ogg') ? 'ogg' : blob.type.includes('mp4') ? 'm4a' : 'webm'}`,
              mimeType: blob.type || 'audio/webm',
              dataUrl: reader.result,
              size: blob.size,
              durationMs
            });
          } else {
            onError?.('The recorded voice note could not be prepared.');
          }
        };
        reader.onerror = () => onError?.('The recorded voice note could not be read.');
        reader.readAsDataURL(blob);
      };
      recorder.start();
      setRecording(true);
      timeoutRef.current = setTimeout(stopRecording, MAX_RECORDING_MS);
    } catch (error) {
      streamRef.current?.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
      onError?.(
        error?.name === 'NotAllowedError'
          ? 'Allow microphone access to record a voice note.'
          : 'Could not start voice recording. Check your microphone and try again.'
      );
    }
  };

  return (
    <button
      type="button"
      onClick={recording ? stopRecording : startRecording}
      aria-label={recording ? 'Stop voice note recording' : 'Record voice note'}
      title={recording ? 'Stop recording (maximum 60 seconds)' : 'Record a voice note'}
      className={`w-9 h-9 rounded-full flex items-center justify-center ${
        recording
          ? 'bg-rose-100 text-rose-700 animate-pulse'
          : 'bg-[#edf5e6] text-[#254a1c]'
      }`}
    >
      {recording ? '■' : '🎙️'}
    </button>
  );
}
