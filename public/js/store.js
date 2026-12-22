// 端末内（IndexedDB）の保存。本文と読書位置は分ける
let db;
const req = r => new Promise((ok, ng) => { r.onsuccess = () => ok(r.result); r.onerror = () => ng(r.error); });
const tx = (name, mode = 'readonly') => db.transaction(name, mode).objectStore(name);

export async function openStore() {
  const r = indexedDB.open('mimi-read', 1);
  r.onupgradeneeded = () => ['books', 'progress'].forEach(n => r.result.createObjectStore(n, { keyPath: 'id' }));
  db = await req(r);
  navigator.storage?.persist?.();
  const [books, progress] = await Promise.all([req(tx('books').getAll()), req(tx('progress').getAll())]);
  return books.map(b => ({ ...b, at: 0, ...progress.find(p => p.id === b.id) }));
}
export const putBook = ({ id, title, text, createdAt }) => req(tx('books', 'readwrite').put({ id, title, text, createdAt }));
export const putProgress = ({ id, at, total, updatedAt }) => req(tx('progress', 'readwrite').put({ id, at, total, updatedAt }));
export const removeBook = id => Promise.all(['books', 'progress'].map(n => req(tx(n, 'readwrite').delete(id))));
