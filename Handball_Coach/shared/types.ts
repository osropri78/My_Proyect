export type Rec = Record<string, any>;
export const COLLECTIONS = ["teams", "players", "sessions", "drills", "matches", "plays", "rivals", "evaluations"] as const;
export type Collection = (typeof COLLECTIONS)[number];
export type Data = Record<Collection, Rec[]>;
