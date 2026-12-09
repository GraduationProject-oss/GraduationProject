"use client";

import { Direction } from "radix-ui";
import type { ReactNode } from "react";
import { Toaster } from "@/components/ui/sonner";

/** RTL for Radix menus/popovers plus the toast host. Arabic RTL is the default (DEC-01, proposed). */
export function Providers({ children }: { children: ReactNode }) {
  return (
    <Direction.Provider dir="rtl">
      {children}
      <Toaster position="bottom-left" richColors />
    </Direction.Provider>
  );
}
