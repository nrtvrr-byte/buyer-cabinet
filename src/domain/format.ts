const NBSP = '\u00a0';

/** 13178600 → «131 786 ₽». Копейки показываем, только если они есть. */
export function formatMoney(kopecks: number): string {
  const hasKopecks = kopecks % 100 !== 0;
  const value = new Intl.NumberFormat('ru-RU', {
    minimumFractionDigits: hasKopecks ? 2 : 0,
    maximumFractionDigits: 2,
  }).format(kopecks / 100);
  return `${value.replace(/\s/g, NBSP)}${NBSP}₽`;
}

/** plural(2, 'позиция', 'позиции', 'позиций') → «позиции» */
export function plural(count: number, one: string, few: string, many: string): string {
  const mod100 = count % 100;
  const mod10 = count % 10;
  if (mod100 >= 11 && mod100 <= 14) return many;
  if (mod10 === 1) return one;
  if (mod10 >= 2 && mod10 <= 4) return few;
  return many;
}

export function positions(count: number): string {
  return `${count}${NBSP}${plural(count, 'позиция', 'позиции', 'позиций')}`;
}

/** Не даём переносу оторвать число от единицы: «3000 мм», «2 м». */
export function keepUnits(name: string): string {
  return name.replace(/(\d) (мм|м)(?=$|[\s,])/g, `$1${NBSP}$2`);
}
