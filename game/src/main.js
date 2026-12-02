// main.js — Titik masuk game: memasang canvas, membaca keyboard, menjalankan
// loop, menyimpan skor terbaik, dan mengarahkan ?shot= / ?selftest=1.

import { Race } from './race.js';
import { Renderer } from './render.js';
import { SoundFX } from './audio.js';
import { runSelfTest } from './selftest.js';
import { stageShot } from './stage.js';

const BEST_KEY = 'balap-jalanan-best';

function loadBest() {
  try {
    const v = Number(window.localStorage.getItem(BEST_KEY));
    return Number.isFinite(v) && v > 0 ? v : 0;
  } catch {
    return 0;
  }
}

function saveBest(score) {
  try {
    window.localStorage.setItem(BEST_KEY, String(score));
  } catch {
    // Penyimpanan lokal tidak tersedia: skor terbaik sesi ini tetap tampil.
  }
}

const canvas = document.getElementById('game');
const race = new Race(7);
race.bestScore = loadBest();
const renderer = new Renderer(canvas);
const sfx = new SoundFX();

const input = { up: false, down: false, left: false, right: false, boost: false };

const KEYMAP = {
  ArrowUp: 'up', KeyW: 'up',
  ArrowDown: 'down', KeyS: 'down',
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
  Space: 'boost',
};

let lastCountStep = 4;
let lastState = race.state;

function onRaceEvent(kind, ...args) {
  if (kind === 'countdown') return;
  if (kind === 'crash') {
    const what = args[0];
    if (what === 'traffic' || what === 'pothole') sfx.crash();
    else if (what === 'oil') sfx.bump();
    else sfx.scrape();
  } else if (kind === 'pickup') {
    const what = args[0];
    if (what === 'coin') sfx.coin();
    else if (what === 'nitro') sfx.nitroPickup();
    else sfx.wrench();
  } else if (kind === 'lap') {
    sfx.lap();
  } else if (kind === 'finish') {
    sfx.finish();
    const pos = args[0];
    if (race.score > (race.bestScore || 0)) {
      race.bestScore = race.score;
      saveBest(race.score);
    }
    void pos;
  }
}

race.onCrash = (what) => onRaceEvent('crash', what);
race.onPickup = (what) => onRaceEvent('pickup', what);
race.onLap = (lap) => onRaceEvent('lap', lap);
race.onFinish = (pos) => onRaceEvent('finish', pos);

window.addEventListener('keydown', (e) => {
  if (e.repeat) return;
  const mapped = KEYMAP[e.code];
  if (mapped) {
    input[mapped] = true;
    e.preventDefault();
    sfx.ensure();
  }
  if (e.code === 'KeyM') {
    sfx.muted = !sfx.muted;
  }
  if (e.code === 'Enter' && race.state === 'title') {
    sfx.ensure();
    race.startRace();
    lastCountStep = 4;
  }
  if (e.code === 'KeyP' && (race.state === 'racing' || race.state === 'paused')) {
    race.state = race.state === 'racing' ? 'paused' : 'racing';
  }
  if (e.code === 'KeyR' && race.state === 'finish') {
    race.startRace();
    lastCountStep = 4;
  }
  if (e.code === 'KeyT' && race.state === 'finish') {
    race.state = 'title';
  }
});

window.addEventListener('keyup', (e) => {
  const mapped = KEYMAP[e.code];
  if (mapped) input[mapped] = false;
});

canvas.addEventListener('click', () => {
  sfx.ensure();
  if (race.state === 'title') {
    race.startRace();
    lastCountStep = 4;
  }
});

// Mode khusus dari query string.
const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const selftest = params.get('selftest');

if (selftest === '1') {
  runSelfTest();
  renderer.render(race, input);
} else if (shot) {
  document.body.classList.add('shot');
  stageShot(race, shot);
  renderer.render(race, input);
  document.title = `BALAP JALANAN — ${shot}`;
} else {
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (race.state === 'countdown') {
      const step = Math.ceil(race.countdown);
      if (step < lastCountStep && step > 0) {
        lastCountStep = step;
        sfx.beep(false);
      }
      if (race.countdown <= 0.05 && lastState === 'countdown') sfx.beep(true);
    }
    lastState = race.state;
    race.update(dt, input);
    if (race.state === 'racing') {
      sfx.setEngine(Math.min(1, Math.abs(race.player.speed) / 730), race.player.boosting);
    } else {
      sfx.engineOff();
    }
    renderer.render(race, input);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

window.__race = race;
