import type { PaymentMethod } from "@/lib/membership";

export type PaymentMethodId = Extract<PaymentMethod, "binance" | "pago_movil" | "transferencia" | "efectivo">;

export const PAYMENT_METHOD_IDS: PaymentMethodId[] = ["binance", "pago_movil", "transferencia", "efectivo"];

export type PaymentDetail = { label: string; value: string };

export type PaymentMethodInfo = {
  id: PaymentMethodId;
  label: string;
  shortLabel: string;
  description: string;
  details: PaymentDetail[];
  note: string | null;
};

/** Datos de respaldo si la tabla payment_method_details aún no existe. */
export const PAYMENT_METHOD_DEFAULTS: PaymentMethodInfo[] = [
  {
    id: "binance",
    label: "Binance",
    shortLabel: "Binance",
    description: "Binance Pay / USDT",
    details: [
      { label: "Correo Binance", value: "pagos@eaglebox.com" },
      { label: "Red USDT", value: "TRC20" },
    ],
    note: "Envía el comprobante de Binance para validar el pago.",
  },
  {
    id: "pago_movil",
    label: "Pago Móvil",
    shortLabel: "Pago Móvil",
    description: "Transferencia inmediata en bolívares",
    details: [
      { label: "Teléfono", value: "0414-000-0000" },
      { label: "Cédula / RIF", value: "V-00.000.000" },
      { label: "Banco", value: "0102 · Banco de Venezuela" },
    ],
    note: "El monto en Bs se calcula con la tasa oficial del BCV.",
  },
  {
    id: "transferencia",
    label: "Transferencia",
    shortLabel: "Transfer.",
    description: "Transferencia bancaria en bolívares",
    details: [
      { label: "Banco", value: "0102 · Banco de Venezuela" },
      { label: "Cuenta", value: "0102-0000-00-0000000000" },
      { label: "Titular", value: "Eagle Box C.A." },
      { label: "RIF", value: "J-00000000-0" },
    ],
    note: null,
  },
  {
    id: "efectivo",
    label: "Efectivo",
    shortLabel: "Efectivo",
    description: "Pago directo en recepción",
    details: [
      { label: "Dónde pagar", value: "Recepción del box" },
      { label: "Moneda", value: "USD o Bs según la tasa del día" },
    ],
    note: "Puedes reportar el pago sin comprobante; el admin lo confirmará al recibirlo.",
  },
];
