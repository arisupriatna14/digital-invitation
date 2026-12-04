"use client";

import { useState } from "react";
import Image from "next/image";
import { motion } from "framer-motion";
import { Loader2, LogIn } from "lucide-react";
import { ApiError, postJson } from "@/lib/api";
import type { AdminProfile } from "./types";

const OUT = [0.19, 1, 0.22, 1] as const;

interface LoginResult {
  accessToken: string;
  admin: AdminProfile;
}

export default function LoginForm({ onLogin }: { onLogin: (token: string, admin: AdminProfile) => void }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const { accessToken, admin } = await postJson<LoginResult>("/auth/login", { email: email.trim(), password });
      onLogin(accessToken, admin);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Gagal masuk. Silakan coba lagi.");
      setLoading(false);
    }
  };

  return (
    <div className="relative flex min-h-[100svh] items-center justify-center overflow-hidden bg-moss px-5 py-12">
      {/* Latar perbukitan seperti sampul undangan */}
      <Image
        src="/images/bg/bg-hills-2.webp"
        alt=""
        aria-hidden
        fill
        priority
        sizes="100vw"
        className="pointer-events-none object-cover object-bottom"
      />

      {/* Ornamen bunga */}
      <motion.div
        initial={{ opacity: 0, x: -40, rotate: -12 }}
        animate={{ opacity: 1, x: 0, rotate: -6 }}
        transition={{ duration: 1.8, ease: OUT, delay: 0.3 }}
        className="pointer-events-none absolute -left-6 bottom-[6%] w-[120px] sm:left-[8%] sm:w-[170px]"
      >
        <Image src="/images/closing/calla-pink-spray.png" alt="" aria-hidden width={600} height={1066} className="h-auto w-full drop-shadow-xl" />
      </motion.div>
      <motion.div
        initial={{ opacity: 0, x: 40, y: -20 }}
        animate={{ opacity: 1, x: 0, y: 0 }}
        transition={{ duration: 1.8, ease: OUT, delay: 0.5 }}
        className="pointer-events-none absolute -right-8 top-[5%] w-[150px] sm:right-[8%] sm:w-[210px]"
      >
        <Image src="/images/event/lily-pink.png" alt="" aria-hidden width={391} height={406} className="h-auto w-full drop-shadow-xl" />
      </motion.div>

      <motion.form
        onSubmit={handleSubmit}
        initial={{ opacity: 0, y: 30, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 1.1, ease: OUT }}
        className="relative w-full max-w-sm rounded-[28px] bg-paper/95 px-7 pb-8 pt-12 shadow-[0_30px_60px_-30px_rgba(0,0,0,0.55)] backdrop-blur"
      >
        {/* Segel lilin di atas kartu */}
        <motion.div
          initial={{ opacity: 0, scale: 0.6, rotate: -20 }}
          animate={{ opacity: 1, scale: 1, rotate: 0 }}
          transition={{ type: "spring", stiffness: 120, damping: 12, delay: 0.5 }}
          className="absolute -top-9 left-1/2 w-[72px] -translate-x-1/2"
        >
          <Image src="/images/cover/wax-seal-pink.png" alt="" aria-hidden width={241} height={231} className="h-auto w-full drop-shadow-md" />
        </motion.div>

        <p className="text-center font-sans text-[10px] uppercase tracking-[0.35em] text-olive/50">Wedding Planner</p>
        <h1 className="mt-1 text-center font-script text-[46px] leading-tight text-olive">Ari &amp; Atikah</h1>
        <p className="text-center font-serif text-base italic text-olive/55">Masuk untuk mengatur undangan &amp; persiapan pernikahan</p>

        <label htmlFor="login-email" className="mt-7 block font-sans text-[10px] uppercase tracking-[0.25em] text-olive/60">
          Email
        </label>
        <input
          id="login-email"
          type="email"
          autoComplete="username"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
          className="input-olive mt-2 rounded-full border-olive/10 px-5"
        />

        <label htmlFor="login-password" className="mt-4 block font-sans text-[10px] uppercase tracking-[0.25em] text-olive/60">
          Password
        </label>
        <input
          id="login-password"
          type="password"
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
          className="input-olive mt-2 rounded-full border-olive/10 px-5"
        />

        {error && (
          <motion.p
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            className="mt-4 rounded-full bg-petal px-4 py-2 text-center font-sans text-xs text-blossom-dark"
          >
            {error}
          </motion.p>
        )}

        <button type="submit" disabled={loading || !email || !password} className="btn-olive mt-6 w-full rounded-full py-3">
          {loading ? <Loader2 size={15} className="animate-spin" /> : <LogIn size={15} />}
          Masuk
        </button>
      </motion.form>
    </div>
  );
}
