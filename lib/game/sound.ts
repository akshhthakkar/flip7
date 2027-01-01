'use client';

let audioCtx: AudioContext | null = null;

function getCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const AudioContextClass =
      window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioContextClass) return null;
    audioCtx = new AudioContextClass();
  }
  if (audioCtx.state === 'suspended') {
    void audioCtx.resume();
  }
  return audioCtx;
}

function playTone(
  freq: number,
  duration: number,
  type: OscillatorType = 'sine',
  gainPeak = 0.08,
  delay = 0
) {
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + duration + 0.02);
}

function vibrate(pattern: number | number[]) {
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    try {
      navigator.vibrate(pattern);
    } catch {
      // ignore unsupported devices
    }
  }
}

export type SoundEffect =
  | 'draw'
  | 'flip'
  | 'click'
  | 'bust'
  | 'shield'
  | 'bank'
  | 'roundEnd'
  | 'win'
  | 'power';

export function playSound(effect: SoundEffect, muted: boolean) {
  if (muted) return;
  try {
    switch (effect) {
      case 'click':
        playTone(520, 0.06, 'triangle', 0.05);
        break;
      case 'draw':
        playTone(280, 0.07, 'triangle', 0.06);
        playTone(420, 0.08, 'sine', 0.04, 0.03);
        vibrate(15);
        break;
      case 'flip':
        playTone(390, 0.09, 'sine', 0.06);
        break;
      case 'bank':
        playTone(523.25, 0.14, 'triangle', 0.08, 0);
        playTone(659.25, 0.16, 'triangle', 0.08, 0.07);
        playTone(783.99, 0.24, 'sine', 0.09, 0.14);
        vibrate([20, 40, 20]);
        break;
      case 'shield':
        playTone(440, 0.12, 'sine', 0.08, 0);
        playTone(660, 0.22, 'triangle', 0.08, 0.06);
        vibrate([30, 30, 30]);
        break;
      case 'power':
        playTone(349.23, 0.1, 'sawtooth', 0.04, 0);
        playTone(523.25, 0.18, 'triangle', 0.07, 0.06);
        vibrate(35);
        break;
      case 'bust':
        playTone(240, 0.16, 'sawtooth', 0.07, 0);
        playTone(175, 0.26, 'sawtooth', 0.07, 0.1);
        vibrate([60, 40, 80]);
        break;
      case 'roundEnd':
        playTone(440, 0.14, 'triangle', 0.07, 0);
        playTone(554.37, 0.16, 'triangle', 0.07, 0.09);
        playTone(659.25, 0.26, 'sine', 0.08, 0.18);
        break;
      case 'win':
        playTone(523.25, 0.16, 'triangle', 0.09, 0);
        playTone(659.25, 0.16, 'triangle', 0.09, 0.1);
        playTone(783.99, 0.18, 'triangle', 0.09, 0.2);
        playTone(1046.5, 0.42, 'sine', 0.11, 0.3);
        vibrate([40, 30, 40, 30, 100]);
        break;
    }
  } catch {
    // ignore Web Audio autoplay blocks gracefully
  }
}
