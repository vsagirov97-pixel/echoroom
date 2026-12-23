/** Decisions under a new request and on its card (handled in telegram-owner.ts). */
export const ownerButtons = (id: string) => [
  { text: "✅ Подтвердить", callback_data: `o:ok:${id}`, style: "success" as const },
  { text: "Отклонить", callback_data: `o:no:${id}`, style: "danger" as const },
];
