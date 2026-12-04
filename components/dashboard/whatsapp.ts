import { WEDDING_DATA } from "@/lib/constants";
import { whatsappLink } from "./format";
import type { Guest } from "./types";

/**
 * Link undangan personal: ?to= untuk nama di sampul & form, ?g= untuk menautkan
 * form ke tamu ini. Production: atur NEXT_PUBLIC_SITE_URL ke domain undangan.
 */
export function invitationLink(guest: Pick<Guest, "name" | "code">): string {
  const base = (process.env.NEXT_PUBLIC_SITE_URL || window.location.origin).replace(/\/+$/, "");
  const params = new URLSearchParams({ to: guest.name, g: guest.code });
  return `${base}/?${params}`;
}

const weddingDay = new Intl.DateTimeFormat("id-ID", {
  weekday: "long",
  day: "numeric",
  month: "long",
  year: "numeric",
}).format(WEDDING_DATA.akad.date);

/** Pesan undangan yang terisi di WhatsApp (masih bisa diubah sebelum dikirim). */
export function invitationMessage(guest: Pick<Guest, "name" | "code">): string {
  return [
    "Assalamu'alaikum Warahmatullahi Wabarakatuh",
    "",
    "Kepada Yth.",
    `Bapak/Ibu/Saudara/i *${guest.name}*`,
    "",
    "Tanpa mengurangi rasa hormat, kami bermaksud mengundang Anda untuk hadir di acara pernikahan kami:",
    "",
    "*Ari & Atikah*",
    weddingDay,
    "",
    "Informasi lengkap acara dapat dilihat melalui undangan berikut:",
    invitationLink(guest),
    "",
    "Merupakan suatu kebahagiaan bagi kami apabila Anda berkenan hadir dan memberikan doa restu.",
    "",
    "Wassalamu'alaikum Warahmatullahi Wabarakatuh",
    "",
    "Kami yang berbahagia,",
    "Ari & Atikah",
  ].join("\n");
}

/** URL wa.me ke nomor tamu dengan pesan undangan terisi. */
export function whatsappInviteUrl(guest: Pick<Guest, "name" | "code" | "phone">): string {
  return `${whatsappLink(guest.phone)}?text=${encodeURIComponent(invitationMessage(guest))}`;
}
