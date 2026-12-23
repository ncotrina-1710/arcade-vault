"use client";

import { useRouter } from "next/navigation";

export default function NotFound() {
  const router = useRouter();

  return (
    <div
      className="fade-in"
      style={{ textAlign: "center", padding: 80, color: "var(--ink-faint)" }}
    >
      <div
        className="pixel"
        style={{ fontSize: 14, color: "var(--magenta)", marginBottom: 24 }}
      >
        404 · PANTALLA NO ENCONTRADA
      </div>
      <button className="btn ghost" onClick={() => router.push("/biblioteca")}>
        VOLVER AL VAULT
      </button>
    </div>
  );
}
