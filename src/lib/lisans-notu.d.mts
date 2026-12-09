export interface LisansSatiri {
  onEk: string;
  lisans: { ad: string; url: string };
  sonEk: string;
}
export const KURUMLAR: { alan: string; lisans: { ad: string; url: string }; ad: { nb: string; tr: string; en: string } }[];
export const HARIC: string[];
export function lisansNotu(girdi: {
  govde?: string | null;
  adresler?: string[];
  dil: 'nb' | 'tr' | 'en';
  site: string;
}): LisansSatiri[];
