# Video Peta Perjalanan

Skill untuk Claude yang mengubah daftar kota menjadi video peta 3D bergaya diorama kertas. Ada pin merah, nama kota, pesawat kertas, kereta, mobil, bis, kapal, musik, dan ringkasan jumlah negara dan kota.

![Contoh video](gambar/contoh-video.gif)

[Tonton contoh lengkapnya (MP4, dengan musik)](gambar/contoh-video.mp4)

- Rute dari ketikan sendiri atau dari file JSON Google Maps
- Mendatar 16:9 (YouTube, TV) atau tegak 9:16 (Reels, TikTok, Status WA)
- Durasi disarankan otomatis dari jumlah tempat
- 225 kota dengan bangunan atau ciri khasnya masing-masing
- Video dibuat di komputer sendiri, tanpa kredit layanan video

![Alur pembuatan](gambar/langkah-alur.png)

## Unduh

| File | Untuk siapa |
|---|---|
| [video-peta-perjalanan-skill.zip](unduh/video-peta-perjalanan-skill.zip) | Pengguna Claude |
| [video-peta-perjalanan-siap-pakai.zip](unduh/video-peta-perjalanan-siap-pakai.zip) | Dipakai tanpa AI, cukup klik file `.bat` |

Di halaman filenya, klik tombol **Download raw file**.

## Baca ini dulu: dipakai di mana?

Videonya dibuat oleh Chrome, Python, dan ffmpeg di komputer **Windows**. Jadi skill ini dipakai di **tab Code pada Claude Desktop** (sesi lokal) atau di **Claude Code**, bukan di chat biasa.

![Tempat memakai skill](gambar/langkah-tempat.png)

## 1. Siapkan komputer

![Yang perlu dipasang](gambar/langkah-siapkan.png)

1. Pasang [Google Chrome](https://www.google.com/chrome/).
2. Buka **PowerShell** dari menu Start, lalu jalankan dua perintah ini satu per satu:

   ```powershell
   winget install Python.Python.3.12
   ```

   ```powershell
   winget install Gyan.FFmpeg
   ```

3. Tutup lalu buka lagi PowerShell dan Claude supaya program barunya dikenali.
4. Pastikan keduanya terpasang. Perintah ini harus menampilkan nomor versi:

   ```powershell
   python --version; ffmpeg -version
   ```

## 2. Pasang skill

Pilih **salah satu** cara.

### Cara A: unggah ke Claude

![Mengunggah skill](gambar/langkah-unggah.png)

1. Unduh `video-peta-perjalanan-skill.zip`. Jangan diekstrak.
2. Di Claude, buka **Settings → Capabilities**, lalu nyalakan **Code execution and file creation**.
3. Buka **Plugins** di menu samping, atau [claude.ai/plugins](https://claude.ai/plugins).
4. Klik **Add → Upload plugin**, lalu pilih file ZIP tadi.
5. Buka **tab Code** di Claude Desktop dengan akun yang sama dan mulai sesi **lokal** baru. Skill yang aktif di akunmu ikut terbaca di sana. Kalau belum muncul, tunggu sekitar 10 menit lalu buka sesi baru.

Kalau menunya masih versi lama: **Customize → Skills → + → Create skill → Upload a skill**.

Petunjuk resmi: [Use Skills in Claude](https://support.claude.com/en/articles/12512180-use-skills-in-claude).

### Cara B: salin foldernya

![Letak folder skill](gambar/langkah-salin.png)

1. Unduh `video-peta-perjalanan-skill.zip` ke folder Downloads.
2. Jalankan di PowerShell:

   ```powershell
   Expand-Archive "$HOME\Downloads\video-peta-perjalanan-skill.zip" "$HOME\.claude\skills" -Force
   ```

3. Buka sesi baru di tab Code.

Petunjuk resmi: [Skills di Claude Code](https://code.claude.com/docs/en/skills).

### Cek sudah terpasang

Ketik `/video-peta-perjalanan` di tab Code. Kalau namanya muncul di daftar, skill siap dipakai.

## 3. Pakai skill

![Contoh percakapan](gambar/langkah-obrolan.png)

1. Di tab Code, pilih folder kerja, misalnya folder baru bernama `video-liburan`.
2. Ketik permintaanmu dengan bahasa biasa, misalnya:

   > Buatkan video perjalanan: Jakarta, Yogyakarta naik kereta, Bali, Singapura, Tokyo. Sisanya pesawat. Judulnya "Liburan Keluarga Kita 2027".

3. Jawab pertanyaan rasio dan durasi.
4. Lihat pratinjaunya. Kalau ada yang salah, sebutkan saja, misalnya "Bali naik kapal, bukan pesawat".
5. Tunggu videonya. Video 30 detik butuh sekitar 3 sampai 6 menit, tergantung komputermu dan program lain yang sedang berjalan.

Claude akan meminta izin saat menjalankan program di komputermu. Itu wajar.

### Contoh permintaan lain

- "Buat dari file Timeline.json ini, ambil perjalanan bulan Januari."
- "Ganti judulnya jadi Umrah Keluarga 2027."
- "Buat versi tegak untuk Reels, 30 detik."

### Hasil pratinjau

Satu gambar untuk tiap kota dan tiap perjalanan, sebelum videonya dibuat.

![Pratinjau mendatar](gambar/pratinjau-mendatar.jpg)

<details>
<summary>Lihat versi tegak 9:16</summary>

![Pratinjau tegak](gambar/pratinjau-tegak.jpg)

</details>

### Bangunan khas

![Contoh bangunan khas](gambar/bangunan-khas.jpg)

Kota yang belum ada di daftar dicarikan referensinya oleh Claude, lalu dibuatkan bangunannya. Bentuknya disederhanakan, jadi tidak persis sama dengan bangunan aslinya.

## Rute dari Google Maps

![Ekspor dari Google Maps](gambar/langkah-maps.png)

Kirim file JSON-nya ke komputer, lalu sebutkan lokasinya ke Claude. Periksa lagi daftar tempatnya, karena Google kadang salah mencatat kendaraan.

> **Penting:** file itu berisi riwayat lokasi pribadimu. Jangan mengunggahnya ke GitHub atau membagikannya.

## Tanpa AI

![Memakai file bat](gambar/langkah-bat.png)

Unduh dan ekstrak `video-peta-perjalanan-siap-pakai.zip`, isi `timeline.txt`, lalu klik dua kali `1-CEK.bat` dan `2-BUAT-VIDEO.bat`.

![Format timeline.txt](gambar/langkah-format.png)

Mau dibantu Gemini atau ChatGPT menulis `timeline.txt`? Salin isi `PROMPT-UNTUK-AI-LAIN.txt` ke sana.

## Kalau ada masalah

| Masalah | Yang dilakukan |
|---|---|
| Skill tidak muncul | Buka sesi baru. Untuk Cara B, pastikan ada file `.claude\skills\video-peta-perjalanan\SKILL.md` dan foldernya tidak dobel. |
| `ffmpeg belum terpasang` | Ulangi langkah 1, lalu tutup dan buka lagi Claude atau jendelanya. |
| `Python belum terpasang` | Pasang Python, lalu buka ulang jendelanya. |
| Claude bilang tidak bisa merender | Kamu kemungkinan memakai chat biasa atau sesi cloud. Pindah ke tab Code, sesi lokal. |
| Kota tidak dikenal | Di tab Code, minta Claude menambahkannya. Tanpa AI, tulis koordinatnya: `Nama Tempat @ lintang, bujur`. |
| `BELUM DIPILIH` | Isi `Rasio:` dan `Durasi:` di `timeline.txt`, atau jalankan `1-CEK.bat`. |
| Peta tidak muncul | Periksa internet. Peta, huruf, dan pustaka 3D diunduh saat video dibuat. |

## Isi repositori

```text
README.md                 panduan ini
gambar/                   ilustrasi dan video contoh
unduh/                    dua file ZIP
video-peta-perjalanan/    isi skill
```

Dibuat dengan [Three.js](https://threejs.org/), [GSAP](https://gsap.com/), [world-atlas](https://github.com/topojson/world-atlas), dan [ffmpeg](https://ffmpeg.org/). Ini proyek pribadi, bukan produk resmi Anthropic atau Google.
