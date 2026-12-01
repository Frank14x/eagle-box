import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { AdminChallenges, type ChallengeAdminRow } from "@/components/challenges/admin-challenges";
import { MeasurementForm } from "@/components/challenges/measurement-form";
import { ProgressChart, type ProgressPoint } from "@/components/challenges/progress-chart";
import { createClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/auth";
import { todayInCaracas } from "@/lib/attendance";
import { formatDate } from "@/lib/membership";
import { CHALLENGE_STATUS_LABELS, shortDate, weeklyWeightCheck, type ChallengeStatus } from "@/lib/training";

export const metadata = { title: "Retos y medidas" };

type ChallengeDb = {
  id: string;
  name: string;
  description: string | null;
  start_date: string;
  end_date: string;
  status: ChallengeStatus;
};

type MeasurementDb = {
  id: string;
  recorded_on: string;
  weight_kg: number | null;
  body_fat_pct: number | null;
  muscle_mass_kg: number | null;
  front_photo_url: string | null;
  notes: string | null;
};

export default async function RetosPage() {
  const profile = await getCurrentProfile();
  const supabase = await createClient();
  const today = todayInCaracas();

  const { data: challengesData } = await supabase
    .from("challenges")
    .select("id, name, description, start_date, end_date, status")
    .order("start_date", { ascending: false });
  const challenges = (challengesData || []) as ChallengeDb[];
  const active = challenges.find((c) => c.status === "active") || null;

  if (profile.role === "atleta") {
    let enrolled = false;
    if (active) {
      const { data } = await supabase
        .from("challenge_participants")
        .select("id")
        .eq("challenge_id", active.id)
        .eq("athlete_id", profile.id)
        .maybeSingle();
      enrolled = Boolean(data);
    }

    const { data: measData } = await supabase
      .from("measurements")
      .select("id, recorded_on, weight_kg, body_fat_pct, muscle_mass_kg, front_photo_url, notes")
      .eq("athlete_id", profile.id)
      .order("recorded_on", { ascending: true })
      .limit(120);

    const measurements = await Promise.all(
      ((measData || []) as MeasurementDb[]).map(async (m) => {
        let photoUrl: string | null = null;
        if (m.front_photo_url) {
          const { data: signed } = await supabase.storage.from("progress-photos").createSignedUrl(m.front_photo_url, 3600);
          photoUrl = signed?.signedUrl || null;
        }
        return { ...m, photoUrl };
      })
    );

    const chart: ProgressPoint[] = measurements.map((m) => ({
      date: shortDate(m.recorded_on),
      weight: m.weight_kg === null ? null : Number(m.weight_kg),
      fat: m.body_fat_pct === null ? null : Number(m.body_fat_pct),
    }));

    return (
      <div className="space-y-8">
        <div>
          <p className="text-xs uppercase tracking-[0.3em] text-neutral-500">Tu progreso</p>
          <h1 className="mt-1 font-display text-4xl tracking-wide">RETOS Y <span className="text-red-500">MEDIDAS</span></h1>
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          <Card className="border-neutral-900 bg-neutral-950">
            <CardHeader>
              <CardTitle className="font-display text-2xl tracking-wide">RETO ACTIVO</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {active ? (
                <>
                  <p className="text-lg font-semibold">{active.name}</p>
                  <p className="text-xs text-neutral-500">{formatDate(active.start_date)} – {formatDate(active.end_date)}</p>
                  {active.description ? <p className="text-sm text-neutral-400">{active.description}</p> : null}
                  <div className={enrolled ? "rounded-lg border border-green-500/30 bg-green-500/10 px-3 py-2 text-xs text-green-300" : "rounded-lg border border-amber-400/30 bg-amber-400/10 px-3 py-2 text-xs text-amber-100"}>
                    {enrolled
                      ? "Estás inscrito. Tus medidas se suman a este reto."
                      : "No estás inscrito en este reto. Puedes inscribirte al reportar tu próximo pago de membresía."}
                  </div>
                </>
              ) : (
                <p className="text-sm text-neutral-500">No hay ningún reto activo en este momento.</p>
              )}
            </CardContent>
          </Card>

          <Card className="border-neutral-900 bg-neutral-950">
            <CardHeader>
              <CardTitle className="font-display text-2xl tracking-wide">REGISTRAR MEDIDAS</CardTitle>
            </CardHeader>
            <CardContent>
              <MeasurementForm athleteId={profile.id} challengeId={enrolled && active ? active.id : null} today={today} />
            </CardContent>
          </Card>
        </div>

        <Card className="border-neutral-900 bg-neutral-950">
          <CardHeader>
            <CardTitle className="font-display text-2xl tracking-wide">PROGRESO</CardTitle>
          </CardHeader>
          <CardContent>
            <ProgressChart data={chart} />
          </CardContent>
        </Card>

        <Card className="border-neutral-900 bg-neutral-950">
          <CardHeader>
            <CardTitle className="font-display text-2xl tracking-wide">HISTORIAL</CardTitle>
          </CardHeader>
          <CardContent>
            {measurements.length === 0 ? (
              <p className="py-4 text-center text-sm text-neutral-500">Aún no tienes medidas registradas.</p>
            ) : (
              <div className="divide-y divide-neutral-900">
                {[...measurements].reverse().map((m) => (
                  <div key={m.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
                    <div>
                      <p className="font-medium">{formatDate(m.recorded_on)}</p>
                      <p className="text-[11px] text-neutral-500">
                        {m.weight_kg !== null ? "Peso " + Number(m.weight_kg) + " kg" : ""}
                        {m.body_fat_pct !== null ? " · Grasa " + Number(m.body_fat_pct) + "%" : ""}
                        {m.muscle_mass_kg !== null ? " · Músculo " + Number(m.muscle_mass_kg) + " kg" : ""}
                      </p>
                      {m.notes ? <p className="text-[11px] text-neutral-400">{m.notes}</p> : null}
                    </div>
                    {m.photoUrl ? (
                      <a href={m.photoUrl} target="_blank" rel="noreferrer" className="text-xs text-red-400 hover:text-red-300">Ver foto</a>
                    ) : null}
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    );
  }

  // Coach y admin
  const isAdmin = profile.role === "admin";
  const [{ data: participantsData }, { data: athletesData }, { data: measData }] = await Promise.all([
    supabase
      .from("challenge_participants")
      .select("id, challenge_id, athlete_id, profiles!challenge_participants_athlete_id_fkey(full_name)"),
    supabase.from("profiles").select("id, full_name").eq("role", "atleta").order("full_name"),
    active
      ? supabase
          .from("measurements")
          .select("athlete_id, recorded_on, weight_kg, body_fat_pct, front_photo_url, profiles!measurements_athlete_id_fkey(full_name)")
          .eq("challenge_id", active.id)
          .order("recorded_on", { ascending: true })
      : Promise.resolve({ data: [] as unknown[] }),
  ]);

  type ParticipantDb = { id: string; challenge_id: string; athlete_id: string; profiles: { full_name: string } | null };
  const participants = (participantsData || []) as unknown as ParticipantDb[];

  const adminRows: ChallengeAdminRow[] = challenges.map((c) => ({
    id: c.id,
    name: c.name,
    description: c.description,
    start_date: c.start_date,
    end_date: c.end_date,
    status: c.status,
    participants: participants
      .filter((p) => p.challenge_id === c.id)
      .map((p) => ({ id: p.id, athlete_id: p.athlete_id, full_name: p.profiles?.full_name || "Atleta" })),
  }));

  type MeasDb = {
    athlete_id: string;
    recorded_on: string;
    weight_kg: number | null;
    body_fat_pct: number | null;
    front_photo_url: string | null;
    profiles: { full_name: string } | null;
  };
  const measurements = (measData || []) as unknown as MeasDb[];
  const activeParticipants = active ? participants.filter((p) => p.challenge_id === active.id) : [];

  const ranking = await Promise.all(
    activeParticipants.map(async (p) => {
      const mine = measurements.filter((m) => m.athlete_id === p.athlete_id && m.weight_kg !== null);
      const first = mine[0];
      const last = mine[mine.length - 1];
      const weekly = weeklyWeightCheck(
        mine.map((m) => ({ date: m.recorded_on, weight: Number(m.weight_kg) })),
        today
      );
      const withPhoto = [...mine].reverse().find((m) => m.front_photo_url);
      let photoUrl: string | null = null;
      if (withPhoto?.front_photo_url) {
        const { data: signed } = await supabase.storage.from("progress-photos").createSignedUrl(withPhoto.front_photo_url, 3600);
        photoUrl = signed?.signedUrl || null;
      }
      return {
        id: p.id,
        name: p.profiles?.full_name || "Atleta",
        count: mine.length,
        startWeight: first ? Number(first.weight_kg) : null,
        currentWeight: last ? Number(last.weight_kg) : null,
        delta: first && last && mine.length >= 2 ? Number(last.weight_kg) - Number(first.weight_kg) : null,
        delta7: weekly.delta7,
        alerts: weekly.alerts,
        fat: last && last.body_fat_pct !== null ? Number(last.body_fat_pct) : null,
        photoUrl,
      };
    })
  );
  ranking.sort((a, b) => (a.delta ?? 9999) - (b.delta ?? 9999));

  const signedChange = (value: number | null, unit: string) =>
    value === null ? "—" : (value > 0 ? "+" : "") + value.toFixed(1) + unit;

  return (
    <div className="space-y-8">
      <div>
        <p className="text-xs uppercase tracking-[0.3em] text-neutral-500">
          {isAdmin ? "Panel de administración" : "Tu panel de coach"}
        </p>
        <h1 className="mt-1 font-display text-4xl tracking-wide">RETOS Y <span className="text-red-500">MEDIDAS</span></h1>
      </div>

      {isAdmin ? <AdminChallenges challenges={adminRows} athletes={(athletesData || []) as { id: string; full_name: string }[]} /> : null}

      <Card className="border-neutral-900 bg-neutral-950">
        <CardHeader>
          <CardTitle className="font-display text-2xl tracking-wide">
            {active ? "RANKING · " + active.name.toUpperCase() : "RANKING"}
          </CardTitle>
        </CardHeader>
        <CardContent>
          {!active ? (
            <p className="text-sm text-neutral-500">No hay un reto activo. Activa uno para ver el ranking.</p>
          ) : ranking.length === 0 ? (
            <p className="text-sm text-neutral-500">Aún no hay atletas inscritos en el reto.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="text-[10px] uppercase tracking-widest text-neutral-500">
                  <tr>
                    <th className="py-2 pr-3">Atleta</th>
                    <th className="py-2 pr-3">Inicio</th>
                    <th className="py-2 pr-3">Actual</th>
                    <th className="py-2 pr-3">Total</th>
                    <th className="py-2 pr-3">Últ. 7 días</th>
                    <th className="py-2 pr-3">Grasa</th>
                    <th className="py-2 pr-3">Alertas</th>
                    <th className="py-2">Foto</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-900">
                  {ranking.map((r) => (
                    <tr key={r.id} className="align-top">
                      <td className="py-2 pr-3 font-medium">{r.name}<span className="block text-[11px] text-neutral-500">{r.count} medidas</span></td>
                      <td className="py-2 pr-3 text-neutral-400">{r.startWeight !== null ? r.startWeight + " kg" : "—"}</td>
                      <td className="py-2 pr-3 text-neutral-400">{r.currentWeight !== null ? r.currentWeight + " kg" : "—"}</td>
                      <td className={r.delta === null ? "py-2 pr-3 text-neutral-500" : r.delta < 0 ? "py-2 pr-3 text-green-400" : "py-2 pr-3 text-red-400"}>
                        {signedChange(r.delta, " kg")}
                      </td>
                      <td className="py-2 pr-3 text-neutral-400">{signedChange(r.delta7, " kg")}</td>
                      <td className="py-2 pr-3 text-neutral-400">{r.fat !== null ? r.fat + "%" : "—"}</td>
                      <td className="py-2 pr-3">
                        <div className="flex flex-wrap gap-1">
                          {r.alerts.length === 0 ? <span className="text-[11px] text-neutral-600">Sin alertas</span> : null}
                          {r.alerts.map((a) => (
                            <span key={a} className="rounded-full border border-amber-400/40 bg-amber-400/10 px-2 py-0.5 text-[10px] text-amber-200">{a}</span>
                          ))}
                        </div>
                      </td>
                      <td className="py-2">
                        {r.photoUrl ? (
                          <a href={r.photoUrl} target="_blank" rel="noreferrer" className="text-xs text-red-400 hover:text-red-300">Ver foto</a>
                        ) : (
                          <span className="text-[11px] text-neutral-600">—</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="mt-3 text-[11px] text-neutral-500">
                Ordenado por mayor pérdida de peso. Alertas: sin medida hace 7+ días o cambio de 1 kg o más en la última semana.
              </p>
            </div>
          )}
        </CardContent>
      </Card>

      {!isAdmin ? (
        <Card className="border-neutral-900 bg-neutral-950">
          <CardHeader>
            <CardTitle className="font-display text-2xl tracking-wide">RETOS</CardTitle>
          </CardHeader>
          <CardContent className="divide-y divide-neutral-900">
            {challenges.length === 0 ? <p className="text-sm text-neutral-500">Aún no hay retos.</p> : null}
            {challenges.map((c) => (
              <div key={c.id} className="flex items-center justify-between py-2 text-sm">
                <span>{c.name}</span>
                <span className="text-xs text-neutral-500">{CHALLENGE_STATUS_LABELS[c.status]} · {formatDate(c.start_date)} – {formatDate(c.end_date)}</span>
              </div>
            ))}
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
