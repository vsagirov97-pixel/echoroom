"use client";

import Image from "next/image";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import clsx from "clsx";
import { ArrowLeft, ArrowRight, Check, ChevronDown, CircleCheck, Info, Loader2 } from "lucide-react";
import { Button, ButtonLink } from "@/components/ui";
import type { BookingMode } from "@/content/types";
import type { Dictionary } from "@/i18n/dictionaries";
import { localizedPath, type Locale } from "@/i18n/config";
import { calendarAnswers, contactSchema, invalidFields, orderAnswers, projectAnswers } from "@/domain/booking-schema";
import { track } from "@/lib/analytics";
import { Turnstile, turnstileOn } from "@/components/site/Turnstile";

export type WizardService = { id: string; title: string; group: string; mode: BookingMode; price: string; fullProduction?: boolean };

type Props = {
  locale: Locale;
  t: Dictionary["booking"];
  services: WizardService[];
  stages: string[];
  genres: string[];
  privacyHref: string;
  /** What happens after sending, and the honest note about prices: shown in the summary. */
  nextText: string;
  priceNote: string;
};

const summaryWords = {
  ru: { title: "Ваша заявка", empty: "Выберите услугу — здесь появятся цена и время.", next: "Что дальше" },
  lv: { title: "Jūsu pieteikums", empty: "Izvēlieties pakalpojumu — šeit parādīsies cena un laiks.", next: "Kas notiks tālāk" },
  en: { title: "Your request", empty: "Choose a service — its price and time will appear here.", next: "What happens next" },
} as const;

type StepKey = "service" | "task" | "time" | "contacts" | "review";
type Answers = Record<string, string | number[] | undefined>;

const tz = "Europe/Riga";

type Availability = { timezone: string; allowedDurations: number[]; days: string[]; slots: string[]; forDate: string | null; forDuration: number };
type SubmitState = { kind: "idle" } | { kind: "sending" } | { kind: "done"; ref: string } | { kind: "error"; message: string };

export function BookingWizard({ locale, t, services, stages, genres, privacyHref, nextText, priceNote }: Props) {
  const params = useSearchParams();
  const initial = services.find((s) => s.id === params.get("service"))?.id ?? "";
  const [serviceId, setServiceId] = useState(initial);
  const [openGroup, setOpenGroup] = useState<string | null>(null);
  const [stepIndex, setStepIndex] = useState(initial ? 1 : 0);
  const [answers, setAnswers] = useState<Answers>({ trackCount: "1" });
  const [contact, setContact] = useState({ name: "", phone: "", email: "", preferredContact: "phone", comment: "", consent: false });
  const [duration, setDuration] = useState(60);
  const [website, setWebsite] = useState(""); // honeypot
  const [startedAt] = useState(() => Date.now());
  const [turnstileToken, setTurnstileToken] = useState("");
  const [turnstileRun, setTurnstileRun] = useState(0); // a token works once: every attempt needs a new widget
  const [submit, setSubmit] = useState<SubmitState>({ kind: "idle" });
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

  // Free days/times come from the server, which knows about other bookings and blocked time.
  const [avail, setAvail] = useState<Availability | null>(null);
  const [availState, setAvailState] = useState<"idle" | "loading" | "error">("idle");
  const loadAvailability = useCallback(
    async (d: string | null, minutes: number) => {
      setAvailState("loading");
      try {
        const q = new URLSearchParams({ duration: String(minutes), ...(d ? { date: d } : {}) });
        const res = await fetch(`/api/availability?${q}`, { cache: "no-store" });
        if (!res.ok) throw new Error(String(res.status));
        // Remember what this answer is for: a slower earlier response must never show another day's times.
        setAvail({ ...(await res.json()), forDate: d, forDuration: minutes });
        setAvailState("idle");
      } catch {
        setAvailState("error");
      }
    },
    [],
  );
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- fetch on entering the time step / changing date or length
    if (step === "time") void loadAvailability(date, duration);
  }, [step, date, duration, loadAvailability]);
  // Days for the CURRENT session length only: a list for another length must never be clickable.
  const daysReady = !!avail && avail.forDuration === duration;
  const days = daysReady ? avail!.days : [];
  const slotsReady = !!avail && avail.forDate === date && avail.forDuration === duration;
  // Times the server has just refused: a cached list may still offer them for a few seconds.
  const [refused, setRefused] = useState<string[]>([]);
  const slots = useMemo(
    () => (date && slotsReady ? avail!.slots.filter((iso) => !refused.includes(`${duration} ${iso}`)).map((iso) => ({ start: new Date(iso) })) : []),
    [avail, date, slotsReady, refused, duration],
  );
  const durations = avail?.allowedDurations ?? [60, 120, 180];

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

  const send = async () => {
    setSubmit({ kind: "sending" });
    const failed = (message: string) => {
      setTurnstileToken("");
      setTurnstileRun((n) => n + 1);
      setSubmit({ kind: "error", message });
    };
    const schema = mode === "calendar" ? calendarAnswers : mode === "order" ? orderAnswers : projectAnswers;
    const parsedAnswers = schema.safeParse(answers);
    const body = {
      serviceId,
      locale,
      answers: parsedAnswers.success ? parsedAnswers.data : answers,
      slot: mode === "calendar" && slot ? { start: slot, durationMinutes: duration } : undefined,
      contact,
      website,
      startedAt,
      turnstileToken: turnstileToken || undefined,
    };
    try {
      const res = await fetch("/api/bookings", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; ref?: string; error?: string };
      if (res.ok && data.ref) {
        setSubmit({ kind: "done", ref: data.ref });
        track("booking_submit_success", { service: serviceId });
        requestAnimationFrame(() => headingRef.current?.focus());
        return;
      }
      if (data.error === "slot_taken" || data.error === "slot_unavailable") {
        // Send the visitor back to pick another time, with fresh availability.
        if (slot) setRefused((r) => [...r, `${duration} ${slot}`]);
        setSlot(null);
        setStepIndex(steps.indexOf("time"));
        void loadAvailability(date, duration);
        failed(t.errorSlotTaken);
        return;
      }
      failed(data.error === "rate_limited" ? t.errorRateLimited : t.errorGeneric);
    } catch {
      failed(t.errorGeneric);
    }
  };

  const fmtDay = (iso: string) => {
    const [y, m, d] = iso.split("-").map(Number);
    const dt = new Date(Date.UTC(y, m - 1, d, 12));
    return {
      full: new Intl.DateTimeFormat(locale, { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }).format(dt),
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
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: tz }).format(startedAt);

  if (submit.kind === "done") {
    return (
      <div className="card p-6 text-center sm:p-12" role="status">
        <CircleCheck className="mx-auto size-12 text-success" aria-hidden />
        <h2 ref={headingRef} tabIndex={-1} className="mt-6 text-4xl outline-none md:text-5xl">
          {t.successTitle}
        </h2>
        <p className="mx-auto mt-4 max-w-xl text-muted">{t.successText.replace("{ref}", submit.ref)}</p>
        <p className="mt-6 font-display text-3xl tabular-nums" data-testid="booking-ref">{submit.ref}</p>
        <div className="mt-10 flex flex-col justify-center gap-3 sm:flex-row">
          <ButtonLink href={localizedPath(locale, "home")} variant="secondary">{t.toHome}</ButtonLink>
          <Button
            variant="ghost"
            onClick={() => {
              setSubmit({ kind: "idle" });
              setStepIndex(0);
              setServiceId("");
              setSlot(null);
              setDate(null);
              setAnswers({ trackCount: "1" });
              // Contacts stay filled in; consent is given for each request separately.
              setContact((c) => ({ ...c, comment: "", consent: false }));
              setTurnstileToken("");
              setTurnstileRun((n) => n + 1);
            }}
          >
            {t.newRequest}
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div>
      {/* Progress */}
      <ol className="mb-8 flex gap-1.5" aria-label={t.progress}>
        {stepLabels.map((label, i) => (
          <li key={label} className="flex-1">
            <div className={clsx("h-1 rounded-full transition-colors", i <= stepIndex ? "bg-accent" : "bg-line")} />
            <span className={clsx("mt-2 hidden text-sm sm:block", i === stepIndex ? "text-fg" : "text-subtle")}>
              {label}
            </span>
          </li>
        ))}
      </ol>
      <p className="mb-2 text-sm text-subtle sm:hidden">
        {stepIndex + 1} / {steps.length}. {stepLabels[stepIndex]}
      </p>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-[minmax(0,1fr)_23rem]">
      <div className="card p-5 sm:p-8">
        {step === "service" && (
          <fieldset>
            <legend>
              <h2 ref={headingRef} tabIndex={-1} className="mb-6 text-2xl font-semibold outline-none">
                {t.chooseService}
              </h2>
            </legend>
            <div className="grid gap-2 sm:grid-cols-2 sm:gap-y-4">
              {groups.map(([group, items], gi) => {
                // Sections with several services are folded; a single service is shown as is.
                const folds = items.length > 1;
                const open = !folds || openGroup === group;
                const chosen = items.find((s) => s.id === serviceId);
                // Single services stand in pairs; a last one without a pair takes the whole row.
                const single = groups.slice(0, gi).filter(([, x]) => x.length === 1).length;
                const wide = folds || (gi === groups.length - 1 && single % 2 === 0);
                return (
                <div key={group} className={clsx(wide && "sm:col-span-2")}>
                  {!folds && <p className="mb-2 hidden text-sm font-semibold text-muted sm:block">{group}</p>}
                  {folds && (
                    <button
                      type="button"
                      aria-expanded={open}
                      aria-controls={`service-group-${gi}`}
                      onClick={() => setOpenGroup(open ? null : group)}
                      className={clsx("flex min-h-12 w-full items-center justify-between gap-3 rounded-xl border px-4 py-3 text-left", chosen && !open ? "border-accent/60 bg-accent/10" : "border-line")}
                    >
                      <span>
                        <span className="block text-base font-semibold">{group}</span>
                        {chosen && !open && <span className="mt-0.5 block text-sm text-muted">{chosen.title}</span>}
                      </span>
                      <ChevronDown className={clsx("size-5 shrink-0 text-accent-ink transition-transform", open && "rotate-180")} aria-hidden />
                    </button>
                  )}
                  <div id={`service-group-${gi}`} className={clsx("gap-2", folds && "sm:grid-cols-2", open ? "grid" : "hidden", folds && "mt-2 mb-3")}>
                    {items.map((s) => (
                      <label
                        key={s.id}
                        className={clsx(
                          "flex cursor-pointer items-center gap-3 rounded-xl border px-4 py-3 transition-colors",
                          serviceId === s.id ? "border-accent/60 bg-accent/10" : "border-line hover:border-line-strong",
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
                          className="accent-accent"
                        />
                        <span className="flex-1 text-base">{s.title}</span>
                        {s.price.includes("€") && <span className="text-right text-sm text-muted">{s.price}</span>}
                      </label>
                    ))}
                  </div>
                </div>
                );
              })}
            </div>
            {err("service") && <ErrorText>{t.required}</ErrorText>}
          </fieldset>
        )}

        {step === "task" && (
          <div className="flex flex-col gap-5">
            <h2 ref={headingRef} tabIndex={-1} className="text-2xl font-semibold outline-none">
              {t.taskTitle}
              <span className="mt-2 block font-sans text-base leading-snug font-normal tracking-normal text-muted">{service?.title}</span>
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
                    <input type="date" min={today} value={(answers.deadline as string) ?? ""} onChange={(e) => set("deadline", e.target.value)} className={inputCls(false)} />
                  </Field>
                </div>
                <Field label={t.fields.filesLink} error={err("filesLink") ? t.errLink : undefined}>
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
                          <label key={st} className={clsx("flex cursor-pointer items-center gap-3 rounded-xl border px-3 py-2.5 text-sm", selected ? "border-accent/60 bg-accent/10" : "border-line")}>
                            <input
                              type="checkbox"
                              checked={selected}
                              onChange={() => {
                                const cur = (answers.stages as number[]) ?? [];
                                set("stages", selected ? cur.filter((x) => x !== i) : [...cur, i].sort((a, b) => a - b));
                              }}
                              className="accent-accent"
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
                    <input type="date" min={today} value={(answers.deadline as string) ?? ""} onChange={(e) => set("deadline", e.target.value)} className={inputCls(false)} />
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
              <span className="mt-2 block font-sans text-sm leading-snug font-normal tracking-normal text-muted">{t.timezone}</span>
            </h2>

            <fieldset>
              <legend className="mb-2 text-sm font-medium">{t.pickDuration}</legend>
              <div className="flex gap-2">
                {durations.map((d) => (
                  <button
                    key={d}
                    type="button"
                    aria-pressed={duration === d}
                    onClick={() => {
                      setDuration(d);
                      setSlot(null);
                    }}
                    className={clsx("rounded-full border px-4 py-2 text-sm", duration === d ? "border-accent/60 bg-accent/10" : "border-line text-muted")}
                  >
                    {d / 60} {t.hours}
                  </button>
                ))}
              </div>
            </fieldset>

            {submit.kind === "error" && (
              <p role="alert" className="rounded-xl border border-danger/30 p-4 text-sm text-danger">{submit.message}</p>
            )}
            {availState === "error" && (
              <div role="alert" className="flex flex-wrap items-center gap-3 rounded-xl border border-danger/30 p-4 text-sm text-danger">
                {t.loadError}
                <Button size="sm" variant="secondary" onClick={() => void loadAvailability(date, duration)}>{t.retry}</Button>
              </div>
            )}
            {availState === "loading" && !daysReady && (
              <p className="flex items-center gap-2 text-sm text-muted" role="status">
                <Loader2 className="size-4 animate-spin" aria-hidden />
                {t.loadingSlots}
              </p>
            )}
            {/* Horizontal day strip: works well on phones, scrolls on desktop */}
            {daysReady && availState !== "error" && days.length === 0 && <p className="text-sm text-muted" role="status">{t.noDays}</p>}
            <div className="-mx-5 overflow-x-auto px-5 sm:-mx-8 sm:px-8" role="group" aria-label={t.chooseDate}>
              <div className="flex gap-2 pb-2">
                {days.map((d) => {
                  const f = fmtDay(d);
                  const active = date === d;
                  return (
                    <button
                      key={d}
                      type="button"
                      aria-pressed={active}
                      aria-label={f.full}
                      onClick={() => {
                        setDate(d);
                        setErrors(new Set());
                        setSlot(null);
                      }}
                      className={clsx(
                        "flex w-16 shrink-0 flex-col items-center rounded-2xl border py-3 transition-colors",
                        active ? "border-transparent bg-accent text-white" : "border-line hover:border-line-strong",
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
                {!slotsReady ? (
                  <p className="flex items-center gap-2 text-sm text-muted" role="status">
                    <Loader2 className="size-4 animate-spin" aria-hidden />
                    {t.loadingSlots}
                  </p>
                ) : slots.length ? (
                  <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
                    {slots.map((s) => {
                      const iso = s.start.toISOString();
                      return (
                        <button
                          key={iso}
                          type="button"
                          aria-pressed={slot === iso}
                          onClick={() => {
                            setSlot(iso);
                            setErrors(new Set());
                            setSubmit({ kind: "idle" }); // the "just taken" notice has done its job
                          }}
                          className={clsx(
                            "rounded-xl border py-2.5 text-sm tabular-nums transition-colors",
                            slot === iso ? "border-accent/60 bg-accent/15 text-fg" : "border-line text-muted hover:border-line-strong hover:text-fg",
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
            {err("slot") && <ErrorText>{t.chooseSlot}</ErrorText>}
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
              <Field label={t.fields.phone} required={contact.preferredContact !== "email"} error={err("phone") ? (contact.phone ? t.errPhone : t.required) : undefined}>
                <input type="tel" autoComplete="tel" inputMode="tel" placeholder="+371" value={contact.phone} onChange={(e) => setContact({ ...contact, phone: e.target.value })} className={inputCls(err("phone"))} />
              </Field>
              <Field label={t.fields.email} required error={err("email") ? (contact.email ? t.errEmail : t.required) : undefined}>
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
                <input tabIndex={-1} autoComplete="off" name="website" value={website} onChange={(e) => setWebsite(e.target.value)} />
              </label>
            </div>
            <label className={clsx("flex cursor-pointer items-start gap-3 rounded-xl border p-4 text-sm", err("consent") ? "border-danger/60" : "border-line")}>
              <input type="checkbox" checked={contact.consent} onChange={(e) => setContact({ ...contact, consent: e.target.checked })} className="mt-0.5 accent-accent" />
              <span className="text-muted">
                {t.fields.consent}{" "}
                <Link href={privacyHref} className="text-accent-ink underline underline-offset-2" target="_blank">
                  ↗
                </Link>
              </span>
            </label>
            {err("consent") && <ErrorText>{t.required}</ErrorText>}
          </div>
        )}

        {step === "review" && (
          <div className="flex flex-col gap-6">
            <h2 ref={headingRef} tabIndex={-1} className="text-2xl font-semibold outline-none">
              {t.reviewTitle}
            </h2>
            <dl className="divide-y divide-line rounded-xl border border-line">
              <Row k={t.steps[0]} v={service?.title} />
              {slot && <Row k={t.steps[2]} v={`${fmtFull(slot)}, ${duration / 60} ${t.hours}`} />}
              <Row k={t.fields.task} v={answers.task as string} />
              <Row k={t.fields.name} v={contact.name} />
              <Row k={t.fields.email} v={contact.email} />
              {contact.phone && <Row k={t.fields.phone} v={contact.phone} />}
              <Row k={t.fields.preferredContact} v={t.contactMethods[contact.preferredContact as keyof typeof t.contactMethods]} />
            </dl>
            <Turnstile key={turnstileRun} onToken={setTurnstileToken} locale={locale} />
            {submit.kind === "error" && (
              <div role="alert" className="flex gap-3 rounded-xl border border-danger/30 p-4 text-sm text-danger">
                <Info className="size-5 shrink-0" aria-hidden />
                {submit.message}
              </div>
            )}
          </div>
        )}

        <div className="mt-8 flex flex-wrap items-center justify-between gap-x-2 gap-y-3 border-t border-line pt-6">
          {stepIndex > 0 ? (
            <Button variant="ghost" className="-ml-5" onClick={() => go(-1)}>
              <ArrowLeft className="size-4" aria-hidden />
              {t.back}
            </Button>
          ) : (
            <span />
          )}
          {step === "review" ? (
            <Button className="ml-auto" onClick={() => void send()} disabled={submit.kind === "sending" || (turnstileOn && !turnstileToken)} aria-busy={submit.kind === "sending"}>
              {submit.kind === "sending" ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Check className="size-4" aria-hidden />}
              {submit.kind === "sending" ? t.submitting : t.submit}
            </Button>
          ) : (
            <Button onClick={() => go(1)}>
              {t.next}
              <ArrowRight className="size-4" aria-hidden />
            </Button>
          )}
        </div>
      </div>
      <aside className="inverse flex flex-col rounded-lg p-6 sm:p-8" aria-live="polite">
        <h2 className="text-2xl">{summaryWords[locale].title}</h2>
        {service ? (
          <div className="mt-6 border-t border-line pt-5">
            <p className="text-lg leading-snug font-semibold">{service.title}</p>
            <p className="mt-2 font-display text-3xl text-accent-soft">{service.price}</p>
            {slot && <p className="mt-4 text-base text-muted">{fmtFull(slot)}, {duration / 60} {t.hours}</p>}
            <p className="mt-4 text-base text-pretty text-muted">{priceNote}</p>
          </div>
        ) : (
          <p className="mt-4 text-base text-pretty text-muted">{summaryWords[locale].empty}</p>
        )}
        <div className="relative mt-7 hidden min-h-40 flex-1 overflow-hidden rounded-sm lg:block">
          <Image src="/images/scenes/hero.jpg" alt="" fill sizes="20rem" className="object-cover object-[79%_50%]" />
        </div>
        <div className="pt-7">
          <h3 className="font-sans text-base font-semibold">{summaryWords[locale].next}</h3>
          <p className="mt-2 text-base text-pretty text-muted">{nextText}</p>
        </div>
      </aside>
      </div>
    </div>
  );
}

/* ───────────── small form primitives ───────────── */

const inputCls = (invalid: boolean) =>
  clsx(
    "w-full rounded-xl border bg-surface px-4 py-3 text-base text-fg placeholder:text-subtle transition-colors focus:border-accent/70 focus:outline-none",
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
        {required && <span className="text-accent-ink"> *</span>}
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
              "cursor-pointer rounded-full border px-4 py-2 text-sm transition-colors has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-accent-ink",
              value === o.v ? "border-accent/60 bg-accent/10 text-fg" : error ? "border-danger/60 text-muted" : "border-line text-muted hover:text-fg",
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
