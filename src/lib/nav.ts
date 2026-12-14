import {
  LayoutDashboard,
  CreditCard,
  CalendarCheck,
  Trophy,
  Dumbbell,
  TrendingUp,
  Award,
  Users,
  KeyRound,
  ClipboardList,
  type LucideIcon,
} from "lucide-react";
import type { user_role } from "@/lib/types";

export type NavItem = {
  href: string;
  label: string;
  icon: LucideIcon;
  roles: user_role[];
  description: string;
};

export const NAV_ITEMS: NavItem[] = [
  {
    href: "/dashboard",
    label: "Inicio",
    icon: LayoutDashboard,
    roles: ["admin", "coach", "atleta"],
    description: "Resumen de tu actividad en el box.",
  },
  {
    href: "/membresias",
    label: "Membresías y pagos",
    icon: CreditCard,
    roles: ["admin", "atleta"],
    description: "Tu tarjeta digital, pagos y renovaciones.",
  },
  {
    href: "/asistencia",
    label: "Asistencia y grupos",
    icon: CalendarCheck,
    roles: ["admin", "coach", "atleta"],
    description: "Grupos por horario y control de check-in.",
  },
  {
    href: "/retos",
    label: "Retos y medidas",
    icon: Trophy,
    roles: ["admin", "coach", "atleta"],
    description: "Seguimiento semanal de peso, grasa y fotos.",
  },
  {
    href: "/entrenamientos",
    label: "Entrenamientos",
    icon: Dumbbell,
    roles: ["admin", "coach", "atleta"],
    description: "Planes personalizados creados por tu coach.",
  },
  {
    href: "/rms",
    label: "Calculadora de RMs",
    icon: TrendingUp,
    roles: ["admin", "coach", "atleta"],
    description: "Tus 1RM y tablas de porcentajes.",
  },
  {
    href: "/logros",
    label: "Mis logros",
    icon: Award,
    roles: ["admin", "coach", "atleta"],
    description: "Badges desbloqueados y próximos objetivos.",
  },
  {
    href: "/clave",
    label: "Cambiar contraseña",
    icon: KeyRound,
    roles: ["admin", "coach", "atleta"],
    description: "Actualiza la contraseña de tu cuenta.",
  },
  {
    href: "/auditoria",
    label: "Auditoría",
    icon: ClipboardList,
    roles: ["admin"],
    description: "Historial de acciones administrativas y cambios importantes.",
  },
  {
    href: "/usuarios",
    label: "Usuarios",
    icon: Users,
    roles: ["admin", "coach"],
    description: "Gestión de atletas, coaches y roles.",
  },
];

export function navForRole(role: user_role) {
  return NAV_ITEMS.filter((item) => item.roles.includes(role));
}
