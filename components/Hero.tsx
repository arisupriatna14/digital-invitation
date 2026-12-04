"use client";

import Image from "next/image";
import { motion } from "framer-motion";
import { WEDDING_DATA, EASE, BACKGROUND_IMAGES } from "@/lib/constants";
import BackgroundCarousel from "@/components/ornaments/BackgroundCarousel";

export default function Hero() {
  const g = WEDDING_DATA.groom.nickname;
  const b = WEDDING_DATA.bride.nickname;

  return (
    <section className="relative min-h-[100svh] flex flex-col items-center justify-center bg-olive overflow-hidden px-6 py-16 text-ivory-light">
      <BackgroundCarousel images={BACKGROUND_IMAGES} dim={0.4} />
      {/* Monogram */}
      <motion.div
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 2, ease: EASE.OUT_QUART, delay: 0.3 }}
        className="relative z-10 h-28 w-40 text-center"
      >
        <span className="absolute left-6 top-0 font-script text-[92px] leading-none">{g.charAt(0)}</span>
        <span className="absolute right-6 top-6 font-script text-[92px] leading-none">{b.charAt(0)}</span>
      </motion.div>
      <motion.p
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 1.4, delay: 0.8 }}
        className="relative z-10 font-serif text-base mt-4 tracking-wide"
      >
        Undangan Pernikahan
      </motion.p>

      {/* Foto dalam bingkai renda oval */}
      <motion.div
        initial={{ opacity: 0, scale: 0.85 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 2.2, ease: EASE.OUT_EXPO, delay: 1 }}
        className="relative z-10 mt-8"
      >
        {/* Foto + bingkai renda dalam satu aset */}
        <Image
          src="/images/hero-lace-photo.webp"
          alt="Foto mempelai"
          width={900}
          height={663}
          priority
          className="h-auto w-[min(86vw,360px)] drop-shadow-[0_10px_24px_rgba(0,0,0,0.25)]"
        />
      </motion.div>

      <motion.h1
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 1.6, ease: EASE.OUT_QUART, delay: 1.8 }}
        className="relative z-10 font-script text-5xl mt-12 text-center"
      >
        {g} &amp; {b}
      </motion.h1>
      <motion.p
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 1.4, delay: 2.4 }}
        className="relative z-10 font-serif text-base mt-4"
      >
        {WEDDING_DATA.hashtag}
      </motion.p>
    </section>
  );
}
