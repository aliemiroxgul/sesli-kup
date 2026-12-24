import type { SpeechRate } from '../speech/speaker';
import type { SurfaceSignature } from '../surfaces/signature';
import { foldTurkish } from '../speech/text';

/** Bir kullanıcının hesabı. Bütün hesaplar bu cihazın tarayıcı deposunda durur, hiçbir yere gönderilmez. */
export interface Account {
  name: string;
  createdAt: number;
  lastAt: number;
  rate: SpeechRate;
  /** Kullanıcının tanıttığı altı yüzey. */
  surfaces?: SurfaceSignature[];
}

const KEY = 'sesli-kup-hesaplar';
const MAX_NAME = 32;

function titleCase(name: string): string {
  return name
    .split(' ')
    .map((word) => word.charAt(0).toLocaleUpperCase('tr') + word.slice(1).toLocaleLowerCase('tr'))
    .join(' ');
}

/** Söylenen ya da yazılan metinden adı ayıklar: "Benim adım ayşe yılmaz." → "Ayşe Yılmaz". */
export function cleanName(text: string): string {
  const words = text
    .replace(/[^\p{L}\p{N}\s'-]/gu, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  const lead = new Set(['benim', 'adim', 'ismim', 'ben']);
  while (words.length > 1 && lead.has(foldTurkish(words[0] as string))) words.shift();
  return titleCase(words.join(' ').slice(0, MAX_NAME).trim());
}

function editDistance(a: string, b: string): number {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) {
      next[j] = Math.min((next[j - 1] ?? 0) + 1, (row[j] ?? 0) + 1, (row[j - 1] ?? 0) + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    row = next;
  }
  return row[b.length] ?? 0;
}

export class AccountStore {
  private readonly storage: Storage | undefined;
  /** Depo kapalıysa (gizli sekme) hesaplar bu oturum boyunca bellekte kalır. */
  private memory: Account[] = [];

  constructor(storage?: Storage) {
    try {
      this.storage = storage ?? globalThis.localStorage;
    } catch {
      this.storage = undefined;
    }
  }

  list(): Account[] {
    try {
      const parsed: unknown = JSON.parse(this.storage?.getItem(KEY) ?? 'null');
      if (Array.isArray(parsed)) return (parsed as Account[]).filter((account) => typeof account?.name === 'string');
    } catch {
      // Bozuk kayıt yok sayılır.
    }
    return this.memory;
  }

  private write(accounts: Account[]): void {
    this.memory = accounts;
    try {
      this.storage?.setItem(KEY, JSON.stringify(accounts));
    } catch {
      // Depo dolu ya da kapalı: bellekteki kopya kullanılır.
    }
  }

  /** En son giriş yapan hesap. */
  last(): Account | undefined {
    return [...this.list()].sort((a, b) => b.lastAt - a.lastAt)[0];
  }

  /**
   * Adı söylenen hesabı bulur. Türkçe harf farkı ve büyük/küçük harf önemsizdir. Ses tanıma bir
   * harfi yanlış duymuş olabilir; öyle bir benzerlik `exact: false` ile döner ve kullanıcıya sorulur.
   */
  find(name: string): { account: Account; exact: boolean } | undefined {
    const wanted = foldTurkish(name);
    const accounts = this.list();
    const same = accounts.find((account) => foldTurkish(account.name) === wanted);
    if (same) return { account: same, exact: true };
    if (wanted.length < 4) return undefined;
    const near = accounts.find((account) => editDistance(foldTurkish(account.name), wanted) === 1);
    return near && { account: near, exact: false };
  }

  create(name: string, now = Date.now()): Account {
    const account: Account = { name: cleanName(name), createdAt: now, lastAt: now, rate: 'normal' };
    this.write([...this.list(), account]);
    return account;
  }

  /** Hesabın alanlarını günceller ve yeni halini döner. */
  update(name: string, changes: Partial<Omit<Account, 'name'>>): void {
    this.write(this.list().map((account) => (account.name === name ? { ...account, ...changes } : account)));
  }

  remove(name: string): void {
    this.write(this.list().filter((account) => account.name !== name));
  }
}
