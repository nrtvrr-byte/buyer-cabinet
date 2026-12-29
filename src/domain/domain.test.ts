import { describe, expect, it } from 'vitest';
import { paymentCopy, statusCopy, stepFill } from './copy';
import { formatMoney, positions } from './format';
import { groupByShipping, isPriced, order, orderItems, sumKopecks } from './order';
import { DEMO_STATES, STAGES, findDemo, reduce, stepStatus } from './workflow';

const demo = (id: string) => DEMO_STATES.find((d) => d.id === id)!.state;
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
    expect(approval).toMatchObject({ stage: 'approval', openItem: 'excluded' });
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

  it('каждое состояние прототипа узнаётся однозначно', () => {
    for (const { id, state } of DEMO_STATES) expect(findDemo(state)).toBe(id);
  });
});

describe('тексты', () => {
  it('действие покупателя нужно только на согласовании и перед оплатой', () => {
    const active = DEMO_STATES.filter((d) => statusCopy(d.state, orderItems).needsAction).map((d) => d.id);
    expect(active).toEqual(['approval', 'payment']);
  });

  it('предварительный счёт предупреждает, что сумма вырастет', () => {
    expect(paymentCopy(demo('matching'), orderItems).note).toContain('сумма вырастет');
    expect(paymentCopy(demo('received'), orderItems).invoiceLabel).toBeNull();
  });

  it('после полной отгрузки заполнены все участки', () => {
    const state = demo('shipped');
    expect(STAGES.map((s) => stepFill(s, stepStatus(s, state, 2), state, orderItems))).toEqual([1, 1, 1, 1, 1]);
  });

  it('склоняет позиции', () => {
    expect([1, 2, 7, 11, 21].map((n) => normalize(positions(n)))).toEqual([
      '1 позиция', '2 позиции', '7 позиций', '11 позиций', '21 позиция',
    ]);
  });
});
