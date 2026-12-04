// Bentuk data dari endpoint admin digital-invitation-backend

export interface AdminProfile {
  id: string;
  email: string;
  name: string;
}

export interface Rsvp {
  id: string;
  name: string;
  phone: string | null;
  attending: boolean;
  guests: number;
  createdAt: string;
}

export interface Wish {
  id: string;
  name: string;
  message: string;
  attending: boolean | null;
  createdAt: string;
}

export interface TransferConfirmation {
  id: string;
  name: string;
  amount: number;
  bank: string;
  proofUrl: string;
  createdAt: string;
}

export interface GiftShipment {
  id: string;
  name: string;
  item: string;
  courier: string | null;
  photoUrl: string | null;
  createdAt: string;
}

export interface RsvpSummary {
  totalResponses: number;
  attending: number;
  notAttending: number;
  totalGuests: number;
}

export interface TransferSummary {
  count: number;
  totalAmount: number;
}

export type GuestSide = "bride" | "groom" | "both";
export type GuestRsvpStatus = "pending" | "attending" | "not_attending";

export interface Guest {
  id: string;
  /** Kode untuk link undangan personal (?g=) */
  code: string;
  name: string;
  phone: string;
  side: GuestSide;
  rsvpStatus: GuestRsvpStatus;
  inviteSentAt: string | null;
  createdAt: string;
}

export interface GuestSummary {
  total: number;
  sent: number;
  pending: number;
  attending: number;
  notAttending: number;
}

/** Angka ringkasan semua bagian dashboard (dimuat sekali, dipakai navigasi & halaman). */
export interface DashboardSummary {
  rsvp: RsvpSummary;
  transfer: TransferSummary;
  wishes: number;
  gifts: number;
  guests: GuestSummary;
}
