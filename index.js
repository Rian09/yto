const {
  default: makeWASocket,
  useMultiFileAuthState,
  DisconnectReason,
  fetchLatestBaileysVersion
} = require("@whiskeysockets/baileys");
const P = require("pino");
const qrcode = require("qrcode-terminal");
const fs = require("fs");
const config = require("./config");

const DB_FILE = config.DB_FILE;

function loadDB() {
  if (!fs.existsSync(DB_FILE)) {
    fs.writeFileSync(DB_FILE, JSON.stringify({ tickets: [], lastTicket: 0 }, null, 2));
  }
  return JSON.parse(fs.readFileSync(DB_FILE, "utf8"));
}

function saveDB(db) {
  fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2));
}

const sessions = new Map();

const CATEGORIES = {
  "1": "LAPORAN ASUSILA",
  "2": "LAPORAN ILEGAL LOGGING",
  "3": "KECELAKAAN",
  "4": "ADUAN",
  "5": "LAINNYA"
};

function menu() {
  return `╔══════════════════════════╗
   🛡️ *LAYANAN PENGADUAN*
╚══════════════════════════╝

Silakan pilih menu:

1️⃣ LAPORAN ASUSILA
2️⃣ LAPORAN ILEGAL LOGGING
3️⃣ KECELAKAAN
4️⃣ ADUAN
5️⃣ LAINNYA
6️⃣ CONTACT YANG DAPAT DIHUBUNGI

Ketik *MENU* kapan saja untuk kembali.`;
}

function contacts() {
  return `📞 *CONTACT YANG DAPAT DIHUBUNGI*

👮 Petugas Pelayanan
${config.PELAYANAN_NUMBER}

📋 Admin Pengaduan
${config.ADMIN_NUMBER}

⚠️ Untuk keadaan yang membutuhkan pertolongan segera,
hubungi layanan darurat resmi setempat.

Ketik *MENU* untuk kembali.`;
}

function normalizeNumber(jid) {
  return jid.split("@")[0];
}

async function send(sock, jid, text) {
  await sock.sendMessage(jid, { text });
}

async function createTicket(sock, jid, data) {
  const db = loadDB();
  db.lastTicket += 1;

  const ticket = {
    id: `ADU-${String(db.lastTicket).padStart(5, "0")}`,
    sender: normalizeNumber(jid),
    category: data.category,
    description: data.description,
    createdAt: new Date().toISOString(),
    status: "MENUNGGU VERIFIKASI"
  };

  db.tickets.push(ticket);
  saveDB(db);

  const message = `✅ *LAPORAN DITERIMA*

🎫 Nomor Tiket : *#${ticket.id}*
📂 Kategori    : ${ticket.category}
📌 Status      : ${ticket.status}

Terima kasih. Laporan Anda telah diteruskan kepada petugas pelayanan.

Simpan nomor tiket Anda untuk keperluan pengecekan laporan.`;

  await send(sock, jid, message);

  // Notifikasi admin. Jika nomor belum diganti, jangan kirim.
  if (!config.ADMIN_NUMBER.includes("X")) {
    const adminJid = `${config.ADMIN_NUMBER}@s.whatsapp.net`;
    await send(sock, adminJid,
      `🚨 *LAPORAN BARU*

🎫 Tiket: #${ticket.id}
📂 Kategori: ${ticket.category}
👤 Pelapor: ${ticket.sender}

📝 Kronologi:
${ticket.description}

⏱️ ${ticket.createdAt}`
    );
  }
}

async function handleMessage(sock, jid, text) {
  const msg = text.trim();
  const upper = msg.toUpperCase();

  if (upper === "MENU" || upper === "START" || upper === "/START") {
    sessions.delete(jid);
    return send(sock, jid, menu());
  }

  if (upper === "BATAL") {
    sessions.delete(jid);
    return send(sock, jid, "❌ Pengisian laporan dibatalkan.\n\n" + menu());
  }

  if (msg === "6") {
    sessions.delete(jid);
    return send(sock, jid, contacts());
  }

  if (!sessions.has(jid)) {
    if (CATEGORIES[msg]) {
      sessions.set(jid, {
        category: CATEGORIES[msg],
        step: "description"
      });

      return send(sock, jid,
        `📝 *FORM LAPORAN ${CATEGORIES[msg]}*

Silakan tuliskan kronologi/informasi laporan secara lengkap.

Contoh:
- Waktu kejadian
- Lokasi
- Kronologi
- Informasi lain yang diketahui

Ketik *BATAL* untuk membatalkan.`
      );
    }

    return send(sock, jid, menu());
  }

  const session = sessions.get(jid);

  if (session.step === "description") {
    if (msg.length < 5) {
      return send(sock, jid,
        "⚠️ Kronologi terlalu singkat. Mohon tuliskan informasi laporan dengan lebih lengkap."
      );
    }

    sessions.delete(jid);
    await createTicket(sock, jid, {
      category: session.category,
      description: msg
    });
  }
}

async function startBot() {
  const { state, saveCreds } = await useMultiFileAuthState("./auth");
  const { version } = await fetchLatestBaileysVersion();

  const sock = makeWASocket({
    version,
    auth: state,
    logger: P({ level: "silent" }),
    printQRInTerminal: false,
    browser: ["Layanan Pengaduan", "Chrome", "1.0.0"]
  });

  sock.ev.on("creds.update", saveCreds);

  sock.ev.on("connection.update", ({ connection, lastDisconnect, qr }) => {
    if (qr) {
      console.log("\n📱 SCAN QR BERIKUT DENGAN WHATSAPP:\n");
      qrcode.generate(qr, { small: true });
    }

    if (connection === "open") {
      console.log("✅ Bot WhatsApp berhasil terhubung.");
      console.log("Ketik /start atau start untuk menampilkan menu.");
    }

    if (connection === "close") {
      const statusCode = lastDisconnect?.error?.output?.statusCode;

      if (statusCode !== DisconnectReason.loggedOut) {
        console.log("🔄 Koneksi terputus. Mencoba terhubung kembali...");
        startBot();
      } else {
        console.log("❌ Sesi WhatsApp logout. Hapus folder auth lalu jalankan kembali.");
      }
    }
  });

  sock.ev.on("messages.upsert", async ({ messages }) => {
    const m = messages[0];
    if (!m?.message || m.key.fromMe) return;

    const jid = m.key.remoteJid;
    if (!jid || jid.endsWith("@g.us")) return;

    const text =
      m.message.conversation ||
      m.message.extendedTextMessage?.text ||
      "";

    if (!text) return;

    try {
      await handleMessage(sock, jid, text);
    } catch (err) {
      console.error("Error:", err);
      await send(sock, jid,
        "⚠️ Terjadi kesalahan pada sistem. Silakan coba lagi dengan mengetik *MENU*."
      );
    }
  });
}

startBot().catch(console.error);
