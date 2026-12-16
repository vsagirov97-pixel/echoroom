import type { Metadata } from "next";
import { LoginForm } from "@/components/admin/LoginForm";
import { Logo } from "@/components/site/Logo";

export const metadata: Metadata = { title: "Вход" };

export default function LoginPage() {
  return (
    <main className="flex min-h-dvh items-center justify-center px-5">
      <div className="w-full max-w-sm">
        <Logo name="EchoRoom" className="font-display text-4xl leading-none" />
        <h1 className="mt-8 text-4xl">Вход в админку</h1>
        <LoginForm />
      </div>
    </main>
  );
}
