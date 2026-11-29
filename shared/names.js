// Username rules, modeled on Iceberg's (supabase _valid_username: 3-20 chars, no admin/mod/staff/official/support),
// plus a bad-word filter (with leetspeak/spacing normalization) and personal-info blocking
// (phone-like digit runs, emails, links, social handles, addresses). Shared by client and server.
const RESERVED = /(admin|moderator|^mod_|staff|official|support|owner|bluestar|developer|system)/;
// Kept short and normalized; matched against squashed text so "b a d" / "b4d" variants are caught.
const BAD = ['fuck', 'fuk', 'fck', 'shit', 'bitch', 'cunt', 'dick', 'cock', 'pussy', 'asshole', 'bastard', 'slut', 'whore', 'nigg', 'nigga', 'fag', 'retard',
  'porn', 'sex', 'penis', 'vagina', 'boob', 'tits', 'rape', 'nazi', 'hitler', 'kkk', 'killyourself', 'kys', 'pedo', 'dildo', 'cum', 'horny', 'nude', 'naked', 'wank', 'twat', 'piss'];
const PERSONAL = /(phone|address|street|avenue|\bave\b|road|school|snap(chat)?|insta(gram)?|discord|tiktok|whatsapp|telegram|facebook|gmail|yahoo|hotmail|outlook|\.com|\.net|\.org|https?|www)/i;
const LEET = { '0': 'o', '1': 'i', '3': 'e', '4': 'a', '5': 's', '7': 't', '8': 'b', '@': 'a', '$': 's', '!': 'i', '|': 'i' };

export function squash(s) {
  return String(s).toLowerCase().replace(/[0-9@$!|]/g, c => LEET[c] || c).replace(/[^a-z]/g, '').replace(/(.)\1+/g, '$1');
}

/** Returns null if OK, else a friendly reason. */
export function checkName(raw) {
  const name = String(raw ?? '').trim();
  if (name.length < 3 || name.length > 16) return 'Names are 3-16 characters';
  if (!/^[A-Za-z0-9_]+$/.test(name)) return 'Use letters, numbers and _ only';
  const lower = name.toLowerCase();
  if (RESERVED.test(lower)) return 'That name is reserved';
  if ((name.match(/\d/g) || []).length >= 5) return 'Too many numbers (no phone numbers or personal info)';
  if (PERSONAL.test(name)) return 'No personal info or social handles in names';
  const sq = squash(name), plain = lower.replace(/[^a-z]/g, '');
  if (BAD.some(w => sq.includes(squash(w)) || plain.includes(w))) return 'That name is not allowed';
  return null;
}
export function cleanName(raw, fallback = 'Player') { const n = String(raw ?? '').trim().slice(0, 16); return checkName(n) ? fallback : n; }
