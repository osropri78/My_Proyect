// D1 en memoria que entiende exactamente las sentencias de worker/state.ts.
type Row = { data: string; revision: number };

export function fakeD1(): D1Database {
  const rows = new Map<string, Row>();
  const prepare = (sql: string) => {
    const q = sql.replace(/\s+/g, " ").trim();
    return {
      bind(...args: unknown[]) {
        return {
          async first<T>(): Promise<T | null> {
            if (q.startsWith("SELECT data, revision FROM coach_workspace")) {
              const r = rows.get(args[0] as string);
              return (r ? { ...r } : null) as T | null;
            }
            if (q.startsWith("INSERT INTO coach_workspace")) {
              const [user, data] = args as [string, string];
              if (rows.has(user)) return null;
              rows.set(user, { data, revision: 1 });
              return { revision: 1 } as T;
            }
            if (q.startsWith("UPDATE coach_workspace")) {
              const [data, next, user, prev] = args as [string, number, string, number];
              const r = rows.get(user);
              if (!r || r.revision !== prev) return null;
              rows.set(user, { data, revision: next });
              return { revision: next } as T;
            }
            throw new Error("SQL no soportado en fakeD1: " + q);
          },
        };
      },
    };
  };
  return { prepare } as unknown as D1Database;
}
