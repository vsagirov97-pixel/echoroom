import Link from "next/link";

export default function AdminNotFound() {
  return (
    <div className="py-20 text-center">
      <h1 className="text-4xl">Ничего не найдено</h1>
      <p className="mt-3 text-muted">Запись удалена или адрес введён с ошибкой.</p>
      <Link href="/admin" className="mt-6 inline-block font-semibold underline underline-offset-2">К обзору</Link>
    </div>
  );
}
