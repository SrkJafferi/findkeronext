"use client";

import { Printer } from "lucide-react";

export function PrintButton() {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#0b1a33] hover:bg-[#13264a] text-white text-sm font-bold transition cursor-pointer print:hidden"
    >
      <Printer className="w-4 h-4" />
      Print / Save PDF
    </button>
  );
}
