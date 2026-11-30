// Types for money.mjs.
export function normalizeDigits(s: string): string;
export function parseSDG(
  text: string | null | undefined,
): { ok: true; empty: boolean; qirsh: bigint } | { ok: false; message: string };
export function parsePercent(
  text: string | null | undefined,
): { ok: true; value: string } | { ok: false; message: string };
