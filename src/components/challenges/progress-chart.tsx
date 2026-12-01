"use client";

import { CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

export type ProgressPoint = { date: string; weight: number | null; fat: number | null };

export function ProgressChart({ data }: { data: ProgressPoint[] }) {
  if (data.length < 2) {
    return <p className="py-6 text-center text-sm text-neutral-500">Registra al menos 2 medidas para ver tu progreso.</p>;
  }
  return (
    <div className="h-56 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data}>
          <CartesianGrid stroke="#262626" strokeDasharray="3 3" />
          <XAxis dataKey="date" stroke="#737373" fontSize={11} />
          <YAxis stroke="#737373" fontSize={11} domain={["auto", "auto"]} />
          <Tooltip contentStyle={{ background: "#0a0a0a", border: "1px solid #262626", fontSize: 12 }} />
          <Legend wrapperStyle={{ fontSize: 11 }} />
          <Line type="monotone" dataKey="weight" name="Peso (kg)" stroke="#FF0000" strokeWidth={2} dot={false} connectNulls />
          <Line type="monotone" dataKey="fat" name="Grasa (%)" stroke="#FFFFFF" strokeWidth={2} dot={false} connectNulls />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
