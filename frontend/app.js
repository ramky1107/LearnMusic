/* =============================================================
   LearnMusic Studio — app.js
   GarageBand-style browser music editor
   Uses Web Audio API — no external sound files needed
   ============================================================= */

'use strict';

// ==================== AUDIO CONTEXT ====================
let audioCtx = null;
function getAudioCtx() {
  if (!audioCtx || audioCtx.state === 'closed') {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  }
  if (audioCtx.state === 'suspended') audioCtx.resume();
  return audioCtx;
}

// ==================== NOTE FREQUENCIES ====================
const NOTE_FREQ = {
  'C3':130.81,'D3':146.83,'E3':164.81,'F3':174.61,'G3':196.00,'A3':220.00,'B3':246.94,
  'C4':261.63,'C#4':277.18,'D4':293.66,'D#4':311.13,'E4':329.63,
  'F4':349.23,'F#4':369.99,'G4':392.00,'G#4':415.30,'A4':440.00,'A#4':466.16,'B4':493.88,
  'C5':523.25,'C#5':554.37,'D5':587.33,'D#5':622.25,'E5':659.25,
  'F5':698.46,'F#5':739.99,'G5':783.99,'G#5':830.61,'A5':880.00,'B5':987.77,
  'C6':1046.50,
  // Drum mapping aliases
  'kick':'kick','snare':'snare','hihat':'hihat','tom':'tom','cymbal':'cymbal'
};

// ==================== HAPPY BIRTHDAY SEQUENCE ====================
// Format: { note, duration (beats), lyric }
const HAPPY_BIRTHDAY = [
  // "Happy Birthday to You"
  { note:'C4', dur:0.75, w:'Hap-' },
  { note:'C4', dur:0.25, w:'py' },
  { note:'D4', dur:1.0,  w:'Birth-' },
  { note:'C4', dur:1.0,  w:'day' },
  { note:'F4', dur:1.0,  w:'to' },
  { note:'E4', dur:2.0,  w:'You' },
  // "Happy Birthday to You"
  { note:'C4', dur:0.75, w:'Hap-' },
  { note:'C4', dur:0.25, w:'py' },
  { note:'D4', dur:1.0,  w:'Birth-' },
  { note:'C4', dur:1.0,  w:'day' },
  { note:'G4', dur:1.0,  w:'to' },
  { note:'F4', dur:2.0,  w:'You' },
  // "Happy Birthday dear ..."
  { note:'C4', dur:0.75, w:'Hap-' },
  { note:'C4', dur:0.25, w:'py' },
  { note:'C5', dur:1.0,  w:'Birth-' },
  { note:'A4', dur:1.0,  w:'day' },
  { note:'F4', dur:1.0,  w:'dear' },
  { note:'E4', dur:1.0,  w:'Friend' },
  { note:'D4', dur:2.0,  w:'...' },
  // "Happy Birthday to You"
  { note:'A#4',dur:0.75, w:'Hap-' },
  { note:'A#4',dur:0.25, w:'py' },
  { note:'A4', dur:1.0,  w:'Birth-' },
  { note:'F4', dur:1.0,  w:'day' },
  { note:'G4', dur:1.0,  w:'to' },
  { note:'F4', dur:3.0,  w:'You!' },
];

// ==================== STATE ====================
let currentInstrument = 'piano';
let currentSong = [...HAPPY_BIRTHDAY];
let bpm = 120;
let isPlaying = false;
let currentNoteIdx = 0;
let playbackTimers = [];
let synthAnimFrame = null;
let analyser = null;
let analyserData = null;

// ==================== PIANO LAYOUT ====================
const WHITE_NOTES = [
  { note:'C4', label:'C' }, { note:'D4', label:'D' }, { note:'E4', label:'E' },
  { note:'F4', label:'F' }, { note:'G4', label:'G' }, { note:'A4', label:'A' },
  { note:'B4', label:'B' },
  { note:'C5', label:'C' }, { note:'D5', label:'D' }, { note:'E5', label:'E' },
  { note:'F5', label:'F' }, { note:'G5', label:'G' }, { note:'A5', label:'A' },
  { note:'B5', label:'B' },
];
// Black keys: { note, afterWhite } — rendered after whiteKey index
const BLACK_NOTES = [
  { note:'C#4', afterWhite:0 }, { note:'D#4', afterWhite:1 },
  { note:'F#4', afterWhite:3 }, { note:'G#4', afterWhite:4 }, { note:'A#4', afterWhite:5 },
  { note:'C#5', afterWhite:7 }, { note:'D#5', afterWhite:8 },
  { note:'F#5', afterWhite:10 },{ note:'G#5', afterWhite:11 },{ note:'A#5', afterWhite:12 },
];

const GUITAR_STRINGS  = ['E2','A2','D3','G3','B3','E4'];
const BASS_STRINGS    = ['E1','A1','D2','G2'];

// ==================== BUILD PIANO ====================
function buildPiano() {
  const container = document.getElementById('piano-view');
  container.innerHTML = '';

  const whiteKeyWidth = 48;
  const gap = 2;

  WHITE_NOTES.forEach((wk, i) => {
    const keyEl = document.createElement('div');
    keyEl.className = 'piano-key white';
    keyEl.dataset.note = wk.note;
    keyEl.innerHTML = `<span class="key-label">${wk.label}</span>`;
    keyEl.style.position = 'relative';
    keyEl.addEventListener('click', () => triggerNote(wk.note));
    container.appendChild(keyEl);

    // Place black key after this white key where applicable
    const bk = BLACK_NOTES.find(b => b.afterWhite === i);
    if (bk) {
      const blackEl = document.createElement('div');
      blackEl.className = 'piano-key black';
      blackEl.dataset.note = bk.note;
      // Position black key relative to group
      blackEl.style.left = `${(i + 0.67) * (whiteKeyWidth + gap) - 15}px`;
      blackEl.style.position = 'absolute';
      blackEl.addEventListener('click', (e) => { e.stopPropagation(); triggerNote(bk.note); });
      container.appendChild(blackEl);
    }
  });

  // Make container position relative for black key absolute positioning
  container.style.position = 'relative';
}

// ==================== BUILD GUITAR ====================
function buildGuitar() {
  const fb = document.getElementById('guitar-fretboard');
  fb.innerHTML = '';
  GUITAR_STRINGS.forEach((s, i) => {
    const row = document.createElement('div');
    row.className = 'guitar-string-row';
    row.innerHTML = `<span class="guitar-string-label">${s}</span>`;
    const line = document.createElement('div');
    line.className = 'guitar-string-line';
    line.dataset.string = i;
    line.style.height = `${1.5 + i * 0.7}px`;
    line.addEventListener('click', () => {
      triggerNote(s);
      vibrateGuitarString(i);
    });
    row.appendChild(line);
    fb.appendChild(row);
  });
}

// ==================== BUILD BASS ====================
function buildBass() {
  const fb = document.getElementById('bass-fretboard');
  fb.innerHTML = '';
  BASS_STRINGS.forEach((s, i) => {
    const row = document.createElement('div');
    row.className = 'bass-string-row';
    row.innerHTML = `<span class="bass-string-label">${s}</span>`;
    const line = document.createElement('div');
    line.className = 'bass-string-line';
    line.dataset.string = i;
    line.style.height = `${6 - i}px`;
    line.addEventListener('click', () => {
      triggerNote(s);
      thumpBassString(i);
    });
    row.appendChild(line);
    fb.appendChild(row);
  });
}

// ==================== INSTRUMENT SYNTHESIZERS ====================
function playPianoNote(freq, duration) {
  const ctx = getAudioCtx();
  const osc  = ctx.createOscillator();
  const gain = ctx.createGain();
  const osc2 = ctx.createOscillator();
  const gain2= ctx.createGain();

  osc.type = 'triangle';
  osc.frequency.value = freq;
  osc2.type = 'sine';
  osc2.frequency.value = freq * 2;

  gain.gain.setValueAtTime(0.5, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + Math.max(duration * 0.9, 0.3));
  gain2.gain.setValueAtTime(0.15, ctx.currentTime);
  gain2.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + Math.max(duration * 0.5, 0.2));

  osc.connect(gain).connect(ctx.destination);
  osc2.connect(gain2).connect(ctx.destination);

  osc.start(); osc2.start();
  osc.stop(ctx.currentTime + duration + 0.1);
  osc2.stop(ctx.currentTime + duration + 0.1);
}

function playGuitarNote(freq, duration) {
  const ctx = getAudioCtx();
  // Karplus-Strong-ish: burst of noise + decay
  const bufferSize = ctx.sampleRate * 0.5;
  const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
  const data   = buffer.getChannelData(0);
  for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;

  const source = ctx.createBufferSource();
  source.buffer = buffer;

  const osc  = ctx.createOscillator();
  osc.type   = 'sawtooth';
  osc.frequency.value = freq;

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.4, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + Math.max(duration * 0.7, 0.2));

  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = freq * 2;
  filter.Q.value = 1;

  osc.connect(filter).connect(gain).connect(ctx.destination);
  source.connect(gain);

  osc.start(); source.start();
  osc.stop(ctx.currentTime + duration + 0.15);
  source.stop(ctx.currentTime + 0.5);
}

function playDrumNote(type) {
  const ctx = getAudioCtx();
  switch (type) {
    case 'kick': {
      const osc  = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(150, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(40, ctx.currentTime + 0.3);
      gain.gain.setValueAtTime(1, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.4);
      osc.connect(gain).connect(ctx.destination);
      osc.start(); osc.stop(ctx.currentTime + 0.5);
      break;
    }
    case 'snare': {
      const bufSize = ctx.sampleRate * 0.2;
      const buf = ctx.createBuffer(1, bufSize, ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < bufSize; i++) d[i] = Math.random() * 2 - 1;
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.7, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.2);
      const filt = ctx.createBiquadFilter();
      filt.type = 'highpass'; filt.frequency.value = 1000;
      src.connect(filt).connect(gain).connect(ctx.destination);
      src.start(); src.stop(ctx.currentTime + 0.25);
      break;
    }
    case 'hihat': {
      const bufSize = ctx.sampleRate * 0.05;
      const buf = ctx.createBuffer(1, bufSize, ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < bufSize; i++) d[i] = Math.random() * 2 - 1;
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.4, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.08);
      const filt = ctx.createBiquadFilter();
      filt.type = 'highpass'; filt.frequency.value = 7000;
      src.connect(filt).connect(gain).connect(ctx.destination);
      src.start(); src.stop(ctx.currentTime + 0.1);
      break;
    }
    case 'tom': {
      const osc  = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(200, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(80, ctx.currentTime + 0.25);
      gain.gain.setValueAtTime(0.8, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.3);
      osc.connect(gain).connect(ctx.destination);
      osc.start(); osc.stop(ctx.currentTime + 0.35);
      break;
    }
  }
}

function playSynthNote(freq, duration) {
  const ctx = getAudioCtx();
  const osc  = ctx.createOscillator();
  const osc2 = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type  = 'square';
  osc.frequency.value = freq;
  osc2.type = 'square';
  osc2.frequency.value = freq * 1.005; // detune

  gain.gain.setValueAtTime(0, ctx.currentTime);
  gain.gain.linearRampToValueAtTime(0.3, ctx.currentTime + 0.05);
  gain.gain.setValueAtTime(0.25, ctx.currentTime + Math.max(duration - 0.1, 0.05));
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration + 0.1);

  // Simple reverb via delay
  const delay = ctx.createDelay(0.5);
  delay.delayTime.value = 0.3;
  const delayGain = ctx.createGain();
  delayGain.gain.value = 0.2;
  gain.connect(delay).connect(delayGain).connect(ctx.destination);

  osc.connect(gain).connect(ctx.destination);
  osc2.connect(gain);

  // Connect to analyser if it exists
  if (analyser) gain.connect(analyser);

  osc.start(); osc2.start();
  osc.stop(ctx.currentTime + duration + 0.2);
  osc2.stop(ctx.currentTime + duration + 0.2);
}

function playBassNote(freq, duration) {
  const ctx = getAudioCtx();
  const osc  = ctx.createOscillator();
  const gain = ctx.createGain();
  const filter = ctx.createBiquadFilter();

  osc.type = 'sine';
  osc.frequency.value = freq / 2; // bass is an octave lower

  filter.type = 'lowpass';
  filter.frequency.value = 400;

  gain.gain.setValueAtTime(0, ctx.currentTime);
  gain.gain.linearRampToValueAtTime(0.7, ctx.currentTime + 0.04);
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + Math.max(duration * 0.8, 0.2));

  osc.connect(filter).connect(gain).connect(ctx.destination);
  if (analyser) gain.connect(analyser);

  osc.start();
  osc.stop(ctx.currentTime + duration + 0.1);
}

// Master play-note dispatcher
function playSound(note, duration) {
  const freq = NOTE_FREQ[note];
  if (!freq || typeof freq !== 'number') return;

  switch (currentInstrument) {
    case 'piano':  playPianoNote(freq, duration);  break;
    case 'guitar': playGuitarNote(freq, duration); break;
    case 'drums':  playPianoNote(freq, duration);  break; // melody on drums via piano
    case 'synth':  playSynthNote(freq, duration);  break;
    case 'bass':   playBassNote(freq, duration);   break;
  }
}

// ==================== ANIMATION TRIGGERING ====================
function animatePianoKey(note) {
  const key = document.querySelector(`#piano-view .piano-key[data-note="${note}"]`);
  if (!key) return;
  key.classList.add('pressed');
  setTimeout(() => key.classList.remove('pressed'), 250);
}

function vibrateGuitarString(stringIdx) {
  const lines = document.querySelectorAll('#guitar-fretboard .guitar-string-line');
  if (!lines[stringIdx]) return;
  const line = lines[stringIdx];
  line.classList.remove('vibrating');
  void line.offsetWidth; // reflow
  line.classList.add('vibrating');
  setTimeout(() => line.classList.remove('vibrating'), 700);
}

function animateGuitarForNote(note) {
  // Map note to closest string
  const freqs = GUITAR_STRINGS.map(n => NOTE_FREQ[n] || 0);
  const freq = NOTE_FREQ[note];
  if (!freq) return;
  let best = 0, bestDist = Infinity;
  freqs.forEach((f, i) => {
    const d = Math.abs(Math.log2(freq / f));
    if (d < bestDist) { bestDist = d; best = i; }
  });
  vibrateGuitarString(best);
}

function hitDrumPad(noteOrDrumType) {
  // For melody mapped to drums, cycle through pads
  const cycle = ['drum-hihat','drum-tom','drum-snare','drum-kick','drum-tom2','drum-hihat2'];
  const idx = Math.floor(Math.random() * cycle.length);
  const pad = document.getElementById(cycle[idx]);
  if (!pad) return;
  pad.classList.remove('hit');
  void pad.offsetWidth;
  pad.classList.add('hit');
  setTimeout(() => pad.classList.remove('hit'), 350);
  // Also play drum sound
  const drumTypes = ['hihat','tom','snare','kick','tom','cymbal'];
  playDrumNote(drumTypes[idx]);
}

function thumpBassString(stringIdx) {
  const lines = document.querySelectorAll('#bass-fretboard .bass-string-line');
  if (!lines[stringIdx]) return;
  const line = lines[stringIdx];
  line.classList.remove('thumping');
  void line.offsetWidth;
  line.classList.add('thumping');
  setTimeout(() => line.classList.remove('thumping'), 900);
}

function animateBassForNote(note) {
  const freqs = BASS_STRINGS.map(n => NOTE_FREQ[n] || 0);
  const freq = NOTE_FREQ[note];
  if (!freq) return;
  let best = 0, bestDist = Infinity;
  freqs.forEach((f, i) => {
    const d = Math.abs(freq - f);
    if (d < bestDist) { bestDist = d; best = i; }
  });
  thumpBassString(best);
}

function animateSynth() {
  const canvas = document.getElementById('synth-canvas');
  if (!canvas || !analyser) return;
  const ctx2d = canvas.getContext('2d');
  canvas.width = canvas.offsetWidth;
  canvas.height = canvas.offsetHeight;
  analyser.fftSize = 256;
  analyserData = new Uint8Array(analyser.frequencyBinCount);

  function drawWave() {
    if (!isPlaying && currentInstrument !== 'synth') return;
    synthAnimFrame = requestAnimationFrame(drawWave);
    analyser.getByteTimeDomainData(analyserData);

    const w = canvas.width, h = canvas.height;
    ctx2d.fillStyle = '#020a08';
    ctx2d.fillRect(0, 0, w, h);
    ctx2d.lineWidth = 2;
    ctx2d.strokeStyle = '#00d4ff';
    ctx2d.shadowColor = '#00d4ff';
    ctx2d.shadowBlur = 8;
    ctx2d.beginPath();

    const sliceWidth = w / analyserData.length;
    let x = 0;
    analyserData.forEach((v, i) => {
      const y = (v / 128.0) * h / 2;
      i === 0 ? ctx2d.moveTo(x, y) : ctx2d.lineTo(x, y);
      x += sliceWidth;
    });
    ctx2d.lineTo(w, h / 2);
    ctx2d.stroke();
  }
  drawWave();
}

function flashBigNote(noteStr) {
  const el = document.getElementById('big-note');
  if (!el) return;
  el.textContent = noteStr;
  el.classList.remove('flash');
  void el.offsetWidth;
  el.classList.add('flash');
  setTimeout(() => el.classList.remove('flash'), 200);
}

function spawnNoteParticle(noteStr) {
  const stage = document.getElementById('timeline');
  const p = document.createElement('div');
  p.className = 'note-particle';
  p.textContent = noteStr;
  p.style.left = `${30 + Math.random() * 40}%`;
  p.style.bottom = `${20 + Math.random() * 40}%`;
  stage.appendChild(p);
  setTimeout(() => p.remove(), 900);
}

// ==================== TRIGGER NOTE (SOUND + ANIMATION) ====================
function triggerNote(note, duration = 0.5) {
  // Ensure AudioContext is started
  getAudioCtx();

  // Sound
  if (currentInstrument === 'drums') {
    hitDrumPad(note);
  } else {
    playSound(note, duration);
  }

  // Animation per instrument
  switch (currentInstrument) {
    case 'piano':  animatePianoKey(note); break;
    case 'guitar': animateGuitarForNote(note); break;
    case 'synth':  /* analyser handles it */ break;
    case 'bass':   animateBassForNote(note); break;
  }

  // Center display flash + particles
  flashBigNote(note);
  spawnNoteParticle(note);
}

// ==================== SONG / NOTE LIST ====================
function renderNoteList() {
  const list = document.getElementById('note-list');
  list.innerHTML = '';
  currentSong.forEach((item, i) => {
    const row = document.createElement('div');
    row.className = 'note-row';
    row.id = `note-row-${i}`;
    row.innerHTML = `
      <span class="note-badge">${item.note}</span>
      <span class="note-word">${item.w || ''}</span>
      <span class="note-dur">${item.dur}b</span>
    `;
    row.addEventListener('click', () => {
      getAudioCtx();
      triggerNote(item.note, (60 / bpm) * item.dur);
    });
    list.appendChild(row);
  });
  document.getElementById('note-counter').textContent = `0 / ${currentSong.length} notes`;
}

function highlightNoteRow(idx) {
  document.querySelectorAll('.note-row').forEach(r => r.classList.remove('active'));
  const row = document.getElementById(`note-row-${idx}`);
  if (row) {
    row.classList.add('active');
    row.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }
  document.getElementById('note-counter').textContent = `${idx + 1} / ${currentSong.length} notes`;
}

// ==================== PLAYBACK ENGINE ====================
function togglePlay() {
  if (isPlaying) stopPlayback();
  else startPlayback();
}

function startPlayback() {
  getAudioCtx();
  isPlaying = true;

  // Update UI
  const playBtn = document.getElementById('play-btn');
  playBtn.textContent = '⏸';
  playBtn.classList.add('playing');
  document.getElementById('status-dot').classList.add('playing');
  document.getElementById('status-text').textContent = 'Playing...';
  document.getElementById('progress-line').classList.add('visible');

  // Start synth waveform if needed
  if (currentInstrument === 'synth') {
    if (!analyser) {
      analyser = getAudioCtx().createAnalyser();
    }
    animateSynth();
  }

  // Schedule all notes
  const beatDuration = 60 / bpm; // seconds per beat
  let elapsed = 0;
  const totalBeats = currentSong.reduce((s, n) => s + n.dur, 0);

  currentSong.forEach((item, i) => {
    const t = elapsed;
    const dur = item.dur * beatDuration;
    elapsed += dur;

    const timer = setTimeout(() => {
      if (!isPlaying) return;
      currentNoteIdx = i;
      highlightNoteRow(i);
      triggerNote(item.note, dur);

      // Progress bar
      const pct = (elapsed / (totalBeats * beatDuration)) * 100;
      document.getElementById('progress-bar-fill').style.width = `${Math.min(pct, 100)}%`;
    }, t * 1000);

    playbackTimers.push(timer);
  });

  // End handler
  const endTimer = setTimeout(() => {
    if (isPlaying) endPlayback();
  }, elapsed * 1000 + 300);
  playbackTimers.push(endTimer);
}

function endPlayback() {
  isPlaying = false;
  currentNoteIdx = 0;
  const playBtn = document.getElementById('play-btn');
  playBtn.textContent = '▶';
  playBtn.classList.remove('playing');
  document.getElementById('status-dot').classList.remove('playing');
  document.getElementById('status-text').textContent = 'Finished ✓';
  document.getElementById('progress-bar-fill').style.width = '100%';
  setTimeout(() => {
    document.getElementById('progress-bar-fill').style.width = '0%';
    document.getElementById('status-text').textContent = 'Ready';
  }, 1200);
  document.getElementById('progress-line').classList.remove('visible');
  document.querySelectorAll('.note-row').forEach(r => r.classList.remove('active'));

  if (synthAnimFrame) { cancelAnimationFrame(synthAnimFrame); synthAnimFrame = null; }
}

function stopPlayback() {
  playbackTimers.forEach(t => clearTimeout(t));
  playbackTimers = [];
  endPlayback();
  document.getElementById('status-text').textContent = 'Stopped';
}

function resetPlayback() {
  stopPlayback();
  document.getElementById('progress-bar-fill').style.width = '0%';
  document.getElementById('note-counter').textContent = `0 / ${currentSong.length} notes`;
  document.getElementById('status-text').textContent = 'Ready';
  document.querySelectorAll('.note-row').forEach(r => r.classList.remove('active'));
  document.getElementById('big-note').textContent = '♪';
}

// ==================== BPM ====================
function updateBPM(val) {
  bpm = parseInt(val);
  document.getElementById('bpm-display').textContent = bpm;
}

// ==================== INSTRUMENT SELECTION ====================
function selectInstrument(name) {
  currentInstrument = name;

  // Update buttons
  document.querySelectorAll('.instrument-btn').forEach(b => b.classList.remove('active'));
  const btn = document.querySelector(`.instrument-btn[data-inst="${name}"]`);
  if (btn) btn.classList.add('active');

  // Show correct instrument view
  document.querySelectorAll('.instrument-view').forEach(v => v.classList.remove('visible'));
  const view = document.getElementById(`${name}-view`);
  if (view) view.classList.add('visible');

  document.getElementById('instrument-status').textContent =
    name.charAt(0).toUpperCase() + name.slice(1);

  // Init analyser for synth/bass
  if (name === 'synth' || name === 'bass') {
    if (!analyser) analyser = getAudioCtx().createAnalyser();
    if (name === 'synth') animateSynth();
  } else {
    if (synthAnimFrame) { cancelAnimationFrame(synthAnimFrame); synthAnimFrame = null; }
  }
}

// ==================== SONG LOADING ====================
function loadHappyBirthday() {
  stopPlayback();
  currentSong = [...HAPPY_BIRTHDAY];
  document.getElementById('song-title').textContent = 'Happy Birthday to You 🎂';
  renderNoteList();
}

function loadCustomNotes() {
  stopPlayback();
  const raw = document.getElementById('custom-notes').value.trim();
  if (!raw) return;
  const notes = raw.split(/\s+/).filter(n => NOTE_FREQ[n] !== undefined);
  if (notes.length === 0) {
    alert('No valid notes found. Use format like: C4 D4 E4 G4');
    return;
  }
  currentSong = notes.map(n => ({ note: n, dur: 1, w: n }));
  document.getElementById('song-title').textContent = 'Custom Song ✎';
  renderNoteList();
  startPlayback();
}

// ==================== SYNTH CANVAS IDLE ANIMATION ====================
function idleSynthWave() {
  const canvas = document.getElementById('synth-canvas');
  if (!canvas) return;
  const ctx2d = canvas.getContext('2d');
  let phase = 0;

  function draw() {
    if (currentInstrument !== 'synth') return;
    if (analyser && isPlaying) return; // let real analyser take over
    synthAnimFrame = requestAnimationFrame(draw);
    const w = canvas.offsetWidth || 600;
    const h = canvas.offsetHeight || 120;
    canvas.width = w;
    canvas.height = h;
    ctx2d.fillStyle = '#020a08';
    ctx2d.fillRect(0, 0, w, h);
    ctx2d.strokeStyle = 'rgba(0,212,255,0.3)';
    ctx2d.lineWidth = 2;
    ctx2d.shadowColor = '#00d4ff';
    ctx2d.shadowBlur = 6;
    ctx2d.beginPath();
    for (let x = 0; x < w; x++) {
      const y = h/2 + Math.sin((x / w) * Math.PI * 6 + phase) * (h * 0.2) +
                        Math.sin((x / w) * Math.PI * 10 + phase * 1.3) * (h * 0.08);
      x === 0 ? ctx2d.moveTo(x, y) : ctx2d.lineTo(x, y);
    }
    ctx2d.stroke();
    phase += 0.05;
  }
  draw();
}

// ==================== KEYBOARD INPUT ====================
const KEY_NOTE_MAP = {
  'a':'C4','w':'C#4','s':'D4','e':'D#4','d':'E4',
  'f':'F4','t':'F#4','g':'G4','y':'G#4','h':'A4','u':'A#4','j':'B4',
  'k':'C5','o':'C#5','l':'D5','p':'D#5',';':'E5'
};

document.addEventListener('keydown', (evt) => {
  if (evt.repeat) return;
  if (evt.target.tagName === 'TEXTAREA' || evt.target.tagName === 'INPUT') return;

  if (evt.code === 'Space') {
    evt.preventDefault();
    togglePlay();
    return;
  }

  const note = KEY_NOTE_MAP[evt.key];
  if (note) {
    getAudioCtx();
    triggerNote(note, 0.5);
  }
});

// ==================== INIT ====================
function init() {
  buildPiano();
  buildGuitar();
  buildBass();
  loadHappyBirthday();

  // Idle synth animation (starts when user switches to synth)
  document.getElementById('btn-synth').addEventListener('click', () => {
    setTimeout(idleSynthWave, 100);
  });

  // Resume AudioContext on first user interaction
  document.body.addEventListener('click', () => {
    if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume();
  }, { once: false });

  // Keyboard shortcut hint
  document.getElementById('status-text').textContent = 'Ready — Press Space or ▶ to play';
}

window.addEventListener('DOMContentLoaded', init);