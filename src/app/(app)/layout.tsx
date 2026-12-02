import { redirect } from "next/navigation";
import { AppShell } from "@/components/layout/app-shell";
import { getCurrentProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export default async function ProtectedLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const profile = await getCurrentProfile();
  const supabase = await createClient();
  const { data } = await supabase.from("profiles").select("*").eq("id", profile.id).maybeSingle();
  if (data?.blocked) redirect("/blocked");
  if (!data?.box_approved) redirect("/pending");
  return <AppShell profile={profile}>{children}</AppShell>;
}
