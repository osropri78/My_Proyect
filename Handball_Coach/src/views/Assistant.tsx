import { useState } from "react";
import type { Rec } from "../../shared/types";
import type { PlanOutput } from "../../worker/ai/schemas";
import { askAi } from "../ai/client";
import { Btn, dateNow, Empty, PageHead } from "../ui";

type Block = { name: string; minutes: number; notes?: string };
type Proposal = { title: string; objective: string; blocks: Block[] };

/** Propuesta con reglas, sin IA: sirve sin conexión. */
export function quickPlan(objective: string, minutes: number, drills: Rec[]): Proposal {
  const o = objective.toLowerCase();
  const focus = o.includes("defens")
    ? "Defensa"
    : o.includes("portero")
      ? "Porteros"
      : o.includes("transici")
        ? "Transiciones"
        : "Ataque";
  const ds = drills.filter((d) => d.category === focus || d.category === "Técnica");
  const a = Math.round(minutes * 0.15),
    b = Math.round(minutes * 0.25),
    c = Math.round(minutes * 0.35),
    d = Math.round(minutes * 0.15);
  return {
    title: objective,
    objective,
    blocks: [
      { name: "Activación progresiva", minutes: a },
      { name: ds[0]?.name || "Técnica relacionada con el objetivo", minutes: b },
      { name: ds[1]?.name || "Ejercicio específico de " + focus.toLowerCase(), minutes: c },
      { name: "Juego condicionado", minutes: d },
      { name: "Vuelta a la calma", minutes: minutes - a - b - c - d },
    ],
  };
}

type Props = {
  team: Rec | undefined;
  drills: Rec[];
  disabled?: boolean;
  onSave: (session: Rec) => void;
};

export function Assistant({ team, drills, disabled = false, onSave }: Props) {
  const [objective, setObjective] = useState("");
  const [minutes, setMinutes] = useState(90);
  const [proposal, setProposal] = useState<Proposal | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const valid = !!objective.trim() && minutes >= 20 && minutes <= 180 && !!team;
  const total = proposal ? proposal.blocks.reduce((s, b) => s + (Number(b.minutes) || 0), 0) : 0;

  async function generate() {
    setBusy(true);
    setError("");
    const r = await askAi<PlanOutput>("plan", {
      objective: objective.trim().slice(0, 500),
      minutes,
      category: team?.category ? String(team.category).slice(0, 60) : undefined,
      drills: drills.slice(0, 200).map((d) => ({
        name: String(d.name || "").slice(0, 200),
        category: d.category ? String(d.category).slice(0, 60) : undefined,
        objective: d.objective ? String(d.objective).slice(0, 500) : undefined,
        duration: typeof d.duration === "number" || typeof d.duration === "string" ? d.duration : undefined,
      })),
    });
    setBusy(false);
    if (r.ok) setProposal({ title: r.data.title, objective: r.data.objective, blocks: r.data.blocks });
    else setError(r.error);
  }

  const editBlock = (i: number, patch: Partial<Block>) =>
    setProposal((p) => (p ? { ...p, blocks: p.blocks.map((b, j) => (j === i ? { ...b, ...patch } : b)) } : p));

  return (
    <>
      <PageHead
        title="Asistente de planificación"
        sub="Propuestas con Gemini (Google) o con reglas sencillas sin conexión."
      />
      <div className="grid two">
        <div className="card">
          <h2>Preparar entrenamiento</h2>
          <label>
            Objetivo principal
            <textarea
              value={objective}
              onChange={(e) => setObjective(e.target.value)}
              placeholder="Mejorar el ataque colectivo y reducir pérdidas"
            />
          </label>
          <label>
            Duración (min)
            <input
              type="number"
              min={20}
              max={180}
              value={minutes}
              onChange={(e) => setMinutes(Number(e.target.value))}
            />
          </label>
          <div className="row section">
            <Btn primary disabled={!valid || busy} onClick={generate}>
              {busy ? "Pensando…" : "Generar con IA"}
            </Btn>
            <Btn disabled={!valid || busy} onClick={() => setProposal(quickPlan(objective, minutes, drills))}>
              Propuesta rápida sin IA
            </Btn>
          </div>
          {error && (
            <p className="notice section" role="alert">
              {error}
            </p>
          )}
          <p className="muted section">
            La IA propone; tú decides. Revisa y adapta la sesión a la edad, el nivel y los jugadores disponibles.
          </p>
        </div>
        <div className="card">
          <h2>Propuesta de sesión</h2>
          {proposal ? (
            <>
              <label>
                Título
                <input value={proposal.title} onChange={(e) => setProposal({ ...proposal, title: e.target.value })} />
              </label>
              <div className="ai-blocks">
                {proposal.blocks.map((b, i) => (
                  <div className="ai-block" key={i} data-testid="plan-block">
                    <div className="row">
                      <input
                        aria-label={`Bloque ${i + 1}`}
                        value={b.name}
                        onChange={(e) => editBlock(i, { name: e.target.value })}
                      />
                      <input
                        aria-label={`Minutos del bloque ${i + 1}`}
                        type="number"
                        min={1}
                        className="ai-min"
                        value={b.minutes}
                        onChange={(e) => editBlock(i, { minutes: Number(e.target.value) })}
                      />
                    </div>
                    {b.notes !== undefined && (
                      <textarea
                        aria-label={`Notas del bloque ${i + 1}`}
                        value={b.notes}
                        onChange={(e) => editBlock(i, { notes: e.target.value })}
                      />
                    )}
                  </div>
                ))}
              </div>
              <p className="muted">Total: {total} min</p>
              <Btn
                primary
                disabled={disabled}
                onClick={() => {
                  onSave({
                    title: proposal.title,
                    objective: proposal.objective,
                    date: dateNow(),
                    duration: total,
                    status: "Planificado",
                    attendance: [],
                    blocks: proposal.blocks,
                  });
                  setProposal(null);
                }}
              >
                Guardar entrenamiento
              </Btn>
            </>
          ) : (
            <Empty>Introduce un objetivo para generar una sesión editable.</Empty>
          )}
        </div>
      </div>
    </>
  );
}
