import { describe, expect, it } from 'vitest';
import { memoryStorage } from '../testing/memory-storage';
import { AccountStore, cleanName } from './accounts';

describe('hesaplar', () => {
  it('söylenen adı ayıklar', () => {
    expect(cleanName('Benim adım ayşe yılmaz.')).toBe('Ayşe Yılmaz');
    expect(cleanName('  ışıl İNCE ')).toBe('Işıl İnce');
    expect(cleanName('ben')).toBe('Ben');
    expect(cleanName('...')).toBe('');
  });

  it('hesabı açar, saklar ve harf farkına bakmadan bulur', () => {
    const storage = memoryStorage();
    new AccountStore(storage).create('ayşe yılmaz', 1);
    const store = new AccountStore(storage);
    expect(store.find('Ayse YILMAZ')).toMatchObject({ exact: true, account: { name: 'Ayşe Yılmaz' } });
    expect(store.find('Ayşa Yılmaz')).toMatchObject({ exact: false });
    expect(store.find('Mehmet')).toBeUndefined();
  });

  it('son giren hesabı ve yüzeylerini hatırlar', () => {
    const store = new AccountStore(memoryStorage());
    store.create('Ali', 1);
    store.create('Veli', 2);
    store.update('Ali', { lastAt: 3, rate: 'fast' });
    expect(store.last()).toMatchObject({ name: 'Ali', rate: 'fast' });
  });

  it('depo yazmaya izin vermezse oturum boyunca çalışır', () => {
    const storage = { ...memoryStorage(), getItem: () => null, setItem: () => { throw new Error('dolu'); } } as unknown as Storage;
    const store = new AccountStore(storage);
    store.create('Ali', 1);
    expect(store.list()).toHaveLength(1);
  });
});
