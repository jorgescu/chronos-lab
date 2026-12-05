import React, { useLayoutEffect, useRef, useState } from "react";
import { mountChronos } from "../../inspectable-ui/lib/chronos-view.js";
import "../../inspectable-ui/lib/tokens.css";

export function Perception({ scenario, result, player }) {
  const target = useRef(null);
  const [open, setOpen] = useState(false);
  useLayoutEffect(() => {
    if (open) return mountChronos(target.current, result, scenario, player);
  }, [open, scenario, result, player]);
  return (
    result.events.length > 0 && (
      <details
        onToggle={(e) => {
          if (e.target === e.currentTarget) setOpen(e.target.open);
        }}
      >
        <summary>Perceptual Inspector · state &amp; sound</summary>
        <div ref={target} />
      </details>
    )
  );
}
