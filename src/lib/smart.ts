/** Finds what a person means when it is not written exactly: a bank's full name for its short one, a small typo, the start of a name. */

/** Lower case words, without signs. */
export const plain = (s: string) => (s.toLowerCase().match(/[\p{L}\p{M}\p{N}]+/gu) ?? []).join(" ");
const joined = (s: string) => plain(s).replace(/ /g, "");

/** How many typos a word may have: none in a short one, which would soon be another word. */
const slips = (word: string) => (word.length < 5 ? 0 : word.length < 8 ? 1 : 2);

/** Whether two words are the same but for a small typo. With `start`, `b` may go on after `a`. */
export function near(a: string, b: string, start = false): boolean {
  if (a === b || (start && b.startsWith(a))) return true;
  const max = slips(a);
  if (!max || a[0] !== b[0] || (!start && Math.abs(a.length - b.length) > max)) return false;
  let row = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    row = next;
  }
  return (start ? Math.min(...row) : row[b.length]) <= max;
}

/** The items whose name fits what was typed, best first: starts with it, holds it, then with a small typo. */
export function find<T>(typed: string, items: readonly T[], nameOf: (item: T) => string): T[] {
  const t = plain(typed);
  if (!t) return [];
  const words = t.split(" ");
  const groups: T[][] = [[], [], []];
  for (const item of items) {
    const name = plain(nameOf(item));
    if (name.startsWith(t)) groups[0].push(item);
    else if (name.includes(t)) groups[1].push(item);
    else if (words.every((w) => name.split(" ").some((n) => near(w, n, true)))) groups[2].push(item);
  }
  return groups.flat();
}

// Banks and wallets of Nepal: how an account may be called, all of them for the same bank.
const BANKS = [
  "laxmi sunrise,laxmi sunrise bank,laxmi bank,sunrise bank,lsl,lsbl,lxbl,srbl",
  "nepal investment mega,nepal investment mega bank,nepal investment,nepal investment bank,investment mega,mega bank,nimb,nibl",
  "nabil,nabil bank",
  "global ime,global ime bank,global bank,gibl,gbime",
  "prime commercial,prime commercial bank,prime bank,pcbl",
  "prabhu,prabhu bank,prvu",
  "nic asia,nic asia bank,nic,nica",
  "kumari,kumari bank,kbl",
  "siddhartha,siddhartha bank,sbl",
  "sanima,sanima bank,snbl",
  "machhapuchchhre,machhapuchhre,machhapuchchhre bank,machhapuchhre bank,mbl",
  "citizens,citizens bank,citizens bank international,czbil,cbil",
  "everest bank,ebl",
  "himalayan bank,hbl",
  "nmb,nmb bank",
  "nepal sbi,nepal sbi bank,sbi,sbi bank,nsbi",
  "standard chartered,standard chartered bank,scb,scbnl",
  "agricultural development,agricultural development bank,agriculture bank,krishi bikas,krishi bikas bank,adbl",
  "rastriya banijya,rastriya banijya bank,banijya bank,rbb",
  "nepal bank,nepal bank limited,nbl",
  "esewa",
  "khalti",
  "ime pay,imepay",
].map((names) => names.split(",").map(joined));

/** Which bank a text names, or -1. */
function bankOf(text: string): number {
  const t = joined(text);
  const exact = BANKS.findIndex((names) => names.includes(t));
  return exact >= 0 || t.length < 5 ? exact : BANKS.findIndex((names) => names.some((n) => n.length > 5 && near(t, n)));
}
/** The bank of an account. More may follow its name, as in "LSL savings". */
function bankOfAccount(account: string): number {
  const words = plain(account).split(" ");
  for (let n = words.length; n > 0; n--) {
    const bank = bankOf(words.slice(0, n).join(" "));
    if (bank >= 0) return bank;
  }
  return -1;
}

const FROM = ["from", "by", "via", "with", "using", "through"];

/**
 * The account named in some words, and the words that are left. At least one word is always left: it says what it was.
 * An account's own name counts anywhere but as the first word. Anything less exact counts only at the end, after
 * "from" or the like, or as two words and more at the start. When two accounts fit equally well, neither is taken.
 */
export function takeAccount(words: string[], accounts: readonly string[]): { account?: string; rest: string[] } {
  let best: { score: number; account?: string; from: number; to: number } = { score: 0, from: 0, to: 0 };
  for (let from = 0; from < words.length; from++) {
    for (let to = from + 1; to <= words.length; to++) {
      const count = to - from;
      const said = FROM.includes(plain(words[from - 1] ?? "")) && from > 1;
      if (count === words.length || (from === 0 && count < 2)) continue;
      const text = plain(words.slice(from, to).join(" "));
      if (!text) continue;
      const loose = said || to === words.length || from === 0;
      const bank = loose ? bankOf(text) : -1;
      const initials = text.split(" ").map((w) => w[0]).join("");
      for (const account of accounts) {
        const name = plain(account);
        let score = 0;
        if (joined(account) === joined(text)) score = 400;
        else if (!loose) continue;
        else if (bank >= 0 && bankOfAccount(account) === bank) score = 300;
        else if (text.length > 2 && (name.startsWith(`${text} `) || near(text, name))) score = 200;
        // "prime commercial" for PCBL, also for a bank that is not in the list: B and L are "bank" and "limited".
        else if (count > 1 && (said || text.endsWith(" bank")) && new RegExp(`^${initials}[bl]*$`).test(name)) score = 100;
        if (!score) continue;
        score += count;
        if (score > best.score) best = { score, account, from, to };
        else if (score === best.score && account !== best.account) best = score >= 400 ? { score, account, from, to } : { ...best, account: undefined };
      }
    }
  }
  if (!best.account) return { rest: words };
  const start = best.from > 1 && FROM.includes(plain(words[best.from - 1])) ? best.from - 1 : best.from;
  return { account: best.account, rest: [...words.slice(0, start), ...words.slice(best.to)] };
}
