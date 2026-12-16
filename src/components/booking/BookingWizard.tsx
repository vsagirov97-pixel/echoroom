"use client";

import { useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import clsx from "clsx";
import { ArrowLeft, ArrowRight, Check, Info } from "lucide-react";
import { Button } from "@/components/ui";
import type { BookingMode } from "@/content/types";
import type { Dictionary } from "@/i18n/dictionaries";
import type { Locale } from "@/i18n/config";
import { bookableDays, getAvailableSlots, type ScheduleSettings } from "@/domain/availability";
import { calendarAnswers, contactSchema, invalidFields, orderAnswers, projectAnswers } from "@/domain/booking-schema";
import { track } from "@/lib/analytics";

export type WizardService = { id: string; title: string; group: string; mode: BookingMode; fullProduction?: boolean };

type Props = {
  locale: Locale;
  t: Dictionary["booking"];
  services: WizardService[];
  stages: string[];
  genres: string[];
  schedule: ScheduleSettings;
  privacyHref: string;
};

type StepKey = "service" | "task" | "time" | "contacts" | "review";
type Answers = Record<string, string | number[] | undefined>;

const tz = "Europe/Riga";

export function BookingWizard({ locale, t, services, stages, genres, schedule, privacyHref }: Props) {
  const params = useSearchParams();
  const initial = services.find((s) => s.id === params.get("service"))?.id ?? "";
  const [serviceId, setServiceId] = useState(initial);
  const [stepIndex, setStepIndex] = useState(initial ? 1 : 0);
  const [answers, setAnswers] = useState<Answers>({ trackCount: "1" });
  const [contact, setContact] = useState({ name: "", phone: "", email: "", preferredContact: "phone", comment: "", consent: false });
  const [duration, setDuration] = useState(schedule.allowedDurations[0]);
  const [date, setDate] = useState<string | null>(null);
  const [slot, setSlot] = useState<string | null>(null);
  const [errors, setErrors] = useState<Set<string>>(new Set());
  const started = useRef(false);
  const headingRef = useRef<HTMLHeadingElement>(null);

  const service = services.find((s) => s.id === serviceId);
  const mode = service?.mode ?? "calendar";
  const steps: StepKey[] = mode === "calendar" ? ["service", "task", "time", "contacts", "review"] : ["service", "task", "contacts", "review"];
  const stepLabels = mode === "calendar" ? t.steps : t.stepsNoCalendar;
  const step = steps[Math.min(stepIndex, steps.length - 1)];

  // Computed once per render with a stable "now"; real busy intervals come from the server in stage 4.
  const [now] = useState(() => new Date());
  // Only days that still have at least one free slot for the chosen length (min. notice may empty "today").
  const days = useMemo(
    () =>
      bookableDays(schedule, now)
        .filter((d) => getAvailableSlots({ dateISO: d, durationMinutes: duration, settings: schedule, busy: [], now }).length > 0)
        .slice(0, 30),
    [schedule, now, duration],
  );
  const slots = useMemo(
    () => (date ? getAvailableSlots({ dateISO: date, durationMinutes: duration, settings: schedule, busy: [], now }) : []),
    [date, duration, schedule, now],
  );

  const set = (k: string, v: string | number[] | undefined) => {
    if (!started.current) {
      started.current = true;
      track("booking_form_start", { service: serviceId });
    }
    setAnswers((a) => ({ ...a, [k]: v }));
  };

  const validate = (): Set<string> => {
    if (step === "service") return serviceId ? new Set() : new Set(["service"]);
    if (step === "task") {
      const schema = mode === "calendar" ? calendarAnswers : mode === "order" ? orderAnswers : projectAnswers;
      return invalidFields(schema, answers);
    }
    if (step === "time") return slot ? new Set() : new Set(["slot"]);
    if (step === "contacts") return invalidFields(contactSchema, contact);
    return new Set();
  };

  const go = (delta: number) => {
    if (delta > 0) {
      const errs = validate();
      setErrors(errs);
      if (errs.size) return;
    } else setErrors(new Set());
    setStepIndex((i) => Math.max(0, Math.min(steps.length - 1, i + delta)));
    requestAnimationFrame(() => headingRef.current?.focus());
  };

  const fmtDay = (iso: string) => {
    const [y, m, d] = iso.split("-").map(Number);
    const dt = new Date(Date.UTC(y, m - 1, d, 12));
    return {
      wd: new Intl.DateTimeFormat(locale, { weekday: "short", timeZone: "UTC" }).format(dt),
      day: d,
      mon: new Intl.DateTimeFormat(locale, { month: "short", timeZone: "UTC" }).format(dt),
    };
  };
  const fmtTime = (d: Date) => new Intl.DateTimeFormat(locale, { hour: "2-digit", minute: "2-digit", timeZone: tz, hourCycle: "h23" }).format(d);
  const fmtFull = (iso: string) =>
    new Intl.DateTimeFormat(locale, { dateStyle: "full", timeStyle: "short", timeZone: tz, hourCycle: "h23" }).format(new Date(iso));

  const groups = useMemo(() => {
    const m = new Map<string, WizardService[]>();
    services.forEach((s) => m.set(s.group, [...(m.get(s.group) ?? []), s]));
    return Array.from(m.entries());
  }, [services]);

  const err = (k: string) => errors.has(k);

  return (
    <div className="mx-auto max-w-3xl">
      {/* Progress */}
      <ol className="mb-8 flex gap-1.5" aria-label="Progress">
        {stepLabels.map((label, i) => (
          <li key={label} className="flex-1">
            <div className={clsx("h-1 rounded-full transition-colors", i <= stepIndex ? "bg-accent-gradient" : "bg-line")} />
            <span className={clsx("mt-2 hidden text-xs sm:block", i === stepIndex ? "text-fg" : "text-subtle")}>
              {label}
            </span>
          </li>
        ))}
      </ol>
      <p className="mb-2 text-sm text-subtle sm:hidden">
        {stepIndex + 1} / {steps.length} · {stepLabels[stepIndex]}
      </p>

      <div className="card p-5 sm:p-8">
        {step === "service" && (
          <fieldset>
            <legend>
              <h2 ref={headingRef} tabIndex={-1} className="mb-6 text-2xl font-semibold outline-none">
                {t.chooseService}
              </h2>
            </legend>
            <div className="flex flex-col gap-6">
              {groups.map(([group, items]) => (
                <div key={group}>
                  <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-subtle">{group}</p>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {items.map((s) => (
                      <label
                        key={s.id}
                        className={clsx(
                          "flex cursor-pointer items-center gap-3 rounded-xl border px-4 py-3 transition-colors",
                          serviceId === s.id ? "border-violet/60 bg-violet/10" : "border-line hover:border-line-strong",
                        )}
                      >
                        <input
                          type="radio"
                          name="service"
                          value={s.id}
                          checked={serviceId === s.id}
                          onChange={() => {
                            setServiceId(s.id);
                            setSlot(null);
                          }}
                          className="accent-violet"
                        />
                        <span className="text-sm">{s.title}</span>
                      </label>
                    ))}
                  </div>
                </div>
              ))}
            </div>
            {err("service") && <ErrorText>{t.required}</ErrorText>}
          </fieldset>
        )}

        {step === "task" && (
          <div className="flex flex-col gap-5">
            <h2 ref={headingRef} tabIndex={-1} className="text-2xl font-semibold outline-none">
              {t.taskTitle}
              <span className="mt-1 block text-base font-normal text-muted">{service?.title}</span>
            </h2>
            <Field label={t.fields.task} required error={err("task") ? t.required : undefined}>
              <textarea rows={4} value={(answers.task as string) ?? ""} onChange={(e) => set("task", e.target.value)} className={inputCls(err("task"))} />
            </Field>

            {mode === "calendar" && (
              <>
                <Choice label={t.fields.hasBackingTrack} name="hasBackingTrack" value={answers.hasBackingTrack as string} onChange={(v) => set("hasBackingTrack", v)} options={tri(t)} error={err("hasBackingTrack") ? t.required : undefined} />
                {answers.hasBackingTrack && answers.hasBackingTrack !== "yes" && (
                  <Choice label={t.fields.needsArrangement} name="needsArrangement" value={answers.needsArrangement as string} onChange={(v) => set("needsArrangement", v)} options={tri(t)} />
                )}
                <Choice label={t.fields.needsProcessing} name="needsProcessing" value={answers.needsProcessing as string} onChange={(v) => set("needsProcessing", v)} options={tri(t)} error={err("needsProcessing") ? t.required : undefined} />
              </>
            )}

            {mode === "order" && (
              <>
                <Choice label={t.fields.hasVocals} name="hasVocals" value={answers.hasVocals as string} onChange={(v) => set("hasVocals", v)} options={[{ v: "yes", l: t.yes }, { v: "no", l: t.no }]} error={err("hasVocals") ? t.required : undefined} />
                <div className="grid gap-5 sm:grid-cols-2">
                  <Field label={t.fields.trackCount} required error={err("trackCount") ? t.required : undefined}>
                    <input type="number" min={1} max={100} inputMode="numeric" value={(answers.trackCount as string) ?? ""} onChange={(e) => set("trackCount", e.target.value)} className={inputCls(err("trackCount"))} />
                  </Field>
                  <Field label={t.fields.deadline}>
                    <input type="date" value={(answers.deadline as string) ?? ""} onChange={(e) => set("deadline", e.target.value)} className={inputCls(false)} />
                  </Field>
                </div>
                <Field label={t.fields.filesLink} error={err("filesLink") ? t.required : undefined}>
                  <input type="url" inputMode="url" placeholder="https://" value={(answers.filesLink as string) ?? ""} onChange={(e) => set("filesLink", e.target.value)} className={inputCls(err("filesLink"))} />
                </Field>
              </>
            )}

            {mode === "project" && (
              <>
                <div className="grid gap-5 sm:grid-cols-2">
                  <Field label={t.fields.genre}>
                    <input list="genres" value={(answers.genre as string) ?? ""} onChange={(e) => set("genre", e.target.value)} className={inputCls(false)} />
                    <datalist id="genres">
                      {genres.map((g) => (
                        <option key={g} value={g} />
                      ))}
                    </datalist>
                  </Field>
                  <Field label={t.fields.language}>
                    <input value={(answers.language as string) ?? ""} onChange={(e) => set("language", e.target.value)} className={inputCls(false)} />
                  </Field>
                </div>
                <Field label={t.fields.mood}>
                  <input value={(answers.mood as string) ?? ""} onChange={(e) => set("mood", e.target.value)} className={inputCls(false)} />
                </Field>
                <Field label={t.fields.references}>
                  <textarea rows={2} value={(answers.references as string) ?? ""} onChange={(e) => set("references", e.target.value)} className={inputCls(false)} />
                </Field>
                {service?.fullProduction && (
                  <fieldset>
                    <legend className="mb-2 text-sm font-medium">{t.fields.stages}</legend>
                    <div className="grid gap-2 sm:grid-cols-2">
                      {stages.map((st, i) => {
                        const selected = ((answers.stages as number[]) ?? []).includes(i);
                        return (
                          <label key={st} className={clsx("flex cursor-pointer items-center gap-3 rounded-xl border px-3 py-2.5 text-sm", selected ? "border-violet/60 bg-violet/10" : "border-line")}>
                            <input
                              type="checkbox"
                              checked={selected}
                              onChange={() => {
                                const cur = (answers.stages as number[]) ?? [];
                                set("stages", selected ? cur.filter((x) => x !== i) : [...cur, i].sort((a, b) => a - b));
                              }}
                              className="accent-violet"
                            />
                            {st}
                          </label>
                        );
                      })}
                    </div>
                  </fieldset>
                )}
                <div className="grid gap-5 sm:grid-cols-2">
                  <Field label={t.fields.budget}>
                    <input value={(answers.budget as string) ?? ""} onChange={(e) => set("budget", e.target.value)} className={inputCls(false)} />
                  </Field>
                  <Field label={t.fields.deadline}>
                    <input type="date" value={(answers.deadline as string) ?? ""} onChange={(e) => set("deadline", e.target.value)} className={inputCls(false)} />
                  </Field>
                </div>
              </>
            )}

            <Field label={t.fields.wishes}>
              <textarea rows={2} value={(answers.wishes as string) ?? ""} onChange={(e) => set("wishes", e.target.value)} className={inputCls(false)} />
            </Field>
          </div>
        )}

        {step === "time" && (
          <div className="flex flex-col gap-6">
            <h2 ref={headingRef} tabIndex={-1} className="text-2xl font-semibold outline-none">
              {t.chooseDate}
              <span className="mt-1 block text-sm font-normal text-muted">{t.timezone}</span>
            </h2>

            <fieldset>
              <legend className="mb-2 text-sm font-medium">{t.pickDuration}</legend>
              <div className="flex gap-2">
                {schedule.allowedDurations.map((d) => (
                  <button
                    key={d}
                    type="button"
                    aria-pressed={duration === d}
                    onClick={() => {
                      setDuration(d);
                      setSlot(null);
                    }}
                    className={clsx("rounded-full border px-4 py-2 text-sm", duration === d ? "border-violet/60 bg-violet/10" : "border-line text-muted")}
                  >
                    {d / 60} {t.hours}
                  </button>
                ))}
              </div>
            </fieldset>

            {/* Horizontal day strip: works well on phones, scrolls on desktop */}
            <div className="-mx-5 overflow-x-auto px-5 sm:-mx-8 sm:px-8" role="listbox" aria-label={t.chooseDate}>
              <div className="flex gap-2 pb-2">
                {days.map((d) => {
                  const f = fmtDay(d);
                  const active = date === d;
                  return (
                    <button
                      key={d}
                      type="button"
                      role="option"
                      aria-selected={active}
                      onClick={() => {
                        setDate(d);
                        setSlot(null);
                      }}
                      className={clsx(
                        "flex w-16 shrink-0 flex-col items-center rounded-2xl border py-3 transition-colors",
                        active ? "border-transparent bg-accent-gradient text-white" : "border-line hover:border-line-strong",
                      )}
                    >
                      <span className={clsx("text-xs uppercase", active ? "text-white/80" : "text-subtle")}>{f.wd}</span>
                      <span className="font-display text-xl font-semibold">{f.day}</span>
                      <span className={clsx("text-xs", active ? "text-white/80" : "text-subtle")}>{f.mon}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {date && (
              <fieldset>
                <legend className="mb-2 text-sm font-medium">{t.chooseTime}</legend>
                {slots.length ? (
                  <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
                    {slots.map((s) => {
                      const iso = s.start.toISOString();
                      return (
                        <button
                          key={iso}
                          type="button"
                          aria-pressed={slot === iso}
                          onClick={() => setSlot(iso)}
                          className={clsx(
                            "rounded-xl border py-2.5 text-sm tabular-nums transition-colors",
                            slot === iso ? "border-violet/60 bg-violet/15 text-fg" : "border-line text-muted hover:border-line-strong hover:text-fg",
                          )}
                        >
                          {fmtTime(s.start)}
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <p className="text-sm text-muted">{t.noSlots}</p>
                )}
              </fieldset>
            )}
            {err("slot") && <ErrorText>{t.required}</ErrorText>}
          </div>
        )}

        {step === "contacts" && (
          <div className="flex flex-col gap-5">
            <h2 ref={headingRef} tabIndex={-1} className="text-2xl font-semibold outline-none">
              {t.contactsTitle}
            </h2>
            <Field label={t.fields.name} required error={err("name") ? t.required : undefined}>
              <input autoComplete="name" value={contact.name} onChange={(e) => setContact({ ...contact, name: e.target.value })} className={inputCls(err("name"))} />
            </Field>
            <div className="grid gap-5 sm:grid-cols-2">
              <Field label={t.fields.phone} required={contact.preferredContact !== "email"} error={err("phone") ? t.required : undefined}>
                <input type="tel" autoComplete="tel" inputMode="tel" placeholder="+371" value={contact.phone} onChange={(e) => setContact({ ...contact, phone: e.target.value })} className={inputCls(err("phone"))} />
              </Field>
              <Field label={t.fields.email} required error={err("email") ? t.required : undefined}>
                <input type="email" autoComplete="email" inputMode="email" value={contact.email} onChange={(e) => setContact({ ...contact, email: e.target.value })} className={inputCls(err("email"))} />
              </Field>
            </div>
            <Choice
              label={t.fields.preferredContact}
              name="preferredContact"
              value={contact.preferredContact}
              onChange={(v) => setContact({ ...contact, preferredContact: v })}
              options={(["phone", "email", "telegram", "whatsapp"] as const).map((v) => ({ v, l: t.contactMethods[v] }))}
            />
            <Field label={t.fields.comment}>
              <textarea rows={2} value={contact.comment} onChange={(e) => setContact({ ...contact, comment: e.target.value })} className={inputCls(false)} />
            </Field>
            {/* Honeypot: hidden from people, tempting for bots */}
            <div aria-hidden className="absolute -left-[9999px] h-px w-px overflow-hidden">
              <label>
                Website
                <input tabIndex={-1} autoComplete="off" name="website" />
              </label>
            </div>
            <label className={clsx("flex cursor-pointer items-start gap-3 rounded-xl border p-4 text-sm", err("consent") ? "border-danger/60" : "border-line")}>
              <input type="checkbox" checked={contact.consent} onChange={(e) => setContact({ ...contact, consent: e.target.checked })} className="mt-0.5 accent-violet" />
              <span className="text-muted">
                {t.fields.consent}{" "}
                <Link href={privacyHref} className="text-blue-soft underline-offset-2 hover:underline" target="_blank">
                  ↗
                </Link>
              </span>
            </label>
          </div>
        )}

        {step === "review" && (
          <div className="flex flex-col gap-6">
            <h2 ref={headingRef} tabIndex={-1} className="text-2xl font-semibold outline-none">
              {t.reviewTitle}
            </h2>
            <dl className="divide-y divide-line rounded-xl border border-line">
              <Row k={t.steps[0]} v={service?.title} />
              {slot && <Row k={t.steps[2]} v={`${fmtFull(slot)} · ${duration / 60} ${t.hours}`} />}
              <Row k={t.fields.task} v={answers.task as string} />
              <Row k={t.fields.name} v={contact.name} />
              <Row k={t.fields.email} v={contact.email} />
              {contact.phone && <Row k={t.fields.phone} v={contact.phone} />}
              <Row k={t.fields.preferredContact} v={t.contactMethods[contact.preferredContact as keyof typeof t.contactMethods]} />
            </dl>
            <div role="status" className="flex gap-3 rounded-xl border border-warning/30 bg-warning/5 p-4 text-sm text-warning">
              <Info className="size-5 shrink-0" aria-hidden />
              {t.pendingBackend}
            </div>
          </div>
        )}

        <div className="mt-8 flex items-center justify-between gap-3 border-t border-line pt-6">
          {stepIndex > 0 ? (
            <Button variant="ghost" onClick={() => go(-1)}>
              <ArrowLeft className="size-4" aria-hidden />
              {t.back}
            </Button>
          ) : (
            <span />
          )}
          {step === "review" ? (
            <Button disabled title={t.pendingBackend}>
              <Check className="size-4" aria-hidden />
              {t.submit}
            </Button>
          ) : (
            <Button onClick={() => go(1)}>
              {t.next}
              <ArrowRight className="size-4" aria-hidden />
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}

/* ───────────── small form primitives ───────────── */

const inputCls = (invalid: boolean) =>
  clsx(
    "w-full rounded-xl border bg-surface px-4 py-3 text-base text-fg placeholder:text-subtle transition-colors focus:border-violet/70 focus:outline-none",
    invalid ? "border-danger/70" : "border-line",
  );

function tri(t: Dictionary["booking"]) {
  return [
    { v: "yes", l: t.yes },
    { v: "no", l: t.no },
    { v: "notSure", l: t.notSure },
  ];
}

function Field({ label, required, error, children }: { label: string; required?: boolean; error?: string; children: React.ReactNode }) {
  return (
    <label className="flex flex-col gap-2">
      <span className="text-sm font-medium">
        {label}
        {required && <span className="text-violet-soft"> *</span>}
      </span>
      {children}
      {error && <ErrorText>{error}</ErrorText>}
    </label>
  );
}

function Choice({
  label,
  name,
  value,
  onChange,
  options,
  error,
}: {
  label: string;
  name: string;
  value?: string;
  onChange: (v: string) => void;
  options: { v: string; l: string }[];
  error?: string;
}) {
  return (
    <fieldset>
      <legend className="mb-2 text-sm font-medium">{label}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((o) => (
          <label
            key={o.v}
            className={clsx(
              "cursor-pointer rounded-full border px-4 py-2 text-sm transition-colors has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-blue-soft",
              value === o.v ? "border-violet/60 bg-violet/10 text-fg" : error ? "border-danger/60 text-muted" : "border-line text-muted hover:text-fg",
            )}
          >
            <input type="radio" name={name} value={o.v} checked={value === o.v} onChange={() => onChange(o.v)} className="sr-only" />
            {o.l}
          </label>
        ))}
      </div>
      {error && <ErrorText>{error}</ErrorText>}
    </fieldset>
  );
}

function ErrorText({ children }: { children: React.ReactNode }) {
  return (
    <p role="alert" className="mt-2 text-sm text-danger">
      {children}
    </p>
  );
}

function Row({ k, v }: { k: string; v?: string }) {
  return (
    <div className="grid gap-1 px-4 py-3 sm:grid-cols-[180px_1fr] sm:gap-4">
      <dt className="text-sm text-subtle">{k}</dt>
      <dd className="text-sm break-words whitespace-pre-line">{v || "—"}</dd>
    </div>
  );
}
