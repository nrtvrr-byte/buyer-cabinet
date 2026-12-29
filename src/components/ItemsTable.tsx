import { itemNotes } from '../data/notes';
import { formatMoney, keepUnits, positions } from '../domain/format';
import type { OrderItem, PricedItem } from '../domain/order';
import { groupByShipping, isPriced, sumKopecks } from '../domain/order';
import type { OrderState } from '../domain/workflow';

interface Props {
  state: OrderState;
  items: OrderItem[];
}

const OPEN_ITEM_TEXT = {
  searching: ['Ещё подбираем', 'Цена и срок появятся после подбора'],
  notFound: ['Не нашли у поставщиков', 'Решите, оформлять ли заказ без этой позиции'],
  excluded: ['Не входит в заказ', 'В сумме и счёте не учтена'],
} as const;

export function ItemsTable({ state, items }: Props) {
  const priced = items.filter(isPriced);
  const showNotes = state.stage === 'matching' || state.stage === 'approval';

  return (
    <section className="items" aria-labelledby="items-title">
      <div className="items-head">
        <h2 id="items-title">Товары в заявке</h2>
        <details>
          <summary>Почему названия отличаются</summary>
          <p>
            Поставщики называют те же товары по-своему. Ду110 и DN110 означают один и тот же условный диаметр, а длину
            3 м в каталогах пишут как 3000 мм. В таблице рядом стоят ваша строка и товар, который мы на неё подобрали.
          </p>
        </details>
      </div>
      <table>
        <thead>
          <tr>
            <th scope="col">№</th>
            <th scope="col">Вы просили</th>
            <th scope="col">Мы предлагаем</th>
            <th scope="col" className="num">Количество</th>
            <th scope="col" className="num">Цена</th>
            <th scope="col" className="num">Сумма</th>
            <th scope="col">Отгрузка</th>
          </tr>
        </thead>
        <tbody>
          {items.map((item) =>
            isPriced(item) ? (
              <PricedRow
                key={item.id}
                item={item}
                shipping={shippingText(item, state, items)}
                note={showNotes ? itemNotes[item.id] : undefined}
              />
            ) : (
              <OpenRow key={item.id} item={item} state={state} />
            ),
          )}
        </tbody>
        {priced.length > 0 && (
          <tfoot>
            <tr>
              <th scope="row" colSpan={5}>
                Итого за {positions(priced.length)}
                {state.stage === 'matching' && <span>Последняя позиция ещё без цены и в сумму не входит</span>}
              </th>
              <td className="num">{formatMoney(sumKopecks(items))}</td>
              <td />
            </tr>
          </tfoot>
        )}
      </table>
    </section>
  );
}

function shippingText(item: PricedItem, state: OrderState, items: OrderItem[]): string {
  const part = groupByShipping(items).findIndex((group) => group.items.some((i) => i.id === item.id));
  if (part >= 0 && part < state.shippedParts) return 'Отгружено';
  return item.shippingEta ?? 'Срок уточняем';
}

function PricedRow({ item, shipping, note }: { item: PricedItem; shipping: string; note?: string }) {
  return (
    <tr>
      <td className="id">{item.id}</td>
      <td className="asked" data-label="Вы просили">{keepUnits(item.clientName)}</td>
      <td className="offer" data-label="Мы предлагаем">
        <strong>{keepUnits(item.supplierName)}</strong>
        <span className="sku">Артикул {item.supplierSku}</span>
        {note && <span className="check">{note}</span>}
      </td>
      <td className="num qty" data-label="Количество">{item.quantity} {item.unit}</td>
      <td className="num price" data-label="Цена">{formatMoney(item.unitPriceKopecks)}</td>
      <td className="num sum" data-label="Сумма">{formatMoney(item.lineTotalKopecks)}</td>
      <td className="ship" data-label="Отгрузка">{shipping}</td>
    </tr>
  );
}

function OpenRow({ item, state }: { item: OrderItem; state: OrderState }) {
  const isNew = state.stage === 'received';
  const [title, hint] = isNew ? ['Подбор ещё не начали', 'Сначала проверим список'] : OPEN_ITEM_TEXT[state.openItem];
  return (
    <tr className={isNew ? 'open' : `open open-${state.openItem}`}>
      <td className="id">{item.id}</td>
      <td className="asked" data-label="Вы просили">{keepUnits(item.clientName)}</td>
      <td className="offer" data-label="Мы предлагаем">
        <strong>{title}</strong>
        <span className="sku">{hint}</span>
      </td>
      <td className="num qty" data-label="Количество">{item.quantity} {item.unit}</td>
      <td className="none" colSpan={3}>{state.openItem === 'searching' ? 'Цены пока нет' : 'Без цены'}</td>
    </tr>
  );
}
