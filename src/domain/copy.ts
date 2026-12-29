import { formatMoney, positions } from './format';
import type { OrderItem } from './order';
import { groupByShipping, isPriced, order, sumKopecks } from './order';
import type { OrderState, Stage, StepStatus } from './workflow';

export const STAGE_LABELS: Record<Stage, string> = {
  received: 'Принята',
  matching: 'Подбор',
  approval: 'Согласование',
  assembling: 'Сборка',
  shipping: 'Отгрузка',
};

/** «2-3 рабочих дня после оплаты» → «через 2-3 рабочих дня после оплаты» */
const inEta = (eta: string) => `через ${eta}`;

export interface StatusCopy {
  title: string;
  text: string;
  needsAction: boolean;
}

export function statusCopy(state: OrderState, items: OrderItem[]): StatusCopy {
  const priced = items.filter(isPriced);
  const open = items.find((item) => !isPriced(item));
  const parts = groupByShipping(items);
  const [first, second] = parts;

  switch (state.stage) {
    case 'received':
      return {
        title: 'Заявку получили',
        text: `Менеджер проверяет список, в нём ${positions(items.length)}. Дальше подберём товары у поставщиков и покажем здесь цены и сроки.`,
        needsAction: false,
      };
    case 'matching':
      return {
        title: `Подобрали ${positions(priced.length)} из ${items.length}`,
        text: `Ищем у поставщиков последнюю позицию: ${open?.clientName}. Когда закончим, попросим вас проверить предложение.`,
        needsAction: false,
      };
    case 'approval':
      return {
        title: 'Проверьте предложение',
        text:
          state.openItem === 'notFound'
            ? `Подобрали ${positions(priced.length)} из ${items.length}. ${open?.clientName} у поставщиков не нашли. Подтвердите заказ без этой позиции или попросите искать дальше.`
            : `В заказе ${positions(priced.length)}. ${open?.clientName} убрали по вашей просьбе. Сверьте товары с заявкой и подтвердите заказ.`,
        needsAction: true,
      };
    case 'assembling':
      return state.payment === 'paid'
        ? {
            title: 'Оплату получили, собираем заказ',
            text: `Отгрузим двумя частями: ${positions(first.items.length)} ${inEta(first.eta)}, ещё ${positions(second.items.length)} ${inEta(second.eta)}.`,
            needsAction: false,
          }
        : {
            title: 'Заказ подтверждён, ждём оплату',
            text: `Оплатите счёт № ${order.invoice.number} на ${formatMoney(sumKopecks(items))}. Сборку начнём, когда получим деньги.`,
            needsAction: true,
          };
    case 'shipping':
      return state.shippedParts < parts.length
        ? {
            title: 'Первая часть отгружена',
            text: `Отгрузили ${positions(first.items.length)}. Ещё ${positions(second.items.length)} отправим ${inEta(second.eta)}.`,
            needsAction: false,
          }
        : {
            title: 'Заказ отгружен полностью',
            text: `Отгрузили ${positions(priced.length)}. При получении сверьте количество и комплектность.`,
            needsAction: false,
          };
  }
}

export function stepCaption(stage: Stage, status: StepStatus, state: OrderState, items: OrderItem[]): string {
  const matched = `${items.filter(isPriced).length} из ${items.length}`;
  const parts = groupByShipping(items).length;
  if (status === 'next') return 'впереди';
  switch (stage) {
    case 'received':
      return status === 'done' ? positions(items.length) : 'проверяем список';
    case 'matching':
      return `готово ${matched}`;
    case 'approval':
      return status === 'done' ? 'вы подтвердили' : 'нужно ваше решение';
    case 'assembling':
      if (status === 'waiting') return 'начнём после оплаты';
      return status === 'done' ? 'готово' : 'собираем';
    case 'shipping':
      return status === 'done' ? 'отгрузили всё' : `${state.shippedParts} часть из ${parts}`;
  }
}

/** Насколько заполнен участок трубы: от 0 до 1. */
export function stepFill(stage: Stage, status: StepStatus, state: OrderState, items: OrderItem[]): number {
  if (status === 'done') return 1;
  if (status !== 'current') return 0;
  if (stage === 'matching') return items.filter(isPriced).length / items.length;
  if (stage === 'shipping') return state.shippedParts / groupByShipping(items).length;
  return 0.5;
}

export interface PaymentCopy {
  status: string;
  tone: 'idle' | 'due' | 'paid';
  caption: string;
  note: string | null;
  invoiceLabel: string | null;
}

export function paymentCopy(state: OrderState, items: OrderItem[]): PaymentCopy {
  const count = positions(items.filter(isPriced).length);
  if (state.payment === 'notIssued') {
    return {
      status: 'Счёта пока нет',
      tone: 'idle',
      caption: 'Сумма появится, когда подберём первые товары',
      note: null,
      invoiceLabel: null,
    };
  }
  if (state.payment === 'paid') {
    return { status: 'Оплачен', tone: 'paid', caption: `оплачено, ${count}`, note: null, invoiceLabel: 'Скачать счёт, PDF' };
  }
  if (state.stage === 'matching') {
    return {
      status: 'Не оплачен, платить пока рано',
      tone: 'idle',
      caption: `за ${count}, предварительно`,
      note: 'Одна позиция ещё без цены. Если подберём её, сумма вырастет, а счёт обновим.',
      invoiceLabel: 'Скачать счёт, PDF',
    };
  }
  if (state.stage === 'approval') {
    return {
      status: 'Не оплачен, сначала подтвердите заказ',
      tone: 'idle',
      caption: `за ${count}`,
      note: 'Позиция без предложения в сумму и счёт не входит.',
      invoiceLabel: 'Скачать счёт, PDF',
    };
  }
  return { status: 'Ждёт оплаты', tone: 'due', caption: `к оплате за ${count}`, note: null, invoiceLabel: 'Скачать счёт, PDF' };
}
