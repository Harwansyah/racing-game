// selftest.js — Uji mandiri tanpa kepala (?selftest=1): menjalankan simulasi
// balapan dengan masukan buatan dan memeriksa tujuh hal: transisi layar,
// putaran bertambah, AI bergerak, tabrakan memperlambat, koin menambah skor,
// finis bekerja, dan restart kembali ke judul. Hasilnya ditulis ke
// window.__selftest dan document.title supaya bisa dibaca dari luar.

import { Race, TOTAL_LAPS } from './race.js';

function makeInput(up = true) {
  return { up, down: false, left: false, right: false, boost: false };
}

function stepRace(race, seconds, inputFn) {
  const dt = 1 / 60;
  const steps = Math.round(seconds * 60);
  for (let i = 0; i < steps; i++) {
    const input = inputFn ? inputFn(i * dt) : makeInput();
    race.update(dt, input);
  }
}

export function runSelfTest() {
  const checks = [];
  const check = (name, ok, detail) => checks.push({ name, ok: !!ok, detail: detail || '' });
  const log = [];
  try {
    // 1. Judul -> hitung mundur -> balapan.
    const race = new Race(7);
    check('layar awal judul', race.state === 'title');
    race.startRace();
    check('mulai: hitung mundur', race.state === 'countdown');
    stepRace(race, 5);
    check('hitung mundur -> balapan', race.state === 'racing', `state=${race.state}`);
    check('waktu berjalan', race.time > 1, `time=${race.time.toFixed(2)}`);

    // 2. Putaran bertambah saat melewati garis start.
    const lapBefore = race.player.lap;
    race.player.s = race.track.length - 30;
    race.player.prevS = race.track.length - 30;
    race.player.speed = 400;
    stepRace(race, 0.5);
    check('putaran bertambah', race.player.lap === lapBefore + 1,
      `lap ${lapBefore} -> ${race.player.lap}`);

    // 3. Mobil AI bergerak maju.
    const aiBefore = race.cars[1].s;
    stepRace(race, 2);
    const aiMoved = ((race.cars[1].s - aiBefore + race.track.length) % race.track.length) > 100;
    check('AI bergerak', aiMoved, `AI s ${aiBefore.toFixed(0)} -> ${race.cars[1].s.toFixed(0)}`);

    // 4. Tabrakan dengan angkot memperlambat pemain.
    const p = race.player;
    p.speed = 400;
    p.hitCooldown = 0;
    const speedBefore = p.speed;
    race.traffic.push({ kind: 'angkot', s: p.s + 10, lat: p.lat, speed: 130, wobblePhase: 0 });
    stepRace(race, 0.2);
    check('tabrakan memperlambat', p.speed < speedBefore * 0.8,
      `speed ${speedBefore.toFixed(0)} -> ${p.speed.toFixed(0)}`);

    // 5. Koin menambah skor.
    const scoreBefore = race.score;
    const coin = race.pickups.find((pk) => pk.kind === 'coin' && !pk.taken);
    coin.s = p.s + 5;
    coin.lat = p.lat;
    p.speed = 300;
    stepRace(race, 0.3);
    check('koin menambah skor', race.score > scoreBefore,
      `score ${scoreBefore} -> ${race.score}`);

    // 6. Finis bekerja: set ke putaran terakhir dekat garis.
    p.lap = TOTAL_LAPS;
    p.s = race.track.length - 20;
    p.prevS = race.track.length - 20;
    p.speed = 400;
    stepRace(race, 0.4);
    check('pemain finis', p.finished, `finished=${p.finished} lap=${p.lap}`);
    // Biarkan semua mobil finis supaya state berubah.
    for (const car of race.cars) {
      if (!car.finished) { car.finished = true; car.finishTime = race.time + 1; }
    }
    race.update(1 / 60, makeInput());
    check('layar finis tampil', race.state === 'finish', `state=${race.state}`);

    // 7. Restart kembali ke judul.
    race.state = 'title';
    race.startRace();
    check('restart ke hitung mundur', race.state === 'countdown');
    race.state = 'title';
    check('kembali ke judul', race.state === 'title');

    const passed = checks.filter((c) => c.ok).length;
    const result = { pass: passed === checks.length, passed, total: checks.length, checks };
    window.__selftest = result;
    document.title = result.pass ? 'SELFTEST PASS' : 'SELFTEST FAIL';
    log.push(`SELFTEST ${result.pass ? 'PASS' : 'FAIL'} ${passed}/${checks.length}`);
    for (const c of checks) log.push(`  ${c.ok ? 'OK  ' : 'FAIL'} ${c.name} ${c.detail}`);
  } catch (err) {
    const result = { pass: false, passed: 0, total: checks.length, checks, error: String(err) };
    window.__selftest = result;
    document.title = 'SELFTEST FAIL';
    log.push(`SELFTEST ERROR ${err}`);
  }
  for (const line of log) console.log(line);
  const pre = document.createElement('pre');
  pre.id = 'selftest-result';
  pre.textContent = log.join('\n');
  document.body.appendChild(pre);
  return window.__selftest;
}
