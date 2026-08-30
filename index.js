const {
  default: makeWASocket,
  useMultiFileAuthState,
  DisconnectReason
} = require("@whiskeysockets/baileys");
const P = require("pino");
const qrcode = require("qrcode-terminal");

const OPENING = `🇮🇩 *SELAMAT DATANG DI PORTAL PENGADUAN DAN ASPIRASI MASYARAKAT
YONIF TP 953/HARIMAU RAWA 🇮🇩*

Portal ini merupakan sarana komunikasi masyarakat untuk menyampaikan laporan, pengaduan, informasi, serta aspirasi. Kami akan menerima dan menindaklanjutinya sesuai ketentuan yang berlaku.

*Apakah ada yang bisa kami bantu?*`;

const MENU = `📋 *MENU PELAYANAN MASYARAKAT*

Silakan pilih layanan yang Anda butuhkan:

1️⃣ *Pengaduan Masyarakat*
2️⃣ *Penyampaian Aspirasi*
3️⃣ *Permohonan Informasi*
4️⃣ *Laporan Kejadian*
5️⃣ *Cek Status Pengaduan*
6️⃣ *Bantuan / Petugas*

━━━━━━━━━━━━━━━━━━
💬 *Balas dengan angka 1–6*
━━━━━━━━━━━━━━━━━━

🇮🇩 *YONIF TP 953/HARIMAU RAWA*
*Pelayanan Masyarakat*`;

const SERVICES = {
  "1": `📝 *PENGADUAN MASYARAKAT*

Silakan tuliskan pengaduan Anda secara lengkap.

Mohon sertakan:
• Nama
• Nomor yang dapat dihubungi
• Lokasi kejadian
• Waktu kejadian
• Uraian pengaduan

Ketik *MENU* untuk kembali ke menu utama.`,
  "2": `💡 *PENYAMPAIAN ASPIRASI*

Silakan sampaikan saran, masukan, atau aspirasi Anda secara jelas dan lengkap.

Ketik *MENU* untuk kembali ke menu utama.`,
  "3": `ℹ️ *PERMOHONAN INFORMASI*

Silakan tuliskan informasi yang ingin Anda tanyakan. Petugas akan membantu memberikan informasi sesuai ketentuan yang berlaku.

Ketik *MENU* untuk kembali ke menu utama.`,
  "4": `🚨 *LAPORAN KEJADIAN*

Silakan sampaikan laporan kejadian secara lengkap, termasuk lokasi, waktu, dan kronologi singkat.

Ketik *MENU* untuk kembali ke menu utama.`,
  "5": `🔎 *CEK STATUS PENGADUAN*

Silakan kirim nomor/ID pengaduan Anda untuk pemeriksaan lebih lanjut.

Ketik *MENU* untuk kembali ke menu utama.`,
  "6": `👮 *BANTUAN / PETUGAS*

Permintaan Anda akan diarahkan kepada petugas pelayanan.

Silakan tuliskan kebutuhan atau pertanyaan Anda secara singkat.

Ketik *MENU* untuk kembali ke menu utama.`
};

const MENU_WORDS = ["menu", "start", "mulai", "halo", "hai", "help", "bantuan"];

async function startBot() {
  const { state, saveCreds } = await useMultiFileAuthState("./auth_info_baileys");

  const sock = makeWASocket({
    auth: state,
    logger: P({ level: "silent" }),
    browser: ["Yonif TP 953", "Chrome", "1.0.0"]
  });

  sock.ev.on("creds.update", saveCreds);

  sock.ev.on("connection.update", ({ connection, lastDisconnect, qr }) => {
    if (qr) {
      console.log("\nScan QR berikut menggunakan WhatsApp > Perangkat Tertaut:\n");
      qrcode.generate(qr, { small: true });
    }

    if (connection === "open") {
      console.log("✅ Bot WhatsApp terhubung.");
    }

    if (connection === "close") {
      const code = lastDisconnect?.error?.output?.statusCode;
      const shouldReconnect = code !== DisconnectReason.loggedOut;
      console.log("Koneksi terputus.", shouldReconnect ? "Mencoba terhubung kembali..." : "Silakan hapus auth_info_baileys dan scan ulang.");
      if (shouldReconnect) setTimeout(startBot, 3000);
    }
  });

  sock.ev.on("messages.upsert", async ({ messages }) => {
    const msg = messages[0];
    if (!msg.message || msg.key.fromMe) return;

    const jid = msg.key.remoteJid;
    if (!jid || jid.endsWith("@g.us")) return;

    const text =
      msg.message.conversation ||
      msg.message.extendedTextMessage?.text ||
      msg.message.imageMessage?.caption ||
      msg.message.videoMessage?.caption ||
      "";

    const input = text.trim().toLowerCase();

    try {
      // Setiap pesan bebas memulai percakapan baru.
      if (MENU_WORDS.includes(input) || !["1","2","3","4","5","6"].includes(input)) {
        await sock.sendMessage(jid, { text: OPENING });
        await new Promise(r => setTimeout(r, 700));
        await sock.sendMessage(jid, { text: MENU });
        return;
      }

      if (SERVICES[input]) {
        await sock.sendMessage(jid, { text: SERVICES[input] });
      }
    } catch (err) {
      console.error("Gagal mengirim pesan:", err);
    }
  });
}

startBot().catch(console.error);