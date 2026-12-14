
import React, { useCallback, useEffect, useRef, useState } from 'react';
import type { AssistantConfig } from '../types/assistant.ts';

interface TranscriptEntry {
  id: string;
  speaker: 'You' | 'Assistant';
  text: string;
}

type VoiceStatusState =
  | 'disconnected'
  | 'connecting'
  | 'listening'
  | 'speaking'
  | 'muted'
  | 'error';

interface VoiceWorkspaceProps {
  config: AssistantConfig;
  isActiveView: boolean;
}

function float32ToPcm16Base64(float32: Float32Array): string {
  const buffer = new ArrayBuffer(float32.length * 2);
  const view = new DataView(buffer);

  for (let i = 0; i < float32.length; i++) {
    const s = Math.max(-1, Math.min(1, float32[i]));
    view.setInt16(i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true);
  }

  const bytes = new Uint8Array(buffer);
  let binary = '';
  const chunkSize = 0x8000;

  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }

  return btoa(binary);
}

function pcm16Base64ToFloat32(base64: string): Float32Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);

  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }

  const view = new DataView(bytes.buffer);
  const sampleCount = Math.floor(bytes.length / 2);
  const float32 = new Float32Array(sampleCount);

  for (let i = 0; i < sampleCount; i++) {
    float32[i] = view.getInt16(i * 2, true) / 32768;
  }

  return float32;
}

export const VoiceWorkspace: React.FC<VoiceWorkspaceProps> = ({
  config,
  isActiveView,
}) => {
  const [voiceActive, setVoiceActive] = useState(false);
  const [voiceMuted, setVoiceMuted] = useState(false);
  const [statusState, setStatusState] =
    useState<VoiceStatusState>('disconnected');
  const [statusLabel, setStatusLabel] = useState(
    'Ready — Browser microphone & speakers'
  );
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [transcripts, setTranscripts] = useState<TranscriptEntry[]>([]);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const transcriptContainerRef = useRef<HTMLDivElement | null>(null);

  const wsRef = useRef<WebSocket | null>(null);
  const inputAudioCtxRef = useRef<AudioContext | null>(null);
  const outputAudioCtxRef = useRef<AudioContext | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const sourceNodeRef = useRef<MediaStreamAudioSourceNode | null>(null);

  const nextStartTimeRef = useRef<number>(0);
  const activeSourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());

  const voiceActiveRef = useRef(false);
  const voiceMutedRef = useRef(false);
  const isSpeakingRef = useRef(false);
  const micLevelRef = useRef(0);
  const waveformTimerRef = useRef<number | null>(null);

  const resolvedWsUrl =
    config.backendMode === 'custom' && config.wsUrl
      ? config.wsUrl
      : `${window.location.protocol === 'https:' ? 'wss:' : 'ws:'}//${window.location.host}/ws`;

  const drawWaveform = useCallback(
    (active: boolean, speaking: boolean, level: number) => {
      const canvas = canvasRef.current;
      if (!canvas) return;

      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const w = canvas.width;
      const h = canvas.height;

      ctx.clearRect(0, 0, w, h);

      const bars = 36;
      const gap = w / bars;
      const now = Date.now() / 180;

      for (let i = 0; i < bars; i++) {
        let amp = 0.08;

        if (active) {
          if (speaking) {
            amp = 0.25 + 0.55 * Math.abs(Math.sin(now + i * 0.45));
          } else {
            const wave = Math.abs(Math.sin(now * 0.7 + i * 0.35));
            amp = Math.min(0.95, 0.12 + level * 2.2 * wave);
          }
        }

        const bh = Math.max(4, amp * (h - 12));
        const x = i * gap + gap * 0.25;
        const y = (h - bh) / 2;

        ctx.fillStyle = active
          ? speaking
            ? '#1D4ED8'
            : '#00288E'
          : '#C4C5D5';

        ctx.fillRect(x, y, Math.max(3, gap * 0.5), bh);
      }
    },
    []
  );

  useEffect(() => {
    drawWaveform(false, false, 0);
  }, [drawWaveform]);

  useEffect(() => {
    if (transcriptContainerRef.current) {
      transcriptContainerRef.current.scrollTop =
        transcriptContainerRef.current.scrollHeight;
    }
  }, [transcripts]);

  const stopOutputPlayback = useCallback(() => {
    activeSourcesRef.current.forEach((src) => {
      try {
        src.stop();
      } catch {
        // Already stopped.
      }
    });

    activeSourcesRef.current.clear();

    if (outputAudioCtxRef.current) {
      nextStartTimeRef.current = outputAudioCtxRef.current.currentTime;
    } else {
      nextStartTimeRef.current = 0;
    }

    isSpeakingRef.current = false;
  }, []);

  const appendOrUpdateTranscript = useCallback(
    (speaker: 'You' | 'Assistant', delta: string) => {
      const clean = delta.trim();
      if (!clean) return;

      setTranscripts((prev) => {
        const last = prev[prev.length - 1];

        if (last && last.speaker === speaker) {
          const needsSpace =
            !last.text.endsWith(' ') && !delta.startsWith(' ');

          const updated = {
            ...last,
            text: `${last.text}${needsSpace ? ' ' : ''}${clean}`,
          };

          return [...prev.slice(0, -1), updated];
        }

        return [
          ...prev,
          {
            id: `tr-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            speaker,
            text: clean,
          },
        ];
      });
    },
    []
  );

  const endVoiceSession = useCallback(() => {
    voiceActiveRef.current = false;
    voiceMutedRef.current = false;
    isSpeakingRef.current = false;
    micLevelRef.current = 0;

    setVoiceActive(false);
    setVoiceMuted(false);

    if (waveformTimerRef.current !== null) {
      window.clearInterval(waveformTimerRef.current);
      waveformTimerRef.current = null;
    }

    if (wsRef.current) {
      try {
        wsRef.current.close();
      } catch {
        // Ignore.
      }

      wsRef.current = null;
    }

    if (processorRef.current) {
      try {
        processorRef.current.disconnect();
      } catch {
        // Ignore.
      }

      processorRef.current = null;
    }

    if (sourceNodeRef.current) {
      try {
        sourceNodeRef.current.disconnect();
      } catch {
        // Ignore.
      }

      sourceNodeRef.current = null;
    }

    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }

    stopOutputPlayback();

    if (inputAudioCtxRef.current) {
      inputAudioCtxRef.current.close().catch(() => {});
      inputAudioCtxRef.current = null;
    }

    if (outputAudioCtxRef.current) {
      outputAudioCtxRef.current.close().catch(() => {});
      outputAudioCtxRef.current = null;
    }

    drawWaveform(false, false, 0);

    setStatusState('disconnected');
    setStatusLabel('Disconnected — Ready to start');
  }, [drawWaveform, stopOutputPlayback]);

  useEffect(() => {
    if (!isActiveView && voiceActiveRef.current) {
      endVoiceSession();
    }
  }, [isActiveView, endVoiceSession]);

  useEffect(() => {
    return () => {
      endVoiceSession();
    };
  }, [endVoiceSession]);

  const playPcmChunk = useCallback((base64Audio: string) => {
    const outCtx = outputAudioCtxRef.current;
    if (!outCtx) return;

    if (outCtx.state === 'suspended') {
      outCtx.resume().catch(() => {});
    }

    try {
      const samples = pcm16Base64ToFloat32(base64Audio);
      if (samples.length === 0) return;

      const buffer = outCtx.createBuffer(1, samples.length, 24000);
      buffer.copyToChannel(samples, 0);

      const source = outCtx.createBufferSource();
      source.buffer = buffer;
      source.connect(outCtx.destination);

      const startTime = Math.max(
        outCtx.currentTime,
        nextStartTimeRef.current
      );

      source.start(startTime);
      nextStartTimeRef.current = startTime + buffer.duration;

      activeSourcesRef.current.add(source);

      source.onended = () => {
        activeSourcesRef.current.delete(source);

        if (
          activeSourcesRef.current.size === 0 &&
          voiceActiveRef.current
        ) {
          isSpeakingRef.current = false;

          setStatusState(
            voiceMutedRef.current ? 'muted' : 'listening'
          );

          setStatusLabel(
            voiceMutedRef.current
              ? 'Microphone muted'
              : 'Listening via browser microphone...'
          );
        }
      };
    } catch (error) {
      console.error('Audio playback error:', error);
      setErrorMessage('Unable to play the assistant audio response.');
    }
  }, []);

  const startVoiceSession = useCallback(async () => {
    if (voiceActiveRef.current) return;

    setErrorMessage(null);
    setVoiceActive(true);
    setVoiceMuted(false);

    voiceActiveRef.current = true;
    voiceMutedRef.current = false;

    setStatusState('connecting');
    setStatusLabel('Connecting to Gemini Live...');

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          channelCount: 1,
          sampleRate: 16000,
          echoCancellation: true,
          noiseSuppression: true,
        },
      });

      if (!voiceActiveRef.current) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }

      streamRef.current = stream;

      const inputCtx = new AudioContext({ sampleRate: 16000 });
      const outputCtx = new AudioContext({ sampleRate: 24000 });

      inputAudioCtxRef.current = inputCtx;
      outputAudioCtxRef.current = outputCtx;

      await inputCtx.resume();
      await outputCtx.resume();

      nextStartTimeRef.current = outputCtx.currentTime;

      const wsTarget = `${resolvedWsUrl}${
        resolvedWsUrl.includes('?') ? '&' : '?'
      }authorized=${config.authorizedLedger ? 'true' : 'false'}`;

      const ws = new WebSocket(wsTarget);
      wsRef.current = ws;

      if (waveformTimerRef.current !== null) {
        window.clearInterval(waveformTimerRef.current);
      }

      waveformTimerRef.current = window.setInterval(() => {
        drawWaveform(
          voiceActiveRef.current && !voiceMutedRef.current,
          isSpeakingRef.current,
          micLevelRef.current
        );
      }, 90);

      ws.onopen = () => {
        if (!voiceActiveRef.current) return;

        setStatusState('listening');
        setStatusLabel('Listening via browser microphone...');

        const source = inputCtx.createMediaStreamSource(stream);
        const processor = inputCtx.createScriptProcessor(4096, 1, 1);

        sourceNodeRef.current = source;
        processorRef.current = processor;

        processor.onaudioprocess = (event) => {
          if (!voiceActiveRef.current || voiceMutedRef.current) {
            micLevelRef.current = 0;
            return;
          }

          const inputData = event.inputBuffer.getChannelData(0);

          let sumSq = 0;

          for (let i = 0; i < inputData.length; i++) {
            sumSq += inputData[i] * inputData[i];
          }

          micLevelRef.current = Math.sqrt(
            sumSq / inputData.length
          );

          if (ws.readyState === WebSocket.OPEN) {
            const base64 = float32ToPcm16Base64(inputData);
            ws.send(JSON.stringify({ audio: base64 }));
          }
        };

        source.connect(processor);
        processor.connect(inputCtx.destination);
      };

      // FIXED: Accepts both backend "data" and frontend "audio/text" fields.
      ws.onmessage = (evt) => {
        try {
          const msg = JSON.parse(evt.data) as {
            type?: string;
            audio?: string;
            text?: string;
            data?: string;
            message?: string;
            detail?: string;
          };

          if (msg.type === 'connected') {
            setStatusState('listening');
            setStatusLabel('Connected — Listening...');
          }

          else if (msg.type === 'audio') {
            const audioData = msg.audio || msg.data;

            if (audioData) {
              isSpeakingRef.current = true;
              setStatusState('speaking');
              setStatusLabel('AI speaking...');
              playPcmChunk(audioData);
            }
          }

          else if (msg.type === 'text') {
            const textData = msg.text || msg.data;

            if (textData) {
              appendOrUpdateTranscript('Assistant', textData);
            }
          }

          else if (
            msg.type === 'inputTranscript' &&
            msg.text
          ) {
            appendOrUpdateTranscript('You', msg.text);
          }

          else if (
            msg.type === 'outputTranscript' &&
            msg.text
          ) {
            appendOrUpdateTranscript('Assistant', msg.text);
          }

          else if (msg.type === 'interrupted') {
            stopOutputPlayback();
            setStatusState('listening');
            setStatusLabel('Interrupted — Listening...');
          }

          else if (msg.type === 'complete') {
            if (activeSourcesRef.current.size === 0) {
              isSpeakingRef.current = false;

              setStatusState(
                voiceMutedRef.current ? 'muted' : 'listening'
              );

              setStatusLabel(
                voiceMutedRef.current
                  ? 'Microphone muted'
                  : 'Listening...'
              );
            }
          }

          else if (msg.type === 'error') {
            setStatusState('error');
            setStatusLabel('Voice stream error');

            setErrorMessage(
              msg.message ||
                msg.detail ||
                'Unable to connect to Gemini Live voice stream.'
            );
          }

          else if (msg.type === 'disconnected') {
            if (voiceActiveRef.current) {
              endVoiceSession();
            }
          }
        } catch (error) {
          console.error(
            'Voice WebSocket message error:',
            error,
            evt.data
          );
        }
      };

      ws.onerror = (event) => {
        console.error('Voice WebSocket error:', event);

        setStatusState('error');
        setStatusLabel('Voice connection error');

        setErrorMessage(
          `Unable to connect to voice WebSocket at ${resolvedWsUrl}.`
        );
      };

      ws.onclose = (event) => {
        console.log(
          'Voice WebSocket closed:',
          event.code,
          event.reason
        );

        if (voiceActiveRef.current) {
          setErrorMessage(
            event.reason || 'Voice connection closed unexpectedly.'
          );

          endVoiceSession();
        }
      };
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Microphone access was denied or is unavailable in this browser.';

      endVoiceSession();

      setStatusState('error');
      setStatusLabel('Microphone unavailable');
      setErrorMessage(msg);
    }
  }, [
    appendOrUpdateTranscript,
    config.authorizedLedger,
    drawWaveform,
    endVoiceSession,
    playPcmChunk,
    resolvedWsUrl,
    stopOutputPlayback,
  ]);

  const handleToggleMute = () => {
    const nextMuted = !voiceMuted;

    setVoiceMuted(nextMuted);
    voiceMutedRef.current = nextMuted;

    setStatusState(
      nextMuted
        ? 'muted'
        : isSpeakingRef.current
          ? 'speaking'
          : 'listening'
    );

    setStatusLabel(
      nextMuted ? 'Microphone muted' : 'Listening...'
    );
  };

  const handleInterrupt = () => {
    stopOutputPlayback();
    setStatusState('listening');
    setStatusLabel('Interrupted — Listening...');
  };

  const dotColorClass =
    statusState === 'connecting' || statusState === 'muted'
      ? 'bg-warning'
      : statusState === 'listening'
        ? 'bg-success'
        : statusState === 'speaking'
          ? 'bg-info'
          : statusState === 'error'
            ? 'bg-light-error'
            : 'bg-light-outline';

  const showPulse =
    statusState === 'listening' || statusState === 'speaking';

  return (
    <section
      aria-label="Real-time voice assistant"
      className="max-w-3xl mx-auto flex flex-col items-center gap-gutter-xl py-gutter-lg"
    >
      <div className="w-full bg-light-surface-container-low border border-light-outline-variant rounded-lg p-gutter-xl flex flex-col items-center gap-gutter-lg text-center">
        <div className="inline-flex items-center gap-gutter-sm px-gutter-md py-gutter-xs rounded-full bg-light-surface-container-lowest border border-light-outline-variant">
          <span className={`w-2 h-2 rounded-full ${dotColorClass}`} />
          <span className="font-label text-label-md text-light-on-surface">
            {statusLabel}
          </span>
        </div>

        <div className="relative flex items-center justify-center my-gutter-md">
          {showPulse && (
            <div className="absolute w-32 h-32 rounded-full bg-info-container voice-pulse-ring" />
          )}

          <button
            type="button"
            onClick={() => {
              if (!voiceActive) {
                startVoiceSession();
              } else {
                handleToggleMute();
              }
            }}
            aria-label={
              voiceActive
                ? 'Toggle microphone mute'
                : 'Start voice conversation'
            }
            className="relative z-10 w-24 h-24 rounded-full bg-light-primary text-light-on-primary hover:bg-light-primary-container focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-light-primary flex items-center justify-center shadow-md transition-transform duration-state-change active:scale-95"
          >
            <span
              className="material-symbols-outlined text-[36px]"
              aria-hidden="true"
            >
              {voiceActive && voiceMuted ? 'mic_off' : 'mic'}
            </span>
          </button>
        </div>

        <div className="w-full max-w-md bg-light-surface-container-lowest border border-light-outline-variant rounded-md px-gutter-lg py-gutter-md flex flex-col gap-gutter-xs">
          <canvas
            ref={canvasRef}
            width={420}
            height={56}
            className="w-full h-14"
          />

          <div className="flex items-center justify-between gap-gutter-sm text-body-sm text-light-on-surface-variant">
            <span className="font-mono text-body-sm truncate">
              {resolvedWsUrl}
            </span>

            <span className="font-label text-label-sm shrink-0">
              PCM 16kHz · Gemini Live
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-gutter-md">
          <button
            type="button"
            onClick={() =>
              voiceActive ? endVoiceSession() : startVoiceSession()
            }
            className="inline-flex items-center gap-gutter-sm px-gutter-lg py-gutter-sm rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container transition-colors duration-state-change shadow-sm"
          >
            <span
              className="material-symbols-outlined text-[18px]"
              aria-hidden="true"
            >
              {voiceActive ? 'call_end' : 'graphic_eq'}
            </span>

            <span className="font-label text-label-lg whitespace-nowrap">
              {voiceActive ? 'End conversation' : 'Start conversation'}
            </span>
          </button>

          <button
            type="button"
            disabled={!voiceActive}
            onClick={handleToggleMute}
            className="inline-flex items-center gap-gutter-sm px-gutter-lg py-gutter-sm rounded bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface hover:bg-light-surface-container disabled:opacity-45 disabled:pointer-events-none transition-colors duration-state-change"
          >
            <span
              className="material-symbols-outlined text-[18px]"
              aria-hidden="true"
            >
              {voiceMuted ? 'mic' : 'mic_off'}
            </span>

            <span className="font-label text-label-lg whitespace-nowrap">
              {voiceMuted ? 'Unmute' : 'Mute'}
            </span>
          </button>

          {statusState === 'speaking' && (
            <button
              type="button"
              onClick={handleInterrupt}
              className="inline-flex items-center gap-gutter-sm px-gutter-lg py-gutter-sm rounded bg-warning-container text-on-warning-container hover:opacity-90 transition-colors duration-state-change"
            >
              <span
                className="material-symbols-outlined text-[18px]"
                aria-hidden="true"
              >
                front_hand
              </span>

              <span className="font-label text-label-lg whitespace-nowrap">
                Interrupt AI &amp; speak
              </span>
            </button>
          )}
        </div>

        {errorMessage && (
          <div className="w-full max-w-md bg-light-error-container text-light-on-error-container rounded p-gutter-md flex items-center justify-between gap-gutter-md text-left">
            <div className="flex items-center gap-gutter-sm">
              <span
                className="material-symbols-outlined text-[18px] shrink-0"
                aria-hidden="true"
              >
                error
              </span>

              <span className="font-body text-body-sm">
                {errorMessage}
              </span>
            </div>

            <button
              type="button"
              onClick={startVoiceSession}
              className="font-label text-label-md underline shrink-0"
            >
              Retry
            </button>
          </div>
        )}
      </div>

      <div className="w-full bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg flex flex-col gap-gutter-md">
        <div className="flex items-center justify-between border-b border-light-outline-variant pb-gutter-sm">
          <h3 className="font-title text-title-sm text-light-on-surface">
            Live transcription
          </h3>

          <span className="font-body text-body-sm text-light-on-surface-variant">
            Direct browser audio
          </span>
        </div>

        <div
          ref={transcriptContainerRef}
          className="flex flex-col gap-gutter-md min-h-[120px] max-h-64 overflow-y-auto subtle-scroll"
        >
          {transcripts.length === 0 ? (
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Start a voice conversation to speak directly with your business assistant.
            </p>
          ) : (
            transcripts.map((entry) => (
              <div
                key={entry.id}
                className={`flex flex-col gap-0.5 ${
                  entry.speaker === 'You'
                    ? 'items-end'
                    : 'items-start'
                }`}
              >
                <span className="font-label text-label-sm text-light-on-surface-variant">
                  {entry.speaker}
                </span>

                <p
                  className={`px-gutter-md py-gutter-sm rounded font-body text-body-sm ${
                    entry.speaker === 'You'
                      ? 'bg-light-primary text-light-on-primary'
                      : 'bg-light-surface-container-low text-light-on-surface border border-light-outline-variant'
                  }`}
                >
                  {entry.text}
                </p>
              </div>
            ))
          )}
        </div>
      </div>
    </section>
  );
};
