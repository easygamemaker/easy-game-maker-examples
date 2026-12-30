/** O que fica no navegador entre uma visita e outra. Sem permissão para guardar, vale só até fechar a página. */
const memoria = new Map<string, string>(), nome = (k: string): string => `formula-z:${k}`;
export function guardar(k: string, v: unknown): void { const t = JSON.stringify(v); memoria.set(k, t); try { localStorage.setItem(nome(k), t); } catch { /* moldura sem armazenamento: segue na memória */ } }
export function buscar(k: string): string | null { try { return localStorage.getItem(nome(k)) ?? memoria.get(k) ?? null; } catch { return memoria.get(k) ?? null; } }
export function apagar(k: string): void { memoria.delete(k); try { localStorage.removeItem(nome(k)); } catch { /* idem */ } }
