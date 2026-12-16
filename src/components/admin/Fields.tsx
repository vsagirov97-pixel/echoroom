import clsx from "clsx";
import { inputCls } from "./Forms";

type L = { ru?: string; lv?: string; en?: string } | null | undefined;
const LANGS = [
  ["ru", "RU"],
  ["lv", "LV"],
  ["en", "EN"],
] as const;

export function Field({
  label,
  hint,
  className,
  ...input
}: React.InputHTMLAttributes<HTMLInputElement> & { label: string; hint?: string }) {
  return (
    <label className={clsx("flex flex-col gap-1.5 text-sm font-medium", className)}>
      {label}
      <input {...input} className={inputCls} />
      {hint && <span className="text-xs font-normal text-subtle">{hint}</span>}
    </label>
  );
}

export function TextArea({ label, hint, className, ...input }: React.TextareaHTMLAttributes<HTMLTextAreaElement> & { label: string; hint?: string }) {
  return (
    <label className={clsx("flex flex-col gap-1.5 text-sm font-medium", className)}>
      {label}
      <textarea {...input} className={inputCls} />
      {hint && <span className="text-xs font-normal text-subtle">{hint}</span>}
    </label>
  );
}

export function Select({ label, options, className, ...input }: React.SelectHTMLAttributes<HTMLSelectElement> & { label: string; options: [string, string][] }) {
  return (
    <label className={clsx("flex flex-col gap-1.5 text-sm font-medium", className)}>
      {label}
      <select {...input} className={inputCls}>
        {options.map(([v, l]) => (
          <option key={v} value={v}>
            {l}
          </option>
        ))}
      </select>
    </label>
  );
}

export function Check({ label, hint, ...input }: React.InputHTMLAttributes<HTMLInputElement> & { label: string; hint?: string }) {
  return (
    <label className="flex items-start gap-2.5 text-sm">
      <input type="checkbox" {...input} className="mt-0.5 size-4 accent-accent" />
      <span>
        <span className="font-medium">{label}</span>
        {hint && <span className="block text-xs text-subtle">{hint}</span>}
      </span>
    </label>
  );
}

/** One input per language: name.ru / name.lv / name.en. */
export function LangFields({ label, name, value, multiline, rows = 3, required, hint }: { label: string; name: string; value: L; multiline?: boolean; rows?: number; required?: boolean; hint?: string }) {
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-1 text-sm font-medium">{label}</legend>
      <div className="grid gap-2 lg:grid-cols-3">
        {LANGS.map(([l, tag]) => (
          <label key={l} className="flex flex-col gap-1 text-xs font-semibold text-subtle">
            {tag}
            {multiline ? (
              <textarea name={`${name}.${l}`} defaultValue={value?.[l] ?? ""} rows={rows} required={required} aria-label={`${label} (${tag})`} className={inputCls} />
            ) : (
              <input name={`${name}.${l}`} defaultValue={value?.[l] ?? ""} required={required} aria-label={`${label} (${tag})`} className={inputCls} />
            )}
          </label>
        ))}
      </div>
      {hint && <p className="text-xs text-subtle">{hint}</p>}
    </fieldset>
  );
}

export function SaveButton({ children = "Сохранить" }: { children?: React.ReactNode }) {
  return (
    <button type="submit" className="h-11 rounded-full bg-fg px-6 font-semibold text-canvas hover:bg-ink">
      {children}
    </button>
  );
}
