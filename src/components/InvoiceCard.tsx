import { paymentCopy } from '../domain/copy';
import { formatMoney } from '../domain/format';
import type { OrderItem } from '../domain/order';
import { order, sumKopecks } from '../domain/order';
import type { OrderState } from '../domain/workflow';

export function InvoiceCard({ state, items }: { state: OrderState; items: OrderItem[] }) {
  const copy = paymentCopy(state, items);
  const total = sumKopecks(items);

  return (
    <section className="invoice" aria-labelledby="invoice-title">
      <h2 id="invoice-title">Счёт и оплата</h2>
      {total > 0 && <p className="total">{formatMoney(total)}</p>}
      <p className="caption">{copy.caption}</p>
      <p className={`pay pay-${copy.tone}`}>{copy.status}</p>
      {copy.note && <p className="note">{copy.note}</p>}
      {copy.invoiceLabel && (
        <a
          className={copy.tone === 'due' ? 'btn' : 'btn btn-quiet'}
          href={`./${order.invoice.filename}`}
          download={`Счёт ${order.invoice.number}.pdf`}
        >
          {copy.invoiceLabel}
        </a>
      )}
    </section>
  );
}
