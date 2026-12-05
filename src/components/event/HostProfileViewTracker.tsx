"use client";

import { useEffect } from "react";
import { track } from "@/lib/analytics/client";

/** One host_profile_viewed per visit to a host's profile. */
export function HostProfileViewTracker({ hostId }: { hostId: string }) {
  useEffect(() => {
    track("host_profile_viewed", { host: hostId });
  }, [hostId]);
  return null;
}
