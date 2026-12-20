"use client";
import React, { useEffect, useRef, useState } from "react";
import {
  LayoutDashboard,
  Users,
  CalendarDays,
  ClipboardList,
  Goal,
  ChartNoAxesCombined,
  BookOpen,
  Settings,
  Plus,
  Menu,
  X,
  Shield,
  Cloud,
  Download,
  Upload,
  Timer,
  Calendar,
  Target,
  Activity,
  NotebookPen,
  Sparkles,
  ChevronLeft,
  ChevronRight,
  Trash2,
  Pencil,
  Play,
  Pause,
  Undo2,
  Search,
} from "lucide-react";
type Rec = Record<string, any>;
type Data = Record<string, Rec[]>;
const uid = () => globalThis.crypto?.randomUUID?.() || Math.random().toString(36).slice(2);
const dateNow = () => new Date().toLocaleDateString("en-CA");
const empty: Data = {
  teams: [],
  players: [],
  sessions: [],
  drills: [],
  matches: [],
  plays: [],
  rivals: [],
  evaluations: [],
};
const initial: Data = {
  ...empty,
  teams: [{ id: "demo", name: "Equipo de ejemplo", category: "Cadete", season: "2026/27" }],
  players: [
    { id: "p1", team: "demo", name: "Jugador 9", number: 9, position: "Central" },
    { id: "p2", team: "demo", name: "Jugador 4", number: 4, position: "Extremo" },
    { id: "p3", team: "demo", name: "Jugador 12", number: 12, position: "Portero" },
  ],
  sessions: [
    {
      id: "s1",
      team: "demo",
      title: "Ataque y finalización",
      date: "2026-12-22",
      duration: 90,
      objective: "Circulación de balón y búsqueda de espacios",
      status: "Planificado",
      blocks: [
        { name: "Activación con balón", minutes: 15 },
        { name: "Pase y desmarque", minutes: 20 },
        { name: "Ataque colectivo", minutes: 30 },
        { name: "Partido condicionado", minutes: 15 },
        { name: "Vuelta a la calma", minutes: 10 },
      ],
      attendance: [],
      notes: "",
    },
  ],
  drills: [
    {
      id: "d1",
      name: "Pase y desmarque",
      category: "Técnica",
      duration: 15,
      players: 8,
      material: "Balones y conos",
      description:
        "En parejas y después en grupos, alternar pases con desplazamiento a espacios libres. Variar distancias y ritmo según nivel.",
      objective: "Recepción y toma de decisiones",
      intensity: "Media",
    },
    {
      id: "d2",
      name: "Dos contra dos",
      category: "Ataque",
      duration: 20,
      players: 8,
      material: "Balones, portería",
      description: "Dos atacantes buscan crear una opción de lanzamiento ante dos defensores. Rotar roles.",
      objective: "Cooperación y lectura defensiva",
      intensity: "Media",
    },
    {
      id: "d3",
      name: "Repliegue en transición",
      category: "Transiciones",
      duration: 15,
      players: 10,
      material: "Balones y conos",
      description: "Tras finalizar un ataque, reajustar posiciones defensivas y recuperar la organización del equipo.",
      objective: "Comunicación y repliegue",
      intensity: "Alta",
    },
  ],
  matches: [
    {
      id: "m1",
      team: "demo",
      opponent: "Rival de ejemplo",
      date: "2026-12-19",
      status: "Finalizado",
      events: [
        { player: "p1", action: "Gol", time: 120 },
        { player: "p1", action: "Fallo", time: 400 },
        { player: "p2", action: "Gol", time: 600 },
        { player: "p3", action: "Parada", time: 750 },
        { player: "p1", action: "Asistencia", time: 800 },
      ],
      against: 1,
      clock: 1800,
    },
  ],
  plays: [],
  rivals: [],
  evaluations: [],
};
const nav = [
  ["Inicio", LayoutDashboard],
  ["Equipos", Shield],
  ["Jugadores", Users],
  ["Calendario", CalendarDays],
  ["Entrenamientos", ClipboardList],
  ["Ejercicios", BookOpen],
  ["Pizarra táctica", Goal],
  ["Partidos", Timer],
  ["Estadísticas", ChartNoAxesCombined],
  ["Rivales", Target],
  ["Documentación", NotebookPen],
  ["Asistente", Sparkles],
  ["Ajustes", Settings],
] as const;
const positions = [
  "Portero",
  "Central",
  "Lateral izquierdo",
  "Lateral derecho",
  "Extremo izquierdo",
  "Extremo derecho",
  "Extremo",
  "Pivote",
];
const cats = [
  "Prebenjamín",
  "Benjamín",
  "Alevín",
  "Infantil",
  "Cadete",
  "Juvenil",
  "Júnior",
  "Sénior",
  "Veteranos",
  "Otra",
];
const drillCats = [
  "Calentamiento",
  "Técnica",
  "Ataque",
  "Defensa",
  "Transiciones",
  "Porteros",
  "Preparación física",
  "Vuelta a la calma",
];
const actions = [
  "Gol",
  "Fallo",
  "Asistencia",
  "Pérdida",
  "Recuperación",
  "Bloqueo",
  "Parada",
  "Gol encajado",
  "Exclusión",
  "Tarjeta",
  "7 m gol",
  "7 m fallo",
];
const fmt = (v: string) =>
  v
    ? new Date(v + "T12:00:00").toLocaleDateString("es-ES", { day: "numeric", month: "short", year: "numeric" })
    : "Sin fecha";
const pct = (n: number, d: number) => (d ? Math.round((n / d) * 100) : 0);
const goal = (e: Rec) => e.action === "Gol" || e.action === "7 m gol";
const shot = (e: Rec) => goal(e) || e.action === "Fallo" || e.action === "7 m fallo";
const count = (ev: Rec[], action: string) => ev.filter((e) => e.action === action).length;
const fmtClock = (seconds: number) =>
  String(Math.floor(seconds / 60)).padStart(2, "0") + ":" + String(seconds % 60).padStart(2, "0");
function Btn({ children, onClick, primary = false, disabled = false, cls = "" }: any) {
  return (
    <button type="button" className={"btn " + (primary ? "primary " : "") + cls} onClick={onClick} disabled={disabled}>
      {children}
    </button>
  );
}
function PageHead({ title, sub, action }: any) {
  return (
    <div className="page-head">
      <div>
        <h1>{title}</h1>
        <p className="muted">{sub}</p>
      </div>
      {action}
    </div>
  );
}
function Empty({ children }: any) {
  return <div className="empty">{children}</div>;
}
function Field({ label, name, type = "text", value, options, required = true }: any) {
  return (
    <label>
      {label}
      {options ? (
        <select name={name} defaultValue={value || options[0]}>
          {options.map((x: string) => (
            <option key={x}>{x}</option>
          ))}
        </select>
      ) : type === "textarea" ? (
        <textarea name={name} defaultValue={value || ""} required={required} />
      ) : (
        <input
          name={name}
          type={type}
          defaultValue={value ?? ""}
          required={required}
          min={type === "number" ? 0 : undefined}
        />
      )}
    </label>
  );
}
function BoardArt() {
  return (
    <svg className="court-art" viewBox="0 0 250 155" fill="none">
      <rect x="4" y="4" width="242" height="147" rx="7" stroke="#90c4b8" strokeWidth="1.5" />
      <path d="M4 35Q69 35 69 77T4 120M246 35Q181 35 181 77T246 120" stroke="#90c4b8" strokeWidth="1.5" />
      <path d="M4 20Q90 20 90 77T4 135M246 20Q160 20 160 77T246 135" stroke="#90c4b8" strokeDasharray="5 6" />
      <path d="M125 4V151" stroke="#90c4b8" />
      <circle cx="125" cy="77" r="20" stroke="#90c4b8" />
      {[
        [43, 77],
        [83, 35],
        [83, 115],
        [122, 30],
        [122, 125],
        [145, 77],
      ].map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r="8" fill="#ffcc72" />
      ))}
      {[
        [204, 77],
        [172, 35],
        [172, 115],
      ].map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r="8" fill="#9ad7c8" />
      ))}
      <path d="M122 30l45 25M122 125l45-25" stroke="#ffcc72" strokeWidth="2" strokeDasharray="4 4" />
      <circle cx="155" cy="76" r="4" fill="white" />
    </svg>
  );
}
const defaultNodes = (formation: string) => {
  const a = [
      [95, 175],
      [125, 250],
      [235, 280],
      [365, 250],
      [395, 175],
      [255, 145],
    ],
    defs =
      formation === "5:1"
        ? [
            [100, 130],
            [170, 110],
            [250, 105],
            [330, 110],
            [400, 130],
            [250, 185],
          ]
        : formation === "3:2:1"
          ? [
              [140, 130],
              [250, 105],
              [360, 130],
              [175, 180],
              [325, 180],
              [250, 245],
            ]
          : [
              [95, 125],
              [155, 110],
              [215, 104],
              [285, 104],
              [345, 110],
              [405, 125],
            ];
  return [
    ...defs.map(([x, y], i) => ({ id: "d" + i, x, y, label: "" + (i + 1), side: "d" })),
    ...a.map(([x, y], i) => ({ id: "a" + i, x, y, label: "" + (i + 1), side: "a" })),
    { id: "g", x: 250, y: 55, label: "P", side: "g" },
    { id: "b", x: 245, y: 265, label: "", side: "b" },
  ];
};
function Tactics({ plays, save, remove, edit }: any) {
  const [formation, setFormation] = useState("6:0"),
    [nodes, setNodes] = useState<Rec[]>(defaultNodes("6:0")),
    [lines, setLines] = useState<Rec[]>([]),
    [draw, setDraw] = useState(false),
    [name, setName] = useState(""),
    [selected, setSelected] = useState(""),
    [frames, setFrames] = useState<any[]>([]),
    [playing, setPlaying] = useState(false);
  const ref = useRef<SVGSVGElement>(null),
    drag = useRef<any>(null),
    start = useRef<any>(null),
    playTimer = useRef<any>(null);
  useEffect(() => () => clearInterval(playTimer.current), []);
  const point = (e: any) => {
    let r = ref.current!.getBoundingClientRect();
    return {
      x: Math.max(14, Math.min(486, ((e.clientX - r.left) * 500) / r.width)),
      y: Math.max(15, Math.min(320, ((e.clientY - r.top) * 340) / r.height)),
    };
  };
  function onDown(e: any, id?: string) {
    e.preventDefault();
    ref.current?.setPointerCapture(e.pointerId);
    if (draw) start.current = point(e);
    else if (id) drag.current = id;
  }
  function onMove(e: any) {
    if (drag.current !== null) {
      let p = point(e);
      setNodes((old) => old.map((n) => (n.id === drag.current ? { ...n, ...p } : n)));
    }
  }
  function onUp(e: any) {
    if (start.current) {
      let p = point(e);
      setLines((l) => [...l, { from: start.current, to: p }]);
      start.current = null;
    }
    drag.current = null;
  }
  function replay() {
    if (!frames.length) return;
    clearInterval(playTimer.current);
    let i = 0;
    setPlaying(true);
    setNodes(frames[0].nodes);
    setLines(frames[0].lines);
    playTimer.current = setInterval(() => {
      i++;
      if (i >= frames.length) {
        clearInterval(playTimer.current);
        setPlaying(false);
        return;
      }
      setNodes(frames[i].nodes);
      setLines(frames[i].lines);
    }, 1000);
  }
  return (
    <>
      <PageHead title="Pizarra táctica" sub="Coloca jugadores, traza movimientos y guarda secuencias." />
      <div className="grid two">
        <div className="card court-card">
          <div className="board-tools">
            <select
              value={formation}
              onChange={(e) => {
                setFormation(e.target.value);
                setNodes(defaultNodes(e.target.value));
                setLines([]);
              }}
            >
              <option>6:0</option>
              <option>5:1</option>
              <option>3:2:1</option>
            </select>
            <Btn cls={!draw ? "on" : ""} onClick={() => setDraw(false)}>
              Mover
            </Btn>
            <Btn cls={draw ? "on" : ""} onClick={() => setDraw(true)}>
              Dibujar
            </Btn>
            <Btn onClick={() => setLines((x) => x.slice(0, -1))}>
              <Undo2 size={16} /> Línea
            </Btn>
            <Btn
              onClick={() => {
                setNodes(defaultNodes(formation));
                setLines([]);
                setFrames([]);
              }}
            >
              Restablecer
            </Btn>
          </div>
          <svg
            ref={ref}
            className="court"
            viewBox="0 0 500 340"
            onPointerDown={(e) => onDown(e)}
            onPointerMove={onMove}
            onPointerUp={onUp}
            onPointerCancel={() => {
              drag.current = null;
              start.current = null;
            }}
          >
            <defs>
              <marker id="arrow" markerWidth="7" markerHeight="7" refX="6" refY="3" orient="auto">
                <path d="M0 0L6 3L0 6Z" fill="#153d3e" />
              </marker>
            </defs>
            <rect x="10" y="15" width="480" height="315" fill="#d9af7a" stroke="white" strokeWidth="2" />
            <path d="M90 15V37Q90 95 185 95H315Q410 95 410 37V15" fill="#3c858f" stroke="#fff" strokeWidth="2" />
            <path
              d="M30 15V67Q30 155 160 155H340Q470 155 470 67V15"
              fill="none"
              stroke="#fff"
              strokeWidth="2"
              strokeDasharray="7 7"
            />
            <path d="M215 15V3H285V15M240 118H260" stroke="white" strokeWidth="4" fill="none" />
            {lines.map((l, i) => (
              <line
                key={i}
                x1={l.from.x}
                y1={l.from.y}
                x2={l.to.x}
                y2={l.to.y}
                stroke="#153d3e"
                strokeWidth="3"
                markerEnd="url(#arrow)"
              />
            ))}
            {nodes.map((n) => (
              <g
                key={n.id}
                className="court-token"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  onDown(e, n.id);
                }}
              >
                <circle
                  cx={n.x}
                  cy={n.y}
                  r={n.side === "b" ? 6 : 13}
                  fill={
                    n.side === "d" ? "#1559a1" : n.side === "a" ? "#bd3434" : n.side === "g" ? "#f1bd45" : "#fef4d4"
                  }
                  stroke="#fff"
                  strokeWidth="2"
                />
                <text
                  x={n.x}
                  y={n.y + 4}
                  fontSize="11"
                  fill={n.side === "g" ? "#123" : "white"}
                  textAnchor="middle"
                  pointerEvents="none"
                >
                  {n.label}
                </text>
              </g>
            ))}
          </svg>
          <p className="muted" style={{ padding: 8 }}>
            Azul: defensa · Rojo: ataque · Amarillo: portero
          </p>
        </div>
        <div className="card">
          <h2>Secuencia y jugadas</h2>
          <label>
            Nombre de la jugada
            <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Cruce central y lateral" />
          </label>
          <div className="row section">
            <Btn onClick={() => setFrames((f) => [...f, { nodes, lines }])}>
              <Plus size={16} /> Capturar paso ({frames.length})
            </Btn>
            <Btn onClick={replay} disabled={!frames.length || playing}>
              <Play size={16} /> Reproducir
            </Btn>
            <Btn onClick={() => setFrames([])}>Borrar pasos</Btn>
          </div>
          <div className="row section">
            <Btn
              primary
              disabled={!name.trim()}
              onClick={() => {
                save({ id: selected || uid(), name, formation, nodes, lines, frames });
                setSelected("");
                setName("");
              }}
            >
              Guardar jugada
            </Btn>
            <Btn
              onClick={() => {
                setSelected("");
                setName("");
                setNodes(defaultNodes(formation));
                setLines([]);
                setFrames([]);
              }}
            >
              Nueva
            </Btn>
          </div>
          <div className="section">
            <h2>Mis jugadas</h2>
            {plays.length ? (
              plays.map((p: Rec) => (
                <div className="list-row" key={p.id}>
                  <div>
                    <strong>{p.name}</strong>
                    <p className="muted">
                      {p.formation} · {p.frames?.length || 0} pasos
                    </p>
                  </div>
                  <div className="row">
                    <Btn
                      onClick={() => {
                        setSelected(p.id);
                        setName(p.name);
                        setFormation(p.formation);
                        setNodes(p.nodes);
                        setLines(p.lines);
                        setFrames(p.frames || []);
                      }}
                    >
                      Abrir
                    </Btn>
                    <Btn cls="danger" onClick={() => remove(p.id)}>
                      <Trash2 size={16} />
                    </Btn>
                  </div>
                </div>
              ))
            ) : (
              <Empty>Guarda tu primera jugada.</Empty>
            )}
          </div>
        </div>
      </div>
    </>
  );
}
export default function Coach() {
  const [data, setData] = useState<Data>(initial),
    [teamId, setTeamId] = useState("demo"),
    [tab, setTab] = useState("Inicio"),
    [menu, setMenu] = useState(false),
    [modal, setModal] = useState<any>(null),
    [status, setStatus] = useState("Conectando…"),
    [ready, setReady] = useState(false),
    [query, setQuery] = useState(""),
    [matchId, setMatchId] = useState(""),
    [playerId, setPlayerId] = useState(""),
    [running, setRunning] = useState(false),
    [clock, setClock] = useState(0),
    [month, setMonth] = useState(() => new Date().toISOString().slice(0, 7)),
    [objective, setObjective] = useState(""),
    [minutes, setMinutes] = useState(90),
    [proposal, setProposal] = useState<any>(null);
  const ref = useRef<Data>(initial),
    rev = useRef(0),
    dirty = useRef(false),
    busy = useRef(false),
    conflict = useRef(false),
    inputRef = useRef<HTMLInputElement>(null),
    timer = useRef<any>(null);
  function apply(d: Data) {
    ref.current = d;
    setData(d);
    setTeamId((prev) => (d.teams.some((t) => t.id === prev) ? prev : d.teams[0]?.id || ""));
  }
  async function pull() {
    if (dirty.current || busy.current || conflict.current) return;
    try {
      const r = await fetch("/api/state", { cache: "no-store" });
      if (!r.ok) throw Error();
      const v: any = await r.json();
      if (dirty.current || busy.current) return;
      rev.current = v.revision;
      if (v.data) apply(v.data);
      setStatus("Sincronizado");
    } catch {
      setStatus("Sin conexión al servidor");
    }
  }
  async function flush() {
    if (!dirty.current || busy.current || conflict.current) return;
    busy.current = true;
    const snapshot = ref.current;
    setStatus("Guardando…");
    try {
      const r = await fetch("/api/state", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ data: snapshot, revision: rev.current }),
      });
      if (r.status === 409) {
        conflict.current = true;
        setStatus("Conflicto de sincronización");
        return;
      }
      if (!r.ok) throw Error();
      rev.current = ((await r.json()) as any).revision;
      if (ref.current === snapshot) dirty.current = false;
      setStatus(dirty.current ? "Cambios pendientes" : "Sincronizado");
      if (!dirty.current) localStorage.removeItem("hb-pending");
      else localStorage.setItem("hb-pending", JSON.stringify({ data: ref.current, revision: rev.current }));
    } catch {
      setStatus("Pendiente de sincronizar");
    } finally {
      busy.current = false;
      if (dirty.current && !conflict.current) timer.current = setTimeout(flush, 4500);
    }
  }
  useEffect(() => {
    (async () => {
      try {
        let p = localStorage.getItem("hb-pending");
        if (p) {
          let v = JSON.parse(p);
          apply(v.data);
          rev.current = v.revision;
          dirty.current = true;
          setStatus("Cambios pendientes");
          await flush();
        } else await pull();
      } finally {
        setReady(true);
      }
    })();
    const onFocus = () => (dirty.current ? flush() : pull());
    window.addEventListener("focus", onFocus);
    window.addEventListener("online", onFocus);
    let t = setInterval(onFocus, 15000);
    return () => {
      window.removeEventListener("focus", onFocus);
      window.removeEventListener("online", onFocus);
      clearInterval(t);
      clearTimeout(timer.current);
    };
  }, []);
  function change(fn: (d: Data) => Data) {
    const d = fn(ref.current);
    apply(d);
    dirty.current = true;
    try {
      localStorage.setItem("hb-pending", JSON.stringify({ data: d, revision: rev.current }));
    } catch {}
    setStatus("Cambios pendientes");
    clearTimeout(timer.current);
    timer.current = setTimeout(flush, 250);
  }
  function save(key: string, v: Rec) {
    change((d) => ({
      ...d,
      [key]: d[key].some((x) => x.id === v.id) ? d[key].map((x) => (x.id === v.id ? v : x)) : [...d[key], v],
    }));
  }
  function remove(key: string, id: string) {
    if (!confirm("¿Eliminar este registro?")) return;
    change((d) => {
      const out = { ...d, [key]: d[key].filter((x) => x.id !== id) };
      if (key === "teams")
        for (const k of ["players", "sessions", "matches", "plays", "rivals", "evaluations"])
          out[k] = out[k].filter((x) => x.team !== id);
      return out;
    });
  }
  const team = data.teams.find((t) => t.id === teamId);
  const filtered = (key: string) => data[key].filter((x) => x.team === teamId);
  const players = filtered("players"),
    sessions = filtered("sessions"),
    matches = filtered("matches"),
    plays = filtered("plays"),
    rivals = filtered("rivals"),
    evaluations = filtered("evaluations");
  const allEvents = matches.flatMap((m) => m.events || []),
    totalGoals = allEvents.filter(goal).length,
    totalShots = allEvents.filter(shot).length;
  const match = matches.find((m) => m.id === matchId);
  const player = players.find((p) => p.id === playerId) || players[0];
  const matchEvents: Rec[] = match?.events || [];
  const mGoals = matchEvents.filter(goal).length;
  const upcoming: Rec[] = [
    ...sessions.map((s) => ({ ...s, kind: "Entrenamiento" }) as Rec),
    ...matches.map((m) => ({ ...m, title: m.opponent, kind: "Partido" }) as Rec),
  ]
    .sort((a, b) => a.date.localeCompare(b.date))
    .filter((s) => s.status !== "Finalizado");
  const go = (t: string) => {
    setTab(t);
    setMenu(false);
    setQuery("");
    setRunning(false);
  };
  useEffect(() => {
    if (!running) return;
    const t = setInterval(() => setClock((c) => c + 1), 1000);
    return () => clearInterval(t);
  }, [running]);
  useEffect(() => {
    if (!matchId) return;
    setClock(matches.find((m) => m.id === matchId)?.clock || 0);
    setRunning(false);
  }, [matchId, teamId]);
  useEffect(() => {
    if (running && clock % 10 === 0 && match) {
      save("matches", { ...match, clock });
    }
  }, [clock]);
  function log(action: string) {
    if (!match || !player) return;
    save("matches", {
      ...match,
      clock,
      status: "En curso",
      events: [...matchEvents, { id: uid(), player: player.id, action, time: clock }],
    });
  }
  function open(key: string, rec: Rec = {}) {
    setModal({ key, rec });
  }
  const names: Rec = {
    teams: "equipo",
    players: "jugador",
    sessions: "entrenamiento",
    drills: "ejercicio",
    matches: "partido",
    rivals: "rival",
    evaluations: "evaluación",
  };
  function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.currentTarget).entries()) as Rec;
    const { key, rec } = modal;
    let v = { ...rec, ...f, id: rec.id || uid() };
    if (key !== "teams" && key !== "drills") v.team = teamId;
    if (key === "sessions") {
      v.duration = Number(f.duration);
      v.blocks = String(f.blocks || "")
        .split("\n")
        .filter((l) => l.trim())
        .map((l) => {
          const [m, ...n] = l.split("|");
          return { minutes: Number(m) || 0, name: n.join("|").trim() || m.trim() };
        });
      v.attendance = rec.attendance || [];
      v.status = f.status || "Planificado";
    }
    if (key === "matches") {
      v.events = rec.events || [];
      v.against = Number(f.against) || 0;
      v.clock = rec.clock || 0;
    }
    save(key, v);
    if (key === "teams") {
      setTeamId(v.id);
    }
    setModal(null);
  }
  function download() {
    const b = new Blob([JSON.stringify(ref.current, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(b);
    const a = document.createElement("a");
    a.href = url;
    a.download = "handball-coach-copia.json";
    a.click();
    URL.revokeObjectURL(url);
  }
  function importData(file: File) {
    file.text().then((raw) => {
      try {
        let d = JSON.parse(raw);
        if (!Object.keys(empty).every((k) => Array.isArray(d[k]))) throw Error();
        if (confirm("¿Reemplazar todos los datos con esta copia?")) {
          change(() => d);
        }
      } catch {
        alert("Archivo no válido");
      }
    });
  }
  const editBtns = (key: string, x: Rec) => (
    <div className="row">
      <Btn onClick={() => open(key, x)}>
        <Pencil size={15} />
      </Btn>
      <Btn cls="danger" onClick={() => remove(key, x.id)}>
        <Trash2 size={15} />
      </Btn>
    </div>
  );
  const add = (key: string, label?: string) => (
    <Btn primary onClick={() => open(key)} disabled={!ready || (!team && key !== "teams" && key !== "drills")}>
      <Plus size={17} />
      {label || "Nuevo " + names[key]}
    </Btn>
  );
  const stats = (ev: Rec[]) => ({
    goals: ev.filter(goal).length,
    shots: ev.filter(shot).length,
    assists: count(ev, "Asistencia"),
    loss: count(ev, "Pérdida"),
    steals: count(ev, "Recuperación"),
    blocks: count(ev, "Bloqueo"),
    saves: count(ev, "Parada"),
    against: count(ev, "Gol encajado"),
    exclusions: count(ev, "Exclusión"),
  });
  const matchRows = (items: Rec[]) =>
    items.map((m) => (
      <div className="list-row" key={m.id}>
        <div>
          <strong>
            {team?.name} · {m.opponent}
          </strong>
          <p className="muted">
            {fmt(m.date)} · {m.status}
          </p>
        </div>
        <div className="row">
          <b>
            {(m.events || []).filter(goal).length} : {m.against || 0}
          </b>
          <Btn
            onClick={() => {
              setMatchId(m.id);
              go("Partidos");
            }}
          >
            Abrir
          </Btn>
          {editBtns("matches", m)}
        </div>
      </div>
    ));
  const sessionRows = (items: Rec[]) =>
    items.map((s) => (
      <div className="list-row" key={s.id}>
        <div className="row">
          <div className="miniDate">
            <b>{s.date?.slice(8)}</b>
            <small>{new Date(s.date + "T12:00:00").toLocaleDateString("es", { month: "short" })}</small>
          </div>
          <div>
            <strong>{s.title}</strong>
            <p className="muted">
              {s.duration} min · {s.status} · {s.objective}
            </p>
          </div>
        </div>
        <Btn onClick={() => setModal({ key: "sessiondetail", rec: s })}>Abrir</Btn>
      </div>
    ));
  return (
    <div className="shell">
      {menu && <div className="menu-cover" onClick={() => setMenu(false)} />}
      <aside className={menu ? "open" : ""}>
        <div className="brand">
          <img src="/favicon.svg" alt="" />
          <div>
            <strong>Handball Coach</strong>
            <small>Cuaderno del entrenador</small>
          </div>
        </div>
        <nav className="nav">
          {nav.map(([title, Icon]) => (
            <button key={title} className={tab === title ? "active" : ""} onClick={() => go(title)}>
              <Icon size={18} />
              {title}
            </button>
          ))}
        </nav>
        <div className="aside-foot">
          <Shield size={15} /> Espacio privado
        </div>
      </aside>
      <div className="main">
        <header className="topbar">
          <div className="team-pick">
            <Btn cls="mobile-toggle" onClick={() => setMenu(true)}>
              <Menu size={19} />
            </Btn>
            <Shield size={19} />
            <select
              aria-label="Equipo activo"
              value={teamId}
              onChange={(e) => {
                setTeamId(e.target.value);
                setMatchId("");
                setPlayerId("");
                setRunning(false);
              }}
            >
              {!data.teams.length && <option value="">Sin equipo</option>}
              {data.teams.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </div>
          <div className="sync">
            <i style={{ background: status === "Sincronizado" ? "#159b76" : "#dda13e" }} />
            <Cloud size={16} />
            {status}
          </div>
        </header>
        <main className="content">
          {status === "Conflicto de sincronización" && (
            <div className="notice">
              Otro dispositivo ha guardado cambios. Descarga una copia local antes de recuperar los datos de la nube.{" "}
              <Btn onClick={download}>Copia local</Btn>{" "}
              <Btn
                onClick={() => {
                  if (confirm("¿Descartar cambios locales y cargar la versión de la nube?")) {
                    conflict.current = false;
                    dirty.current = false;
                    localStorage.removeItem("hb-pending");
                    pull();
                  }
                }}
              >
                Recuperar nube
              </Btn>
            </div>
          )}
          {teamId === "demo" && (
            <div className="notice">
              Equipo de ejemplo · Datos ficticios para explorar la aplicación.{" "}
              <button className="btn" onClick={() => open("teams")}>
                Crear mi equipo
              </button>
            </div>
          )}
          {tab === "Inicio" && (
            <>
              <div className="hero">
                <div>
                  <div className="eyebrow">
                    {team?.category || "Balonmano"} · {team?.season || "Temporada"}
                  </div>
                  <h1>Tu equipo, en juego.</h1>
                  <p>Planifica tu próxima sesión y sigue el progreso de cada jugador.</p>
                  <div className="row">
                    <Btn primary onClick={() => open("sessions")} disabled={!team}>
                      <Plus size={17} /> Planificar sesión
                    </Btn>
                    <Btn onClick={() => go("Partidos")}>Registrar partido</Btn>
                  </div>
                </div>
                <BoardArt />
              </div>
              <div className="grid four">
                {[
                  [Users, "Jugadores", players.length, "Plantilla activa"],
                  [Calendar, "Sesiones", sessions.length, "Esta temporada"],
                  [Goal, "Partidos", matches.length, "Registrados"],
                  [Target, "Eficacia", pct(totalGoals, totalShots) + "%", totalShots + " lanzamientos"],
                ].map(([Icon, label, val, desc]: any) => (
                  <div className="card" key={label}>
                    <div className="row spread">
                      <span className="muted">{label}</span>
                      <div className="metric-icon">
                        <Icon size={19} />
                      </div>
                    </div>
                    <div className="metric">{val}</div>
                    <p className="muted">{desc}</p>
                  </div>
                ))}
              </div>
              <div className="grid two section">
                <div className="card">
                  <div className="section-title">
                    <h2>Próximas actividades</h2>
                    <Btn onClick={() => go("Calendario")}>Calendario</Btn>
                  </div>
                  {upcoming.length ? (
                    upcoming.slice(0, 4).map((s) => (
                      <div className="list-row" key={s.id}>
                        <div className="row">
                          <div className="miniDate">
                            <b>{s.date.slice(8)}</b>
                            <small>{new Date(s.date + "T12:00:00").toLocaleDateString("es", { month: "short" })}</small>
                          </div>
                          <div>
                            <strong>{s.title}</strong>
                            <p className="muted">
                              {s.kind} · {s.status}
                            </p>
                          </div>
                        </div>
                        <Btn
                          onClick={() =>
                            s.kind === "Partido"
                              ? (setMatchId(s.id), go("Partidos"))
                              : setModal({ key: "sessiondetail", rec: s })
                          }
                        >
                          Ver
                        </Btn>
                      </div>
                    ))
                  ) : (
                    <Empty>No hay actividades pendientes.</Empty>
                  )}
                </div>
                <div className="card">
                  <div className="section-title">
                    <h2>Rendimiento del equipo</h2>
                    <Btn onClick={() => go("Estadísticas")}>Ver análisis</Btn>
                  </div>
                  {[
                    ["Eficacia de lanzamiento", totalGoals, totalShots],
                    [
                      "Asistencia media",
                      sessions.reduce((a, s) => a + (s.attendance?.length || 0), 0),
                      sessions.filter((s) => s.status === "Finalizado").length * players.length,
                    ],
                    [
                      "Eficacia de porteros",
                      count(allEvents, "Parada"),
                      count(allEvents, "Parada") + count(allEvents, "Gol encajado"),
                    ],
                  ].map(([label, n, d]: any) => (
                    <div key={label} style={{ margin: "18px 0" }}>
                      <div className="row spread">
                        <span>{label}</span>
                        <b>{d ? pct(n, d) + "%" : "—"}</b>
                      </div>
                      <div className="bar">
                        <span style={{ width: Math.min(100, pct(n, d)) + "%" }} />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
              <div className="card section">
                <div className="section-title">
                  <h2>Acceso rápido</h2>
                </div>
                <div className="grid three">
                  {[
                    ["Pizarra táctica", Goal, "Diseñar y ensayar jugadas"],
                    ["Ejercicios", BookOpen, "Preparar tu biblioteca"],
                    ["Jugadores", Users, "Evaluar su evolución"],
                  ].map(([t, I, d]: any) => (
                    <button
                      key={t}
                      className="btn"
                      style={{ justifyContent: "flex-start", padding: 16, textAlign: "left" }}
                      onClick={() => go(t)}
                    >
                      <I size={23} />
                      <span>
                        <b>{t}</b>
                        <br />
                        <small className="muted">{d}</small>
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}
          {tab === "Equipos" && (
            <>
              <PageHead title="Equipos" sub="Gestiona todas las categorías y temporadas." action={add("teams")} />
              <div className="grid three">
                {data.teams.map((t) => (
                  <div className="card" key={t.id}>
                    <div className="metric-icon">
                      <Shield size={25} />
                    </div>
                    <h2>{t.name}</h2>
                    <p className="muted">
                      {t.category} · Temporada {t.season}
                    </p>
                    <p>{data.players.filter((p) => p.team === t.id).length} jugadores</p>
                    <div className="row">
                      <Btn
                        primary
                        onClick={() => {
                          setTeamId(t.id);
                          go("Inicio");
                        }}
                      >
                        Seleccionar
                      </Btn>
                      {editBtns("teams", t)}
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
          {tab === "Jugadores" && (
            <>
              <PageHead title="Jugadores" sub="Plantilla, posición y progreso individual." action={add("players")} />
              <div className="card">
                <input
                  className="search"
                  placeholder="Buscar jugador…"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Dorsal</th>
                        <th>Jugador</th>
                        <th>Posición</th>
                        <th>Goles</th>
                        <th>Eficacia</th>
                        <th></th>
                      </tr>
                    </thead>
                    <tbody>
                      {players
                        .filter((p) => p.name.toLowerCase().includes(query.toLowerCase()))
                        .map((p) => {
                          const s = stats(allEvents.filter((e) => e.player === p.id));
                          return (
                            <tr key={p.id}>
                              <td>
                                <span className="chip">{p.number}</span>
                              </td>
                              <td>
                                <strong>{p.name}</strong>
                              </td>
                              <td>{p.position}</td>
                              <td>{s.goals}</td>
                              <td>{s.shots ? pct(s.goals, s.shots) + "%" : "—"}</td>
                              <td>
                                <div className="row">
                                  <Btn
                                    onClick={() => {
                                      setPlayerId(p.id);
                                      setModal({ key: "playerdetail", rec: p });
                                    }}
                                  >
                                    Ficha
                                  </Btn>
                                  {editBtns("players", p)}
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                    </tbody>
                  </table>
                </div>
                {!players.length && <Empty>Añade jugadores al equipo seleccionado.</Empty>}
              </div>
            </>
          )}
          {tab === "Calendario" && (
            <>
              <PageHead
                title="Calendario"
                sub="Organiza entrenamientos y encuentros."
                action={
                  <div className="row">
                    {add("sessions", "Sesión")}
                    {add("matches", "Partido")}
                  </div>
                }
              />
              <div className="card">
                <div className="row spread">
                  <Btn
                    onClick={() => {
                      const d = new Date(month + "-01T12:00:00");
                      d.setMonth(d.getMonth() - 1);
                      setMonth(d.toISOString().slice(0, 7));
                    }}
                  >
                    <ChevronLeft size={17} />
                  </Btn>
                  <h2 style={{ margin: 0, textTransform: "capitalize" }}>
                    {new Date(month + "-01T12:00:00").toLocaleDateString("es", { month: "long", year: "numeric" })}
                  </h2>
                  <Btn
                    onClick={() => {
                      const d = new Date(month + "-01T12:00:00");
                      d.setMonth(d.getMonth() + 1);
                      setMonth(d.toISOString().slice(0, 7));
                    }}
                  >
                    <ChevronRight size={17} />
                  </Btn>
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(7,minmax(0,1fr))", gap: 3, marginTop: 16 }}>
                  {["L", "M", "X", "J", "V", "S", "D"].map((x) => (
                    <div key={x} className="muted" style={{ textAlign: "center" }}>
                      {x}
                    </div>
                  ))}
                  {Array.from({ length: (new Date(month + "-01T12:00:00").getDay() + 6) % 7 }, (_, i) => (
                    <div key={"blank" + i} />
                  ))}
                  {Array.from(
                    { length: new Date(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 0).getDate() },
                    (_, i) => {
                      const d = month + "-" + String(i + 1).padStart(2, "0"),
                        n = [...sessions, ...matches].filter((s) => s.date === d).length;
                      return (
                        <button
                          key={d}
                          className="btn"
                          style={{
                            display: "grid",
                            minHeight: 62,
                            padding: 4,
                            background: n ? "#e1f3eb" : "white",
                            justifyItems: "center",
                          }}
                          onClick={() => setModal({ key: "day", rec: { date: d } })}
                        >
                          {i + 1}
                          {n > 0 && <small>{n} act.</small>}
                        </button>
                      );
                    },
                  )}
                </div>
              </div>
              <div className="card section">
                <h2>Entrenamientos del mes</h2>
                {sessionRows(sessions.filter((s) => s.date.startsWith(month)))}
                <h2 className="section">Partidos del mes</h2>
                {matchRows(matches.filter((s) => s.date.startsWith(month)))}
              </div>
            </>
          )}
          {tab === "Entrenamientos" && (
            <>
              <PageHead
                title="Entrenamientos"
                sub="Planifica, reutiliza y evalúa cada sesión."
                action={add("sessions", "Nueva sesión")}
              />
              <div className="card">
                {sessions.length ? (
                  sessionRows([...sessions].sort((a, b) => b.date.localeCompare(a.date)))
                ) : (
                  <Empty>Planifica tu primera sesión.</Empty>
                )}
              </div>
            </>
          )}
          {tab === "Ejercicios" && (
            <>
              <PageHead
                title="Biblioteca de ejercicios"
                sub="Fichas propias para planificar sesiones."
                action={add("drills")}
              />
              <div className="row" style={{ marginBottom: 15 }}>
                <input
                  placeholder="Buscar por nombre o categoría"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  className="search"
                />
              </div>
              <div className="grid three">
                {data.drills
                  .filter((d) => (d.name + " " + d.category).toLowerCase().includes(query.toLowerCase()))
                  .map((d) => (
                    <div className="card" key={d.id}>
                      <span className="chip">{d.category}</span>
                      <h2 style={{ marginTop: 12 }}>{d.name}</h2>
                      <p className="muted">
                        {d.duration} min · {d.players} jugadores · {d.intensity}
                      </p>
                      <p>{d.description}</p>
                      <p className="muted">
                        <b>Objetivo:</b> {d.objective}
                        <br />
                        <b>Material:</b> {d.material}
                      </p>
                      <div className="row section">
                        <Btn onClick={() => setModal({ key: "adddrill", rec: d })}>Añadir a sesión</Btn>
                        {editBtns("drills", d)}
                      </div>
                    </div>
                  ))}
              </div>
            </>
          )}
          {tab === "Pizarra táctica" && (
            <Tactics
              key={teamId}
              plays={plays}
              save={(v: Rec) => {
                if (team) save("plays", { ...v, team: teamId });
              }}
              remove={(id: string) => remove("plays", id)}
            />
          )}
          {tab === "Partidos" && (
            <>
              <PageHead
                title="Partidos"
                sub="Registra acciones, marcador y estadísticas en directo."
                action={add("matches")}
              />
              {match ? (
                <>
                  <div className="row" style={{ marginBottom: 12 }}>
                    <Btn
                      onClick={() => {
                        save("matches", { ...match, clock });
                        setRunning(false);
                        setMatchId("");
                      }}
                    >
                      <ChevronLeft size={17} /> Todos los partidos
                    </Btn>
                    <span className="chip">{match.status}</span>
                  </div>
                  <div className="grid two">
                    <div className="score">
                      <div>
                        {team?.name} vs. {match.opponent}
                      </div>
                      <strong>
                        {mGoals} : {match.against || 0}
                      </strong>
                      <div className="metric">{fmtClock(clock)}</div>
                      <div className="row" style={{ justifyContent: "center" }}>
                        <Btn
                          onClick={() => {
                            if (running) save("matches", { ...match, clock });
                            setRunning(!running);
                          }}
                        >
                          {running ? <Pause size={17} /> : <Play size={17} />} {running ? "Pausa" : "Iniciar"}
                        </Btn>
                        <Btn onClick={() => save("matches", { ...match, against: (match.against || 0) + 1, clock })}>
                          + Gol rival
                        </Btn>
                        <Btn
                          onClick={() =>
                            save("matches", { ...match, against: Math.max(0, (match.against || 0) - 1), clock })
                          }
                        >
                          − Rival
                        </Btn>
                        <Btn
                          onClick={() => {
                            setRunning(false);
                            save("matches", { ...match, status: "Finalizado", clock });
                          }}
                        >
                          Finalizar
                        </Btn>
                      </div>
                    </div>
                    <div className="card">
                      <h2>Registrar acción</h2>
                      <label>
                        Jugador
                        <select value={player?.id || ""} onChange={(e) => setPlayerId(e.target.value)}>
                          {players.map((p) => (
                            <option key={p.id} value={p.id}>
                              #{p.number} {p.name}
                            </option>
                          ))}
                        </select>
                      </label>
                      <div className="stat-actions">
                        {actions.map((a) => (
                          <Btn key={a} primary={a === "Gol"} disabled={!player} onClick={() => log(a)}>
                            {a}
                          </Btn>
                        ))}
                      </div>
                      <Btn
                        disabled={!matchEvents.length}
                        onClick={() => save("matches", { ...match, clock, events: matchEvents.slice(0, -1) })}
                      >
                        <Undo2 size={16} /> Deshacer última acción
                      </Btn>
                    </div>
                  </div>
                  <div className="card section">
                    <h2>Historial de acciones</h2>
                    {[...matchEvents].reverse().map((e, i) => (
                      <div key={e.id || i} className="list-row">
                        <span>
                          {fmtClock(e.time || 0)} ·{" "}
                          {players.find((p) => p.id === e.player)?.name || "Jugador eliminado"}
                        </span>
                        <span className="chip">{e.action}</span>
                      </div>
                    ))}
                  </div>
                </>
              ) : (
                <div className="card">
                  {matches.length ? matchRows(matches) : <Empty>Añade un partido para registrar el rendimiento.</Empty>}
                </div>
              )}
            </>
          )}
          {tab === "Estadísticas" && (
            <>
              <PageHead
                title="Estadísticas"
                sub="Datos acumulados de los partidos registrados."
                action={<Btn onClick={() => window.print()}>Imprimir informe</Btn>}
              />
              <div className="grid four">
                {[
                  ["Goles", totalGoals],
                  ["Lanzamientos", totalShots],
                  ["Eficacia", totalShots ? pct(totalGoals, totalShots) + "%" : "—"],
                  ["Pérdidas", count(allEvents, "Pérdida")],
                ].map(([n, v]) => (
                  <div className="card" key={n}>
                    <p className="muted">{n}</p>
                    <div className="metric">{v}</div>
                  </div>
                ))}
              </div>
              <div className="card section">
                <h2>Indicadores individuales</h2>
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        {[
                          "Jugador",
                          "Goles",
                          "Tiros",
                          "%",
                          "Asist.",
                          "Pérd.",
                          "Recup.",
                          "Bloq.",
                          "Paradas",
                          "% port.",
                          "Excl.",
                        ].map((n) => (
                          <th key={n}>{n}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {players.map((p) => {
                        let s = stats(allEvents.filter((e) => e.player === p.id));
                        return (
                          <tr key={p.id}>
                            <td>{p.name}</td>
                            {[
                              s.goals,
                              s.shots,
                              s.shots ? pct(s.goals, s.shots) + "%" : "—",
                              s.assists,
                              s.loss,
                              s.steals,
                              s.blocks,
                              s.saves,
                              s.saves + s.against ? pct(s.saves, s.saves + s.against) + "%" : "—",
                              s.exclusions,
                            ].map((n, i) => (
                              <td key={i}>{n}</td>
                            ))}
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
              <div className="card section">
                <h2>Eficacia por partido</h2>
                {matches.map((m) => {
                  let ev = m.events || [],
                    s = stats(ev);
                  return (
                    <div key={m.id} style={{ marginBottom: 16 }}>
                      <div className="row spread">
                        <span>
                          {m.opponent} · {fmt(m.date)}
                        </span>
                        <b>
                          {s.goals}/{s.shots} · {s.shots ? pct(s.goals, s.shots) + "%" : "—"}
                        </b>
                      </div>
                      <div className="bar">
                        <span style={{ width: pct(s.goals, s.shots) + "%" }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}
          {tab === "Rivales" && (
            <>
              <PageHead
                title="Análisis de rivales"
                sub="Observaciones, fortalezas, debilidades y preparación táctica."
                action={add("rivals")}
              />
              <div className="grid two">
                {rivals.map((r) => (
                  <div className="card" key={r.id}>
                    <h2>{r.name}</h2>
                    <p>
                      <b>Sistema:</b> {r.system}
                    </p>
                    <p>
                      <b>Fortalezas:</b> {r.strengths}
                    </p>
                    <p>
                      <b>Aspectos explotables:</b> {r.weaknesses}
                    </p>
                    <p>
                      <b>Plan de partido:</b> {r.plan}
                    </p>
                    {editBtns("rivals", r)}
                  </div>
                ))}
              </div>
              {!rivals.length && (
                <div className="card">
                  <Empty>Registra observaciones de tus próximos oponentes.</Empty>
                </div>
              )}
            </>
          )}
          {tab === "Documentación" && (
            <>
              <PageHead title="Documentación" sub="Recursos oficiales y referencias de formación." />
              <div className="grid two">
                {[
                  ["IHF Education Centre", "Formación y recursos de entrenamiento", "https://ihfeducation.ihf.info/"],
                  ["EHF Educación", "Biblioteca, cursos y metodología", "https://activities.eurohandball.com/"],
                  [
                    "Escuela RFEBM",
                    "Documentación y cursos para entrenadores",
                    "https://www.rfebm.com/escuela-de-entrenadores/",
                  ],
                  [
                    "Reglamentos RFEBM",
                    "Reglamentos, competiciones y reglas oficiales",
                    "https://www.rfebm.com/transparencia/normativa-y-reglamentos/",
                  ],
                  [
                    "Federación Andaluza",
                    "Normas de competición de Andalucía",
                    "https://fandaluzabm.org/normativa/noreba/",
                  ],
                  [
                    "BOE · Técnico Deportivo",
                    "Currículo oficial de formación",
                    "https://www.boe.es/buscar/doc.php?id=BOE-A-2023-5027",
                  ],
                  [
                    "Prevención EHF",
                    "Manual y recursos de prevención",
                    "https://ehfeuro.eurohandball.com/news/en/ehf-releases-manual-to-help-in-injury-prevention/",
                  ],
                  [
                    "IHF · Balonmano escolar",
                    "Material para iniciación",
                    "https://www.ihf.info/about/handball-at-school",
                  ],
                ].map(([n, d, u]) => (
                  <div key={n} className="card link-card">
                    <BookOpen size={23} />
                    <a href={u} target="_blank" rel="noreferrer">
                      {n}
                    </a>
                    <p className="muted">{d}</p>
                  </div>
                ))}
              </div>
            </>
          )}
          {tab === "Asistente" && (
            <>
              <PageHead
                title="Asistente de planificación"
                sub="Propuestas orientativas basadas en reglas y biblioteca de ejercicios."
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
                  <Btn
                    primary
                    disabled={!objective.trim() || minutes < 20 || minutes > 180 || !team}
                    onClick={() => {
                      const focus = objective.toLowerCase().includes("defens")
                        ? "Defensa"
                        : objective.toLowerCase().includes("portero")
                          ? "Porteros"
                          : objective.toLowerCase().includes("transici")
                            ? "Transiciones"
                            : "Ataque";
                      const ds = data.drills.filter((d) => d.category === focus || d.category === "Técnica");
                      let a = Math.round(minutes * 0.15),
                        b = Math.round(minutes * 0.25),
                        c = Math.round(minutes * 0.35),
                        d = Math.round(minutes * 0.15);
                      setProposal({
                        title: objective,
                        date: dateNow(),
                        duration: minutes,
                        objective,
                        status: "Planificado",
                        attendance: [],
                        blocks: [
                          { name: "Activación progresiva", minutes: a },
                          { name: ds[0]?.name || "Técnica relacionada con el objetivo", minutes: b },
                          { name: ds[1]?.name || "Ejercicio específico de " + focus.toLowerCase(), minutes: c },
                          { name: "Juego condicionado", minutes: d },
                          { name: "Vuelta a la calma", minutes: minutes - a - b - c - d },
                        ],
                      });
                    }}
                  >
                    Generar propuesta
                  </Btn>
                  <p className="muted section">
                    No utiliza un modelo de IA externo. Revisa y adapta las propuestas a la edad, disponibilidad y nivel
                    de los jugadores.
                  </p>
                </div>
                <div className="card">
                  <h2>Propuesta de sesión</h2>
                  {proposal ? (
                    <>
                      <p>
                        <b>{proposal.title}</b>
                        <br />
                        {proposal.duration} minutos
                      </p>
                      {proposal.blocks.map((b: Rec, i: number) => (
                        <div className="list-row" key={i}>
                          <span>{b.name}</span>
                          <b>{b.minutes} min</b>
                        </div>
                      ))}
                      <Btn
                        primary
                        onClick={() => {
                          save("sessions", { ...proposal, id: uid(), team: teamId });
                          go("Entrenamientos");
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
          )}
          {tab === "Ajustes" && (
            <>
              <PageHead title="Ajustes" sub="Copia de seguridad y sincronización." />
              <div className="grid two">
                <div className="card">
                  <h2>Datos y copias</h2>
                  <p>
                    Exporta todos tus equipos, ejercicios, partidos y jugadas a un archivo JSON, o restaura una copia
                    anterior.
                  </p>
                  <div className="row">
                    <Btn primary onClick={download}>
                      <Download size={17} /> Exportar copia
                    </Btn>
                    <Btn onClick={() => inputRef.current?.click()}>
                      <Upload size={17} /> Restaurar copia
                    </Btn>
                    <input
                      type="file"
                      accept=".json,application/json"
                      className="fileinput"
                      ref={inputRef}
                      onChange={(e) => {
                        if (e.target.files?.[0]) importData(e.target.files[0]);
                        e.target.value = "";
                      }}
                    />
                  </div>
                </div>
                <div className="card">
                  <h2>Sincronización</h2>
                  <p>
                    Los registros se guardan en la nube con tu cuenta. Abre la misma aplicación en otro dispositivo. Los
                    cambios pendientes se conservan temporalmente en este navegador; no es una aplicación offline
                    completa.
                  </p>
                  <p>
                    <b>Estado:</b> {status}
                  </p>
                  <Btn onClick={() => (dirty.current ? flush() : pull())}>Actualizar ahora</Btn>
                </div>
              </div>
            </>
          )}
        </main>
      </div>
      {modal && (
        <div className="overlay" onClick={() => setModal(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="row spread" style={{ marginBottom: 16 }}>
              <h2>
                {names[modal.key]
                  ? (modal.rec.id ? "Editar " : "Crear ") + names[modal.key]
                  : modal.key === "sessiondetail"
                    ? "Detalle de sesión"
                    : modal.key === "playerdetail"
                      ? "Ficha de jugador"
                      : modal.key === "day"
                        ? "Actividades · " + fmt(modal.rec.date)
                        : "Añadir a entrenamiento"}
              </h2>
              <Btn onClick={() => setModal(null)}>
                <X size={18} />
              </Btn>
            </div>
            {names[modal.key] && (
              <form key={modal.key + modal.rec.id} onSubmit={submit}>
                <div className="formgrid">
                  {modal.key === "teams" && (
                    <>
                      <Field label="Nombre del equipo" name="name" value={modal.rec.name} />
                      <Field label="Categoría" name="category" options={cats} value={modal.rec.category} />
                      <Field label="Temporada" name="season" value={modal.rec.season || "2026/27"} />
                    </>
                  )}
                  {modal.key === "players" && (
                    <>
                      <Field label="Nombre" name="name" value={modal.rec.name} />
                      <Field label="Dorsal" name="number" type="number" value={modal.rec.number} />
                      <Field label="Posición" name="position" options={positions} value={modal.rec.position} />
                      <div className="full">
                        <Field
                          label="Objetivos individuales"
                          name="objectives"
                          type="textarea"
                          value={modal.rec.objectives}
                          required={false}
                        />
                      </div>
                    </>
                  )}
                  {modal.key === "sessions" && (
                    <>
                      <div className="full">
                        <Field label="Título" name="title" value={modal.rec.title} />
                      </div>
                      <Field label="Fecha" name="date" type="date" value={modal.rec.date || dateNow()} />
                      <Field label="Duración (min)" name="duration" type="number" value={modal.rec.duration || 90} />
                      <div className="full">
                        <Field label="Objetivo" name="objective" value={modal.rec.objective} />
                      </div>
                      <Field
                        label="Estado"
                        name="status"
                        options={["Planificado", "En curso", "Finalizado"]}
                        value={modal.rec.status}
                      />
                      <div className="full">
                        <Field
                          label="Bloques (minutos | ejercicio, un bloque por línea)"
                          name="blocks"
                          type="textarea"
                          required={false}
                          value={(modal.rec.blocks || []).map((b: Rec) => b.minutes + " | " + b.name).join("\n")}
                        />
                      </div>
                      <div className="full">
                        <Field
                          label="Notas y valoración"
                          name="notes"
                          type="textarea"
                          required={false}
                          value={modal.rec.notes}
                        />
                      </div>
                    </>
                  )}
                  {modal.key === "drills" && (
                    <>
                      <Field label="Nombre" name="name" value={modal.rec.name} />
                      <Field label="Categoría" name="category" options={drillCats} value={modal.rec.category} />
                      <Field label="Duración (min)" name="duration" type="number" value={modal.rec.duration || 15} />
                      <Field label="Número de jugadores" name="players" type="number" value={modal.rec.players || 8} />
                      <Field
                        label="Intensidad"
                        name="intensity"
                        options={["Baja", "Media", "Alta"]}
                        value={modal.rec.intensity}
                      />
                      <Field label="Material" name="material" value={modal.rec.material} required={false} />
                      <div className="full">
                        <Field label="Objetivo" name="objective" value={modal.rec.objective} />
                      </div>
                      <div className="full">
                        <Field
                          label="Descripción y variantes"
                          name="description"
                          type="textarea"
                          value={modal.rec.description}
                        />
                      </div>
                    </>
                  )}
                  {modal.key === "matches" && (
                    <>
                      <Field label="Rival" name="opponent" value={modal.rec.opponent} />
                      <Field label="Fecha" name="date" type="date" value={modal.rec.date || dateNow()} />
                      <Field
                        label="Estado"
                        name="status"
                        options={["Planificado", "En curso", "Finalizado"]}
                        value={modal.rec.status}
                      />
                      <Field label="Goles rival" name="against" type="number" value={modal.rec.against || 0} />
                      <div className="full">
                        <Field label="Notas" name="notes" type="textarea" required={false} value={modal.rec.notes} />
                      </div>
                    </>
                  )}
                  {modal.key === "rivals" && (
                    <>
                      <Field label="Nombre del rival" name="name" value={modal.rec.name} />
                      <Field label="Sistema habitual" name="system" value={modal.rec.system} required={false} />
                      {[
                        ["Fortalezas", "strengths"],
                        ["Debilidades", "weaknesses"],
                        ["Plan de partido", "plan"],
                      ].map(([n, k]) => (
                        <div key={k} className="full">
                          <Field label={n} name={k} type="textarea" value={modal.rec[k]} required={false} />
                        </div>
                      ))}
                    </>
                  )}
                  {modal.key === "evaluations" && (
                    <>
                      <label>
                        Jugador
                        <select name="player" defaultValue={modal.rec.player}>
                          {players.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.name}
                            </option>
                          ))}
                        </select>
                      </label>
                      <Field label="Fecha" name="date" type="date" value={modal.rec.date || dateNow()} />
                      {["Pase", "Lanzamiento", "Defensa", "Decisiones", "Coordinación", "Táctica"].map((n) => (
                        <Field
                          key={n}
                          label={n + " (1–5)"}
                          name={n}
                          options={["1", "2", "3", "4", "5"]}
                          value={modal.rec[n] || "3"}
                        />
                      ))}
                      <div className="full">
                        <Field
                          label="Observaciones"
                          name="notes"
                          type="textarea"
                          value={modal.rec.notes}
                          required={false}
                        />
                      </div>
                    </>
                  )}
                </div>
                <div className="form-actions">
                  <Btn onClick={() => setModal(null)}>Cancelar</Btn>
                  <button type="submit" className="btn primary">
                    Guardar
                  </button>
                </div>
              </form>
            )}
            {modal.key === "sessiondetail" &&
              (() => {
                let s = data.sessions.find((x) => x.id === modal.rec.id) || modal.rec;
                return (
                  <>
                    <h3>{s.title}</h3>
                    <p className="muted">
                      {fmt(s.date)} · {s.duration} min · {s.status}
                    </p>
                    <p>{s.objective}</p>
                    <h3>Bloques de entrenamiento</h3>
                    {(s.blocks || []).map((b: Rec, i: number) => (
                      <div className="list-row" key={i}>
                        <span>{b.name}</span>
                        <b>{b.minutes} min</b>
                      </div>
                    ))}
                    <p className="muted">
                      Total de bloques: {(s.blocks || []).reduce((a: number, b: Rec) => a + Number(b.minutes), 0)} min
                    </p>
                    <h3>Asistencia</h3>
                    <div className="checklist">
                      {players.map((p) => (
                        <label key={p.id}>
                          <input
                            type="checkbox"
                            checked={(s.attendance || []).includes(p.id)}
                            onChange={(e) =>
                              save("sessions", {
                                ...s,
                                attendance: e.target.checked
                                  ? [...(s.attendance || []), p.id]
                                  : (s.attendance || []).filter((id: string) => id !== p.id),
                              })
                            }
                          />
                          {p.name}
                        </label>
                      ))}
                    </div>
                    <p>
                      {(s.attendance || []).length}/{players.length} presentes
                    </p>
                    <p className="muted">{s.notes}</p>
                    <div className="row">
                      <Btn
                        primary
                        onClick={() => {
                          save("sessions", { ...s, status: "Finalizado" });
                          setModal(null);
                        }}
                      >
                        Finalizar sesión
                      </Btn>
                      <Btn onClick={() => open("sessions", s)}>Editar</Btn>
                      <Btn
                        onClick={() => {
                          save("sessions", {
                            ...s,
                            id: uid(),
                            title: s.title + " (copia)",
                            status: "Planificado",
                            attendance: [],
                          });
                          setModal(null);
                        }}
                      >
                        Duplicar
                      </Btn>
                      <Btn
                        onClick={() => {
                          remove("sessions", s.id);
                          setModal(null);
                        }}
                        cls="danger"
                      >
                        Eliminar
                      </Btn>
                    </div>
                  </>
                );
              })()}
            {modal.key === "playerdetail" &&
              (() => {
                const p = modal.rec,
                  s = stats(allEvents.filter((e) => e.player === p.id));
                return (
                  <>
                    <h3>
                      #{p.number} {p.name}
                    </h3>
                    <p className="muted">{p.position}</p>
                    <div className="grid two">
                      <div className="card">
                        <p className="muted">Goles</p>
                        <div className="metric">{s.goals}</div>
                      </div>
                      <div className="card">
                        <p className="muted">Eficacia</p>
                        <div className="metric">{s.shots ? pct(s.goals, s.shots) + "%" : "—"}</div>
                      </div>
                    </div>
                    <p>
                      <b>Objetivos:</b> {p.objectives || "Sin definir"}
                    </p>
                    <div className="row spread">
                      <h3>Evaluaciones</h3>
                      <Btn primary onClick={() => open("evaluations", { player: p.id })}>
                        Nueva evaluación
                      </Btn>
                    </div>
                    {evaluations
                      .filter((x) => x.player === p.id)
                      .map((x) => (
                        <div className="card" style={{ marginTop: 8 }} key={x.id}>
                          <div className="row spread">
                            <strong>{fmt(x.date)}</strong>
                            {editBtns("evaluations", x)}
                          </div>
                          {["Pase", "Lanzamiento", "Defensa", "Decisiones", "Coordinación", "Táctica"].map((n) => (
                            <div key={n}>
                              <div className="row spread">
                                <span className="muted">{n}</span>
                                <span>{x[n]}/5</span>
                              </div>
                              <div className="bar">
                                <span style={{ width: Number(x[n]) * 20 + "%" }} />
                              </div>
                            </div>
                          ))}
                          <p>{x.notes}</p>
                        </div>
                      ))}
                  </>
                );
              })()}
            {modal.key === "day" && (
              <>
                {sessionRows(sessions.filter((s) => s.date === modal.rec.date))}
                {matchRows(matches.filter((s) => s.date === modal.rec.date))}
                <div className="row">
                  <Btn primary onClick={() => open("sessions", { date: modal.rec.date })}>
                    Nueva sesión
                  </Btn>
                  <Btn onClick={() => open("matches", { date: modal.rec.date })}>Nuevo partido</Btn>
                </div>
              </>
            )}
            {modal.key === "adddrill" && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const f = new FormData(e.currentTarget),
                    s = sessions.find((x) => x.id === f.get("session"));
                  if (s) {
                    save("sessions", {
                      ...s,
                      blocks: [...(s.blocks || []), { name: modal.rec.name, minutes: Number(modal.rec.duration) }],
                    });
                    setModal(null);
                  }
                }}
              >
                <label>
                  Selecciona sesión
                  <select name="session" required>
                    {sessions.map((s) => (
                      <option value={s.id} key={s.id}>
                        {s.title} · {fmt(s.date)}
                      </option>
                    ))}
                  </select>
                </label>
                <div className="form-actions">
                  <button className="btn primary" disabled={!sessions.length}>
                    Añadir ejercicio
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
