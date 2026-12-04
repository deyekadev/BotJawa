// Unduh isi aset Roblox lewat Open Cloud (butuh variabel ROBLOX_API_KEY).
const { findAssetIds } = require("./roblox-rbxm");

// Return { ids } berisi ID aset di dalam aset ini, atau { error } berisi alasan gagal.
async function assetIdsInside(id) {
  const key = process.env.ROBLOX_API_KEY;
  if (!key) return { error: "ROBLOX_API_KEY belum diisi" };
  try {
    const meta = await fetch(`https://apis.roblox.com/asset-delivery-api/v1/assetId/${id}`, {
      headers: { "x-api-key": key },
      signal: AbortSignal.timeout(8000),
    });
    if (!meta.ok) return { error: `Roblox menolak (HTTP ${meta.status})` };
    const { location } = await meta.json();
    if (!location) return { error: "Roblox tidak memberi lokasi file" };

    const file = await fetch(location, { signal: AbortSignal.timeout(15000) });
    if (!file.ok) return { error: `Gagal unduh file (HTTP ${file.status})` };
    const ids = findAssetIds(Buffer.from(await file.arrayBuffer())).filter((x) => x !== String(id));
    return ids.length ? { ids } : { error: "AnimationId tidak ditemukan di file emote" };
  } catch (error) {
    return { error: error.message };
  }
}

module.exports = { assetIdsInside };
