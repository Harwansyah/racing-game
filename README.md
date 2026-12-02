[![make.fun](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/c/best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/Harwansyah/racing-game/rank.svg)](https://make.fun/c/best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/Harwansyah/racing-game/reward.svg)](https://make.fun/c/best-racing-game-20261202-2000)

# BALAP JALANAN

Game balap sirkuit jalanan Indonesia untuk [make.fun — Make the best racing game](https://make.fun/c/best-racing-game-20261202-2000). Balapan 3 putaran di sirkuit tertutup melawan tiga pembalap AI — Bimo, Sari, dan Joko — sambil menghindari angkot, motor, lubang jalan, dan tumpahan oli. Kumpulkan koin Rp, isi nitro, dan finis pertama untuk bonus 5000.

## Cara main

Buka `game/index.html` di browser desktop (atau jalankan `node serve.ts` lalu buka http://localhost:8080).

- **↑ / W** — gas
- **↓ / S** — rem / mundur
- **← → / A D** — belok
- **SPASI** — nitro (boost)
- **P** — jeda
- **M** — suara hidup/mati
- **Enter** — mulai, **R** — balapan lagi, **T** — kembali ke judul

## Aturan balapan

- 3 putaran di sirkuit Catmull-Rom tertutup; garis start/finis kotak-kotak.
- Koin Rp: +100 × kombo (sampai x5). Nitro: +45 tangki. Kunci: nitro penuh +250.
- Bonus putaran: +1000. Bonus finis: 5000 / 3000 / 2000 / 1000 (posisi 1–4).
- Keluar aspal memperlambat; lubang memangkas kecepatan; oli bikin mobil selip; tabrakan dengan angkot/motor −50 skor.
- AI mengerem lebih awal sebelum tikungan tajam dan menghindar dari lalu lintas.
- Skor terbaik tersimpan di localStorage.

## Struktur

- `game/index.html` — halaman game
- `game/src/track.js` — spline Catmull-Rom, sampling, kelengkungan
- `game/src/race.js` — fisika mobil, AI, lalu lintas, rintangan, pickup, putaran, skor
- `game/src/render.js` — gambar canvas: lintasan, mobil, HUD, semua layar
- `game/src/audio.js` — bunyi WebAudio (mesin, koin, tabrakan, nitro, fanfare)
- `game/src/stage.js` — adegan tetap untuk screenshot (`?shot=...`)
- `game/src/selftest.js` — uji mandiri (`?selftest=1`)
- `game/src/main.js` — loop utama, keyboard, skor terbaik
- `main.ts` — program penyerahan (menulis dossier.json ke /output)
- `serve.ts` — server statis lokal untuk `game/`
- `screenshots/` — 4 screenshot render asli dari kode game ini

## Lisensi

MIT — lihat `LICENSE`.
