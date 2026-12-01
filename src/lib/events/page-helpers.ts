import "server-only";
import { notFound } from "next/navigation";
import { createSessionClient } from "@/lib/supabase/server";
import { requireHost } from "@/lib/auth";
import { loadHostEvent, type HostEvent } from "./host";

/** The host's own event, or 404 (never a hint that someone else's event exists). */
export async function requireHostEvent(id: string): Promise<{ event: HostEvent; userId: string }> {
  const host = await requireHost();
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const event = await loadHostEvent(createSessionClient(), host.userId, id);
  if (!event) notFound();
  return { event, userId: host.userId };
}
