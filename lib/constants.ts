export const WEDDING_DATA = {
  groom: {
    name: "Ari Supriatna, S.Kom",
    nickname: "Ari",
    father: "Bapak Sutisna",
    mother: "Ibu Suryati",
    bio: "Putra pertama dari pasangan yang berbahagia",
    photo: "/images/groom.jpg",
    instagram: "",
  },
  bride: {
    name: "Atikah Sulastri, S.Keb., Bdn",
    nickname: "Atikah",
    father: "Bapak Lili, S.Pd (Atin SRZ)",
    mother: "Ibu Sri Rezeki Srz",
    bio: "Putri pertama dari pasangan yang berbahagia",
    photo: "/images/bride.jpg",
    instagram: "",
  },
  akad: {
    date: new Date("2027-01-11T09:00:00"),
    endTime: "11.00",
    venue: "Rumah Mempelai Wanita",
    // Dipisah per koma menjadi baris pada undangan
    address: "Kp. Sawah 01/09 Desa Panyaungan, Kec. Cihara Kab. Lebak, Banten",
    mapsUrl: "https://maps.google.com",
  },
  resepsi: {
    date: new Date("2027-01-11T11:00:00"),
    endTime: "Selesai",
    venue: "Rumah Mempelai Wanita",
    address: "Kp. Sawah 01/09 Desa Panyaungan, Kec. Cihara Kab. Lebak, Banten",
    mapsUrl: "https://maps.google.com",
  },
  bankAccounts: [
    {
      bank: "Bank Jago",
      accountNumber: "103514841297",
      accountName: "Ari Supriatna",
    },
    {
      bank: "Bank Jago",
      accountNumber: "109042743571",
      accountName: "Atikah Sulastri",
    },
  ],
  // QRIS muncul sebagai opsi terakhir di dropdown "Pilih Bank"
  qris: {
    label: "QRIS",
    merchantName: "Wedding: Ari & Atikah",
    image: "/images/qris-v2.jpg",
  },
  hashtag: "#AriAtikahBersatu",
  quote: {
    title: "QS. Ar-Rum Ayat 21",
    bismillah: "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ",
    arabic:
      "وَمِنْ آيَاتِهِ أَنْ خَلَقَ لَكُم مِّنْ أَنفُسِكُمْ أَزْوَاجًا لِّتَسْكُنُوا إِلَيْهَا وَجَعَلَ بَيْنَكُم مَّوَدَّةً وَرَحْمَةً",
    text: "Dan di antara tanda‑tanda (kebesaran)‑Nya ialah Dia menciptakan pasangan‑pasangan untukmu dari jenismu sendiri, agar kamu cenderung dan merasa tenteram kepadanya, dan Dia menjadikan di antaramu rasa kasih dan sayang.",
    source: "Q.S. Ar-Rum: 21",
  },
  // Kosongkan string foto untuk menampilkan placeholder
  photos: {
    cover: "/images/photos/photo-4.jpg",
    hero: "/images/photos/photo-8.jpg",
    couple: ["/images/photos/photo-1.jpg", "/images/photos/photo-2.jpg"],
    event: ["/images/photos/photo-6.jpg", "/images/photos/photo-7.jpg"],
  },
  loveStory: [
    {
      title: "Awal Bertemu",
      text: "Sebuah sapaan sederhana yang perlahan tumbuh menjadi pertemanan yang hangat.",
      photo: "/images/photos/photo-9.jpg",
    },
    {
      title: "Tumbuh Bersama",
      text: "Melewati berbagai musim dengan sabar, saling memahami dan saling menguatkan.",
      photo: "/images/photos/photo-5.jpg",
    },
    {
      title: "Selamanya Dimulai",
      // Baris baru (\n) ditampilkan sebagai paragraf terpisah
      text: "Bukan sekadar tentang dua hati yang bertemu, melainkan tentang dua insan yang memilih untuk saling menjaga dalam ketaatan kepada‑Nya.\nAtas kehendak dan izin‑Nya, serta dengan doa dan restu kedua keluarga, kami akan menyatukan dua insan dalam ikatan pernikahan.",
      photo: "/images/photos/photo-3.jpg",
    },
  ],
  liveStream: {
    url: "",
    thumbnail: "",
  },
  // ID video YouTube prewedding, kosongkan untuk menyembunyikan
  preweddingVideoId: "",
  instagramFilterUrl: "",
  giftAddress: {
    name: "Ari Supriatna",
    phone: "+6285777282844",
    address: "Apartment The Nest, Jalan Raden Saleh, Karang Mulya, Karang Tengah (Unit A1908), KOTA TANGERANG, KARANG TENGAH, BANTEN, ID, 15157",
  },
  // Rekomendasi kado; image kosong = tampilkan placeholder
  giftWishlist: [
    { name: "Elite Clad Frypan 24cm", note: "Stein, 5-ply stainless steel", image: "/images/gifts/frypan.jpg", url: "https://s.shopee.co.id/6fiqDqNaN1" },
    { name: "Elite Clad Complete", note: "Stein, set lengkap 5-ply stainless steel", image: "/images/gifts/elite-clad.jpg", url: "https://s.shopee.co.id/3B8y3WUN0X" },
    { name: "Cooling Blanket 2.0 Plus", note: "Glacier Grey", image: "/images/gifts/cooling-blanket.jpg", url: "https://s.shopee.co.id/2BGQropV4n" },
    { name: "Polar Cooling Fitted Sheet", note: "Glacier Grey", image: "/images/gifts/fitted-sheet.jpg", url: "https://s.shopee.co.id/4qHC2mD3js" },
    { name: "Tineco Vacuum Cleaner", note: "Floor One Switch i5 Power Kit II", image: "/images/gifts/tineco.jpg", url: "https://s.shopee.co.id/8fTucArIX2" },
    { name: "Turbo Blade", note: "Shark TurboBlade", image: "/images/gifts/turbo-blade.jpg", url: "https://s.shopee.co.id/7KyXw6UR2D" },
    { name: "Ecohome Slow Juicer", note: "Ecohome", image: "/images/gifts/ecohome-juicer.jpg", url: "https://s.shopee.co.id/9zzJ7GMcRm" },
    { name: "Slow Juicer", note: "Meco", image: "/images/gifts/slow-juicer.jpg", url: "https://s.shopee.co.id/7Af7kB3ZNL" },
    { name: "Cast Iron Casserole", note: "Koch & Backen, Dassel 26cm", image: "/images/gifts/cast-iron-casserole.jpg", url: "https://s.shopee.co.id/70LhY5M3EJ" },
    { name: "Cast Iron Wok", note: "Koch & Backen, Munchen 26cm", image: "/images/gifts/cast-iron-wok.jpg", url: "https://s.shopee.co.id/4VeMZbIyml" },
    { name: "Cast Iron Clingen", note: "Koch & Backen, Green", image: "/images/gifts/cast-iron-clingen.jpg", url: "https://s.shopee.co.id/2LZrzlfBt3" },
    { name: "Air Purifier", note: "Xiaomi Smart Air Purifier Elite", image: "/images/gifts/air-purifier.jpg", url: "https://s.shopee.co.id/W8DpDbGIH" },
    { name: "Rice Cooker", note: "Philips Low Sugar HD4812/50", image: "/images/gifts/rice-cooker.jpg", url: "https://s.shopee.co.id/50b8nYrwPv" },
  ],
  music: {
    src: "/audio/background.m4a",
    title: "TheOvertunes — I Still Love You",
  },
};

export const EASE = {
  OUT_QUART: [0.25, 0.46, 0.45, 0.94] as const,
  OUT_EXPO: [0.19, 1.0, 0.22, 1.0] as const,
  OUT_CIRC: [0.0, 0.55, 0.45, 1.0] as const,
  IN_OUT_SINE: [0.37, 0, 0.63, 1] as const,
};

export const SPRING = {
  SNAPPY: { type: "spring" as const, stiffness: 400, damping: 25 },
  GENTLE: { type: "spring" as const, stiffness: 100, damping: 20, mass: 1 },
  BOUNCY: { type: "spring" as const, stiffness: 300, damping: 15 },
  FLUID: { type: "spring" as const, stiffness: 60, damping: 20, mass: 1.2 },
};

// Foto latar (carousel) untuk section pembuka & save the date
export const BACKGROUND_IMAGES = ["/images/bg/bg-hills-2.webp"];

export const GALLERY_IMAGES = [
  { src: "/images/photos/photo-1.jpg", alt: "Foto Prewedding 1" },
  { src: "/images/photos/photo-2.jpg", alt: "Foto Prewedding 2" },
  { src: "/images/photos/photo-3.jpg", alt: "Foto Prewedding 3" },
  { src: "/images/photos/photo-4.jpg", alt: "Foto Prewedding 4" },
  { src: "/images/photos/photo-5.jpg", alt: "Foto Prewedding 5" },
  { src: "/images/photos/photo-6.jpg", alt: "Foto Prewedding 6" },
  { src: "/images/photos/photo-7.jpg", alt: "Foto Prewedding 7" },
  { src: "/images/photos/photo-8.jpg", alt: "Foto Prewedding 8" },
  { src: "/images/photos/photo-9.jpg", alt: "Foto Prewedding 9" },
];
