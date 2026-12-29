"use client";

import type { ReactNode } from "react";
import { LayoutGroup } from "framer-motion";
import { SmoothScrollProvider } from "@/components/SmoothScrollProvider";
import { BackToTopStamp } from "@/components/public/BackToTopStamp";

export function PublicMotionShell({ children }: { children: ReactNode }) {
  return (
    <SmoothScrollProvider>
      <LayoutGroup id="suka-cerita-books">
        {children}
        <BackToTopStamp />
      </LayoutGroup>
    </SmoothScrollProvider>
  );
}
