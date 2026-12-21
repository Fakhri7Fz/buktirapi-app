# Kontrak REST API BuktiRapi

Prefix API adalah `/api`. Respons menggunakan JSON. Endpoint privat memakai header `Authorization: Bearer <accessToken>`. Backend mengambil identitas pemilik dari klaim `sub` JWT yang telah diverifikasi. ID di API berupa angka. Waktu unggah keluar dalam ISO 8601 UTC, sedangkan tanggal bukti memakai `YYYY-MM-DD`.

## POST /api/auth/login

Kirim `Content-Type: application/json` dengan isi berikut. Nilai ini sesuai akun demo lokal.

```json
{"email":"demo@buktirapi.test","password":"BuktiRapiDemo2026!"}
```

Backend merapikan dan menormalkan email ke huruf kecil. Kata sandi diperiksa dalam bentuk aslinya terhadap hash scrypt. Format penyimpanan hash adalah `scrypt:<salt-hex>:<digest-hex>`. Scrypt memakai teks salt heksadesimal dan menghasilkan digest 64 byte dengan parameter standar Node.js. Bandingkan digest menggunakan `timingSafeEqual`. Token berlaku satu jam dan memuat ID pengguna sebagai string di `sub`.

Respons `200 OK`

```json
{
  "accessToken": "<jwt>",
  "expiresIn": 3600,
  "user": {"id":1,"name":"Pengguna Demo BuktiRapi","email":"demo@buktirapi.test","isAdmin":false}
}
```

`400 INVALID_INPUT` berlaku untuk format email atau payload yang tidak valid. `401 INVALID_CREDENTIALS` menggunakan pesan yang sama untuk email yang tidak terdaftar dan kata sandi keliru.

## GET /api/cases

Mengembalikan perkara yang dimiliki pengguna atau yang mencatat pengguna sebagai anggota, diurutkan dari yang terbaru berdasarkan `created_at` lalu `id`. `accessRole` bernilai `owner` atau `member`. Pemilih perkara memakai status `active` dari hasil ini. Jika belum ada perkara, respons tetap `200 OK` dengan `data: []`.

```json
{
  "data": [
    {"id":1,"title":"Sengketa pembelian laptop online","status":"active","lossAmountIdr":8500000,"accessRole":"owner"}
  ]
}
```

`401 UNAUTHORIZED` berlaku jika token hilang, tidak valid, atau kedaluwarsa.

## POST /api/cases

Kirim JSON dengan `title` (maksimal 160 karakter), `description` (maksimal 2.000 karakter), dan `lossAmountIdr` (bilangan bulat 0 hingga 4294967295). Ketiganya wajib untuk perkara baru. Pemilik berasal dari JWT dan status awal adalah `active`.

```json
{"title":"Sengketa pembelian laptop online","description":"Pesanan belum diterima.","lossAmountIdr":8500000}
```

Respons `201 Created`:

```json
{"data":{"id":2,"title":"Sengketa pembelian laptop online","status":"active","lossAmountIdr":8500000,"accessRole":"owner"}}
```

`400 INVALID_INPUT` berlaku untuk payload yang tidak valid. `401 UNAUTHORIZED` berlaku jika sesi tidak valid. Pembuatan perkara tidak memerlukan pembelian dossier.

## Akses Vault

Tiga endpoint Vault memerlukan perkara aktif dan token pengguna yang merupakan pemilik perkara atau tercatat di `case_members`. Pengguna tanpa akses dan ID perkara yang tidak ditemukan menerima `404 CASE_NOT_FOUND`. Pengguna berhak yang membuka perkara arsip menerima `409 CASE_ARCHIVED`.

### GET /api/cases/:caseId/evidences

`200 OK` mengembalikan `{"data":[...]}` dengan bentuk entri yang sama seperti respons unggah di bawah. Hasil diurutkan dari unggahan terbaru. Perkara yang belum memiliki bukti mengembalikan `{"data":[]}`.

### POST /api/cases/:caseId/evidences

Kirim `multipart/form-data` untuk satu berkas. API memeriksa token, keanggotaan atau kepemilikan, serta status perkara sebelum menerima isi unggahan.

| Field | Aturan |
| --- | --- |
| `file` | Wajib. Satu file nonkosong, maksimal 25 MiB. Format JPG, PNG, PDF, MP4, dan TXT UTF-8 untuk ekspor chat. Backend mencocokkan ekstensi dengan tanda tangan awal pada berkas biner atau memeriksa validitas UTF-8 pada TXT. |
| `categoryId` | Opsional. ID kategori yang ada. |
| `evidenceDate` | Wajib. Tanggal kalender dengan format `YYYY-MM-DD`. |
| `source` | Wajib. Asal bukti, maksimal 160 karakter. |
| `notes` | Wajib. Catatan, maksimal 2.000 karakter. |

Backend menghitung ukuran dan SHA-256 dari byte asli serta merekam waktu unggah dalam UTC. Simpan file dengan nama internal yang dibuat server. Jika pencatatan metadata gagal, hapus berkas yang baru disimpan. Setiap unggahan yang berhasil merupakan satu catatan bukti terpisah.

Respons `201 Created` berikut memakai ukuran dan hash ilustratif.

```json
{
  "data": {
    "id": 4,
    "caseId": 1,
    "originalName": "bukti-transfer.pdf",
    "mimeType": "application/pdf",
    "sizeBytes": 18240,
    "sha256": "bf4e4e1b5a8d0dd8b1524b7c4423f142029ab514f95d04800e039f42808d0d5b",
    "uploadedAt": "2026-12-01T03:15:00.000Z",
    "categoryId": 2,
    "evidenceDate": "2026-10-12",
    "source": "Mutasi rekening",
    "notes": "Pelunasan laptop"
  }
}
```

| Status | Kode | Kondisi |
| --- | --- | --- |
| 400 | `INVALID_INPUT` | ID, multipart, berkas, atau metadata yang wajib divalidasi tidak sesuai. |
| 401 | `UNAUTHORIZED` | Token hilang, tidak valid, atau kedaluwarsa. |
| 404 | `CASE_NOT_FOUND` | Perkara tidak ada atau pengguna tidak memiliki akses. |
| 409 | `CASE_ARCHIVED` | Perkara sudah diarsipkan. |
| 413 | `FILE_TOO_LARGE` | Berkas melampaui 25 MiB. |
| 415 | `UNSUPPORTED_FILE_TYPE` | Format berkas tidak didukung atau isi tidak cocok dengan ekstensi. |

### GET /api/cases/:caseId/evidences/:evidenceId/download

`200 OK` mengirim isi berkas sebagai lampiran dengan nama asli. `404 EVIDENCE_NOT_FOUND` berlaku jika bukti tidak tercatat pada perkara tersebut atau berkas fisiknya tidak tersedia. Permintaan unduh memakai token yang sama dengan daftar bukti.

## Organizer

`GET /api/cases/:caseId/organizer` mengembalikan `data.categories` (pasangan `id` dan `name`) serta `data.evidences` (metadata Vault ditambah `category` dan array nama `tags`). Frontend memakai data ini untuk pencarian dan filter.

`PATCH /api/cases/:caseId/evidences/:evidenceId/labels` menerima kategori, catatan, dan 1–12 tag. Contoh: `{"categoryId":2,"notes":"Pembayaran terkonfirmasi","tags":["Transaksi","Bank"]}`. Maksimal 60 karakter per tag dan 2.000 karakter untuk catatan. Respons `200 OK` mengembalikan daftar Organizer terkini. Kategori yang tidak tersedia menghasilkan `400 INVALID_CATEGORY`. ID bukti di luar perkara menghasilkan `404 EVIDENCE_NOT_FOUND`.

## Timeline

`GET /api/cases/:caseId/timeline` mengembalikan `data` berupa daftar kejadian dan array `evidences` pada setiap kejadian. Tanggal `eventDate` berbentuk `YYYY-MM-DD`, sedangkan `eventTime` berbentuk `HH:mm:ss` atau `null`. Kejadian diurutkan menurut tanggal, jam, lalu ID. Pada tanggal yang sama, kejadian tanpa jam berada di akhir.

`POST /api/cases/:caseId/timeline` menerima judul, uraian, tanggal, jam WIB, dan 1–50 ID bukti pada perkara aktif. Jam kejadian terpisah dari waktu unggah.

```json
{
  "title": "Pembayaran laptop terkonfirmasi",
  "description": "Pembayaran sebesar Rp8.500.000.",
  "eventDate": "2026-10-12",
  "eventTime": "09:15",
  "evidenceIds": [2]
}
```

`201 Created` mengembalikan `{"data":{"id":3}}`. Bukti yang tidak ditemukan dalam perkara menghasilkan `400 INVALID_EVIDENCE` dan membatalkan penyimpanan kejadian.

## Summary

`GET /api/cases/:caseId/summary/pdf` mengembalikan PDF tanpa watermark paket lama setelah pesanan perkara berstatus `verified`. Jika belum, responsnya `402 PAYMENT_REQUIRED`. PDF memuat metadata perkara, bukti beserta SHA-256, kategori, tag, catatan, dan kronologi.

Organizer, Timeline, dan Summary memakai pemeriksaan sesi, kepemilikan atau keanggotaan, dan status perkara yang sama dengan Vault.

## Checkout dan pengajuan konsultasi

- `GET /api/cases/:caseId/checkout` mengembalikan `data.order` dan `data.consultation` (keduanya bisa `null`). Anggota perkara hanya melihat status pembayaran.
- `PUT /api/cases/:caseId/checkout` menerima `{ "packageCode": "basic" }` atau `assist` dari pemilik perkara. Server menentukan nominal 49.000 atau 249.000 rupiah. Paket dikunci saat bukti sedang ditinjau atau sudah diverifikasi.
- `GET /api/cases/:caseId/checkout/qris` mengirim gambar `image/png` kepada pemilik perkara saat pesanan menunggu bukti atau bukti ditolak. Jika aset lokal belum tersedia, API mengembalikan `404 QRIS_UNAVAILABLE`. Gambar tidak mengubah status pesanan.
- `POST /api/cases/:caseId/checkout/proof` menerima multipart dengan `packageCode` dan `proof` (JPG, PNG, atau PDF; maksimal 2 MiB). Pengunggahan dari pemilik hanya berlaku pada status `awaiting_proof` atau `rejected`, lalu status menjadi `under_review`.
- `POST /api/cases/:caseId/consultation` mewajibkan `description`, `preferredAt` (`YYYY-MM-DDTHH:mm`, WIB), dan `whatsapp` (8–15 digit dengan awalan `+` yang diperbolehkan). Hanya pemilik dengan Assist terverifikasi yang bisa mengajukan. Pengiriman ulang tidak membuat pengajuan kedua. Aplikasi membuka pesan WhatsApp setelah pengajuan tersimpan; tidak mengirimkannya otomatis.

Tidak ada rute pengguna untuk menyetujui pembayaran atau memperbarui hasil konsultasi.

## Dashboard admin

Semua rute di bawah memerlukan token sesi dan hak admin yang diperiksa ulang di database. Sesi pengguna biasa mendapat `403 ADMIN_REQUIRED`.

| Rute | Fungsi |
| --- | --- |
| `GET /api/admin/payments` | Daftar pesanan `under_review`, tanpa byte berkas. |
| `GET /api/admin/payments/:caseId/proof?submittedAt=...` | Unduh bukti dengan nilai `submittedAt` persis dari antrean. |
| `PATCH /api/admin/payments/:caseId` | Kirim `submittedAt`, `status` (`verified` atau `rejected`), dan `note`. |
| `GET /api/admin/consultations` | Daftar pengajuan dengan ringkasan, jadwal WIB, nomor WhatsApp bila tersedia, status, dan catatan. |
| `PATCH /api/admin/consultations/:caseId` | Kirim `previousStatus`, `status` baru (`in_progress`, `completed`, atau `rejected`), dan `note`. Pengajuan yang selesai atau ditolak tidak dapat diubah lagi. |

Catatan wajib untuk setiap keputusan, maksimal 500 karakter. Jika pengajuan sudah berubah sejak ditampilkan, API mengembalikan `409 REVIEW_CHANGED`, sehingga keputusan admin berlaku hanya pada bukti atau status yang dilihat.

## Pendaftaran

`POST /api/auth/register` menerima `name`, `email`, `phone`, `password` (12–1024 karakter), dan `privacyAccepted: true`. Persetujuan dicatat dengan waktu server. Respons `201 Created` memakai format sesi login. Email yang sudah dipakai menghasilkan `409 EMAIL_ALREADY_REGISTERED`.

## Ruang kerja lama (Firm/Team)

| Metode dan rute | Fungsi |
| --- | --- |
| `GET /api/workspace` | Mengembalikan `canManage`, ruang kerja `owned` beserta anggota dan `caseIds`, serta daftar `joined`. |
| `POST /api/workspace` | Membuat satu ruang kerja untuk akun Firm/Team. Kirim `{ "name": "..." }`. |
| `POST /api/workspace/members` | Menambahkan akun yang sudah terdaftar. Kirim `{ "email": "..." }`. |
| `DELETE /api/workspace/members/:memberId` | Menghapus anggota beserta seluruh akses perkara yang diberikan ruang kerja. |
| `PUT /api/workspace/members/:memberId/cases/:caseId` | Menugaskan anggota ke perkara aktif milik pemilik ruang kerja. |
| `DELETE /api/workspace/members/:memberId/cases/:caseId` | Mencabut akses anggota ke perkara tersebut. |

Rute pengelolaan memeriksa paket dan ID pemilik dari server. Anggota yang ditugaskan mendapat `accessRole: "member"` pada daftar perkara serta akses pada Vault, Organizer, Timeline, dan Summary. Akses lewat penugasan dinonaktifkan ketika paket pemilik ruang kerja berubah dari Firm/Team.

## Akses tautan dossier lama

`GET` dan `POST /api/cases/:caseId/lawyer-shares` hanya tersedia bagi pemilik perkara aktif. Pembuatan dan pembukaan tautan memerlukan Assist terverifikasi; daftar dan pencabutan tetap tersedia melalui API pemilik. Untuk membuat tautan, kirim `{ "recipient": "Nama advokat atau LBH", "expiresInHours": 24 }`. Durasi yang diterima adalah 1, 24, 72, atau 168 jam. `201 Created` mengembalikan `id`, `token`, dan `expiresAt`.

`GET /api/lawyer-access/pdf` menerima token akses sementara sebagai `Authorization: Bearer <token>`. Tautan menyimpan token di fragmen `#/lawyer/<token>`, sementara database hanya menyimpan hash token. Respons hanya berisi snapshot PDF. Token salah, tautan kedaluwarsa atau dicabut, dan perkara arsip menghasilkan `404 SHARE_NOT_FOUND`. Token tautan memiliki ruang akses terpisah dari JWT akun.

`DELETE /api/cases/:caseId/lawyer-shares/:shareId` mencabut tautan dan mengosongkan snapshot. `PUT /api/cases/:caseId/lawyer-shares/:shareId/referral` menerima `{ "amountIdr": 75000 }` untuk mencatat atau mengoreksi nominal satu rujukan pada akun Free atau Pro Personal. Nominal nol dapat digunakan untuk rujukan tanpa komisi.

Semua endpoint memakai bentuk respons kesalahan yang sama. Jika terjadi kegagalan internal, gunakan `500 INTERNAL_ERROR` dengan pesan umum.

```json
{"error":{"code":"CASE_NOT_FOUND","message":"Perkara tidak ditemukan."}}
```
