// Cari akun Roblox dari username. Return { id, name, displayName } atau null kalau tidak ada.
// Kalau Roblox tidak bisa dihubungi, return { offline: true }.
async function findRobloxUser(username) {
  try {
    const response = await fetch("https://users.roblox.com/v1/usernames/users", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ usernames: [username], excludeBannedUsers: false }),
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) return { offline: true };
    const user = (await response.json()).data?.[0];
    return user ? { id: String(user.id), name: user.name, displayName: user.displayName } : null;
  } catch {
    return { offline: true };
  }
}

module.exports = { findRobloxUser };
