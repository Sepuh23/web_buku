"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { motion, useMotionValue, useSpring, useTransform } from "framer-motion";

interface TiltBookWrapperProps {
  children: ReactNode;
  className?: string;
  maxTilt?: number;
}

/**
 * Wrapper 3D tilt mengikuti kursor (HANYA desktop pointer: fine).
 * Di perangkat sentuh: tidak memasang listener mousemove, diganti tactile press ringan (whileTap).
 */
export function TiltBookWrapper({
  children,
  className = "",
  maxTilt = 5,
}: TiltBookWrapperProps) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [canHover, setCanHover] = useState(false);

  const mouseX = useMotionValue(0);
  const mouseY = useMotionValue(0);

  const rotateX = useSpring(
    useTransform(mouseY, [-0.5, 0.5], [maxTilt, -maxTilt]),
    { stiffness: 240, damping: 26 }
  );
  const rotateY = useSpring(
    useTransform(mouseX, [-0.5, 0.5], [-maxTilt, maxTilt]),
    { stiffness: 240, damping: 26 }
  );
  const sheenX = useSpring(useTransform(mouseX, [-0.5, 0.5], [-30, 30]), {
    stiffness: 200,
    damping: 26,
  });
  const sheenOpacity = useMotionValue(0);
  const smoothSheenOpacity = useSpring(sheenOpacity, {
    stiffness: 200,
    damping: 28,
  });

  useEffect(() => {
    const mq = window.matchMedia("(hover: hover) and (pointer: fine)");
    const update = () => setCanHover(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  function handleMouseMove(e: React.MouseEvent<HTMLDivElement>) {
    if (!canHover || !ref.current) return;
    const rect = ref.current.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const ny = (e.clientY - rect.top) / rect.height - 0.5;
    mouseX.set(nx);
    mouseY.set(ny);
    sheenOpacity.set(1);
  }

  function handleMouseLeave() {
    mouseX.set(0);
    mouseY.set(0);
    sheenOpacity.set(0);
  }

  if (!canHover) {
    return (
      <motion.div
        whileTap={{ scale: 0.965, y: 2 }}
        transition={{ duration: 0.14 }}
        className={className}
      >
        {children}
      </motion.div>
    );
  }

  return (
    <div
      ref={ref}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      style={{ perspective: 900 }}
      className={className}
    >
      <motion.div
        whileHover={{ y: -3 }}
        transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
        style={{
          rotateX,
          rotateY,
          transformStyle: "preserve-3d",
        }}
        className="relative w-full h-full"
      >
        {children}

        <motion.div
          aria-hidden="true"
          style={{
            x: sheenX,
            opacity: smoothSheenOpacity,
          }}
          className="pointer-events-none absolute inset-0 z-40 rounded-[3px] overflow-hidden"
        >
          <div
            className="w-full h-full"
            style={{
              background:
                "linear-gradient(115deg, transparent 28%, rgba(255,250,240,0.14) 50%, transparent 72%)",
            }}
          />
        </motion.div>
      </motion.div>
    </div>
  );
}
