"use client";

import { useState } from "react";

type Props = {
  value: string;
  label: string;
};

export function CopyToClipboardButton({ value, label }: Props) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
    } catch {
      const textarea = document.createElement("textarea");
      textarea.value = value;
      textarea.setAttribute("readonly", "");
      textarea.style.position = "fixed";
      textarea.style.left = "-9999px";
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand("copy");
      document.body.removeChild(textarea);
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  }

  return (
    <button
      type="button"
      onClick={() => void copy()}
      aria-label={copied ? `${label} copied` : `Copy ${label}`}
      className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center border border-line bg-panel px-3 text-xs font-semibold uppercase tracking-[0.08em] text-ink transition hover:border-accent"
    >
      {copied ? "Copied" : "Copy"}
    </button>
  );
}
