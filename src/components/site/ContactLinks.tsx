import clsx from "clsx";
import { Camera, Mail, MessageCircle, Phone, Send } from "lucide-react";
import type { SiteSettings } from "@/content/site";
import { getSettings } from "@/lib/server/content";

type Item = { key: string; href: string; label: string; value: string; icon: React.ReactNode; external?: boolean; event: string };

export function contactItems(s: SiteSettings): Item[] {
  const items: Item[] = [];
  if (s.phone) items.push({ key: "phone", href: `tel:${s.phone.replace(/\s/g, "")}`, label: s.phone, value: s.phone, icon: <Phone className="size-4" />, event: "contact_phone" });
  if (s.email) items.push({ key: "email", href: `mailto:${s.email}`, label: s.email, value: s.email, icon: <Mail className="size-4" />, event: "contact_email" });
  if (s.telegram) items.push({ key: "telegram", href: `https://t.me/${s.telegram}`, label: "Telegram", value: `@${s.telegram}`, icon: <Send className="size-4" />, external: true, event: "messenger_telegram" });
  if (s.whatsapp) items.push({ key: "whatsapp", href: `https://wa.me/${s.whatsapp}`, label: "WhatsApp", value: s.whatsapp.startsWith("+") ? s.whatsapp : `+${s.whatsapp}`, icon: <MessageCircle className="size-4" />, external: true, event: "messenger_whatsapp" });
  if (s.instagram) items.push({ key: "instagram", href: `https://instagram.com/${s.instagram}`, label: "Instagram", value: `@${s.instagram}`, icon: <Camera className="size-4" />, external: true, event: "social_instagram" });
  return items;
}

/** Renders only the contact channels the owner has filled in. Renders nothing when none are set. */
export async function ContactLinks({ className, compact }: { className?: string; compact?: boolean }) {
  const items = contactItems(await getSettings());
  if (!items.length) return null;
  return (
    <ul className={clsx("flex flex-wrap gap-2", className)}>
      {items.map((i) => (
        <li key={i.key}>
          <a
            href={i.href}
            data-analytics={i.event}
            {...(i.external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
            className={clsx(
              "inline-flex items-center gap-2 rounded-full border border-line text-sm text-muted transition-colors hover:border-line-strong hover:text-fg",
              compact ? "px-3 py-1.5" : "px-4 py-2.5",
            )}
          >
            {i.icon}
            {i.label}
          </a>
        </li>
      ))}
    </ul>
  );
}
