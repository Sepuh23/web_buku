"use client";

import type { ReactNode } from "react";
import { LayoutGroup } from "framer-motion";
import { SmoothScrollProvider } from "@/components/SmoothScrollProvider";

export function PublicMotionShell({ children }: { children: ReactNode }) {
  return (
    <SmoothScrollProvider>
      <LayoutGroup id="suka-cerita-books">{children}</LayoutGroup>
    </SmoothScrollProvider>
  );
}
