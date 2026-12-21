-- Jalankan pada database MySQL 8 yang sudah dibuat dan dipilih.
-- Akun menyimpan identitas, kredensial, dan paket lama untuk kompatibilitas ruang kerja.
CREATE TABLE IF NOT EXISTS users (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(120) NOT NULL,
    email VARCHAR(254) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    plan ENUM('free', 'pro_personal', 'firm_team') NOT NULL DEFAULT 'free',
    created_at DATETIME(3) NOT NULL DEFAULT (UTC_TIMESTAMP(3))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Satu akun dapat memiliki beberapa perkara; checkout tersimpan di tabel tersendiri.
CREATE TABLE IF NOT EXISTS cases (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    owner_id INT UNSIGNED NOT NULL,
    title VARCHAR(160) NOT NULL,
    description TEXT,
    loss_amount_idr INT UNSIGNED,
    status ENUM('active', 'archived') NOT NULL DEFAULT 'active',
    created_at DATETIME(3) NOT NULL DEFAULT (UTC_TIMESTAMP(3)),
    KEY idx_cases_owner_status (owner_id, status),
    FOREIGN KEY (owner_id) REFERENCES users (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Penetapan anggota memberi akses ke satu perkara tanpa memindahkan kepemilikan.
CREATE TABLE IF NOT EXISTS case_members (
    case_id INT UNSIGNED NOT NULL,
    user_id INT UNSIGNED NOT NULL,
    PRIMARY KEY (case_id, user_id),
    FOREIGN KEY (case_id) REFERENCES cases (id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Satu ruang kerja dikelola oleh pemilik paket Firm/Team.
CREATE TABLE IF NOT EXISTS workspaces (
    owner_id INT UNSIGNED PRIMARY KEY,
    name VARCHAR(120) NOT NULL,
    FOREIGN KEY (owner_id) REFERENCES users (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS workspace_members (
    owner_id INT UNSIGNED NOT NULL,
    user_id INT UNSIGNED NOT NULL,
    PRIMARY KEY (owner_id, user_id),
    FOREIGN KEY (owner_id) REFERENCES workspaces (owner_id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Penghapusan anggota langsung mencabut semua akses yang diberikan ruang kerja tersebut.
CREATE TABLE IF NOT EXISTS workspace_case_members (
    case_id INT UNSIGNED NOT NULL,
    owner_id INT UNSIGNED NOT NULL,
    user_id INT UNSIGNED NOT NULL,
    PRIMARY KEY (case_id, user_id),
    FOREIGN KEY (case_id) REFERENCES cases (id) ON DELETE CASCADE,
    FOREIGN KEY (owner_id, user_id) REFERENCES workspace_members (owner_id, user_id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS categories (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(80) NOT NULL UNIQUE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Simpan metadata dan hash di database; storage_key menunjuk berkas asli.
CREATE TABLE IF NOT EXISTS evidences (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    case_id INT UNSIGNED NOT NULL,
    uploaded_by INT UNSIGNED NOT NULL,
    category_id INT UNSIGNED,
    original_name VARCHAR(255) NOT NULL,
    storage_key VARCHAR(255) NOT NULL UNIQUE,
    mime_type VARCHAR(100) NOT NULL,
    size_bytes INT UNSIGNED NOT NULL,
    sha256 CHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    evidence_date DATE,
    source VARCHAR(160),
    notes TEXT,
    uploaded_at DATETIME(3) NOT NULL DEFAULT (UTC_TIMESTAMP(3)),
    UNIQUE KEY uq_evidence_case (case_id, id),
    FOREIGN KEY (case_id) REFERENCES cases (id),
    FOREIGN KEY (uploaded_by) REFERENCES users (id),
    FOREIGN KEY (category_id) REFERENCES categories (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS tags (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    case_id INT UNSIGNED NOT NULL,
    name VARCHAR(60) NOT NULL,
    UNIQUE KEY uq_tag_name (case_id, name),
    UNIQUE KEY uq_tag_case (case_id, id),
    FOREIGN KEY (case_id) REFERENCES cases (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Tanggal kejadian menggunakan kalender pengguna. Jam boleh tidak diketahui.
CREATE TABLE IF NOT EXISTS timelines (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    case_id INT UNSIGNED NOT NULL,
    event_date DATE NOT NULL,
    event_time TIME,
    title VARCHAR(160) NOT NULL,
    description TEXT,
    UNIQUE KEY uq_timeline_case (case_id, id),
    KEY idx_timeline_order (case_id, event_date, event_time),
    FOREIGN KEY (case_id) REFERENCES cases (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Foreign key gabungan menjaga agar tag, kejadian, dan bukti berasal dari perkara yang sama.
CREATE TABLE IF NOT EXISTS evidence_tags (
    case_id INT UNSIGNED NOT NULL,
    evidence_id INT UNSIGNED NOT NULL,
    tag_id INT UNSIGNED NOT NULL,
    PRIMARY KEY (case_id, evidence_id, tag_id),
    FOREIGN KEY (case_id, evidence_id) REFERENCES evidences (case_id, id) ON DELETE CASCADE,
    FOREIGN KEY (case_id, tag_id) REFERENCES tags (case_id, id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS timeline_evidences (
    case_id INT UNSIGNED NOT NULL,
    timeline_id INT UNSIGNED NOT NULL,
    evidence_id INT UNSIGNED NOT NULL,
    PRIMARY KEY (case_id, timeline_id, evidence_id),
    FOREIGN KEY (case_id, timeline_id) REFERENCES timelines (case_id, id) ON DELETE CASCADE,
    FOREIGN KEY (case_id, evidence_id) REFERENCES evidences (case_id, id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Tautan menyimpan hash token dan salinan PDF saat izin dibuat.
CREATE TABLE IF NOT EXISTS lawyer_shares (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    case_id INT UNSIGNED NOT NULL,
    owner_id INT UNSIGNED NOT NULL,
    recipient VARCHAR(120) NOT NULL,
    token_hash BINARY(32) NOT NULL UNIQUE,
    pdf_snapshot MEDIUMBLOB,
    created_at DATETIME(3) NOT NULL DEFAULT (UTC_TIMESTAMP(3)),
    expires_at DATETIME(3) NOT NULL,
    revoked_at DATETIME(3),
    KEY idx_lawyer_shares_case (case_id, owner_id, created_at),
    FOREIGN KEY (case_id) REFERENCES cases (id),
    FOREIGN KEY (owner_id) REFERENCES users (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS lawyer_referrals (
    share_id INT UNSIGNED PRIMARY KEY,
    amount_idr INT UNSIGNED NOT NULL,
    created_at DATETIME(3) NOT NULL DEFAULT (UTC_TIMESTAMP(3)),
    updated_at DATETIME(3) NOT NULL DEFAULT (UTC_TIMESTAMP(3)),
    FOREIGN KEY (share_id) REFERENCES lawyer_shares (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Akun lama tidak wajib memiliki profil pendaftaran baru untuk tetap bisa masuk.
CREATE TABLE IF NOT EXISTS user_registration (
    user_id INT UNSIGNED PRIMARY KEY,
    phone VARCHAR(20) NOT NULL,
    privacy_accepted_at DATETIME(3) NOT NULL DEFAULT (UTC_TIMESTAMP(3)),
    FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Pembelian berlaku per perkara, bukan per akun. Bukti tidak dipublikasikan.
CREATE TABLE IF NOT EXISTS dossier_orders (
    case_id INT UNSIGNED PRIMARY KEY,
    package_code ENUM('basic', 'assist') NOT NULL,
    amount_idr INT UNSIGNED NOT NULL,
    status ENUM('awaiting_proof', 'under_review', 'verified', 'rejected') NOT NULL DEFAULT 'awaiting_proof',
    proof_mime VARCHAR(32),
    proof_file MEDIUMBLOB,
    created_at DATETIME(3) NOT NULL DEFAULT (UTC_TIMESTAMP(3)),
    submitted_at DATETIME(3),
    reviewed_at DATETIME(3),
    review_note VARCHAR(500),
    KEY idx_order_review (status, submitted_at),
    FOREIGN KEY (case_id) REFERENCES cases (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Jadwal merupakan preferensi WIB, bukan konfirmasi janji dengan advokat.
CREATE TABLE IF NOT EXISTS consultation_requests (
    case_id INT UNSIGNED PRIMARY KEY,
    description VARCHAR(2000) NOT NULL,
    preferred_at_wib DATETIME NOT NULL,
    status ENUM('submitted', 'in_progress', 'completed', 'rejected') NOT NULL DEFAULT 'submitted',
    admin_note VARCHAR(500),
    created_at DATETIME(3) NOT NULL DEFAULT (UTC_TIMESTAMP(3)),
    KEY idx_consultation_status (status, created_at),
    FOREIGN KEY (case_id) REFERENCES dossier_orders (case_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Hak admin dikelola di server dan tidak bisa dipilih dari formulir pendaftaran.
CREATE TABLE IF NOT EXISTS admin_accounts (
    user_id INT UNSIGNED PRIMARY KEY,
    FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Pengajuan lama tetap dapat dibaca tanpa nomor WhatsApp.
CREATE TABLE IF NOT EXISTS consultation_contacts (
    case_id INT UNSIGNED PRIMARY KEY,
    whatsapp VARCHAR(20) NOT NULL,
    FOREIGN KEY (case_id) REFERENCES consultation_requests (case_id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
