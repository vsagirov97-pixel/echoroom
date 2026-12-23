/** Why a request's status could not be changed, for the owner (admin panel and Telegram). */
export const statusErrors = {
  not_found: "Заявка не найдена.",
  bad_transition: "Такой переход статуса недоступен.",
  slot_taken: "Это время уже занято другой бронью (с учётом перерыва между сессиями). Выберите другое время.",
  blocked: "Это время заблокировано в расписании или занято в Google Календаре. Выберите другое время или снимите блокировку.",
  past_time: "Это время уже прошло. Выберите время в будущем.",
  same_time: "Время не изменилось — укажите новую дату или время.",
  invalid_time: "Некорректные дата или время.",
} as const;
