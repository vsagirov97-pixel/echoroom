import { ButtonLink, Container } from "@/components/ui";
import { getDictionary, getLocale } from "@/i18n/dictionaries";
import { localizedPath } from "@/i18n/config";

export default async function NotFound() {
  const locale = await getLocale();
  const dict = await getDictionary(locale);
  return (
    <Container className="flex min-h-[70vh] flex-col items-center justify-center pt-24 text-center">
      <p className="font-display text-7xl font-semibold text-gradient">404</p>
      <h1 className="mt-6 text-3xl font-semibold">{dict.notFound.title}</h1>
      <p className="mt-3 text-muted">{dict.notFound.text}</p>
      <ButtonLink href={localizedPath(locale, "home")} className="mt-8">{dict.notFound.home}</ButtonLink>
    </Container>
  );
}
