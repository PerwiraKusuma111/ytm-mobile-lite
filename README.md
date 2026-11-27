# YTM Mobile Lite v2.0 — YouTube Music Mobile App UI

Ekstensi browser **Manifest V3** yang mengganti tampilan desktop `music.youtube.com` dengan **antarmuka HTML baru yang super ringan** bergaya **aplikasi YouTube Music Mobile** — tampil **100% layar penuh** tanpa bar hitam kiri/kanan, termasuk di **Kiwi Browser Android (Mode Desktop)** maupun browser PC!

## Kenapa v2.0 Jauh Lebih Ringan & Full Screen?
- **Custom HTML Shell Ringan:** Tidak merender tampilan desktop Polymer yang berat; menyembunyikan DOM desktop di belakang lapisan HTML minimalis sementara mesin audio, login, playlist, pencarian, antrean, dan lirik asli YouTube Music tetap berjalan 100% native.
- **Auto-Scale Kiwi Browser Desktop Mode:** Otomatis mendeteksi viewport Desktop (`980px`) di layar HP Android dan menyesuaikan skala `1:1` agar mengisi **100% layar penuh** dengan ukuran teks, ikon, dan tombol persis aplikasi YouTube Music Android.
- **Tampilan Persis Aplikasi Mobile:**
  - **Beranda:** Glow hangat di atas, chip mood horizontal, *Pilihan cepat* 4 baris swipeable, dan kartu album/mix horizontal.
  - **Eksplorasi:** 3 kartu pintasan (*Rilis baru*, *Tangga lagu*, *Jenis musik & suasana*), *Album & single terbaru*, serta grid genre bergaris warna.
  - **Koleksi:** Filter chip, *Musik yang Disukai*, dan daftar playlist/album/artis milik akun Google kamu.
  - **Cari:** Pencarian instan tanpa reload halaman (musik tetap jalan).
  - **Mini Player + Bottom Navigation** (*Beranda, Eksplorasi, Koleksi, Cari*).
  - **Now Playing Layar Penuh:** Latar ambient dari cover album, cover tajam `544×544`, tombol Suka/Tidak Suka, seekbar interaktif, kontrol penuh, dan sheet bawah **Berikutnya (Queue) / Lirik / Terkait**.
  - **Pengaturan Cepat di Dalam Aplikasi:** Ketuk ikon roda gigi di pojok kanan atas (praktis di Kiwi Browser Android).

## Cara Download & Pasang
1. Unduh file `.zip` dari halaman **Releases** (`v2.0.0`) atau klik **Code → Download ZIP**.
2. **Di Kiwi Browser (Android):**
   - Buka menu titik tiga (`⋮`) → **Extensions** → aktifkan **Developer mode**.
   - Klik **+(from .zip/.crx/.user.js)** lalu pilih file `.zip` yang baru diunduh (tidak perlu ekstrak manual di Kiwi!).
   - Buka `https://music.youtube.com` (aktif maupun nonaktif *Desktop site* keduanya akan tampil full-screen mobile!).
3. **Di Chrome / Edge / Brave (PC):**
   - Ekstrak file `.zip`, buka `chrome://extensions`, aktifkan **Developer mode**, klik **Load unpacked**, lalu pilih folder hasil ekstrak.
