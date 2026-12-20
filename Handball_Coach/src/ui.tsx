export const uid = () => globalThis.crypto?.randomUUID?.() || Math.random().toString(36).slice(2);
export const dateNow = () => new Date().toLocaleDateString("en-CA");
export const fmt = (v: string) =>
  v
    ? new Date(v + "T12:00:00").toLocaleDateString("es-ES", { day: "numeric", month: "short", year: "numeric" })
    : "Sin fecha";
export function Btn({ children, onClick, primary = false, disabled = false, cls = "", label }: any) {
  return (
    <button
      type="button"
      className={"btn " + (primary ? "primary " : "") + cls}
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      title={label}
    >
      {children}
    </button>
  );
}
export function PageHead({ title, sub, action }: any) {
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
export function Empty({ children }: any) {
  return <div className="empty">{children}</div>;
}
export function Field({ label, name, type = "text", value, options, required = true }: any) {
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
