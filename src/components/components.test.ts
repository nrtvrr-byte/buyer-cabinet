import { existsSync } from 'node:fs';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { INVOICES } from '../domain/invoices';
import { formatMoney } from '../domain/format';
import { isPriced, orderItems } from '../domain/order';
import type { OrderState } from '../domain/workflow';
import { DEMO_STATES, reduce, visibleItems } from '../domain/workflow';
import { InvoiceCard } from './InvoiceCard';
import { ItemsTable } from './ItemsTable';
import { StatusPanel } from './StatusPanel';

const demo = (id: string): OrderState => DEMO_STATES.find((d) => d.id === id)!.state;
const dispatch = () => {};
const table = (state: OrderState) =>
  renderToStaticMarkup(createElement(ItemsTable, { state, items: visibleItems(state, orderItems), dispatch }));
const panel = (state: OrderState) =>
  renderToStaticMarkup(createElement(StatusPanel, { state, items: visibleItems(state, orderItems), dispatch, titleRef: { current: null } }));
const card = (state: OrderState) =>
  renderToStaticMarkup(createElement(InvoiceCard, { state, items: visibleItems(state, orderItems) }));

describe('что видит покупатель', () => {
  it('в каждой строке цена и сумма стоят в своих колонках', () => {
    const html = table(demo('matching'));
    for (const item of orderItems.filter(isPriced)) {
      expect(html).toContain(`data-label="Цена">${formatMoney(item.unitPriceKopecks)}</td>`);
      expect(html).toContain(`data-label="Сумма">${formatMoney(item.lineTotalKopecks)}</td>`);
    }
  });

  it('позиция без предложения не показана как 0 ₽', () => {
    for (const { state } of DEMO_STATES) expect(table(state)).not.toMatch(/>0[\s\u00a0]₽/);
    expect(table(demo('matching'))).toContain('Ещё подбираем');
  });

  it('ссылка на счёт ведёт на существующий файл', () => {
    expect(card(demo('matching'))).toContain(INVOICES.draft.file);
    expect(card(demo('payment'))).toContain(INVOICES.final.file);
    for (const { file } of Object.values(INVOICES)) {
      expect(existsSync(new URL(`../../public/${file}`, import.meta.url))).toBe(true);
    }
  });

  it('на согласовании видно, что проверить, и можно отказаться от товара', () => {
    expect(panel(demo('approval'))).toContain('Позиция 8, Труба DN160');
    expect(table(demo('approval')).match(/>Не подходит</g)).toHaveLength(9);
    expect(table(demo('payment'))).not.toContain('Не подходит');
  });

  it('кнопка счёта стоит рядом с просьбой оплатить', () => {
    expect(panel(demo('payment'))).toContain(INVOICES.final.file);
  });

  it('во время поиска замены старый счёт скачать нельзя', () => {
    const state = reduce(demo('approval'), { type: 'askReplacement', itemId: 8 });
    expect(card(state)).not.toContain('.pdf');
    expect(panel(state)).toContain('Оставить прежний товар');
  });
});
