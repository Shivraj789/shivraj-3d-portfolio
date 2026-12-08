/**
 * Anime OST Web Audio Synthesizer & Visualizer Engine
 * Produces 3 multi-layered Japanese anime-inspired background tracks
 * using the "Odo Shinko" (Royal Road) anime chord progressions,
 * lush detuned pads, sparkling arpeggios, basslines, and crisp drums.
 * Zero external MP3 dependencies -> zero 404/abort errors.
 * Also supports loading a custom local audio file through the same FFT analyser.
 */

const TRACKS = [
  {
    id: 'kessoku',
    code: 'OST-01',
    title: 'KESSOKU NIGHTS',
    subtitle: 'Bocchi Lo-Fi Anime Synth',
    bpm: 126,
    chords: [
      [174.61, 220.0, 261.63, 329.63], // Fmaj7
      [196.0, 246.94, 293.66, 329.63], // G6
      [164.81, 196.0, 246.94, 293.66], // Em7
      [220.0, 261.63, 329.63, 392.0],  // Am7
    ],
    bass: [87.31, 98.0, 82.41, 110.0],
    arpPattern: [0, 2, 3, 1, 2, 3, 1, 2, 0, 3, 2, 1, 3, 2, 1, 0],
    leadScale: [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5],
    wave: 'triangle',
    cutoff: 2100,
  },
  {
    id: 'miku',
    code: 'OST-02',
    title: 'HOLOGRAM MIKU',
    subtitle: 'Vocaloid Cyber Future Bass',
    bpm: 136,
    chords: [
      [146.83, 185.0, 220.0, 277.18],  // Dmaj7
      [164.81, 207.65, 246.94, 277.18],// E6
      [138.59, 164.81, 207.65, 246.94],// C#m7
      [185.0, 220.0, 277.18, 329.63],  // F#m7
    ],
    bass: [73.42, 82.41, 69.3, 92.5],
    arpPattern: [0, 1, 2, 3, 2, 3, 1, 2, 0, 2, 3, 1, 3, 2, 0, 3],
    leadScale: [554.37, 659.25, 739.99, 880.0, 987.77, 1108.73],
    wave: 'sawtooth',
    cutoff: 2700,
  },
  {
    id: 'shibuya',
    code: 'OST-03',
    title: 'CYBER SHIBUYA',
    subtitle: 'Nocturnal Edgerunners Synthwave',
    bpm: 114,
    chords: [
      [130.81, 155.56, 196.0, 233.08, 293.66], // Cm9
      [103.83, 130.81, 155.56, 196.0],         // Abmaj7
      [87.31, 130.81, 155.56, 207.65],         // Fm7
      [98.0, 130.81, 146.83, 174.61],          // G7sus4
    ],
    bass: [65.41, 51.91, 43.65, 49.0],
    arpPattern: [0, 1, 2, 0, 3, 2, 1, 2, 0, 2, 3, 1, 2, 3, 1, 0],
    leadScale: [392.0, 466.16, 523.25, 587.33, 622.25, 783.99],
    wave: 'sawtooth',
    cutoff: 1650,
  },
];

export class AnimeAudioEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.musicGain = null;
    this.sfxGain = null;
    this.analyser = null;
    this.delayNode = null;
    this.freqData = null;

    this.isPlaying = false;
    this.sfxEnabled = true;
    this.volume = 0.55;
    this.trackIndex = 0;
    this.step = 0;
    this.schedulerId = null;
    this.nextNoteTime = 0;

    // Optional custom user audio element
    this.customAudio = null;
    this.customSource = null;
    this.customTrackName = null;
    this.usingCustom = false;

    this.onStateChange = null;
  }

  _ensureContext() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') {
        this.ctx.resume();
      }
      return;
    }

    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    this.ctx = new AudioCtx();

    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = 0.9;

    this.musicGain = this.ctx.createGain();
    this.musicGain.gain.value = this.volume;

    this.sfxGain = this.ctx.createGain();
    this.sfxGain.gain.value = 0.28;

    this.analyser = this.ctx.createAnalyser();
    this.analyser.fftSize = 64;
    this.analyser.smoothingTimeConstant = 0.82;
    this.freqData = new Uint8Array(this.analyser.frequencyBinCount);

    // Stereo-feel anime echo bus
    this.delayNode = this.ctx.createDelay(1.0);
    this.delayNode.delayTime.value = 0.28;
    const delayFeedback = this.ctx.createGain();
    delayFeedback.gain.value = 0.34;
    const delayFilter = this.ctx.createBiquadFilter();
    delayFilter.type = 'lowpass';
    delayFilter.frequency.value = 2400;

    this.delayNode.connect(delayFilter);
    delayFilter.connect(delayFeedback);
    delayFeedback.connect(this.delayNode);
    delayFilter.connect(this.musicGain);

    this.musicGain.connect(this.analyser);
    this.analyser.connect(this.masterGain);
    this.sfxGain.connect(this.masterGain);
    this.masterGain.connect(this.ctx.destination);
  }

  getTracks() {
    return TRACKS;
  }

  getCurrentTrack() {
    if (this.usingCustom && this.customTrackName) {
      return {
        code: 'CUSTOM',
        title: this.customTrackName,
        subtitle: 'User Imported Audio',
        bpm: 'LIVE',
      };
    }
    return TRACKS[this.trackIndex];
  }

  togglePlay() {
    if (this.isPlaying) {
      this.pause();
    } else {
      this.play();
    }
    return this.isPlaying;
  }

  play() {
    this._ensureContext();
    if (this.isPlaying) return;

    this.isPlaying = true;
    if (this.usingCustom && this.customAudio) {
      this.customAudio.play().catch(() => {});
    } else {
      this.nextNoteTime = this.ctx.currentTime + 0.05;
      this.schedulerId = setInterval(() => this._schedule(), 25);
    }
    this._emit();
  }

  pause() {
    this.isPlaying = false;
    if (this.schedulerId) {
      clearInterval(this.schedulerId);
      this.schedulerId = null;
    }
    if (this.customAudio && !this.customAudio.paused) {
      this.customAudio.pause();
    }
    this._emit();
  }

  nextTrack() {
    this.usingCustom = false;
    if (this.customAudio) this.customAudio.pause();
    this.trackIndex = (this.trackIndex + 1) % TRACKS.length;
    this.step = 0;
    if (this.isPlaying) {
      this.pause();
      this.play();
    } else {
      this._emit();
    }
  }

  selectTrack(index) {
    this.usingCustom = false;
    if (this.customAudio) this.customAudio.pause();
    this.trackIndex = ((index % TRACKS.length) + TRACKS.length) % TRACKS.length;
    this.step = 0;
    if (!this.isPlaying) {
      this.play();
    } else {
      this.pause();
      this.play();
    }
  }

  loadCustomFile(file) {
    if (!file) return;
    this._ensureContext();
    this.pause();

    const url = URL.createObjectURL(file);
    if (!this.customAudio) {
      this.customAudio = new Audio();
      this.customAudio.loop = true;
      this.customSource = this.ctx.createMediaElementSource(this.customAudio);
      this.customSource.connect(this.musicGain);
    }
    this.customAudio.src = url;
    this.customTrackName = file.name.replace(/\.[^/.]+$/, '').toUpperCase().slice(0, 22);
    this.usingCustom = true;
    this.play();
  }

  setVolume(val) {
    this.volume = Math.max(0, Math.min(1, Number(val)));
    if (this.musicGain && this.ctx) {
      this.musicGain.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.03);
    }
    this._emit();
  }

  toggleSfx() {
    this.sfxEnabled = !this.sfxEnabled;
    if (this.sfxEnabled) this.playSfx('click');
    this._emit();
    return this.sfxEnabled;
  }

  playSfx(type = 'hover') {
    if (!this.sfxEnabled) return;
    this._ensureContext();
    if (!this.ctx || this.ctx.state !== 'running') return;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    if (type === 'hover') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(980, now);
      osc.frequency.exponentialRampToValueAtTime(1320, now + 0.045);
      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 0.06);
    } else if (type === 'click') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(620, now);
      osc.frequency.exponentialRampToValueAtTime(1240, now + 0.07);
      gain.gain.setValueAtTime(0.18, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 0.095);
    } else if (type === 'warp') {
      osc.type = 'sawtooth';
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(400, now);
      filter.frequency.exponentialRampToValueAtTime(3200, now + 0.22);
      osc.frequency.setValueAtTime(220, now);
      osc.frequency.exponentialRampToValueAtTime(880, now + 0.25);
      gain.gain.setValueAtTime(0.2, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 0.3);
    }
  }

  _schedule() {
    if (!this.ctx || !this.isPlaying || this.usingCustom) return;
    const track = TRACKS[this.trackIndex];
    const secondsPer16th = 60 / track.bpm / 4;

    while (this.nextNoteTime < this.ctx.currentTime + 0.12) {
      this._triggerStep(this.step, this.nextNoteTime, track, secondsPer16th);
      this.nextNoteTime += secondsPer16th;
      this.step = (this.step + 1) % 64;
    }
  }

  _triggerStep(step, time, track, stepDur) {
    const bar = Math.floor(step / 16);
    const beatStep = step % 16;
    const chord = track.chords[bar % track.chords.length];
    const bassNote = track.bass[bar % track.bass.length];

    // Warm anime pad chord on beat 0 of every bar
    if (beatStep === 0) {
      chord.forEach((freq) => {
        this._playPad(freq, time, stepDur * 15.5, track.cutoff);
      });
    }

    // Driving anime synth bass (sidechain bounce on 0, 3, 6, 8, 10, 14)
    if ([0, 3, 6, 8, 10, 14].includes(beatStep)) {
      const octaveBoost = beatStep === 14 ? 2 : 1;
      this._playBass(bassNote * octaveBoost, time, stepDur * 1.8);
    }

    // Sparkling anime arpeggio on every 16th/8th
    if (beatStep % 2 === 0) {
      const idx = track.arpPattern[beatStep] % chord.length;
      const arpFreq = chord[idx] * 2;
      this._playPluck(arpFreq, time, stepDur * 1.4, track.wave);
    }

    // Expressive anime lead melody phrases
    const leadMap = {
      0: 2, 3: 3, 6: 4, 8: 2, 11: 1, 14: 5,
      16: 3, 20: 4, 24: 5, 28: 4,
      32: 2, 35: 3, 38: 1, 42: 0,
      48: 1, 51: 2, 54: 4, 58: 3, 62: 5,
    };
    if (leadMap[step] !== undefined) {
      const note = track.leadScale[leadMap[step] % track.leadScale.length];
      this._playLead(note, time, stepDur * 2.6);
    }

    // Electronic / Lo-Fi anime drums
    if (beatStep === 0 || beatStep === 8 || (bar % 2 === 1 && beatStep === 10)) {
      this._playKick(time);
    }
    if (beatStep === 4 || beatStep === 12) {
      this._playSnare(time);
    }
    if (beatStep % 2 === 1 || beatStep % 4 === 2) {
      this._playHat(time, beatStep % 4 === 2 ? 0.045 : 0.025);
    }
  }

  _playPad(freq, time, dur, cutoff) {
    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc1.type = 'sawtooth';
    osc2.type = 'triangle';
    osc1.frequency.setValueAtTime(freq, time);
    osc2.frequency.setValueAtTime(freq * 1.004, time);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(cutoff * 0.45, time);
    filter.frequency.linearRampToValueAtTime(cutoff * 0.75, time + dur * 0.4);
    filter.frequency.linearRampToValueAtTime(cutoff * 0.35, time + dur);

    gain.gain.setValueAtTime(0.001, time);
    gain.gain.linearRampToValueAtTime(0.055, time + 0.16);
    gain.gain.setValueAtTime(0.05, time + dur * 0.72);
    gain.gain.exponentialRampToValueAtTime(0.001, time + dur);

    osc1.connect(filter);
    osc2.connect(filter);
    filter.connect(gain);
    gain.connect(this.musicGain);

    osc1.start(time);
    osc2.start(time);
    osc1.stop(time + dur + 0.05);
    osc2.stop(time + dur + 0.05);
  }

  _playBass(freq, time, dur) {
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(freq, time);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(620, time);
    filter.frequency.exponentialRampToValueAtTime(140, time + dur);

    gain.gain.setValueAtTime(0.18, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + dur);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.musicGain);
    osc.start(time);
    osc.stop(time + dur + 0.02);
  }

  _playPluck(freq, time, dur, wave) {
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc.type = wave;
    osc.frequency.setValueAtTime(freq, time);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(3400, time);
    filter.frequency.exponentialRampToValueAtTime(550, time + dur);

    gain.gain.setValueAtTime(0.065, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + dur);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.musicGain);
    gain.connect(this.delayNode);
    osc.start(time);
    osc.stop(time + dur + 0.03);
  }

  _playLead(freq, time, dur) {
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq * 0.985, time);
    osc.frequency.exponentialRampToValueAtTime(freq, time + 0.03);

    gain.gain.setValueAtTime(0.001, time);
    gain.gain.linearRampToValueAtTime(0.095, time + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.001, time + dur);

    osc.connect(gain);
    gain.connect(this.musicGain);
    gain.connect(this.delayNode);
    osc.start(time);
    osc.stop(time + dur + 0.04);
  }

  _playKick(time) {
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.frequency.setValueAtTime(135, time);
    osc.frequency.exponentialRampToValueAtTime(42, time + 0.14);
    gain.gain.setValueAtTime(0.32, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.18);
    osc.connect(gain);
    gain.connect(this.musicGain);
    osc.start(time);
    osc.stop(time + 0.2);
  }

  _playSnare(time) {
    const bufferSize = Math.floor(this.ctx.sampleRate * 0.12);
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;

    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = 1100;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.11, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.12);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.musicGain);
    noise.start(time);
  }

  _playHat(time, amp) {
    const bufferSize = Math.floor(this.ctx.sampleRate * 0.04);
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;

    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = 6500;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(amp, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.04);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.musicGain);
    noise.start(time);
  }

  getMetrics() {
    if (!this.analyser || !this.isPlaying) {
      return { bass: 0, mid: 0, treble: 0, bins: [0, 0, 0, 0, 0, 0, 0, 0] };
    }
    this.analyser.getByteFrequencyData(this.freqData);
    const len = this.freqData.length;
    let bass = 0;
    let mid = 0;
    let treble = 0;
    for (let i = 0; i < len; i++) {
      const val = this.freqData[i] / 255;
      if (i < len * 0.25) bass += val;
      else if (i < len * 0.6) mid += val;
      else treble += val;
    }
    const bCount = Math.max(1, Math.floor(len * 0.25));
    const mCount = Math.max(1, Math.floor(len * 0.35));
    const tCount = Math.max(1, len - bCount - mCount);
    const bins = Array.from({ length: 10 }, (_, idx) => {
      const sample = this.freqData[Math.min(len - 1, idx * 2)] || 0;
      return sample / 255;
    });
    return {
      bass: bass / bCount,
      mid: mid / mCount,
      treble: treble / tCount,
      bins,
    };
  }

  _emit() {
    if (typeof this.onStateChange === 'function') {
      this.onStateChange({
        isPlaying: this.isPlaying,
        sfxEnabled: this.sfxEnabled,
        volume: this.volume,
        track: this.getCurrentTrack(),
        trackIndex: this.trackIndex,
        usingCustom: this.usingCustom,
      });
    }
  }
}
