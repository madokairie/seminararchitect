// 日本語の話速: 約300文字/分（セミナーのゆっくりペース）
// 間や問いかけを考慮して ×1.2 の係数
const CHARS_PER_MINUTE = 300;
const PAUSE_FACTOR = 1.2;

export function estimateMinutes(talkScript: string): number {
  const charCount = talkScript.replace(/\s/g, '').length;
  return (charCount / CHARS_PER_MINUTE) * PAUSE_FACTOR;
}

export function estimateSectionMinutes(slides: { talkScript: string }[]): number {
  return slides.reduce((sum, s) => sum + estimateMinutes(s.talkScript), 0);
}

export function formatEstimate(estimated: number, allocated: number): { text: string; color: string } {
  const ratio = estimated / allocated;
  const estRounded = Math.round(estimated * 10) / 10;
  if (ratio > 1.2) return { text: `${estRounded}分`, color: 'text-[#C47A5A]' }; // over - red
  if (ratio < 0.8) return { text: `${estRounded}分`, color: 'text-[#C4A73A]' }; // under - yellow
  return { text: `${estRounded}分`, color: 'text-[#7B9E87]' }; // good - green
}
