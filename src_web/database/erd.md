# Rancangan data BuktiRapi

```mermaid
erDiagram
    USERS ||--o| ADMIN_ACCOUNTS : diberi_hak_admin
    USERS ||--o| USER_REGISTRATION : menyetujui_privasi
    USERS ||--o{ CASES : memiliki
    CASES ||--o| DOSSIER_ORDERS : membeli
    DOSSIER_ORDERS ||--o| CONSULTATION_REQUESTS : membuka_pengajuan
    CONSULTATION_REQUESTS ||--o| CONSULTATION_CONTACTS : memiliki_nomor_whatsapp
    USERS ||--o{ CASE_MEMBERS : tercatat
    CASES ||--o{ CASE_MEMBERS : mencakup
    USERS ||--o| WORKSPACES : mengelola
    WORKSPACES ||--o{ WORKSPACE_MEMBERS : memiliki
    USERS ||--o{ WORKSPACE_MEMBERS : bergabung
    WORKSPACE_MEMBERS ||--o{ WORKSPACE_CASE_MEMBERS : ditugaskan
    CASES ||--o{ WORKSPACE_CASE_MEMBERS : memberi_akses
    CASES ||--o{ LAWYER_SHARES : dibagikan
    LAWYER_SHARES ||--o| LAWYER_REFERRALS : mencatat
    USERS ||--o{ EVIDENCES : mengunggah
    CASES ||--o{ EVIDENCES : menyimpan
    CASES ||--o{ TAGS : mengelompokkan
    CASES ||--o{ TIMELINES : mencatat
    CATEGORIES o|--o{ EVIDENCES : mengategorikan
    EVIDENCES ||--o{ EVIDENCE_TAGS : diberi
    TAGS ||--o{ EVIDENCE_TAGS : menandai
    TIMELINES ||--o{ TIMELINE_EVIDENCES : menautkan
    EVIDENCES ||--o{ TIMELINE_EVIDENCES : mendukung
```

- Satu pengguna bisa memiliki beberapa perkara dan menyusunnya sebelum membayar. Pembelian Basic atau Assist disimpan per perkara di `dossier_orders`. Bukti pembayaran hanya dicatat untuk verifikasi; pengguna tidak dapat memverifikasi pesanan sendiri.
- Pemilik dan pengguna di `case_members` dapat membaca serta mengunggah bukti pada perkara aktif. PDF hanya tersedia setelah pembayaran perkara terverifikasi. Pemilik Assist dapat mengirim satu pengajuan konsultasi dengan status terpisah.
- Pemilik Firm/Team mengelola satu ruang kerja. Anggota ruang kerja memperoleh akses setelah ada tugas di `workspace_case_members`. Foreign key gabungan mencabut tugas tersebut ketika keanggotaan dihapus. Pemberian akses lama melalui `case_members` tetap berlaku sesuai relasinya sendiri.
- Connect Lawyer menyimpan hash token, batas akses, dan snapshot dossier pada `lawyer_shares`. Saat akses dicabut, snapshot dihapus dari baris tersebut dan riwayat tautan tetap tercatat. `lawyer_referrals` menyimpan satu nominal rupiah per tautan untuk pencatatan rujukan Personal.
- Satu bukti punya satu pengunggah, satu perkara, nol atau satu kategori, dan dapat memiliki beberapa tag. Beberapa bukti bisa mendukung satu kejadian, dan satu bukti bisa mendukung beberapa kejadian. Foreign key gabungan memastikan tautan hanya berlaku dalam perkara yang sama.
- Organizer menyimpan kategori dan catatan di `evidences` serta label di `tags` dan `evidence_tags`. Timeline menyimpan kejadian dan tautannya dalam satu transaksi. Summary membaca metadata, bukti, label, dan kronologi dari satu snapshot saat membuat PDF.
- Metadata dan SHA-256 disimpan di MySQL. `storage_key` menunjuk ke berkas relatif terhadap `backend/uploads/`. Basis data menyimpan waktu unggah dalam UTC. Tanggal bukti dan tanggal kejadian mengikuti kalender yang dimasukkan pengguna. Jam kejadian opsional dan tetap kosong pada demo karena sumber hanya mencantumkan tanggal.
- Kolom paket akun lama dipertahankan untuk menjaga akses ruang kerja yang sudah ada. Paket yang ditawarkan ke pengguna disimpan di pesanan dossier, bukan di akun.

## Data demo

Pada 12 Oktober 2026, pembeli membayar Rp8.500.000 setelah penjual mengonfirmasi stok laptop. Bukti pendukungnya adalah chat dan bukti transfer. Pada 14 Oktober 2026, nomor resi yang diberikan penjual tidak ditemukan dan penjual mulai sulit dihubungi. Bukti pendukungnya adalah hasil cek resi. Ketiga berkas teks di `demo/` berisi simulasi, dengan ukuran dan SHA-256 yang sesuai dengan seed.
