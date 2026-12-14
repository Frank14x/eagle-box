import type { SupabaseClient } from "@supabase/supabase-js";

export type AdminAuditEvent = {
  actor_id: string;
  actor_name?: string | null;
  action: string;
  entity_type: string;
  entity_id: string;
  target_user_id?: string | null;
  target_name?: string | null;
  details?: Record<string, unknown>;
};

/** Service-role operations need an explicit actor because auth.uid() is null in that context. */
export async function tryWriteAdminAudit(client: SupabaseClient, event: AdminAuditEvent): Promise<boolean> {
  try {
    const { error } = await client.from("admin_audit_log").insert({
      actor_id: event.actor_id,
      actor_name: event.actor_name || null,
      action: event.action,
      entity_type: event.entity_type,
      entity_id: event.entity_id,
      target_user_id: event.target_user_id || null,
      target_name: event.target_name || null,
      details: event.details || {},
    });
    return !error;
  } catch {
    return false;
  }
}
