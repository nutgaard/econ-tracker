"use client";

/** PROTOTYPE: flytende bryter mellom varianter via ?variant=. Kastes når en variant er valgt. */
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect } from "react";

type Props = { variants: { key: string; name: string }[] };

export function useVariant(variants: { key: string }[]) {
  return useSearchParams().get("variant") ?? variants[0].key;
}

export function PrototypeSwitcher({ variants }: Props) {
  const router = useRouter();
  const pathname = usePathname();
  const current = useVariant(variants);
  const index = Math.max(0, variants.findIndex((v) => v.key === current));

  useEffect(() => {
    const go = (step: number) => {
      const next = variants[(index + step + variants.length) % variants.length];
      router.replace(`${pathname}?variant=${next.key}`, { scroll: false });
    };
    function onKey(e: KeyboardEvent) {
      const t = e.target as HTMLElement;
      if (t.closest("input, textarea, [contenteditable]")) return;
      if (e.key === "ArrowLeft") go(-1);
      if (e.key === "ArrowRight") go(1);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [index, variants, router, pathname]);

  if (process.env.NODE_ENV === "production") return null;
  const go = (step: number) => {
    const next = variants[(index + step + variants.length) % variants.length];
    router.replace(`${pathname}?variant=${next.key}`, { scroll: false });
  };
  const btn = { background: "none", border: 0, color: "inherit", font: "inherit", cursor: "pointer", padding: "0 6px" };
  return (
    <div
      style={{
        position: "fixed",
        bottom: 16,
        left: "50%",
        transform: "translateX(-50%)",
        background: "#fff",
        color: "#000",
        borderRadius: 999,
        padding: "6px 12px",
        boxShadow: "0 4px 16px rgba(0,0,0,.5)",
        fontFamily: "var(--font-mono)",
        fontSize: 13,
        zIndex: 1000,
        display: "flex",
        gap: 8,
        alignItems: "center",
      }}
    >
      <button style={btn} onClick={() => go(-1)}>←</button>
      <span>
        {variants[index].key} ({variants[index].name})
      </span>
      <button style={btn} onClick={() => go(1)}>→</button>
    </div>
  );
}
