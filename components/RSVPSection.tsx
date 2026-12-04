"use client";

import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { CheckCircle2, AlertCircle, Quote } from "lucide-react";
import { EASE, SPRING } from "@/lib/constants";
import { getRelativeTime } from "@/lib/utils";
import { ApiError, apiFetch, postJson } from "@/lib/api";
import { useInvitedGuest } from "@/lib/guest";
import GuestNameInput from "@/components/ui/GuestNameInput";
import SectionHeader from "@/components/ui/SectionHeader";

type Status = "idle" | "loading" | "success" | "error";

interface Wish {
  id: string;
  name: string;
  message: string;
  /** null = ucapan tanpa konfirmasi kehadiran */
  attending: boolean | null;
  createdAt: string;
}

// Daftar ucapan diambil sekaligus (maks. per halaman di backend = 100)
const WISHES_LIMIT = 100;

function WishCard({ wish }: { wish: Wish }) {
  return (
    <motion.div
      layout
      initial={{ opacity: 0, height: 0, y: -20 }}
      animate={{ opacity: 1, height: "auto", y: 0 }}
      exit={{ opacity: 0, height: 0 }}
      transition={{ duration: 0.4, ease: EASE.OUT_QUART }}
      className="bg-ivory-light border border-olive/10 rounded-2xl shadow-sm p-6 relative overflow-hidden"
    >
      <Quote size={28} className="text-olive-soft/50 mb-2 rotate-180" />
      <p className="font-serif text-sm md:text-base italic text-olive/75 leading-relaxed mb-3">
        {wish.message}
      </p>
      <div className="flex items-center justify-between pt-2 border-t border-olive/10">
        <div className="flex min-w-0 items-center gap-2">
          <p className="truncate font-sans text-xs font-semibold text-olive/70">{wish.name}</p>
          {wish.attending !== null && (
            <span
              className={`shrink-0 rounded-full px-2 py-0.5 font-sans text-[9px] font-medium uppercase tracking-[0.12em] ${
                wish.attending ? "bg-olive text-ivory-light" : "bg-olive/10 text-olive/60"
              }`}
            >
              {wish.attending ? "Hadir" : "Tidak Hadir"}
            </span>
          )}
        </div>
        <p className="shrink-0 font-sans text-[10px] text-olive/30">
          {getRelativeTime(new Date(wish.createdAt))}
        </p>
      </div>
    </motion.div>
  );
}

function SkeletonCard() {
  return (
    <div className="bg-ivory-light border border-olive/10 rounded-2xl shadow-sm p-6 space-y-3">
      <div className="skeleton h-3 w-3/4 rounded-full" />
      <div className="skeleton h-3 w-full rounded-full" />
      <div className="skeleton h-3 w-5/6 rounded-full" />
      <div className="skeleton h-3 w-1/3 rounded-full mt-4" />
    </div>
  );
}

// Konfirmasi kehadiran sekaligus ucapan & doa, diikuti daftar ucapan tamu
export default function RSVPSection() {
  const guest = useInvitedGuest();
  const [typedName, setName] = useState("");
  // Tamu dari link personal: nama mengikuti daftar tamu dan tidak bisa diubah
  const name = guest?.name ?? typedName;
  const [phone, setPhone] = useState("");
  const [attending, setAttending] = useState<boolean | null>(null);
  const [guests, setGuests] = useState(1);
  const [message, setMessage] = useState("");
  const [status, setStatus] = useState<Status>("idle");
  const [errorMsg, setErrorMsg] = useState("");

  const [wishes, setWishes] = useState<Wish[]>([]);
  const [loadingWishes, setLoadingWishes] = useState(true);
  const [showAll, setShowAll] = useState(false);

  useEffect(() => {
    apiFetch<Wish[]>(`/wishes?limit=${WISHES_LIMIT}`)
      .then(setWishes)
      .catch(() => undefined)
      .finally(() => setLoadingWishes(false));
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || attending === null) return;
    setStatus("loading");
    try {
      // Satu request: backend menyimpan RSVP + ucapan (bila diisi) dalam satu transaksi
      const { wish } = await postJson<{ wish: Wish | null }>("/rsvps", {
        name: name.trim(),
        phone: phone.trim() || undefined,
        attending,
        guests: attending ? guests : undefined,
        message: message.trim() || undefined,
        guestCode: guest?.code,
      });
      if (wish) setWishes((prev) => [wish, ...prev]);
      setStatus("success");
    } catch (err) {
      setErrorMsg(err instanceof ApiError ? err.message : "Terjadi kesalahan. Silakan coba lagi.");
      setStatus("error");
    }
  };

  const displayedWishes = showAll ? wishes : wishes.slice(0, 5);

  return (
    <section className="section bg-paper pt-6">
      <div>
        <SectionHeader
          title="Konfirmasi Kehadiran"
          subtitle="Mohon konfirmasi kehadiran Anda selambatnya 3 hari sebelum acara"
        />

        <AnimatePresence mode="wait">
          {status !== "success" ? (
            <motion.form
              key="form"
              onSubmit={handleSubmit}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20, transition: { duration: 0.25 } }}
              transition={{ duration: 0.5, ease: EASE.OUT_QUART }}
              className="bg-ivory-light border border-olive/10 rounded-2xl shadow-sm p-6 space-y-5"
            >
              {/* Name */}
              <div>
                <label className="font-sans text-[10px] uppercase tracking-[0.25em] text-olive/60 block mb-2">
                  Nama Lengkap <span className="text-olive-soft">*</span>
                </label>
                <GuestNameInput value={name} onChange={setName} locked={!!guest} />
              </div>

              {/* Phone */}
              <div>
                <label className="font-sans text-[10px] uppercase tracking-[0.25em] text-olive/60 block mb-2">
                  Nomor HP / WhatsApp
                </label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="08xxxxxxxxxx (opsional)"
                  className="input-olive"
                />
              </div>

              {/* Attending radio */}
              <div>
                <label className="font-sans text-[10px] uppercase tracking-[0.25em] text-olive/60 block mb-3">
                  Konfirmasi Kehadiran <span className="text-olive-soft">*</span>
                </label>
                <div className="grid grid-cols-2 gap-3">
                  {[
                    { value: true, label: "Insya Allah Hadir" },
                    { value: false, label: "Mohon Maaf, Tidak Hadir" },
                  ].map((option) => (
                    <button
                      key={String(option.value)}
                      type="button"
                      onClick={() => setAttending(option.value)}
                      className={`py-3 px-4 rounded-xl border-2 font-sans text-xs text-center transition-all duration-200 ${
                        attending === option.value
                          ? "border-olive bg-olive text-ivory-light"
                          : "border-olive/20 bg-white text-olive/70 hover:border-olive/50"
                      }`}
                    >
                      {option.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Guest count */}
              <AnimatePresence>
                {attending === true && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: "auto" }}
                    exit={{ opacity: 0, height: 0 }}
                    transition={{ duration: 0.3, ease: EASE.OUT_QUART }}
                  >
                    <label className="font-sans text-[10px] uppercase tracking-[0.25em] text-olive/60 block mb-2">
                      Jumlah Tamu
                    </label>
                    <div className="flex items-center gap-4">
                      <button
                        type="button"
                        onClick={() => setGuests((g) => Math.max(1, g - 1))}
                        className="w-9 h-9 rounded-full border-2 border-olive/30 flex items-center justify-center text-olive hover:border-olive hover:bg-olive hover:text-ivory-light transition-all duration-200 text-sm font-bold"
                      >
                        −
                      </button>
                      <span className="font-display text-xl text-olive min-w-[2ch] text-center">
                        {guests}
                      </span>
                      <button
                        type="button"
                        onClick={() => setGuests((g) => Math.min(5, g + 1))}
                        className="w-9 h-9 rounded-full border-2 border-olive/30 flex items-center justify-center text-olive hover:border-olive hover:bg-olive hover:text-ivory-light transition-all duration-200 text-sm font-bold"
                      >
                        +
                      </button>
                      <span className="font-sans text-xs text-olive/50">orang (maks. 5)</span>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Ucapan & doa */}
              <div>
                <label className="font-sans text-[10px] uppercase tracking-[0.25em] text-olive/60 block mb-2">
                  Ucapan & Doa{" "}
                  <span className="normal-case text-olive/30">({message.length}/500)</span>
                </label>
                <textarea
                  value={message}
                  onChange={(e) => setMessage(e.target.value.slice(0, 500))}
                  placeholder="Tuliskan ucapan dan doa terbaik Anda..."
                  rows={4}
                  className="input-olive resize-none"
                />
              </div>

              {/* Error message */}
              <AnimatePresence>
                {status === "error" && (
                  <motion.div
                    initial={{ opacity: 0, y: -10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    className="flex items-center gap-2 text-red-600 bg-red-50 rounded-xl px-4 py-3"
                  >
                    <AlertCircle size={16} />
                    <span className="font-sans text-xs">{errorMsg}</span>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Submit button */}
              <button
                type="submit"
                disabled={status === "loading" || !name.trim() || attending === null}
                className="btn-olive w-full"
              >
                {status === "loading" ? (
                  <span className="flex items-center gap-2">
                    <motion.span
                      animate={{ rotate: 360 }}
                      transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
                      className="inline-block w-3 h-3 border border-ivory-light/40 border-t-ivory-light rounded-full"
                    />
                    Mengirim...
                  </span>
                ) : (
                  "Kirim Konfirmasi"
                )}
              </button>
            </motion.form>
          ) : (
            <motion.div
              key="success"
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              transition={{ ...SPRING.BOUNCY, delay: 0.1 }}
              className="bg-ivory-light border border-olive/10 rounded-2xl shadow-sm p-6 text-center py-12"
            >
              <motion.div
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                transition={{ ...SPRING.BOUNCY, delay: 0.3 }}
                className="w-16 h-16 bg-olive/10 rounded-full flex items-center justify-center mx-auto mb-4"
              >
                <CheckCircle2 size={32} className="text-olive" />
              </motion.div>
              <h3 className="font-script text-4xl text-olive mb-2">
                Terima Kasih, {name}!
              </h3>
              <p className="font-serif text-sm italic text-olive/60">
                {attending
                  ? "Kami sangat menantikan kehadiran Anda. Sampai jumpa di hari istimewa kami!"
                  : "Kami sangat menghargai kabar dari Anda. Doa Anda berarti bagi kami."}
              </p>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Daftar ucapan & doa */}
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.7, ease: EASE.OUT_QUART }}
          className="mt-10"
        >
          <h3 className="mb-4 text-center font-script text-4xl text-olive">Ucapan &amp; Doa</h3>
          <div className="space-y-4 max-h-[520px] overflow-y-auto scrollbar-thin">
            {loadingWishes ? (
              <>
                <SkeletonCard />
                <SkeletonCard />
                <SkeletonCard />
              </>
            ) : (
              <>
                <AnimatePresence initial={false}>
                  {displayedWishes.map((wish) => (
                    <WishCard key={wish.id} wish={wish} />
                  ))}
                </AnimatePresence>
                {!showAll && wishes.length > 5 && (
                  <motion.button
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    onClick={() => setShowAll(true)}
                    className="w-full text-center font-serif text-base text-olive underline underline-offset-4 py-2"
                  >
                    Tampilkan lebih banyak ({wishes.length})
                  </motion.button>
                )}
                {wishes.length === 0 && (
                  <div className="bg-ivory-light border border-olive/10 rounded-2xl shadow-sm p-6 text-center py-8">
                    <p className="font-serif text-sm italic text-olive/40">
                      Jadilah yang pertama mengirim ucapan
                    </p>
                  </div>
                )}
              </>
            )}
          </div>
        </motion.div>
      </div>
    </section>
  );
}
