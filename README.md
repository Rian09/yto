# BOT WHATSAPP LAYANAN PENGADUAN

## Fitur
- Menu /start
- Menu pelayanan
- Laporan Asusila
- Laporan Ilegal Logging
- Kecelakaan
- Aduan
- Lainnya
- Contact pelayanan
- Nomor tiket otomatis
- Database JSON
- Notifikasi laporan ke admin
- Perintah MENU dan BATAL

## Instalasi

Pastikan Node.js sudah terpasang.

```bash
npm install
```

Kemudian buka `config.js` dan ganti:

```js
ADMIN_NUMBER: "62812XXXXXXXX",
PELAYANAN_NUMBER: "62813XXXXXXXX"
```

Gunakan format nomor Indonesia tanpa tanda `+`.

Jalankan:

```bash
npm start
```

QR akan tampil di terminal. Buka WhatsApp > Perangkat tertaut > Tautkan perangkat, lalu scan QR.

## Perintah
- `/start`
- `start`
- `menu`
- `batal`

## Catatan
Database laporan tersimpan di `database.json`.
Folder `auth` dibuat otomatis untuk menyimpan sesi WhatsApp.

Untuk penggunaan resmi, pastikan pengelolaan laporan dan nomor kontak mengikuti kebijakan organisasi serta perlindungan data yang berlaku.
