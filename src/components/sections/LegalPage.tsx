import { TriangleAlert } from "lucide-react";
import { ButtonLink, Container, PageHeader, Section } from "@/components/ui";
import type { Dictionary } from "@/i18n/dictionaries";

export function LegalPage({ title, sections, dict, cta }: { title: string; sections: { h: string; p: string[] }[]; dict: Dictionary; cta?: { href: string; label: string } }) {
  return (
    <>
      <PageHeader title={title} />
      <Section>
        <Container>
          <div className="max-w-3xl">
          <p role="note" className="mb-10 flex gap-3 rounded-2xl border border-warning/30 bg-warning/5 p-4 text-sm text-warning">
            <TriangleAlert className="size-5 shrink-0" aria-hidden />
            {dict.legal.draftNotice}
          </p>
          {sections.map((s) => (
            <section key={s.h} className="mb-10">
              <h2 className="mb-3 text-xl font-semibold">{s.h}</h2>
              {s.p.map((p) => (
                <p key={p} className="mb-3 text-muted">{p}</p>
              ))}
            </section>
          ))}
          {cta && (
            <ButtonLink href={cta.href} variant="secondary">
              {cta.label}
            </ButtonLink>
          )}
          </div>
        </Container>
      </Section>
    </>
  );
}
