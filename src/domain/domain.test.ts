import { describe, expect, it } from 'vitest';
import { paymentCopy, statusCopy, stepFill } from './copy';
import { formatMoney, positions } from './format';
import type { OrderItem } from './order';
import { groupByShipping, isPriced, order, orderItems, sumKopecks } from './order';
import type { OrderState } from './workflow';
import { DEMO_STATES, STAGES, findDemo, fromHash, reduce, stepStatus, toHash, visibleItems } from './workflow';

const demo = (id: string): OrderState => DEMO_STATES.find((d) => d.id === id)!.state;
const normalize = (s: string) => s.replace(/\u00a0/g, ' ');

describe('данные заявки', () => {
  it('сумма девяти позиций равна 131 786 ₽ и совпадает с итогом из материалов', () => {
    expect(sumKopecks(orderItems)).toBe(order.totalKopecks);
    expect(normalize(formatMoney(sumKopecks(orderItems)))).toBe('131 786 ₽');
  });

  it('цена, умноженная на количество, даёт сумму строки', () => {
    for (const item of orderItems.filter(isPriced)) {
      expect(item.unitPriceKopecks * item.quantity).toBe(item.lineTotalKopecks);
    }
  });

  it('подобрано 9 из 10, позиция без предложения не превращается в ноль', () => {
    expect(orderItems.filter(isPriced)).toHaveLength(order.processedCount);
    expect(orderItems).toHaveLength(order.totalCount);
    expect(orderItems.find((i) => !isPriced(i))?.lineTotalKopecks).toBeNull();
  });

  it('заказ делится на две отгрузки: 7 и 2 позиции', () => {
    expect(groupByShipping(orderItems).map((g) => g.items.length)).toEqual([7, 2]);
  });
});

describe('переходы', () => {
  it('покупатель может не ждать последнюю позицию, а потом передумать', () => {
    const approval = reduce(demo('matching'), { type: 'skipOpenItem' });
    expect(approval).toEqual(demo('approval-skipped'));
    expect(reduce(approval, { type: 'resumeSearch' })).toEqual(demo('matching'));
  });

  it('подтверждение не означает оплату: сборка ждёт денег', () => {
    const confirmed = reduce(demo('approval'), { type: 'confirm' });
    expect(confirmed).toEqual(demo('payment'));
    expect(stepStatus('assembling', confirmed, 2)).toBe('waiting');
    expect(stepStatus('assembling', demo('assembling'), 2)).toBe('current');
  });

  it('действие не на своём этапе ничего не меняет', () => {
    expect(reduce(demo('received'), { type: 'confirm' })).toBe(demo('received'));
    expect(reduce(demo('assembling'), { type: 'resumeSearch' })).toBe(demo('assembling'));
  });

  it('до оплаты решение можно отменить, после оплаты нельзя', () => {
    expect(reduce(demo('payment'), { type: 'reopen' })).toEqual(demo('approval-skipped'));
    expect(reduce(demo('assembling'), { type: 'reopen' })).toBe(demo('assembling'));
  });

  it('товар не подошёл: позиция без цены, сумма меньше, прежний счёт не действует', () => {
    const state = reduce(demo('approval'), { type: 'askReplacement', itemId: 8 });
    const items = visibleItems(state, orderItems);
    expect(state.stage).toBe('matching');
    expect(items.filter(isPriced)).toHaveLength(8);
    expect(sumKopecks(items)).toBe(order.totalKopecks - 4_870_000);
    expect(paymentCopy(state, items).invoice).toBeNull();
    expect(statusCopy(state, items).title).toBe('Ищем замену');
    expect(reduce(state, { type: 'keepOffer' })).toEqual(demo('approval'));
  });

  it('адрес страницы восстанавливает любое состояние', () => {
    const replacing = reduce(demo('approval-skipped'), { type: 'askReplacement', itemId: 8 });
    for (const state of [...DEMO_STATES.map((d) => d.state), replacing]) {
      expect(fromHash(`#${toHash(state)}`, orderItems)).toEqual(state);
    }
  });

  it('незнакомый адрес открывает подбор', () => {
    for (const hash of ['', '#', '#abc', '#approval-replace', '#abc-replace-8']) {
      expect(['matching', 'approval']).toContain(fromHash(hash, orderItems).stage);
    }
    expect(fromHash('#approval-replace-10', orderItems)).toEqual(demo('approval'));
    expect(fromHash('#approval-replace-999', orderItems)).toEqual(demo('approval'));
  });

  it('каждое состояние прототипа узнаётся однозначно', () => {
    for (const { id, state } of DEMO_STATES) expect(findDemo(state)).toBe(id);
  });
});

describe('тексты', () => {
  it('действие покупателя нужно только на согласовании и перед оплатой', () => {
    const active = DEMO_STATES.filter((d) => statusCopy(d.state, orderItems).needsAction).map((d) => d.id);
    expect(active).toEqual(['approval', 'approval-skipped', 'payment']);
  });

  it('предварительный счёт предупреждает, что сумма вырастет', () => {
    expect(paymentCopy(demo('matching'), orderItems).note).toContain('сумма вырастет');
    expect(paymentCopy(demo('matching'), orderItems).invoice).toBe('draft');
    expect(paymentCopy(demo('received'), orderItems).invoice).toBeNull();
    expect(paymentCopy(demo('payment'), orderItems).invoice).toBe('final');
  });

  it('после полной отгрузки заполнены все участки', () => {
    const state = demo('shipped');
    expect(STAGES.map((s) => stepFill(s, stepStatus(s, state, 2), state, orderItems))).toEqual([1, 1, 1, 1, 1]);
  });

  it('решение покупателя не путается с тем, что товар не нашли', () => {
    expect(statusCopy(demo('approval-skipped'), orderItems).text).toContain('По вашему решению');
    expect(statusCopy(demo('approval'), orderItems).text).toContain('Не нашли у поставщиков');
  });

  it('склоняет позиции', () => {
    expect([1, 2, 7, 11, 21].map((n) => normalize(positions(n)))).toEqual([
      '1 позиция', '2 позиции', '7 позиций', '11 позиций', '21 позиция',
    ]);
  });
});

describe('другие заявки', () => {
  const unpriced = (item: OrderItem): OrderItem => ({
    ...item, supplierName: null, supplierSku: null, unitPriceKopecks: null, lineTotalKopecks: null, shippingEta: null,
  });
  const allTexts = (items: OrderItem[]) =>
    DEMO_STATES.map(({ state }) => normalize(statusCopy(state, items).text + (paymentCopy(state, items).note ?? '')));

  it('всё подобрано: про ненайденные позиции не пишем', () => {
    const texts = allTexts(orderItems.filter(isPriced)).filter((_, i) => DEMO_STATES[i].state.stage === 'approval');
    for (const text of texts) {
      expect(text).toContain('Подобрали все 9 позиций');
      expect(text).not.toContain('Не нашли');
    }
  });

  it('без цены две позиции: называем обе', () => {
    const items = orderItems.map((item) => (item.id === 9 ? unpriced(item) : item));
    const text = normalize(statusCopy(demo('matching'), items).text);
    expect(text).toContain('ещё 2 позиции: Клапан обратный DN110, Тройник DN160/110 45°');
    expect(normalize(paymentCopy(demo('matching'), items).note!)).toContain('подберём их');
  });

  it('один срок отгрузки: про части не пишем', () => {
    const items = orderItems.filter((item) => item.id <= 7);
    expect(normalize(statusCopy(demo('assembling'), items).text)).toBe('Отгрузим 7 позиций через 2-3 рабочих дня после оплаты.');
    expect(statusCopy({ ...demo('partial'), shippedParts: 1 }, items).title).toBe('Заказ отгружен полностью');
  });

  it('в текстах не бывает undefined', () => {
    for (const items of [orderItems, orderItems.filter(isPriced), orderItems.map(unpriced), orderItems.slice(0, 1)]) {
      expect(allTexts(items).join()).not.toMatch(/undefined|null|NaN/);
    }
  });

  it('копейки в сумме не теряются', () => {
    expect(normalize(formatMoney(123450))).toBe('1 234,50 ₽');
  });
});
