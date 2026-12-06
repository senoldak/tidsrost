// Yapay zekâ haberlerinden kalıcı sayfalara bağlantı (spec 2026-12-06-ki-kilder-design.md).
// Kural temaya göre (temaerFor), kaynağa göre değil: kaynak ön bilgide şifreli. Tema listesinin aktif olup
// olmamasından bağımsızdır; tema 3 haberin altına düşse de bağlantı kaybolmaz.
import { temaerFor } from './tema.mjs';

export const KI_LENKER = [
  { url: '/ki-loven/', navn: 'KI-loven og KI-forordningen: dette vet vi' },
  { url: '/kunstig-intelligens-i-norge/', navn: 'Kunstig intelligens i Norge: tall fra SSB' },
];

/** @returns {{ url: string, navn: string }[]} */
export function kiLenkerFor({ title = '', description = '', body = '' } = {}) {
  return temaerFor({ title: title ?? '', description: description ?? '', body: body ?? '' }).includes('kunstig-intelligens') ? KI_LENKER : [];
}
