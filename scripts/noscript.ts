import { paymentCopy, statusCopy } from '../src/domain/copy';
import { formatMoney, positions } from '../src/domain/format';
import { INVOICES } from '../src/domain/invoices';
import { isPriced, order, orderItems, sumKopecks } from '../src/domain/order';
import { fromHash } from '../src/domain/workflow';

const escape = (value: string) => value.replace(/&/g, '&amp;').replace(/</g, '&lt;');

/** Заявка простым текстом для тех, у кого не работает JavaScript. Тексты и суммы те же, что в кабинете. */
export function noscriptHtml(): string {
  const state = fromHash('', orderItems);
  const status = statusCopy(state, orderItems);
  const payment = paymentCopy(state, orderItems);
  const rows = orderItems.map((item) => {
    const asked = `${item.clientName}, ${item.quantity} ${item.unit}`;
    const offer = isPriced(item)
      ? `${item.supplierName}, ${formatMoney(item.unitPriceKopecks)} за ${item.unit}, всего ${formatMoney(item.lineTotalKopecks)}. Отгрузка: ${item.shippingEta ?? 'срок уточняем'}`
      : 'ещё подбираем, цены пока нет';
    return `<li>${escape(`Вы просили: ${asked} Мы предлагаем: ${offer}.`)}</li>`;
  });
  return `
      <h1>Заявка № ${order.number}</h1>
      <p>Чтобы открыть кабинет полностью, включите JavaScript.</p>
      <h2>${escape(status.title)}</h2>
      <p>${escape(status.text)}</p>
      <ol>${rows.join('')}</ol>
      <p>${escape(`Итого за ${positions(orderItems.filter(isPriced).length)}: ${formatMoney(sumKopecks(orderItems))}. ${payment.status}. ${payment.note ?? ''}`)}</p>
      <p><a href="./${INVOICES.draft.file}">${INVOICES.draft.label}</a></p>
      <p>${escape(`${order.payer.name}, ИНН ${order.payer.inn}, КПП ${order.payer.kpp}, ${order.payer.address}, ${order.payer.email}`)}</p>
    `;
}
