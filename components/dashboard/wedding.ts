import { WEDDING_DATA } from "@/lib/constants";

const weddingDate = WEDDING_DATA.akad.date;

export const weddingLabel = new Intl.DateTimeFormat("id-ID", {
  weekday: "long",
  day: "numeric",
  month: "long",
  year: "numeric",
}).format(weddingDate);

/** "H-38 menuju hari bahagia" sebelum hari H, "Hari H" di hari pernikahan, "H+3 …" sesudahnya. */
export function countdownLabel(now: Date): string {
  const day = (d: Date) => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
  const diff = Math.round((day(weddingDate) - day(now)) / 86_400_000);
  if (diff === 0) return "Hari H";
  return diff > 0 ? `H-${diff} menuju hari bahagia` : `H+${-diff} setelah hari bahagia`;
}
