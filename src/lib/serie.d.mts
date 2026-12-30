import type { ZodNumber, ZodObject, ZodOptional, ZodString } from 'astro/zod';

export const DIZI_KIMLIK: RegExp;
export const serieSkjema: ZodObject<{ kimlik: ZodString; ad: ZodString; sira: ZodNumber; toplam: ZodOptional<ZodNumber> }>;
export function serieSaker<T extends { id: string; data: { date: Date; draft?: boolean; dizi?: { kimlik: string; sira: number } } }>(
  sak: T,
  kandidater: T[],
  na?: Date
): T[];
export function serieToplam(dizi: { toplam?: number } | undefined, saker: unknown[]): number;
