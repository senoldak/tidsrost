import type { ZodObject } from 'astro/zod';

export const DIZI_KIMLIK: RegExp;
export const serieSkjema: ZodObject<any>;
export function serieSaker<T extends { id: string; data: { date: Date; draft?: boolean; dizi?: { kimlik: string; sira: number } } }>(
  sak: T,
  kandidater: T[],
  na?: Date
): T[];
export function serieToplam(dizi: { toplam?: number } | undefined, saker: unknown[]): number;
