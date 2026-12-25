// Label pilihan Sisi & Status RSVP; dipakai form tambah manual dan impor CSV.
import type { GuestRsvpStatus, GuestSide } from "./types";

export const SIDE_LABEL: Record<GuestSide, string> = {
  bride: "Pihak Bride",
  groom: "Pihak Groom",
  both: "Keduanya",
};

export const STATUS_LABEL: Record<GuestRsvpStatus, string> = {
  pending: "Menunggu",
  attending: "Hadir",
  not_attending: "Tidak Hadir",
};
