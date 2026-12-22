import type { Metadata } from "next";
import Link from "next/link";
import { LoginForm } from "@/components/admin/LoginForm";
import { getSettings } from "@/lib/server/content";
import { Logo } from "@/components/site/Logo";

export const metadata: Metadata = { title: "Вход" };

export default async function LoginPage() {
  return (
    <main className="flex min-h-dvh items-center justify-center px-5">
      <div className="w-full max-w-sm">
        <Logo name={(await getSettings()).siteName} className="font-display text-4xl leading-none" />
        <h1 className="mt-8 text-4xl">Вход в админку</h1>
        <LoginForm />
        <p className="mt-6 text-center text-sm"><Link href="/admin/reset" className="text-muted underline underline-offset-2 hover:text-fg">Забыли пароль?</Link></p>
      </div>
    </main>
  );
}
