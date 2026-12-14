// Pengaturan non-rahasia untuk bot.
// Rahasia (TOKEN, CLIENT_ID) tetap di .env.

module.exports = {
  // ===========================
  // ROLE
  // ===========================
  roles: {
    // Satu-satunya role admin. Dipakai untuk: .del, .raja/.sultan/.donatur,
    // .qr, .rek, .tutor, bebas dari antilink/antipromosi/faq, dan boleh memakai heading (#).
    admin: ["1452202000593719346"],

    // Pembersih New Mem: role New Mem dilepas kalau member sudah punya Sobat Cidro
    newMember: "1544406468835414028",
    sobatCidro: "1463882981050548284",
    // Pindahan sekali: member New Mem yang masuk server SEBELUM waktu ini otomatis diberi Sobat Cidro
    // (dan New Mem dilepas) saat mereka chat atau masuk voice. Member yang masuk sesudahnya tetap New Mem.
    // Kosongkan ("") untuk mematikan pindahan; pembersihan role dobel tetap jalan.
    newMemberMigrateBefore: "2026-12-14T21:20:00+07:00",

    // Role yang diberikan oleh .raja / .sultan / .donatur
    grants: {
      raja: "1524553799329513514",
      sultan: "1524554008776413356",
      donatur: "1524565078303572129",
    },
  },

  // ===========================
  // PEMBAYARAN
  // ===========================
  payment: {
    // Pesan yang dikirim oleh .rek
    rekMessage: "Mandiri 1710017138903 - ALMASITA JIHAN.",
  },

  // ===========================
  // LINK
  // ===========================
  links: {
    // Dikirim oleh /sv
    server: "https://www.roblox.com/share?code=8032fe0c92ae6f4f8c532493a18afdf6&type=Server",
  },

  // ===========================
  // MUSIK (panel dikirim dengan: /musik)
  // ===========================
  music: {
    // Folder berisi file audio milikmu (di dalam folder bot). Maksimal 25 file muncul di menu.
    folder: "music",
    extensions: [".mp3", ".wav", ".ogg", ".m4a", ".flac", ".opus"],
    // Bot keluar dari voice kalau tidak ada lagu selama sekian detik
    // Gambar banner di bagian atas panel (alamat https gambar). Kosongkan ("") kalau tidak mau.
    bannerUrl: "",
    idleLeaveSeconds: 120,
    // Bot keluar kalau semua orang sudah meninggalkan voice channel
    emptyLeaveSeconds: 60,
  },

  // ===========================
  // AUTOMOD (dipasang oleh: node scripts/setup-automod.js)
  // ===========================
  automod: {
    // Link dengan domain ini TIDAK diblokir (subdomain ikut diizinkan)
    allowedLinkDomains: ["youtube.com", "youtu.be", "tiktok.com", "roblox.com"],

    // Semua aturan AutoMod (link, heading, promosi) HANYA aktif di kategori ini
    categoryIds: ["1452194023728091287", "1455610058275557467"],

    // Kata/frasa terlarang untuk anti-promosi (dicocokkan sebagai kata utuh)
    promoKeywords: [
      "robux", "topup", "top up", "jual", "dijual", "open jasa", "jasa",
      "ready stock", "stok tersedia", "akun dijual", "jual akun", "open murid",
      "murid private", "murid priv", "rekber", "nitro murah", "nitro boost",
      "panel murah", "hosting murah", "suntik followers", "followers murah",
      "yobux", "joki", "visend", "visen", "ready", "redi", "rbx", "bio",
      "ridi", "yobux.id", "yobux.com", "obux",
    ],
  },

  // ===========================
  // PERINGATAN (/peringatan)
  // ===========================
  warnings: {
    // ID channel tempat /peringatan boleh dipakai. Kosongkan ("") supaya bisa di semua channel.
    channelId: "1463871740751904922",
  },

  // ===========================
  // BLACKLIST (/blacklist)
  // ===========================
  blacklist: {
    // Role yang otomatis dipasang ke setiap ID yang ada di blacklist
    roleId: "1523059666945445888",
    // Seberapa sering bot memeriksa member blacklist yang masuk lagi (detik)
    checkSeconds: 60,
  },

  // ===========================
  // VERIFIKASI (/panel-verif)
  // ===========================
  verify: {
    title: "✅ Verifikasi Member",
    description:
      "Selamat datang di **Cidro Janji (Jawa Party)**! 👋\n\n" +
      "Sebelum bisa melihat semua channel, baca dan setujui aturan berikut:\n" +
      "• Hormati sesama member, no toxic & no drama\n" +
      "• Dilarang promosi, jual-beli, atau sebar link tanpa izin admin\n" +
      "• Dilarang scam / penipuan dalam bentuk apa pun\n" +
      "• Ikuti arahan admin\n\n" +
      "Kalau sudah paham dan setuju, tekan tombol **Verifikasi** di bawah.",
    buttonLabel: "Verifikasi",
    // Gambar banner di atas panel (opsional, isi link gambar)
    bannerUrl: "",

    // Pengingat harian: bot men-tag role New Mem di channel panel verifikasi sekali sehari,
    // dan pengingat hari sebelumnya dihapus. Isi reminderHour dengan null untuk mematikan.
    reminderHour: 19, // jam WIB (0-23)
    reminderText:
      "📢 {role}\n" +
      "**Belum verifikasi?** Tekan tombol ✅ **Verifikasi** di panel atas supaya bisa melihat semua channel server. Cukup sekali tekan! 🙏\n\n" +
      "**Sudah bisa lihat semua channel tapi channel ini masih muncul?** Berarti role New Mem kamu belum terlepas. " +
      "Tekan tombol ✅ **Verifikasi** sekali lagi, nanti channel ini otomatis hilang dari daftarmu. 👍",
  },
};
