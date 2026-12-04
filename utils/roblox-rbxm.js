// Membaca file model Roblox (.rbxm biner / .rbxmx XML) dan mengambil semua ID aset di dalamnya
// (misalnya AnimationId "rbxassetid://111995731191589" di dalam emote).
const zlib = require("zlib");

// Dekompresi blok LZ4 (format yang dipakai file .rbxm).
function lz4Block(input, outSize) {
  const out = Buffer.alloc(outSize);
  let i = 0;
  let o = 0;
  while (i < input.length) {
    const token = input[i++];
    let lit = token >> 4;
    if (lit === 15) {
      let b;
      do {
        b = input[i++];
        lit += b;
      } while (b === 255);
    }
    input.copy(out, o, i, i + lit);
    i += lit;
    o += lit;
    if (i >= input.length) break;
    const offset = input[i] | (input[i + 1] << 8);
    i += 2;
    let len = token & 15;
    if (len === 15) {
      let b;
      do {
        b = input[i++];
        len += b;
      } while (b === 255);
    }
    len += 4;
    for (let k = 0; k < len; k++, o++) out[o] = out[o - offset];
  }
  return out;
}

function decompressChunk(data, outSize) {
  if (data.length >= 4 && data.readUInt32LE(0) === 0xfd2fb528) {
    if (!zlib.zstdDecompressSync) throw new Error("Node.js ini belum mendukung ZSTD");
    return zlib.zstdDecompressSync(data);
  }
  return lz4Block(data, outSize);
}

// Ambil isi teks semua chunk (biner) atau seluruh file (XML).
function readableText(buffer) {
  const MAGIC = "<roblox!";
  if (buffer.subarray(0, 8).toString("latin1") !== MAGIC) return buffer.toString("latin1"); // XML
  let pos = 32; // header file biner
  const parts = [];
  while (pos + 16 <= buffer.length) {
    const name = buffer.subarray(pos, pos + 4).toString("latin1");
    const compressed = buffer.readUInt32LE(pos + 4);
    const size = buffer.readUInt32LE(pos + 8);
    pos += 16;
    const raw = buffer.subarray(pos, pos + (compressed || size));
    pos += compressed || size;
    if (name === "END\0") break;
    try {
      parts.push((compressed ? decompressChunk(raw, size) : raw).toString("latin1"));
    } catch {
      // chunk yang gagal dibaca dilewati
    }
  }
  return parts.join("\n");
}

// Return daftar ID aset unik yang disebut di dalam file, sesuai urutan kemunculan.
function findAssetIds(buffer) {
  const text = readableText(buffer);
  const ids = [];
  const pattern = /(?:rbxassetid:\/\/|asset\/?\?id=)(\d+)/gi;
  for (const match of text.matchAll(pattern)) if (!ids.includes(match[1])) ids.push(match[1]);
  return ids;
}

module.exports = { findAssetIds, lz4Block };
