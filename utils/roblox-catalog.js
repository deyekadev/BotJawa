// Ambil ID, nama, dan AnimationId item Marketplace Roblox (emote) dari link katalog.
const { assetIdsInside } = require("./roblox-asset");

// Cari semua link katalog di teks. Return [{ id, slug }] tanpa duplikat.
// Contoh link: https://www.roblox.com/catalog/81985163986024/TocToc-Dance
function parseCatalogLinks(text) {
  const found = new Map();
  const pattern = /roblox\.com\/(?:[a-z-]+\/)?(?:catalog|bundles)\/(\d+)(?:\/([^\s?#/]+))?/gi;
  for (const match of String(text).matchAll(pattern)) {
    if (!found.has(match[1])) found.set(match[1], { id: match[1], slug: match[2] || "" });
  }
  // Boleh juga cuma angka ID
  if (!found.size) {
    for (const match of String(text).matchAll(/\b(\d{6,20})\b/g)) {
      if (!found.has(match[1])) found.set(match[1], { id: match[1], slug: "" });
    }
  }
  return [...found.values()];
}

// Nama dari bagian akhir link: "TocToc-Dance" -> "TocToc Dance"
function nameFromSlug(slug) {
  try {
    return decodeURIComponent(slug).replace(/-/g, " ").trim();
  } catch {
    return slug.replace(/-/g, " ").trim();
  }
}

// Nama asli dari Roblox. Return null kalau gagal (Roblox down, item tidak ada, dll).
async function fetchAssetName(id) {
  try {
    const response = await fetch(`https://economy.roblox.com/v2/assets/${id}/details`, {
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) return null;
    const data = await response.json();
    return data?.Name || null;
  } catch {
    return null;
  }
}

// Return [{ id, name, animIds, animError }] untuk semua link di teks.
async function lookupCatalog(text) {
  const items = parseCatalogLinks(text).slice(0, 10);
  return Promise.all(
    items.map(async ({ id, slug }) => {
      const [name, inside] = await Promise.all([fetchAssetName(id), assetIdsInside(id)]);
      return {
        id,
        name: name || nameFromSlug(slug) || "(nama tidak diketahui)",
        animIds: inside.ids || [],
        animError: inside.error || null,
      };
    })
  );
}

module.exports = { parseCatalogLinks, nameFromSlug, lookupCatalog };
