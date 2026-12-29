import { formatMoney, keepUnits, plural, positions } from './format';
import type { InvoiceKind } from './invoices';
import type { OrderItem, ShippingGroup } from './order';
import { groupByShipping, isPriced, order, sumKopecks } from './order';
import type { OrderState, Stage, StepStatus } from './workflow';

export const STAGE_LABELS: Record<Stage, string> = {
  received: 'Принята',
  matching: 'Подбор',
  approval: 'Согласование',
  assembling: 'Сборка',
  shipping: 'Отгрузка',
};

/** «7 позиций через 2-3 рабочих дня после оплаты» */
const shipment = ({ eta, items }: ShippingGroup) => `${positions(items.length)} ${eta ? `через ${eta}` : 'позже, срок уточняем'}`;

const names = (items: OrderItem[]) => items.map((item) => keepUnits(item.clientName)).join(', ');

export interface StatusCopy {
  title: string;
  text: string;
  needsAction: boolean;
}

export function statusCopy(state: OrderState, items: OrderItem[]): StatusCopy {
  const priced = items.filter(isPriced);
  const open = items.filter((item) => !isPriced(item));
  const parts = groupByShipping(items);

  switch (state.stage) {
    case 'received':
      return {
        title: 'Заявку получили',
        text: `Менеджер проверяет список, в нём ${positions(items.length)}. Дальше подберём товары у поставщиков и покажем здесь цены и сроки.`,
        needsAction: false,
      };
    case 'matching': {
      const replaced = items.find((item) => item.id === state.replacing);
      if (replaced) {
        return {
          title: 'Ищем замену',
          text: `Вы попросили другой товар для позиции ${replaced.id}: ${keepUnits(replaced.clientName)}. Когда подберём, попросим вас проверить предложение ещё раз.`,
          needsAction: false,
        };
      }
      return {
        title: `Подобрали ${positions(priced.length)} из ${items.length}`,
        text: `Ищем у поставщиков ${open.length === 1 ? 'последнюю позицию' : `ещё ${positions(open.length)}`}: ${names(open)}. Когда закончим, попросим вас проверить предложение.`,
        needsAction: false,
      };
    }
    case 'approval': {
      const next = 'После подтверждения останется оплатить счёт.';
      if (open.length === 0) {
        return {
          title: 'Проверьте предложение',
          text: `Подобрали все ${positions(priced.length)}. Сверьте товары с заявкой и подтвердите заказ. ${next}`,
          needsAction: true,
        };
      }
      return {
        title: 'Проверьте предложение',
        text:
          state.openItem === 'notFound'
            ? `Подобрали ${positions(priced.length)} из ${items.length}. Не нашли у поставщиков: ${names(open)}. Подтвердите заказ без ${open.length === 1 ? 'этой позиции' : 'этих позиций'} или попросите искать дальше. ${next}`
            : `В заказе ${positions(priced.length)}. По вашему решению оформляем без ${open.length === 1 ? 'позиции' : 'позиций'}: ${names(open)}. Сверьте товары с заявкой и подтвердите заказ. ${next}`,
        needsAction: true,
      };
    }
    case 'assembling':
      return state.payment === 'paid'
        ? {
            title: 'Оплату получили, собираем заказ',
            text:
              parts.length > 1
                ? `Отгрузим частями: ${parts.map(shipment).join(', ')}.`
                : `Отгрузим ${parts.map(shipment).join()}.`,
            needsAction: false,
          }
        : {
            title: 'Заказ подтверждён, ждём оплату',
            text: `Оплатите счёт № ${order.invoice.number} на ${formatMoney(sumKopecks(items))}. Когда получим деньги, статус здесь обновится и мы начнём сборку.`,
            needsAction: true,
          };
    case 'shipping': {
      const sent = parts.slice(0, state.shippedParts).flatMap((group) => group.items);
      const left = parts.slice(state.shippedParts);
      return left.length > 0
        ? {
            title: 'Часть заказа отгружена',
            text: `Отгрузили ${positions(sent.length)}. Осталось отправить ${left.map(shipment).join(', ')}.`,
            needsAction: false,
          }
        : {
            title: 'Заказ отгружен полностью',
            text: `Отгрузили ${positions(sent.length)}. При получении сверьте количество и комплектность.`,
            needsAction: false,
          };
    }
  }
}

export function stepCaption(stage: Stage, status: StepStatus, state: OrderState, items: OrderItem[]): string {
  const matched = `${items.filter(isPriced).length} из ${items.length}`;
  const parts = groupByShipping(items).length;
  if (status === 'next') return stage === 'assembling' ? 'после оплаты' : 'впереди';
  switch (stage) {
    case 'received':
      return status === 'done' ? positions(items.length) : 'проверяем список';
    case 'matching':
      return `готово ${matched}`;
    case 'approval':
      return status === 'done' ? 'вы подтвердили' : 'нужно ваше решение';
    case 'assembling':
      if (status === 'waiting') return 'начнём после оплаты';
      if (status === 'current') return 'собираем';
      return state.shippedParts < parts ? `собрана часть ${state.shippedParts} из ${parts}` : 'готово';
    case 'shipping':
      return status === 'done' ? 'отгрузили всё' : `часть ${state.shippedParts} из ${parts}`;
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
  /** Какой счёт можно скачать: предварительный, к оплате или никакого. */
  invoice: InvoiceKind | null;
}

export function paymentCopy(state: OrderState, items: OrderItem[]): PaymentCopy {
  const count = positions(items.filter(isPriced).length);
  const open = items.filter((item) => !isPriced(item)).length;
  if (state.payment === 'notIssued') {
    return {
      status: 'Счёта пока нет',
      tone: 'idle',
      caption: 'Сумма появится, когда подберём первые товары',
      note: null,
      invoice: null,
    };
  }
  if (state.payment === 'paid') {
    return { status: 'Оплачен', tone: 'paid', caption: `оплачено, ${count}`, note: null, invoice: 'final' };
  }
  if (state.payment === 'outdated') {
    return {
      status: 'Счёт обновим после замены',
      tone: 'idle',
      caption: `за ${count}, предварительно`,
      note: 'Прежний счёт больше не действует, оплачивать его не нужно.',
      invoice: null,
    };
  }
  if (state.stage === 'matching') {
    return {
      status: 'Не оплачен, платить пока рано',
      tone: 'idle',
      caption: `за ${count}, предварительно`,
      note: `Ещё ${positions(open)} без цены. Если подберём ${open === 1 ? 'её' : 'их'}, сумма вырастет, а счёт обновим.`,
      invoice: 'draft',
    };
  }
  if (state.stage === 'approval') {
    return {
      status: 'Не оплачен, сначала подтвердите заказ',
      tone: 'idle',
      caption: `за ${count}`,
      note: open > 0 ? `${positions(open)} без предложения в сумму и счёт не ${plural(open, 'входит', 'входят', 'входят')}.` : null,
      invoice: 'draft',
    };
  }
  return { status: 'Ждёт оплаты', tone: 'due', caption: `к оплате за ${count}`, note: order.invoice.note, invoice: 'final' };
}
