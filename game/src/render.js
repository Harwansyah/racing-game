// render.js — Semua gambar digambar dengan canvas 2D: aspal, rumput, pepohonan,
// mobil, angkot, motor, lubang, oli, koin, HUD, dan semua layar (judul,
// hitung mundur, jeda, finis). Tidak ada gambar atau font dari luar.

import { TRACK_HALF_WIDTH, WORLD_W, WORLD_H, mulberry32 } from './track.js';
import { TOTAL_LAPS } from './race.js';

const VIEW_W = 1280;
const VIEW_H = 720;

function fmtTime(t) {
  if (!t || !isFinite(t)) return '--:--.-';
  const m = Math.floor(t / 60);
  const s = t - m * 60;
  return `${String(m).padStart(2, '0')}:${s.toFixed(1).padStart(4, '0')}`;
}

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.decor = this.buildDecor();
  }

  buildDecor() {
    const rng = mulberry32(20261203);
    const trees = [];
    const houses = [];
    for (let i = 0; i < 90; i++) {
      trees.push({
        x: 60 + rng() * (WORLD_W - 120),
        y: 60 + rng() * (WORLD_H - 120),
        r: 14 + rng() * 16,
      });
    }
    for (let i = 0; i < 26; i++) {
      houses.push({
        x: 80 + rng() * (WORLD_W - 200),
        y: 80 + rng() * (WORLD_H - 200),
        w: 60 + rng() * 60,
        h: 44 + rng() * 40,
        c: ['#c96f4a', '#7a9cc6', '#c6a15a', '#8fae7a', '#b06a8a'][i % 5],
      });
    }
    return { trees, houses };
  }

  // Kamera mengikuti pemain; digoyang saat tabrakan.
  camera(race) {
    const p = race.player;
    let cx = p.x - VIEW_W / 2;
    let cy = p.y - VIEW_H / 2;
    cx = Math.max(0, Math.min(WORLD_W - VIEW_W, cx));
    cy = Math.max(0, Math.min(WORLD_H - VIEW_H, cy));
    if (race.shake > 0) {
      cx += (Math.random() - 0.5) * race.shake * 30;
      cy += (Math.random() - 0.5) * race.shake * 30;
    }
    return { x: cx, y: cy };
  }

  render(race, input) {
    const ctx = this.ctx;
    const state = race.state;
    if (state === 'title') { this.drawTitle(race); return; }
    if (state === 'finish') { this.drawWorld(race); this.drawHUD(race); this.drawFinish(race); return; }
    this.drawWorld(race);
    this.drawHUD(race);
    if (state === 'countdown') this.drawCountdown(race);
    if (state === 'paused') this.drawPaused();
    void input;
  }

  drawWorld(race) {
    const ctx = this.ctx;
    const track = race.track;
    const cam = this.camera(race);
    ctx.save();
    ctx.translate(-cam.x, -cam.y);

    // Rumput kota dengan bercak.
    ctx.fillStyle = '#4d8a3f';
    ctx.fillRect(cam.x - 20, cam.y - 20, VIEW_W + 40, VIEW_H + 40);
    ctx.fillStyle = '#458238';
    const rng = mulberry32(99);
    for (let i = 0; i < 40; i++) {
      const x = cam.x + rng() * VIEW_W;
      const y = cam.y + rng() * VIEW_H;
      ctx.beginPath();
      ctx.ellipse(x, y, 30 + rng() * 50, 18 + rng() * 30, rng() * 3, 0, Math.PI * 2);
      ctx.fill();
    }

    // Rumah-rumah di pinggir jalan.
    for (const h of this.decor.houses) {
      if (h.x < cam.x - 120 || h.x > cam.x + VIEW_W + 120 || h.y < cam.y - 120 || h.y > cam.y + VIEW_H + 120) continue;
      ctx.fillStyle = h.c;
      ctx.fillRect(h.x, h.y, h.w, h.h);
      ctx.fillStyle = '#5d3a28';
      ctx.beginPath();
      ctx.moveTo(h.x - 6, h.y);
      ctx.lineTo(h.x + h.w / 2, h.y - 22);
      ctx.lineTo(h.x + h.w + 6, h.y);
      ctx.closePath();
      ctx.fill();
    }

    // Aspal: garis tebal di sepanjang spline, lalu marka tengah.
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#33363b';
    ctx.lineWidth = TRACK_HALF_WIDTH * 2;
    ctx.beginPath();
    track.points.forEach((p, i) => { if (i === 0) ctx.moveTo(p[0], p[1]); else ctx.lineTo(p[0], p[1]); });
    ctx.closePath();
    ctx.stroke();
    ctx.strokeStyle = '#f5d76e';
    ctx.lineWidth = 3;
    ctx.setLineDash([26, 30]);
    ctx.beginPath();
    track.points.forEach((p, i) => { if (i === 0) ctx.moveTo(p[0], p[1]); else ctx.lineTo(p[0], p[1]); });
    ctx.closePath();
    ctx.stroke();
    ctx.setLineDash([]);
    // Tepi putih lintasan.
    ctx.strokeStyle = '#e8e8e8';
    ctx.lineWidth = 4;
    ctx.beginPath();
    track.points.forEach((p, i) => { if (i === 0) ctx.moveTo(p[0], p[1]); else ctx.lineTo(p[0], p[1]); });
    ctx.closePath();
    ctx.stroke();
    // Gambar ulang aspal di tengah supaya tepi putih hanya di pinggir.
    ctx.strokeStyle = '#33363b';
    ctx.lineWidth = TRACK_HALF_WIDTH * 2 - 10;
    ctx.beginPath();
    track.points.forEach((p, i) => { if (i === 0) ctx.moveTo(p[0], p[1]); else ctx.lineTo(p[0], p[1]); });
    ctx.closePath();
    ctx.stroke();
    ctx.strokeStyle = '#f5d76e';
    ctx.lineWidth = 3;
    ctx.setLineDash([26, 30]);
    ctx.beginPath();
    track.points.forEach((p, i) => { if (i === 0) ctx.moveTo(p[0], p[1]); else ctx.lineTo(p[0], p[1]); });
    ctx.closePath();
    ctx.stroke();
    ctx.setLineDash([]);

    // Garis start/finis kotak-kotak.
    this.drawStartLine(race);

    // Pohon di luar aspal.
    for (const t of this.decor.trees) {
      if (t.x < cam.x - 60 || t.x > cam.x + VIEW_W + 60 || t.y < cam.y - 60 || t.y > cam.y + VIEW_H + 60) continue;
      const near = this.nearTrack(track, t.x, t.y);
      if (near < TRACK_HALF_WIDTH + 30) continue;
      ctx.fillStyle = '#2c6b2a';
      ctx.beginPath();
      ctx.arc(t.x, t.y, t.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#3f9140';
      ctx.beginPath();
      ctx.arc(t.x - 4, t.y - 4, t.r * 0.65, 0, Math.PI * 2);
      ctx.fill();
    }

    this.drawHazards(race);
    this.drawPickups(race);
    this.drawTraffic(race);
    this.drawCars(race);
    ctx.restore();
  }

  nearTrack(track, x, y) {
    let best = Infinity;
    const step = 12;
    for (let i = 0; i < track.count; i += step) {
      const p = track.points[i];
      const d = Math.hypot(p[0] - x, p[1] - y);
      if (d < best) best = d;
    }
    return best;
  }

  drawStartLine(race) {
    const ctx = this.ctx;
    const track = race.track;
    const p = track.pointAt(0);
    const t = track.tangentAt(0);
    ctx.save();
    ctx.translate(p[0], p[1]);
    ctx.rotate(Math.atan2(t[1], t[0]));
    const half = TRACK_HALF_WIDTH;
    const cell = 14;
    for (let row = -2; row < 2; row++) {
      for (let col = 0; col < Math.ceil((half * 2) / cell); col++) {
        const even = (row + col) % 2 === 0;
        ctx.fillStyle = even ? '#111' : '#fff';
        ctx.fillRect(-7 + row * 7, -half + col * cell, 7, cell);
      }
    }
    ctx.restore();
  }

  drawHazards(race) {
    const ctx = this.ctx;
    for (const h of race.potholes) {
      if (h.hit) continue;
      const [x, y] = race.track.worldAt(h.s, h.lat);
      ctx.fillStyle = '#17181a';
      ctx.beginPath();
      ctx.ellipse(x, y, 15, 10, 0.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#000';
      ctx.beginPath();
      ctx.ellipse(x, y, 9, 6, 0.4, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const o of race.oils) {
      if (o.hit) continue;
      const [x, y] = race.track.worldAt(o.s, o.lat);
      ctx.fillStyle = 'rgba(20, 16, 40, 0.75)';
      ctx.beginPath();
      ctx.ellipse(x, y, 20, 12, -0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(120, 90, 200, 0.35)';
      ctx.beginPath();
      ctx.ellipse(x - 4, y - 2, 10, 5, -0.3, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  drawPickups(race) {
    const ctx = this.ctx;
    for (const pk of race.pickups) {
      if (pk.taken) continue;
      const [x, y] = race.track.worldAt(pk.s, pk.lat);
      const bob = Math.sin(race.time * 4 + pk.s * 0.01) * 2;
      if (pk.kind === 'coin') {
        ctx.fillStyle = '#ffcf3d';
        ctx.beginPath();
        ctx.arc(x, y + bob, 11, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#b8860b';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = '#8a6d00';
        ctx.font = 'bold 13px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('Rp', x, y + bob + 0.5);
      } else if (pk.kind === 'nitro') {
        ctx.fillStyle = '#19b8e6';
        ctx.beginPath();
        ctx.arc(x, y + bob, 12, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 13px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('N', x, y + bob);
      } else {
        ctx.fillStyle = '#dfe3e6';
        ctx.save();
        ctx.translate(x, y + bob);
        ctx.rotate(0.6);
        ctx.fillRect(-12, -3, 24, 6);
        ctx.beginPath();
        ctx.arc(10, 0, 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#33363b';
        ctx.beginPath();
        ctx.arc(10, 0, 3, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }
  }

  drawTraffic(race) {
    const ctx = this.ctx;
    for (const t of race.traffic) {
      const [x, y] = race.track.worldAt(t.s, t.lat);
      const ang = race.track.angleAt(t.s);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(ang);
      if (t.kind === 'angkot') {
        ctx.fillStyle = '#1d7a6e';
        this.roundRect(-26, -14, 52, 28, 6);
        ctx.fill();
        ctx.fillStyle = '#bfe8e0';
        ctx.fillRect(-16, -11, 14, 22);
        ctx.fillRect(4, -11, 12, 22);
        ctx.fillStyle = '#ffd23d';
        ctx.fillRect(-26, -3, 52, 6);
        ctx.fillStyle = '#111';
        ctx.font = 'bold 9px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('ANGKOT', 0, 12);
      } else {
        ctx.fillStyle = '#222';
        this.roundRect(-13, -5, 26, 10, 4);
        ctx.fill();
        ctx.fillStyle = '#ff7a1a';
        ctx.beginPath();
        ctx.arc(2, 0, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fff';
        ctx.beginPath();
        ctx.arc(2, 0, 3, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  drawCars(race) {
    const ctx = this.ctx;
    // Gambar mobil terjauh dulu supaya yang di depan menumpuk rapi.
    const order = [...race.cars].sort((a, b) => (a === race.player ? 1 : 0) - (b === race.player ? 1 : 0));
    for (const car of order) {
      const [x, y] = [car.x, car.y];
      const ang = car.angle;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(ang);
      if (car.boosting) {
        ctx.fillStyle = 'rgba(255, 140, 0, 0.85)';
        ctx.beginPath();
        ctx.moveTo(-20, -8);
        ctx.lineTo(-20 - 22 - Math.random() * 14, 0);
        ctx.lineTo(-20, 8);
        ctx.closePath();
        ctx.fill();
      }
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      ctx.beginPath();
      ctx.ellipse(0, 2, 22, 13, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = car.driver.color;
      this.roundRect(-21, -11, 42, 22, 7);
      ctx.fill();
      ctx.fillStyle = car.driver.dark;
      this.roundRect(-21, -11, 42, 6, 3);
      ctx.fill();
      ctx.fillStyle = '#cfe8f5';
      ctx.fillRect(-2, -8, 12, 16);
      ctx.fillStyle = '#222';
      ctx.fillRect(-19, -13, 8, 4);
      ctx.fillRect(-19, 9, 8, 4);
      ctx.fillRect(11, -13, 8, 4);
      ctx.fillRect(11, 9, 8, 4);
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 11px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(car.driver.name[0], -12, 0);
      ctx.restore();
      // Nama di atas mobil.
      ctx.fillStyle = car === race.player ? '#fff' : '#e8e8e8';
      ctx.font = 'bold 12px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(car.driver.name, x, y - 26);
      if (car === race.player) {
        ctx.fillStyle = '#ffd23d';
        ctx.beginPath();
        ctx.moveTo(x, y - 40);
        ctx.lineTo(x - 7, y - 50);
        ctx.lineTo(x + 7, y - 50);
        ctx.closePath();
        ctx.fill();
      }
    }
  }

  roundRect(x, y, w, h, r) {
    const ctx = this.ctx;
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  // ---- HUD dan layar ----

  drawHUD(race) {
    const ctx = this.ctx;
    const p = race.player;
    ctx.save();
    // Panel atas.
    ctx.fillStyle = 'rgba(10, 14, 20, 0.72)';
    this.roundRect(12, 10, VIEW_W - 24, 64, 10);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.font = 'bold 15px sans-serif';
    ctx.fillStyle = '#ffd23d';
    ctx.fillText('BALAP JALANAN', 28, 30);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 22px sans-serif';
    ctx.fillText(`PUTARAN ${Math.min(p.lap, TOTAL_LAPS)}/${TOTAL_LAPS}`, 28, 56);
    ctx.font = 'bold 26px sans-serif';
    ctx.fillStyle = p.position === 1 ? '#ffd23d' : '#fff';
    ctx.fillText(`POS ${p.position}/4`, 240, 42);
    ctx.font = 'bold 30px sans-serif';
    ctx.fillStyle = '#fff';
    ctx.fillText(`${race.kmh(p)}`, 420, 36);
    ctx.font = 'bold 14px sans-serif';
    ctx.fillStyle = '#c8d0d8';
    ctx.fillText('km/jam', 420, 60);
    // Meter nitro.
    ctx.fillStyle = '#222';
    ctx.fillRect(560, 26, 150, 16);
    ctx.fillStyle = p.boosting ? '#ff8c00' : '#19b8e6';
    ctx.fillRect(562, 28, 146 * (p.nitro / 100), 12);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 13px sans-serif';
    ctx.fillText('NITRO [SPASI]', 560, 58);
    ctx.font = 'bold 20px sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(fmtTime(race.time), VIEW_W - 28, 30);
    ctx.font = 'bold 15px sans-serif';
    ctx.fillStyle = '#ffd23d';
    ctx.fillText(`SKOR ${race.score}`, VIEW_W - 28, 56);
    ctx.textAlign = 'left';
    ctx.font = 'bold 15px sans-serif';
    ctx.fillStyle = '#fff';
    ctx.fillText(`Koin ${race.coins}   Kombo x${race.combo}`, 740, 30);
    if (race.bestLap > 0) {
      ctx.fillStyle = '#c8d0d8';
      ctx.fillText(`Putaran terbaik ${fmtTime(race.bestLap)}`, 740, 56);
    }
    // Pesan singkat di tengah atas (tidak di layar finis).
    if (race.events.length > 0 && race.state !== 'finish') {
      const e = race.events[race.events.length - 1];
      ctx.font = 'bold 24px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffd23d';
      ctx.strokeStyle = 'rgba(0,0,0,0.7)';
      ctx.lineWidth = 4;
      ctx.strokeText(e.text, VIEW_W / 2, 108);
      ctx.fillText(e.text, VIEW_W / 2, 108);
    }
    if (race.state !== 'finish') this.drawProgressStrip(race);
    ctx.restore();
  }

  drawProgressStrip(race) {
    const ctx = this.ctx;
    const L = race.track.length;
    const x0 = 340, x1 = VIEW_W - 340, y = VIEW_H - 26;
    ctx.fillStyle = 'rgba(10, 14, 20, 0.72)';
    this.roundRect(x0 - 16, y - 16, (x1 - x0) + 32, 32, 8);
    ctx.fill();
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x0, y);
    ctx.lineTo(x1, y);
    ctx.stroke();
    // Garis finis di ujung strip.
    ctx.fillStyle = '#fff';
    for (let i = 0; i < 4; i++) ctx.fillRect(x1 - 8 + (i % 2) * 4, y - 6 + Math.floor(i / 2) * 6, 4, 6);
    for (const car of race.cars) {
      const frac = car.finished ? 1 : clamp01(car.progress / (TOTAL_LAPS * L));
      const x = x0 + frac * (x1 - x0);
      ctx.fillStyle = car.driver.color;
      ctx.beginPath();
      ctx.arc(x, y, car === race.player ? 9 : 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 11px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(String(car.position), x, y - 14);
    }
    ctx.fillStyle = '#c8d0d8';
    ctx.font = 'bold 12px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('PROGRES BALAPAN', x0 - 16, y - 26);
  }

  drawTitle(race) {
    const ctx = this.ctx;
    // Latar: sirkuit dari jauh, tanpa kamera mengikuti.
    ctx.fillStyle = '#4d8a3f';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.save();
    ctx.translate(-660, -540);
    ctx.scale(0.62, 0.62);
    // Gambar aspal saja sebagai latar judul.
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#33363b';
    ctx.lineWidth = 116;
    ctx.beginPath();
    race.track.points.forEach((p, i) => { if (i === 0) ctx.moveTo(p[0], p[1]); else ctx.lineTo(p[0], p[1]); });
    ctx.closePath();
    ctx.stroke();
    ctx.strokeStyle = '#f5d76e';
    ctx.lineWidth = 3;
    ctx.setLineDash([26, 30]);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    ctx.fillStyle = 'rgba(8, 12, 18, 0.55)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd23d';
    ctx.font = 'bold 84px sans-serif';
    ctx.strokeStyle = 'rgba(0,0,0,0.6)';
    ctx.lineWidth = 8;
    ctx.strokeText('BALAP JALANAN', VIEW_W / 2, 190);
    ctx.fillText('BALAP JALANAN', VIEW_W / 2, 190);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 30px sans-serif';
    ctx.fillText('Sirkuit Jalanan Indonesia — 3 Putaran, 4 Pembalap', VIEW_W / 2, 245);
    ctx.font = '20px sans-serif';
    ctx.fillStyle = '#e8e8e8';
    ctx.fillText('Hindari angkot dan motor, lompat lubang jangan ditabrak, kumpulkan koin Rp,', VIEW_W / 2, 300);
    ctx.fillText('pakai nitro dengan SPASI, dan finis pertama untuk bonus 5000!', VIEW_W / 2, 328);
    ctx.font = 'bold 22px sans-serif';
    ctx.fillStyle = '#ffd23d';
    const blink = race.showCta ? true : Math.floor(Date.now() / 500) % 2 === 0;
    if (blink) ctx.fillText('TEKAN ENTER UNTUK MULAI', VIEW_W / 2, 400);
    ctx.fillStyle = '#fff';
    ctx.font = '18px sans-serif';
    ctx.fillText('↑ / W gas   ↓ / S rem   ← → / A D belok   SPASI nitro   P jeda   M suara', VIEW_W / 2, 460);
    ctx.fillText('Pembalap: Kamu (merah) vs Bimo, Sari, Joko', VIEW_W / 2, 492);
    const best = race.bestScore || 0;
    ctx.fillStyle = '#c8d0d8';
    ctx.font = 'bold 18px sans-serif';
    ctx.fillText(best > 0 ? `Skor terbaik: ${best}` : 'Belum ada skor terbaik — jadilah yang pertama!', VIEW_W / 2, 540);
    ctx.fillStyle = '#9aa4ad';
    ctx.font = '15px sans-serif';
    ctx.fillText('Game balap orisinal — dimainkan dengan keyboard, tanpa jaringan.', VIEW_W / 2, 600);
  }

  drawCountdown(race) {
    const ctx = this.ctx;
    const n = Math.ceil(race.countdown);
    const label = n > 0 ? String(n) : 'GAS!';
    ctx.save();
    ctx.textAlign = 'center';
    ctx.font = 'bold 150px sans-serif';
    ctx.fillStyle = '#ffd23d';
    ctx.strokeStyle = 'rgba(0,0,0,0.75)';
    ctx.lineWidth = 10;
    ctx.strokeText(label, VIEW_W / 2, VIEW_H / 2 + 40);
    ctx.fillText(label, VIEW_W / 2, VIEW_H / 2 + 40);
    ctx.font = 'bold 26px sans-serif';
    ctx.fillStyle = '#fff';
    ctx.fillText('Siap-siap... lampu hijau sebentar lagi!', VIEW_W / 2, VIEW_H / 2 + 110);
    ctx.restore();
  }

  drawPaused() {
    const ctx = this.ctx;
    ctx.fillStyle = 'rgba(8, 12, 18, 0.6)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 64px sans-serif';
    ctx.fillText('JEDA', VIEW_W / 2, VIEW_H / 2);
    ctx.font = '22px sans-serif';
    ctx.fillText('Tekan P untuk lanjut balapan', VIEW_W / 2, VIEW_H / 2 + 48);
  }

  drawFinish(race) {
    const ctx = this.ctx;
    const p = race.player;
    ctx.fillStyle = 'rgba(8, 12, 18, 0.62)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd23d';
    ctx.font = 'bold 72px sans-serif';
    ctx.fillText('FINISH!', VIEW_W / 2, 150);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 34px sans-serif';
    ctx.fillText(`Kamu finis di posisi ${p.position} dari 4`, VIEW_W / 2, 210);
    ctx.font = '24px sans-serif';
    const rows = [
      `Waktu total: ${fmtTime(race.time)}`,
      `Putaran terbaik: ${fmtTime(race.bestLap)}`,
      `Koin terkumpul: ${race.coins}`,
      `Skor akhir: ${race.score}`,
      `Skor terbaik: ${race.bestScore || race.score}`,
    ];
    rows.forEach((r, i) => ctx.fillText(r, VIEW_W / 2, 268 + i * 38));
    // Klasemen akhir.
    ctx.font = 'bold 22px sans-serif';
    ctx.fillStyle = '#ffd23d';
    ctx.fillText('KLASEMEN AKHIR', VIEW_W / 2, 500);
    const order = [...race.cars].sort((a, b) => a.position - b.position);
    ctx.font = '20px sans-serif';
    order.forEach((car, i) => {
      ctx.fillStyle = car === p ? '#ffd23d' : '#fff';
      ctx.fillText(`${i + 1}. ${car.driver.name} — ${fmtTime(car.finishTime)}`, VIEW_W / 2, 534 + i * 30);
    });
    ctx.fillStyle = '#e8e8e8';
    ctx.font = '20px sans-serif';
    ctx.fillText('Tekan R untuk balapan lagi, atau T untuk kembali ke judul', VIEW_W / 2, 655);
  }
}

function clamp01(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
