// race.js — Inti balapan: fisika mobil, pengemudi AI, lalu lintas jalanan,
// lubang dan oli, koin dan pickup, putaran, posisi, dan skor.
// Semua mobil bergerak di sepanjang lintasan (jarak s + offset lateral).

import { Track, TRACK_HALF_WIDTH, mulberry32 } from './track.js';

export const TOTAL_LAPS = 3;
export const FINISH_BONUS = [5000, 3000, 2000, 1000];

export const DRIVERS = [
  { name: 'Kamu', color: '#e33b2f', dark: '#8f1d15', ai: false },
  { name: 'Bimo', color: '#2f6fe3', dark: '#173a7d', ai: true, skill: 0.97 },
  { name: 'Sari', color: '#f2c200', dark: '#8a6d00', ai: true, skill: 0.94 },
  { name: 'Joko', color: '#2fae4e', dark: '#155c28', ai: true, skill: 0.90 },
];

const PLAYER_TOP_SPEED = 540;   // px/detik, tanpa nitro
const NITRO_TOP_SPEED = 730;
const ACCEL = 460;
const BRAKE = 640;
const NITRO_ACCEL = 520;

function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }

export class RaceCar {
  constructor(driver, track, startS, startLat) {
    this.driver = driver;
    this.track = track;
    this.s = startS;
    this.lat = startLat;
    this.speed = 0;
    this.latVel = 0;
    this.nitro = 60;
    this.boosting = false;
    this.slide = 0;        // detik tergelincir kena oli
    this.hitCooldown = 0;  // detik kebal tabrakan beruntun
    this.finished = false;
    this.finishTime = 0;
    this.lap = 1;
    this.lapStart = 0;
    this.bestLap = 0;
    this.lastLapTime = 0;
    this.progress = 0;
    this.offTrack = false;
    this.wobble = 0;
  }

  get x() { return this.track.worldAt(this.s, this.lat)[0]; }
  get y() { return this.track.worldAt(this.s, this.lat)[1]; }
  get angle() {
    const base = this.track.angleAt(this.s);
    return base + clamp(this.latVel * 0.0012, -0.3, 0.3);
  }

  update(dt, input, race) {
    const track = this.track;
    this.latVel = this.latVel || 0;
    if (this.finished) {
      // Setelah finis mobil melambat sendiri sampai berhenti.
      this.speed = Math.max(0, this.speed - 300 * dt);
      this.s += this.speed * dt;
      return;
    }
    if (this.driver.ai) {
      this.driveAI(dt, race);
    } else {
      this.drivePlayer(dt, input);
    }
    // Geser lateral dan maju di sepanjang lintasan.
    this.lat += this.latVel * dt;
    const maxLat = TRACK_HALF_WIDTH - 14;
    if (this.lat > maxLat || this.lat < -maxLat) {
      this.lat = clamp(this.lat, -maxLat - 26, maxLat + 26);
    }
    this.s = track.wrap(this.s + this.speed * dt);
    this.offTrack = Math.abs(this.lat) > TRACK_HALF_WIDTH - 10;
    if (this.offTrack) this.speed = Math.max(0, this.speed - 260 * dt);
    if (this.slide > 0) this.slide -= dt;
    if (this.hitCooldown > 0) this.hitCooldown -= dt;
    this.progress = (this.lap - 1) * track.length + this.s;
  }

  drivePlayer(dt, input) {
    const grip = this.slide > 0 ? 0.35 : 1;
    const top = this.boosting ? NITRO_TOP_SPEED : PLAYER_TOP_SPEED;
    if (input.up) this.speed += ACCEL * dt * (this.boosting ? 1.6 : 1);
    else if (input.down) this.speed -= BRAKE * dt;
    else this.speed -= 90 * dt; // lepas gas: melambat pelan
    if (input.down && this.speed < 0) this.speed = Math.max(this.speed, -120);
    if (this.speed > top) this.speed = Math.max(top, this.speed - 300 * dt);
    if (this.speed < 0 && !input.down) this.speed = 0;
    // Nitro: SPASI, hanya kalau tangki berisi.
    this.boosting = !!(input.boost && this.nitro > 0 && this.speed > 60);
    if (this.boosting) {
      this.nitro = Math.max(0, this.nitro - 38 * dt);
      this.speed += NITRO_ACCEL * dt;
    }
    const steer = (input.left ? -1 : 0) + (input.right ? 1 : 0);
    const steerPower = 230 * grip * clamp(this.speed / 200, 0.25, 1);
    this.latVel += steer * steerPower * dt * 6;
    this.latVel *= Math.pow(0.12, dt); // gesekan lateral
    this.latVel = clamp(this.latVel, -320, 320);
  }

  driveAI(dt, race) {
    const track = this.track;
    const skill = this.driver.skill || 0.9;
    // Kecepatan target turun di tikungan: rem lebih awal sebelum belokan tajam.
    const curve = track.curvatureAhead(this.s, 260);
    const cornerSpeed = 560 - Math.min(curve * 260000, 300);
    let target = Math.min(PLAYER_TOP_SPEED * skill, cornerSpeed);
    // Jaga jarak dari mobil di depan supaya tidak menabrak dari belakang.
    const ahead = race.carAheadOf(this, 130);
    if (ahead) target = Math.min(target, ahead.speed * 0.92);
    // Hindari lalu lintas: geser ke jalur kosong kalau ada angkot/motor di depan.
    let desiredLat = this.preferredLat;
    const threat = race.trafficAheadOf(this, 190);
    if (threat) {
      desiredLat = threat.lat > 0 ? -34 : 34;
      target = Math.min(target, threat.speed + 40);
    }
    if (this.speed < target) this.speed += ACCEL * 0.92 * dt;
    else this.speed -= 320 * dt;
    const latErr = desiredLat - this.lat;
    this.latVel += clamp(latErr * 4, -260, 260) * dt * 6;
    this.latVel *= Math.pow(0.1, dt);
    this.latVel = clamp(this.latVel, -300, 300);
  }
}

export class Race {
  constructor(seed = 7) {
    this.track = new Track();
    this.rng = mulberry32(seed);
    this.seed = seed;
    this.time = 0;
    this.state = 'title'; // title | countdown | racing | paused | finish
    this.countdown = 0;
    this.cars = [];
    this.traffic = [];
    this.potholes = [];
    this.oils = [];
    this.pickups = [];
    this.score = 0;
    this.coins = 0;
    this.combo = 1;
    this.comboTimer = 0;
    this.bestLap = 0;
    this.positions = [1, 2, 3, 4];
    this.shake = 0;
    this.events = []; // pesan singkat: "Koin +300", "PUTARAN 2", ...
    this.buildWorld();
    this.resetCars();
  }

  buildWorld() {
    const rng = this.rng;
    const L = this.track.length;
    // Lubang jalan dan tumpahan oli di titik tetap sepanjang sirkuit.
    for (let i = 0; i < 16; i++) {
      const s = (i / 16) * L + rng() * 120;
      this.potholes.push({ s, lat: (rng() * 2 - 1) * 34, hit: false });
    }
    for (let i = 0; i < 9; i++) {
      const s = ((i + 0.5) / 9) * L + rng() * 150;
      this.oils.push({ s, lat: (rng() * 2 - 1) * 30, hit: false });
    }
    // Koin berderet lima, nitro dan kunci di sepanjang lintasan.
    for (let i = 0; i < 26; i++) {
      const s = (i / 26) * L + 260 + rng() * 80;
      const lat = (rng() * 2 - 1) * 36;
      for (let k = 0; k < 5; k++) {
        this.pickups.push({ kind: 'coin', s: s + k * 26, lat, taken: false });
      }
    }
    for (let i = 0; i < 10; i++) {
      this.pickups.push({ kind: 'nitro', s: ((i + 0.3) / 10) * L, lat: (rng() * 2 - 1) * 36, taken: false });
    }
    for (let i = 0; i < 4; i++) {
      this.pickups.push({ kind: 'wrench', s: ((i + 0.6) / 4) * L, lat: (rng() * 2 - 1) * 30, taken: false });
    }
    // Lalu lintas awal: angkot lambat dan motor lincah di depan garis start.
    for (let i = 0; i < 7; i++) {
      this.spawnTraffic(400 + i * 620 + rng() * 200, true);
    }
  }

  spawnTraffic(s, initial = false) {
    const rng = this.rng;
    const kind = rng() < 0.45 ? 'angkot' : 'motor';
    const lanes = [-32, 0, 32];
    this.traffic.push({
      kind,
      s: this.track.wrap(s),
      lat: lanes[Math.floor(rng() * lanes.length)],
      speed: kind === 'angkot' ? 130 + rng() * 50 : 190 + rng() * 60,
      wobblePhase: rng() * Math.PI * 2,
      passed: false,
    });
    void initial;
  }

  resetCars() {
    const L = this.track.length;
    const grid = [
      { s: L - 40, lat: -26 },
      { s: L - 40, lat: 26 },
      { s: L - 90, lat: -26 },
      { s: L - 90, lat: 26 },
    ];
    this.cars = DRIVERS.map((d, i) => {
      const car = new RaceCar(d, this.track, grid[i].s, grid[i].lat);
      car.preferredLat = d.ai ? (i % 2 === 0 ? -20 : 20) : 0;
      return car;
    });
    this.player = this.cars[0];
    this.traffic = [];
    this.buildWorldTraffic();
    for (const p of this.pickups) p.taken = false;
    for (const h of this.potholes) h.hit = false;
    for (const o of this.oils) o.hit = false;
    this.score = 0;
    this.coins = 0;
    this.combo = 1;
    this.comboTimer = 0;
    this.time = 0;
    this.bestLap = 0;
    this.events = [];
    this.updatePositions();
  }

  buildWorldTraffic() {
    for (let i = 0; i < 7; i++) {
      this.spawnTraffic(400 + i * 620 + this.rng() * 200, true);
    }
  }

  startRace() {
    this.resetCars();
    this.state = 'countdown';
    this.countdown = 3.6;
    this.countStep = 4;
  }

  update(dt, input) {
    if (this.state === 'countdown') {
      this.countdown -= dt;
      const step = Math.ceil(this.countdown);
      if (step < this.countStep && step > 0) this.countStep = step;
      if (this.countdown <= 0) {
        this.state = 'racing';
        this.events.push({ text: 'GAS!', t: 1.2 });
      }
      return;
    }
    if (this.state !== 'racing') return;
    this.time += dt;
    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) this.combo = 1;
    }
    if (this.shake > 0) this.shake -= dt;

    for (const car of this.cars) car.update(dt, car.driver.ai ? null : input, this);
    this.updateTraffic(dt);
    this.checkHazards();
    this.checkPickups();
    this.checkCollisions();
    this.checkLapCrossings();
    this.updatePositions();
    this.spawnAhead();

    for (const e of this.events) e.t -= dt;
    this.events = this.events.filter((e) => e.t > 0);
    if (this.cars.every((c) => c.finished)) {
      this.state = 'finish';
    }
  }

  updateTraffic(dt) {
    const L = this.track.length;
    for (const t of this.traffic) {
      t.s = this.track.wrap(t.s + t.speed * dt);
      if (t.kind === 'motor') {
        t.lat += Math.sin(this.time * 1.6 + t.wobblePhase) * 12 * dt;
        t.lat = clamp(t.lat, -40, 40);
      }
    }
    // Buang lalu lintas yang sudah jauh di belakang mobil terakhir.
    const minS = Math.min(...this.cars.map((c) => c.progress));
    this.traffic = this.traffic.filter((t) => {
      let d = t.s - (minS % L);
      if (d < -L / 2) d += L;
      if (d > L / 2) d -= L;
      return d > -500;
    });
  }

  spawnAhead() {
    // Selalu ada 6-8 kendaraan di depan rombongan.
    if (this.traffic.length >= 8) return;
    const leader = Math.max(...this.cars.map((c) => c.progress));
    const L = this.track.length;
    this.spawnTraffic(leader + 700 + this.rng() * 500);
    void L;
  }

  carAheadOf(car, dist) {
    let best = null, bestGap = Infinity;
    for (const other of this.cars) {
      if (other === car) continue;
      let gap = other.s - car.s;
      const L = this.track.length;
      if (gap < -L / 2) gap += L;
      if (gap > L / 2) gap -= L;
      if (gap > 0 && gap < dist && Math.abs(other.lat - car.lat) < 40 && gap < bestGap) {
        best = other; bestGap = gap;
      }
    }
    return best;
  }

  trafficAheadOf(car, dist) {
    let best = null, bestGap = Infinity;
    for (const t of this.traffic) {
      let gap = t.s - car.s;
      const L = this.track.length;
      if (gap < -L / 2) gap += L;
      if (gap > L / 2) gap -= L;
      if (gap > 0 && gap < dist && Math.abs(t.lat - car.lat) < 46 && gap < bestGap) {
        best = t; bestGap = gap;
      }
    }
    return best;
  }

  checkHazards() {
    const p = this.player;
    if (p.finished) return;
    for (const hole of this.potholes) {
      if (hole.hit) continue;
      const d = this.alongGap(p.s, hole.s);
      if (Math.abs(d) < 26 && Math.abs(p.lat - hole.lat) < 26) {
        hole.hit = true;
        p.speed *= 0.55;
        this.shake = 0.35;
        this.events.push({ text: 'LUBANG! -kecepatan', t: 1.4 });
        this.onCrash && this.onCrash('pothole');
      }
    }
    for (const oil of this.oils) {
      if (oil.hit) continue;
      const d = this.alongGap(p.s, oil.s);
      if (Math.abs(d) < 30 && Math.abs(p.lat - oil.lat) < 30) {
        oil.hit = true;
        p.slide = 0.9;
        this.events.push({ text: 'OLI! Mobil selip!', t: 1.4 });
        this.onCrash && this.onCrash('oil');
      }
    }
  }

  checkPickups() {
    const p = this.player;
    if (p.finished) return;
    for (const pk of this.pickups) {
      if (pk.taken) continue;
      const d = this.alongGap(p.s, pk.s);
      if (Math.abs(d) < 30 && Math.abs(p.lat - pk.lat) < 34) {
        pk.taken = true;
        if (pk.kind === 'coin') {
          const pts = 100 * this.combo;
          this.score += pts;
          this.coins += 1;
          this.combo = Math.min(5, this.combo + 1);
          this.comboTimer = 4;
          this.events.push({ text: `Koin +${pts}`, t: 0.9 });
          this.onPickup && this.onPickup('coin');
        } else if (pk.kind === 'nitro') {
          p.nitro = Math.min(100, p.nitro + 45);
          this.score += 50;
          this.events.push({ text: 'Nitro +45!', t: 0.9 });
          this.onPickup && this.onPickup('nitro');
        } else {
          p.nitro = 100;
          this.score += 250;
          this.events.push({ text: 'Kunci! Nitro penuh +250', t: 1.2 });
          this.onPickup && this.onPickup('wrench');
        }
      }
    }
  }

  checkCollisions() {
    const p = this.player;
    if (p.finished || p.hitCooldown > 0) return;
    for (const t of this.traffic) {
      const d = this.alongGap(p.s, t.s);
      const latGap = Math.abs(p.lat - t.lat);
      const hitDist = t.kind === 'angkot' ? 42 : 34;
      if (Math.abs(d) < hitDist && latGap < 34) {
        p.speed *= 0.45;
        p.hitCooldown = 1.2;
        p.lat += p.lat > t.lat ? 18 : -18;
        this.shake = 0.4;
        this.score = Math.max(0, this.score - 50);
        this.events.push({ text: 'TABRAKAN! -50', t: 1.4 });
        this.onCrash && this.onCrash('traffic');
        return;
      }
    }
    // Senggolan dengan mobil lawan: pelan, tanpa penalti skor.
    for (const other of this.cars) {
      if (other === p || other.finished) continue;
      const d = this.alongGap(p.s, other.s);
      if (Math.abs(d) < 34 && Math.abs(p.lat - other.lat) < 30) {
        p.speed *= 0.92;
        other.speed *= 0.96;
        this.onCrash && this.onCrash('scrape');
      }
    }
  }

  checkLapCrossings() {
    const L = this.track.length;
    for (const car of this.cars) {
      if (car.finished) continue;
      // Mobil melewati garis start: s membungkus dari ujung ke awal.
      if (car.prevS !== undefined && car.prevS > L * 0.75 && car.s < L * 0.25) {
        const lapTime = this.time - car.lapStart;
        car.lastLapTime = lapTime;
        if (car.bestLap === 0 || lapTime < car.bestLap) car.bestLap = lapTime;
        if (car === this.player && car.bestLap > 0) {
          if (this.bestLap === 0 || lapTime < this.bestLap) this.bestLap = lapTime;
        }
        car.lap += 1;
        car.lapStart = this.time;
        if (car.lap > TOTAL_LAPS) {
          car.finished = true;
          car.finishTime = this.time;
          const pos = this.positionOf(car);
          const bonus = FINISH_BONUS[pos - 1] || 1000;
          if (car === this.player) {
            this.score += bonus;
            this.events.push({ text: `FINISH! Bonus +${bonus}`, t: 2.5 });
            this.onFinish && this.onFinish(pos, bonus);
          }
        } else if (car === this.player) {
          this.score += 1000;
          this.events.push({ text: `PUTARAN ${car.lap} — Bonus +1000`, t: 1.8 });
          this.onLap && this.onLap(car.lap);
        }
      }
      car.prevS = car.s;
    }
  }

  alongGap(a, b) {
    let d = b - a;
    const L = this.track.length;
    if (d < -L / 2) d += L;
    if (d > L / 2) d -= L;
    return d;
  }

  updatePositions() {
    const order = [...this.cars].sort((a, b) => {
      if (a.finished && b.finished) return a.finishTime - b.finishTime;
      if (a.finished) return -1;
      if (b.finished) return 1;
      return b.progress - a.progress;
    });
    order.forEach((car, i) => { car.position = i + 1; });
    this.positions = this.cars.map((c) => c.position);
  }

  positionOf(car) {
    return car.position || 1;
  }

  kmh(car) {
    return Math.round(Math.abs(car.speed) * 0.36);
  }
}
