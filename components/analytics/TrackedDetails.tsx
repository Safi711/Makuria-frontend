"use client";

import { useRef } from "react";
import { track, type TrackEvent } from "@/lib/analytics";

/** A <details> that reports its first opening. */
export function TrackedDetails({
  event,
  params,
  children,
  ...rest
}: React.DetailsHTMLAttributes<HTMLDetailsElement> & {
  event: TrackEvent;
  params?: Record<string, string | number | boolean>;
}) {
  const sent = useRef(false);
  return (
    <details
      {...rest}
      onToggle={(e) => {
        if (!sent.current && (e.currentTarget as HTMLDetailsElement).open) {
          sent.current = true;
          track(event, params);
        }
      }}
    >
      {children}
    </details>
  );
}
