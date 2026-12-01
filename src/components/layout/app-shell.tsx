"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { LogOut, Menu, X, Zap } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { createClient } from "@/lib/supabase/client";
import { navForRole } from "@/lib/nav";
import type { Profile } from "@/lib/auth";
import { cn } from "@/lib/utils";

const roleStyles: Record<string, string> = {
  admin: "border-red-500 text-red-500",
  coach: "border-orange-500 text-orange-400",
  atleta: "border-neutral-700 text-neutral-400",
};

export function AppShell({
  profile,
  children,
}: {
  profile: Profile;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const router = useRouter();
  const items = navForRole(profile.role);
  const initials = profile.full_name
    .split(" ")
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  const signOut = async () => {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/login");
    router.refresh();
  };

  const navList = (onNavigate?: () => void) => (
    <nav className="space-y-1">
      {items.map((item) => {
        const Icon = item.icon;
        const active = pathname === item.href;
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            className={cn(
              "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
              active
                ? "bg-red-600/15 text-red-500"
                : "text-neutral-400 hover:bg-neutral-900 hover:text-white"
            )}
          >
            <Icon className={cn("h-5 w-5", active && "text-red-500")} />
            {item.label}
            {active ? <span className="ml-auto h-1.5 w-1.5 rounded-full bg-red-500" /> : null}
          </Link>
        );
      })}
    </nav>
  );

  const userMenu = (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button className="flex w-full items-center gap-3 rounded-lg p-2 text-left hover:bg-neutral-900">
          <Avatar className="h-9 w-9 border border-neutral-800">
            <AvatarImage src={profile.avatar_url || undefined} alt={profile.full_name} />
            <AvatarFallback className="bg-red-600/20 text-xs text-red-400">{initials}</AvatarFallback>
          </Avatar>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-semibold">{profile.full_name}</span>
            <span className={cn("text-[10px] uppercase tracking-wider", roleStyles[profile.role])}>
              {profile.role}
            </span>
          </span>
          <LogOut className="h-4 w-4 text-neutral-500" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56 bg-neutral-950">
        <DropdownMenuLabel>
          <span className="block truncate">{profile.email}</span>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={signOut} className="text-red-500 focus:text-red-400">
          <LogOut className="mr-2 h-4 w-4" /> Cerrar sesión
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );

  return (
    <div className="min-h-screen bg-black">
      {/* Sidebar desktop */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-neutral-900 bg-neutral-950/80 p-4 lg:flex">
        <Link href="/dashboard" className="mb-8 flex items-center gap-2 px-2">
          <Zap className="h-6 w-6 fill-red-500 text-red-500" />
          <span className="font-display text-3xl tracking-wide">
            EAGLE <span className="text-red-500">BOX</span>
          </span>
        </Link>
        <div className="flex-1">{navList()}</div>
        <div className="border-t border-neutral-900 pt-3">{userMenu}</div>
      </aside>

      {/* Header móvil */}
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-neutral-900 bg-black/95 px-4 py-3 backdrop-blur lg:hidden">
        <button onClick={() => setOpen(true)} aria-label="Abrir menú">
          <Menu className="h-6 w-6" />
        </button>
        <Link href="/dashboard" className="font-display text-2xl tracking-wide">
          EAGLE <span className="text-red-500">BOX</span>
        </Link>
        <Avatar className="h-8 w-8 border border-neutral-800">
          <AvatarImage src={profile.avatar_url || undefined} alt={profile.full_name} />
          <AvatarFallback className="bg-red-600/20 text-[10px] text-red-400">{initials}</AvatarFallback>
        </Avatar>
      </header>

      {/* Drawer móvil */}
      {open ? (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button className="absolute inset-0 bg-black/80" onClick={() => setOpen(false)} aria-label="Cerrar menú" />
          <aside className="relative flex h-full w-72 flex-col border-r border-neutral-900 bg-neutral-950 p-4">
            <div className="mb-6 flex items-center justify-between">
              <span className="font-display text-2xl">EAGLE <span className="text-red-500">BOX</span></span>
              <button onClick={() => setOpen(false)} aria-label="Cerrar"><X className="h-5 w-5" /></button>
            </div>
            <div className="flex-1">{navList(() => setOpen(false))}</div>
            <div className="border-t border-neutral-900 pt-3">{userMenu}</div>
          </aside>
        </div>
      ) : null}

      <main className="px-4 py-6 pb-24 lg:ml-64 lg:px-8 lg:py-10">{children}</main>
    </div>
  );
}
