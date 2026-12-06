"use client";

import { useState } from "react";
import { Bookmark } from "lucide-react";
import { Button } from "@/components/ui/button";

export function SaveFounderButton({
  founderId,
  initialSaved,
}: {
  founderId: string;
  initialSaved: boolean;
}) {
  const [saved, setSaved] = useState(initialSaved);
  const [loading, setLoading] = useState(false);

  async function toggle() {
    setLoading(true);
    try {
      const res = saved
        ? await fetch(`/api/saved?founderId=${encodeURIComponent(founderId)}`, {
            method: "DELETE",
          })
        : await fetch("/api/saved", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ founderId }),
          });
      if (res.ok) {
        setSaved(!saved);
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <Button
      type="button"
      variant={saved ? "secondary" : "outline"}
      disabled={loading}
      onClick={() => void toggle()}
    >
      <Bookmark
        className={`h-4 w-4 ${saved ? "fill-accent text-accent" : ""}`}
        aria-hidden="true"
      />
      <span>{saved ? "Saved Founder" : "Save Founder"}</span>
    </Button>
  );
}
