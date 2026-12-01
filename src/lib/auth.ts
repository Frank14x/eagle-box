import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { user_role } from "@/lib/types";

export type Profile = {
  id: string;
  full_name: string;
  phone: string | null;
  email: string | null;
  avatar_url: string | null;
  role: user_role;
  created_at: string;
};

export async function getCurrentProfile(): Promise<Profile> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("id, full_name, phone, email, avatar_url, role, created_at")
    .eq("id", user.id)
    .single();

  if (!profile) redirect("/login");
  return profile as Profile;
}

export async function requireRole(role: user_role): Promise<Profile> {
  const profile = await getCurrentProfile();
  if (profile.role !== role && profile.role !== "admin") redirect("/dashboard");
  return profile;
}
