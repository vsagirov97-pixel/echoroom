import { siteSettings } from "@/content/site";
import { getSettings } from "@/lib/server/content";
import { localizedPath, type Locale } from "@/i18n/config";

function JsonLd({ data }: { data: object }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }} />;
}

/** Schema.org RecordingStudio (a LocalBusiness subtype). Only filled-in settings are emitted — nothing is invented. */
export async function LocalBusinessJsonLd({ locale }: { locale: Locale }) {
  const s = await getSettings();
  const url = new URL(localizedPath(locale, "home"), s.siteUrl).toString();
  const data: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "RecordingStudio",
    name: s.siteName,
    url,
    areaServed: { "@type": "City", name: "Riga" },
  };
  if (s.phone) data.telephone = s.phone;
  if (s.email) data.email = s.email;
  if (s.address) data.address = { "@type": "PostalAddress", streetAddress: s.address[locale], addressLocality: "Rīga", addressCountry: "LV" };
  if (s.geo) data.geo = { "@type": "GeoCoordinates", latitude: s.geo.lat, longitude: s.geo.lng };
  const sameAs = [s.instagram && `https://instagram.com/${s.instagram}`].filter(Boolean);
  if (sameAs.length) data.sameAs = sameAs;
  return <JsonLd data={data} />;
}

export function BreadcrumbJsonLd({ items }: { items: { name: string; path: string }[] }) {
  return (
    <JsonLd
      data={{
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement: items.map((it, i) => ({
          "@type": "ListItem",
          position: i + 1,
          name: it.name,
          item: new URL(it.path, siteSettings.siteUrl).toString(),
        })),
      }}
    />
  );
}
