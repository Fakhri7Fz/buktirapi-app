-- Jalankan sekali pada database demo setelah schema.sql. Semua identitas dan isi bukti bersifat fiktif.
START TRANSACTION;

INSERT INTO users (name, email, password_hash)
VALUES (
    'Pengguna Demo BuktiRapi',
    'demo@buktirapi.test',
    'scrypt:ff21872b58314588c72e6d59180d0db1:65598ca237ee7eb5347258da469228f4e6a6bfa9b7dfc49ae9d198338009a97fe445e601ce143cf14f2f01b67bf8603eae1979e4cd4f73525ad795dd2a6a80ce'
);
SET @demo_user_id = LAST_INSERT_ID();

INSERT INTO cases (owner_id, title, description, loss_amount_idr)
VALUES (
    @demo_user_id, 'Sengketa pembelian laptop online',
    'Pembayaran dilakukan pada 12 Oktober 2026. Resi yang diberikan pada 14 Oktober 2026 tidak ditemukan saat dilacak.',
    8500000
);
SET @demo_case_id = LAST_INSERT_ID();

INSERT INTO categories (name)
VALUES ('Percakapan WA'), ('Bukti Transfer'), ('Pengiriman'), ('Perjanjian/Kontrak'), ('Identitas');

INSERT INTO tags (case_id, name) VALUES (@demo_case_id, 'Transaksi'), (@demo_case_id, 'Resi');

-- Isi dan LF akhir di bawah harus sama dengan berkas di database/demo/.
SET @chat = CONCAT('SIMULASI: Penjual mengonfirmasi stok laptop pada 12 Oktober 2026.', CHAR(10));
SET @transfer = CONCAT('SIMULASI: Pembayaran laptop Rp8.500.000 pada 12 Oktober 2026.', CHAR(10));
SET @resi = CONCAT('SIMULASI: Nomor resi dari penjual tidak ditemukan pada 14 Oktober 2026.', CHAR(10));

INSERT INTO evidences (
    case_id, uploaded_by, category_id, original_name, storage_key,
    mime_type, size_bytes, sha256, evidence_date, source, notes, uploaded_at
)
VALUES
    (@demo_case_id, @demo_user_id, (SELECT id FROM categories WHERE name = 'Percakapan WA'),
     'chat-penjual.txt', 'demo/chat-penjual.txt', 'text/plain', OCTET_LENGTH(@chat), SHA2(@chat, 256),
     '2026-10-12', 'WhatsApp', 'Penjual mengonfirmasi stok.', '2026-10-15 03:00:00.000'),
    (@demo_case_id, @demo_user_id, (SELECT id FROM categories WHERE name = 'Bukti Transfer'),
     'bukti-transfer.txt', 'demo/bukti-transfer.txt', 'text/plain', OCTET_LENGTH(@transfer), SHA2(@transfer, 256),
     '2026-10-12', 'Mutasi rekening', 'Pelunasan Rp8.500.000.', '2026-10-15 03:01:00.000'),
    (@demo_case_id, @demo_user_id, (SELECT id FROM categories WHERE name = 'Pengiriman'),
     'resi-pengiriman.txt', 'demo/resi-pengiriman.txt', 'text/plain', OCTET_LENGTH(@resi), SHA2(@resi, 256),
     '2026-10-14', 'Cek resi ekspedisi', 'Nomor resi tidak ditemukan.', '2026-10-15 03:02:00.000');

INSERT INTO timelines (case_id, event_date, title, description)
VALUES
    (@demo_case_id, '2026-10-12', 'Pemesanan dan pelunasan laptop', 'Pembeli membayar Rp8.500.000 setelah penjual mengonfirmasi stok.'),
    (@demo_case_id, '2026-10-14', 'Resi tidak valid', 'Nomor resi dari penjual tidak ditemukan dan penjual mulai sulit dihubungi.');

INSERT INTO evidence_tags (case_id, evidence_id, tag_id)
SELECT evidence.case_id, evidence.id, tag.id
FROM evidences AS evidence
JOIN tags AS tag ON tag.case_id = evidence.case_id
    AND tag.name = IF(evidence.evidence_date = '2026-10-12', 'Transaksi', 'Resi')
WHERE evidence.case_id = @demo_case_id;

INSERT INTO timeline_evidences (case_id, timeline_id, evidence_id)
SELECT event.case_id, event.id, evidence.id
FROM timelines AS event
JOIN evidences AS evidence ON evidence.case_id = event.case_id AND evidence.evidence_date = event.event_date
WHERE event.case_id = @demo_case_id;

COMMIT;
