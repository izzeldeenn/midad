"use client";

import { useState } from "react";
import { Check, Share2 } from "lucide-react";
import { Button } from "@midad/ui";

export function CopyLinkButton({
  path,
  label,
  copiedLabel,
  variant = "outline",
  size = "sm",
  className,
}: {
  path: string;
  label: string;
  copiedLabel: string;
  variant?: "default" | "outline" | "secondary" | "ghost";
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    const url = new URL(path, window.location.origin).toString();
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      window.prompt(label, url);
    }
  }

  return (
    <span className="inline-flex items-center gap-2">
      <Button
        type="button"
        variant={variant}
        size={size}
        className={className}
        onClick={handleCopy}
      >
        {copied ? <Check aria-hidden="true" /> : <Share2 aria-hidden="true" />}
        {copied ? copiedLabel : label}
      </Button>
      <span className="sr-only" role="status" aria-live="polite">
        {copied ? copiedLabel : ""}
      </span>
    </span>
  );
}
