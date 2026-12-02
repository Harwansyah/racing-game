// track.js — Sirkuit tertutup dari spline Catmull-Rom.
// Satu-satunya sumber kebenaran soal bentuk lintasan: titik kontrol, sampling,
// panjang lintasan, posisi dan arah di jarak tertentu, serta kelengkungan di depan.

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Titik kontrol sirkuit jalanan: loop yang berkelok dengan tikungan tajam dan
// lurusan panjang, digambar di dunia 2600 x 1800.
export const CONTROL_POINTS = [
  [420, 320], [760, 190], [1250, 170], [1750, 230], [2150, 380],
  [2340, 720], [2180, 1080], [1830, 1330], [1420, 1260], [1120, 1480],
  [700, 1520], [360, 1220], [260, 820], [300, 520],
];

export const TRACK_HALF_WIDTH = 58;
export const WORLD_W = 2600;
export const WORLD_H = 1800;

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  const x = 0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t
    + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2
    + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3);
  const y = 0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t
    + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2
    + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3);
  return [x, y];
}

export class Track {
  constructor(samplesPerSegment = 48) {
    const pts = CONTROL_POINTS;
    const n = pts.length;
    const raw = [];
    for (let i = 0; i < n; i++) {
      const p0 = pts[(i - 1 + n) % n];
      const p1 = pts[i];
      const p2 = pts[(i + 1) % n];
      const p3 = pts[(i + 2) % n];
      for (let k = 0; k < samplesPerSegment; k++) {
        raw.push(catmullRom(p0, p1, p2, p3, k / samplesPerSegment));
      }
    }
    // Jarak kumulatif di sepanjang sampel.
    this.points = raw;
    this.cum = [0];
    for (let i = 1; i <= raw.length; i++) {
      const a = raw[i - 1], b = raw[i % raw.length];
      this.cum.push(this.cum[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1]));
    }
    this.length = this.cum[raw.length];
    this.count = raw.length;
  }

  wrap(s) {
    const L = this.length;
    let v = s % L;
    if (v < 0) v += L;
    return v;
  }

  // Indeks segmen untuk jarak s (pencarian biner di jarak kumulatif).
  segmentAt(s) {
    const v = this.wrap(s);
    let lo = 0, hi = this.count - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (this.cum[mid] <= v) lo = mid; else hi = mid - 1;
    }
    return lo;
  }

  pointAt(s) {
    const i = this.segmentAt(s);
    const v = this.wrap(s);
    const segLen = this.cum[i + 1] - this.cum[i];
    const t = segLen > 0 ? (v - this.cum[i]) / segLen : 0;
    const a = this.points[i], b = this.points[(i + 1) % this.count];
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  }

  tangentAt(s) {
    const a = this.pointAt(s - 4);
    const b = this.pointAt(s + 4);
    const dx = b[0] - a[0], dy = b[1] - a[1];
    const len = Math.hypot(dx, dy) || 1;
    return [dx / len, dy / len];
  }

  angleAt(s) {
    const t = this.tangentAt(s);
    return Math.atan2(t[1], t[0]);
  }

  normalAt(s) {
    const t = this.tangentAt(s);
    return [-t[1], t[0]];
  }

  // Posisi dunia dari jarak lintasan s dan offset lateral (positif = kiri lintasan).
  worldAt(s, lateral) {
    const p = this.pointAt(s);
    const n = this.normalAt(s);
    return [p[0] + n[0] * lateral, p[1] + n[1] * lateral];
  }

  // Kelengkungan rata-rata di depan jarak s, dipakai AI untuk mengerem lebih awal.
  curvatureAhead(s, lookAhead) {
    const a0 = this.angleAt(s);
    const a1 = this.angleAt(s + lookAhead);
    let d = a1 - a0;
    while (d > Math.PI) d -= 2 * Math.PI;
    while (d < -Math.PI) d += 2 * Math.PI;
    return Math.abs(d) / Math.max(lookAhead, 1);
  }

  // Jarak lintasan terdekat dari sebuah titik dunia (dipakai untuk menaruh
  // rintangan di jalur dan untuk mengukur apakah mobil keluar aspal).
  nearestDistance(wx, wy) {
    let best = 0, bestD = Infinity;
    const step = 4;
    for (let i = 0; i < this.count; i += step) {
      const p = this.points[i];
      const d = (p[0] - wx) * (p[0] - wx) + (p[1] - wy) * (p[1] - wy);
      if (d < bestD) { bestD = d; best = i; }
    }
    // Perhalus di sekitar sampel terbaik.
    for (let i = best - step; i <= best + step; i++) {
      const idx = (i + this.count) % this.count;
      const p = this.points[idx];
      const d = (p[0] - wx) * (p[0] - wx) + (p[1] - wy) * (p[1] - wy);
      if (d < bestD) { bestD = d; best = idx; }
    }
    return this.cum[best];
  }
}
