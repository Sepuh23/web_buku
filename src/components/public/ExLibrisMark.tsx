"use client";

import { motion } from "framer-motion";

export function ExLibrisMark({ className = "w-24 h-24" }: { className?: string }) {
  const ease = [0.22, 1, 0.36, 1] as const;

  return (
    <svg
      viewBox="0 0 112 112"
      fill="none"
      aria-hidden="true"
      className={`text-ink ${className}`}
    >
      {/* Bingkai ex-libris luar tipis */}
      <motion.rect
        x="8"
        y="8"
        width="96"
        height="96"
        stroke="currentColor"
        strokeWidth="1"
        strokeOpacity="0.32"
        initial={{ pathLength: 0 }}
        whileInView={{ pathLength: 1 }}
        viewport={{ once: true, amount: 0.3 }}
        transition={{ duration: 0.9, ease }}
      />
      <motion.rect
        x="14"
        y="14"
        width="84"
        height="84"
        stroke="currentColor"
        strokeWidth="0.75"
        strokeOpacity="0.2"
        initial={{ pathLength: 0 }}
        whileInView={{ pathLength: 1 }}
        viewport={{ once: true, amount: 0.3 }}
        transition={{ duration: 1.0, delay: 0.1, ease }}
      />

      {/* Buku terbuka (line art satu warna tinta) */}
      <motion.path
        d="M24 54C34 50 47 52 56 59C65 52 78 50 88 54V82C78 78 65 80 56 86C47 80 34 78 24 82V54Z"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
        strokeLinejoin="round"
        initial={{ pathLength: 0 }}
        whileInView={{ pathLength: 1 }}
        viewport={{ once: true, amount: 0.3 }}
        transition={{ duration: 1.1, delay: 0.15, ease }}
      />
      <motion.path
        d="M56 59V86"
        stroke="currentColor"
        strokeWidth="1.2"
        strokeLinecap="round"
        initial={{ pathLength: 0 }}
        whileInView={{ pathLength: 1 }}
        viewport={{ once: true, amount: 0.3 }}
        transition={{ duration: 0.55, delay: 0.55, ease }}
      />

      {/* Ujung pena celup (fountain pen nib) dengan efek breathing tipis */}
      <motion.g
        initial={{ y: 0 }}
        animate={{ y: [0, -1.6, 0] }}
        transition={{
          duration: 3.6,
          repeat: Infinity,
          ease: "easeInOut",
        }}
      >
        <motion.path
          d="M56 22L63 39L56 51L49 39L56 22Z"
          stroke="var(--accent-terracotta)"
          strokeWidth="1.35"
          strokeLinejoin="round"
          initial={{ pathLength: 0 }}
          whileInView={{ pathLength: 1 }}
          viewport={{ once: true, amount: 0.3 }}
          transition={{ duration: 0.9, delay: 0.3, ease }}
        />
        <motion.path
          d="M56 22V37"
          stroke="var(--accent-terracotta)"
          strokeWidth="1.1"
          strokeLinecap="round"
          initial={{ pathLength: 0 }}
          whileInView={{ pathLength: 1 }}
          viewport={{ once: true, amount: 0.3 }}
          transition={{ duration: 0.5, delay: 0.65, ease }}
        />
        <motion.circle
          cx="56"
          cy="39"
          r="1.8"
          fill="var(--accent-terracotta)"
          initial={{ opacity: 0, scale: 0.5 }}
          whileInView={{ opacity: 1, scale: 1 }}
          viewport={{ once: true, amount: 0.3 }}
          transition={{ duration: 0.4, delay: 0.8 }}
        />
      </motion.g>
    </svg>
  );
}
