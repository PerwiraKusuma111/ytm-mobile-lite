# YTM Mobile Lite — YouTube Music Mobile UI Extension

Ekstensi browser **Manifest V3** yang mengubah tampilan **YouTube Music Desktop (`music.youtube.com`)** menjadi antarmuka seperti **aplikasi YouTube Music di mobile** — ringan, responsif, dan hemat CPU/GPU tanpa lag.

## Fitur Utama
- **Tampilan Mobile App Native:**
  - **Bottom Navigation Bar** (Home, Explore, Library, Search) dengan navigasi SPA tanpa reload halaman (musik tidak terputus).
  - **Floating Mini Player** ringkas tepat di atas navigasi bawah; ketuk judul/cover untuk membuka layar penuh.
  - **Now Playing Layar Penuh** vertikal ala aplikasi HP, lengkap dengan drawer bawah (**Up Next**, **Lyrics**, **Related**).
  - **Jendela Mini App Mode** (`430×800`): buka YouTube Music sebagai jendela aplikasi mobile mandiri langsung dari popup ekstensi.
- **2 Mode Layout:**
  - **Mobile Frame**: tampilan terpusat seukuran layar ponsel (`430px`) di monitor desktop.
  - **Full Responsif**: gaya mobile yang menyesuaikan lebar jendela (cocok untuk split-screen atau jendela kecil).
- **Optimasi Performa (Ringan & Bebas Lag):**
  - Tanpa *background service worker* dan tanpa *polling* (`setInterval`), sehingga CPU saat idle **0%**.
  - **Mode Ringan (No-Lag)**: menonaktifkan `backdrop-filter` blur berat, animasi berlebihan, dan memakai `content-visibility: auto` agar scroll tetap mulus.
  - **Audio-Only Visual**: menyembunyikan render video sambil menampilkan cover album statis resolusi tajam agar lebih hemat GPU & baterai.
  - **Warna Ambient Cover**: mengambil warna dominan cover lagu hanya sekali saat ganti lagu (canvas `8×8`, `<1ms`).
  - **Auto-Continue**: otomatis melewati dialog *"Masih mendengarkan?"* agar musik tidak tiba-tiba berhenti.

## Cara Install (Chrome / Edge / Brave / Opera)
1. Buka browser dan masuk ke halaman ekstensi:
   - Chrome: `chrome://extensions`
   - Edge: `edge://extensions`
   - Brave: `brave://extensions`
2. Aktifkan **Developer mode** (Mode pengembang) di pojok kanan atas.
3. Klik **Load unpacked** (Muat yang belum dibuka paketnya).
4. Pilih folder `ytm-mobile-lite`.
5. Buka [https://music.youtube.com](https://music.youtube.com) — atau klik ikon ekstensi **YTM Mobile Lite** lalu pilih **Buka Jendela Mini Mobile (App Mode)**.

## Pintasan Keyboard
- `Esc`: menutup sheet *Up Next / Lyrics / Related*, lalu menekan `Esc` lagi akan mengecilkan *Now Playing*.
