# buktirapi-app

BuktiRapi membantu pengguna mengarsipkan bukti digital, menyusun kronologi, dan menyiapkan dossier perkara. Pembelian Basic atau Assist dilakukan per perkara saat pengguna ingin mengunduh PDF.

## Menyiapkan data demo

Gunakan MySQL 8.0.13+ atau MariaDB 10.4.32 bawaan XAMPP, serta Node.js 22.12+. Buat database pengembangan kosong bernama `buktirapi`. Di XAMPP, jalankan modul MySQL dan gunakan port yang tercantum di panel. Dari root repositori, jalankan impor berikut dengan akun yang berhak membuat tabel. Ganti `PENGGUNA_MYSQL` dengan nama akun.

```powershell
mysql --default-character-set=utf8mb4 -u PENGGUNA_MYSQL -p buktirapi -e "SOURCE src_web/database/schema.sql"
if ($LASTEXITCODE -ne 0) { throw 'Impor skema gagal.' }
mysql --default-character-set=utf8mb4 -u PENGGUNA_MYSQL -p buktirapi -e "SOURCE src_web/database/seed.sql"
if ($LASTEXITCODE -ne 0) { throw 'Impor seed gagal.' }
```

Jalankan seed sekali di database demo. Pada klien XAMPP, tambahkan `--abort-source-on-error` pada kedua perintah `mysql` agar klien juga berhenti saat perintah di dalam file gagal. Jika `mysql` tidak ada di PATH, panggil `& C:/xampp/mysql/bin/mysql.exe` dengan argumen yang sama. Dari PowerShell, salin tiga berkas bukti demo ke jalur yang dirujuk oleh skema.

```powershell
New-Item -ItemType Directory -Force src_web/backend/uploads/demo
Copy-Item src_web/database/demo/*.txt src_web/backend/uploads/demo/
```

Jika database dari tahap sebelumnya sudah ada, jalankan kembali **perintah impor skema saja** untuk menambahkan tabel pendaftaran, checkout, konsultasi, dan hak admin. Jangan jalankan seed ulang. Salin lampiran demo jika belum tersedia. Jalur bawaan penyimpanan bukti adalah `src_web/backend/uploads/`.

## Menjalankan aplikasi

Di terminal pertama, masuk ke backend, salin konfigurasi contoh, dan isi `DB_USER`, `DB_PASSWORD`, `DB_NAME`, serta port sesuai instalasi lokal. Isi `JWT_SECRET` dengan nilai acak minimal 32 byte dan simpan hanya di `.env`. Gunakan `node -p "require('node:crypto').randomBytes(32).toString('hex')"` untuk membuat nilai lokal.

```powershell
Set-Location src_web/backend
Copy-Item .env.example .env
npm.cmd ci
npm.cmd run dev
```

Di terminal kedua, dari root repositori, jalankan frontend. Proxy Vite meneruskan `/api` ke backend di port 3001. Jika port backend diubah, atur `BUKTIRAPI_API_TARGET` ke URL backend sebelum menjalankan Vite.

```powershell
Set-Location src_web/frontend
npm.cmd ci
npm.cmd run dev
```

Buka URL lokal yang dicetak Vite. Masuk dengan `demo@buktirapi.test` dan kata sandi `BuktiRapiDemo2026!`. Dashboard mengambil perkara laptop dari database dan menampilkan nominal kerugiannya. Akun lama bisa masuk tanpa mengisi ulang nomor HP.

Pilih **Vault** pada sidebar untuk melihat tiga lampiran demo. Unggah berkas bukti transfer simulasi dalam format PDF atau TXT UTF-8. Baris baru langsung muncul dengan ukuran, waktu unggah WIB, dan SHA-256. Tombol **Unduh** mengambil berkas melalui API yang memeriksa hak akses.

1. Buka **Organizer**, ubah kategori, tag, atau catatan `bukti-transfer.txt`, lalu cari atau saring berdasarkan label tersebut.
2. Buka **Timeline** untuk melihat kejadian 12 dan 14 Oktober 2026. Tambahkan kejadian konfirmasi pembayaran, isi tanggal dan jam WIB, lalu pilih bukti transfer.
3. Buka **Summary** dan pilih **Unduh dossier PDF** untuk memulai checkout. Pilih **Basic (Rp49.000)** atau **Assist (Rp249.000)**, lalu unggah contoh bukti pembayaran berupa JPG, PNG, atau PDF.

## Buat akun admin

Setelah skema diperbarui, jalankan dari direktori backend:

```powershell
npm.cmd run create-admin -- admin-demo@buktirapi.test "Admin BuktiRapi"
```

Gunakan email yang belum terdaftar. Perintah ini membuat akun khusus dan menampilkan kata sandi acak sekali di terminal. Masuk dari formulir login yang sama untuk membuka **Dashboard admin**. Pendaftaran publik selalu membuat akun biasa.

## Demo checkout dan konsultasi

1. Sebagai pengguna, pilih paket dari **Summary**. Jika `src_web/backend/payment-assets/qris.png` tersedia, checkout menampilkan QRIS itu kepada pemilik perkara. Untuk demo tanpa transfer, gunakan contoh bukti; untuk pembayaran sungguhan, unggah bukti transaksi setelah membayar sesuai nominal pesanan.
2. Masuk sebagai admin dari browser atau profil yang berbeda. Di **Verifikasi pembayaran**, unduh bukti, lalu setujui atau tolak dengan alasan. Bukti yang ditolak bisa diunggah ulang oleh pengguna.
3. Sebagai pengguna, klik **Cek status pembayaran**, lalu unduh dossier PDF setelah disetujui. Untuk Assist, boleh langsung unduh tanpa menunggu konsultasi.
4. Untuk Assist, isi nomor WhatsApp, ringkasan, dan pilihan jadwal (WIB) di **Connect Lawyer**. Setelah pengajuan tersimpan, buka pesan yang sudah terisi ke WhatsApp admin dan tekan **Kirim**. Admin dapat memperbarui status dengan catatan melalui **Permohonan konsultasi**. Pengguna melihat keputusan melalui **Cek status konsultasi**.

Ruang kerja kolaborasi yang sudah dimiliki akun lama tidak dihapus, tetapi Firm/Team tidak lagi ditawarkan sebagai paket.
Gambar QRIS disediakan per instalasi dan tidak disimpan di Git. QRIS tidak mengonfirmasi transaksi secara otomatis; admin tetap memverifikasi bukti.

Alur kode berjalan dari halaman React ke layanan API, route Express, controller, dan model SQL. Lihat [ERD](src_web/database/erd.md) dan [kontrak API](src_web/backend/api-contract.md).

## Deploy ke Railway

1. Hubungkan branch `main` ke layanan aplikasi. Gunakan root repositori (`/`) dan biarkan perintah build/start bawaan agar Railway memakai [Dockerfile](./Dockerfile). Satu layanan menyajikan React dan `/api`.
2. Tambahkan layanan MySQL ke proyek yang sama. Pada layanan **aplikasi**, isi Variables berikut jika nama layanan database adalah `MySQL`. Ganti nama dalam referensi bila layanan database memakai nama lain.

   ```text
   DB_HOST=${{MySQL.MYSQLHOST}}
   DB_PORT=${{MySQL.MYSQLPORT}}
   DB_USER=${{MySQL.MYSQLUSER}}
   DB_PASSWORD=${{MySQL.MYSQLPASSWORD}}
   DB_NAME=${{MySQL.MYSQLDATABASE}}
   BUKTIRAPI_UPLOADS_DIR=/data/uploads
   BUKTIRAPI_QRIS_PATH=/data/payment-assets/qris.png
   ```

   Isi `JWT_SECRET` dengan rahasia baru minimal 32 byte di Railway. Jangan salin kredensial lokal atau menetapkan `PORT` lokal; aplikasi menggunakan port dari Railway.

   Di **Console layanan MySQL**, jalankan `cat /var/lib/mysql/ca.pem`. Salin blok sertifikat lengkap dari `BEGIN CERTIFICATE` hingga `END CERTIFICATE` (termasuk kedua penandanya) sebagai nilai multiline **`DB_TLS_CA`** di **Variables layanan aplikasi**. Gunakan hanya CA publik dari instans MySQL tersebut, bukan berkas kunci privat. Driver memverifikasi sertifikat server terhadap CA itu; jangan aktifkan pengambilan kunci publik tanpa verifikasi.
3. Pasang volume khusus ke layanan aplikasi dengan mount path `/data`. Ini terpisah dari volume MySQL. Biarkan MySQL di jaringan privat. Setelah layanan aplikasi berjalan, buat domain publik dari **Settings → Networking**.
4. Di shell layanan aplikasi, jalankan `node scripts/init-database.js` untuk membuat tabel. Untuk mengisi **database kosong khusus demo**, gunakan `node scripts/init-database.js --demo` sekali sebagai gantinya, lalu salin lampiran dummy dengan `mkdir -p /data/uploads/demo && cp ../database/demo/*.txt /data/uploads/demo/`. Jangan ulangi seed pada database berisi data. Buat admin dengan `node scripts/create-admin.js admin-demo@buktirapi.test` dan simpan kata sandi yang dicetak di tempat pribadi.
5. Opsional: untuk pembayaran nyata, salin QRIS resmi ke jalur di atas lewat akses volume; jangan commit QRIS. Untuk demo tanpa transfer, gunakan berkas contoh sebagai bukti simulasi.

Untuk deployment yang sudah memakai database sebelumnya, terapkan skema baru dengan `node scripts/init-database.js` **tanpa `--demo`**. Tabel kontak konsultasi ditambahkan tanpa mengubah pengajuan lama atau melakukan seed ulang.
