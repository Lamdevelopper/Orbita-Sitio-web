"use client";

import { useState } from "react";
import { Button } from "./ui/button";

export function CopyButton({ text }: { text: string }) {
  const [result, setResult] = useState<"idle" | "copied" | "failed">("idle");

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setResult("copied");
    } catch {
      setResult("failed");
    }
  }

  return <p className="copy-action">
    <Button type="button" variant="outline" onClick={copy}>Copiar plantilla</Button>
    <span role="status">{result !== "idle" && <span className="feedback-in" key={result}>{result === "copied" ? "Plantilla copiada" : "No se pudo copiar. Selecciona el texto y cópialo a mano."}</span>}</span>
  </p>;
}
