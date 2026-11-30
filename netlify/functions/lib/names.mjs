// Keeps the public leaderboard family-friendly. Used by the scores API (and mirrored in the game).
const STRONG = ["fuck","fuk","fck","shit","sht","bitch","btch","cunt","dick","cock","pussy","asshole","dumbass","jackass","nigg","nigr","fag","slut","whore","penis","vagina","porn","nazi","hitler","kkk","retard","twat","wank","bastard","boner","dildo","jizz","horny","milf","nude","tits","titty","boob","anus","pedo","molest","semen","queef","chink","kike","gook","wetback","raghead","tranny","bollock","prick","douche","skank","thot","pimp","stfu","gtfo","wtf"];
const EXACT = ["spic","coon","hoe","anal","rape","ass","cum","sex","tit","poop","pee","fart","butt","kill","die","lsd","weed","420","69","666"];
const MAP = { "0": "o", "1": "i", "3": "e", "4": "a", "5": "s", "7": "t", "8": "b", "9": "g", "@": "a", "$": "s", "!": "i" };
export function cleanName(raw) {
  return String(raw || "").toUpperCase().replace(/[^A-Z0-9 .'-]/g, "").trim().slice(0, 10);
}
const ALLOW = ["hancock","peacock","dickson","dickens","dickey","dickinson","cockrell","grape","shoe","canal","raccoon","scunthorpe","sussex","essex","middlesex","therapist","classic","bass","mass","pass","glass","grass"];
export function isBadName(name) {
  const lower = String(name).toLowerCase();
  if (ALLOW.some((a) => lower.replace(/[^a-z]/g, "") === a)) return false;
  const squashed = lower.replace(/[0-9@$!]/g, (c) => MAP[c] || c).replace(/[^a-z]/g, "");
  const noRepeats = squashed.replace(/(.)\1+/g, "$1");
  for (const w of STRONG) if (squashed.includes(w) || noRepeats.includes(w)) return true;
  const words = lower.split(/[^a-z0-9]+/).filter(Boolean);
  for (const w of words) if (EXACT.includes(w) || EXACT.includes(w.replace(/[0-9]/g, (c) => MAP[c] || c))) return true;
  return EXACT.includes(squashed);
}
