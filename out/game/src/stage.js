// stage.js — Menyiapkan adegan tetap untuk screenshot (?shot=...&seed=...).
// Setiap adegan mengatur state balapan lalu membiarkan renderer menggambar
// satu frame: judul, aksi di tengah balapan, duel ketat dengan nitro, dan
// layar finis. Tidak ada yang bergerak saat adegan diambil.

import { TOTAL_LAPS } from './race.js';

export function stageShot(race, shot) {
  const L = race.track.length;
  if (shot === 'start') {
    race.state = 'title';
    race.showCta = true;
    return;
  }
  if (shot === 'play') {
    race.startRace();
    race.state = 'racing';
    race.time = 47.3;
    // Pemain di tengah rombongan, di tikungan dengan koin di depan.
    race.player.s = L * 0.31;
    race.player.lat = -12;
    race.player.speed = 430;
    race.player.nitro = 72;
    race.cars[1].s = L * 0.31 + 130;
    race.cars[1].lat = 18;
    race.cars[1].speed = 420;
    race.cars[2].s = L * 0.31 - 150;
    race.cars[2].lat = 24;
    race.cars[2].speed = 410;
    race.cars[3].s = L * 0.31 - 280;
    race.cars[3].lat = -28;
    race.cars[3].speed = 400;
    race.player.lap = 1;
    race.cars.forEach((c) => { c.lap = 1; c.progress = (c.lap - 1) * L + c.s; });
    race.updatePositions();
    race.score = 1250;
    race.coins = 9;
    race.combo = 3;
    race.events.push({ text: 'Koin +300', t: 5 });
    return;
  }
  if (shot === 'battle') {
    race.startRace();
    race.state = 'racing';
    race.time = 118.6;
    // Duel ketat di putaran 2: pemain menempel Bimo, nitro menyala.
    race.player.s = L * 0.62;
    race.player.lat = 8;
    race.player.speed = 690;
    race.player.boosting = true;
    race.player.nitro = 55;
    race.player.lap = 2;
    race.cars[1].s = L * 0.62 + 85;
    race.cars[1].lat = -16;
    race.cars[1].speed = 520;
    race.cars[1].lap = 2;
    race.cars[2].s = L * 0.62 - 130;
    race.cars[2].lat = 28;
    race.cars[2].speed = 505;
    race.cars[2].lap = 2;
    race.cars[3].s = L * 0.62 - 250;
    race.cars[3].lat = -30;
    race.cars[3].speed = 495;
    race.cars[3].lap = 2;
    race.cars.forEach((c) => { c.progress = (c.lap - 1) * L + c.s; });
    race.updatePositions();
    race.score = 4300;
    race.coins = 27;
    race.combo = 5;
    race.bestLap = 61.4;
    race.events.push({ text: 'PUTARAN 2 — Bonus +1000', t: 5 });
    return;
  }
  if (shot === 'finish') {
    race.startRace();
    race.state = 'racing';
    race.time = 187.2;
    race.player.lap = TOTAL_LAPS;
    race.player.s = L - 5;
    race.player.prevS = L - 5;
    race.player.speed = 420;
    race.update(1 / 60, { up: true, down: false, left: false, right: false, boost: false });
    // Pastikan pemain finis pertama.
    race.player.finished = true;
    race.player.finishTime = 187.2;
    race.player.position = 1;
    race.cars[1].finished = true;
    race.cars[1].finishTime = 189.8;
    race.cars[2].finished = true;
    race.cars[2].finishTime = 193.1;
    race.cars[3].finished = true;
    race.cars[3].finishTime = 196.4;
    race.updatePositions();
    race.score = 9850;
    race.coins = 41;
    race.bestLap = 58.9;
    race.bestScore = 9850;
    race.state = 'finish';
    return;
  }
}
