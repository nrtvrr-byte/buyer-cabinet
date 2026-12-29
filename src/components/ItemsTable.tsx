import type { ReactNode } from 'react';
import { itemNotes } from '../data/notes';
import { formatMoney, keepUnits, plural, positions } from '../domain/format';
import type { OrderItem, PricedItem } from '../domain/order';
import { groupByShipping, isPriced, sumKopecks } from '../domain/order';
import type { Action, OrderState } from '../domain/workflow';

interface Props {
  state: OrderState;
  items: OrderItem[];
  dispatch: (action: Action) => void;
}

export const rowId = (id: number) => `item-${id}`;

const OPEN_ITEM_TEXT = {
  searching: ['Ещё подбираем', 'Цена и срок появятся после подбора'],
  notFound: ['Не нашли у поставщиков', 'Решите, оформлять ли заказ без этой позиции'],
  excluded: ['Не входит в заказ', 'В сумме и счёте не учтена'],
} as const;

export function ItemsTable({ state, items, dispatch }: Props) {
  const isNew = state.stage === 'received';

  return (
    <section className={isNew ? 'items items-new' : 'items'} aria-labelledby="items-title">
      <div className="items-head">
        <h2 id="items-title">Товары в заявке</h2>
        {!isNew && (
          <details>
            <summary>Почему названия отличаются</summary>
            <p>
              Поставщики называют те же товары по-своему. Ду110 и DN110 означают один и тот же условный диаметр, а длину
              3 м в каталогах пишут как 3000 мм. В таблице рядом стоят ваша строка и товар, который мы на неё подобрали.
            </p>
          </details>
        )}
      </div>
      {/* role нужны на телефоне: там строки становятся карточками, и часть браузеров перестаёт видеть таблицу */}
      <table role="table" aria-labelledby="items-title">
        <thead role="rowgroup">
          <tr role="row">
            <Head>№</Head>
            <Head>Вы просили</Head>
            {!isNew && <Head>Мы предлагаем</Head>}
            <Head className="num">Количество</Head>
            {!isNew && (
              <>
                <Head className="num">Цена</Head>
                <Head className="num">Сумма</Head>
                <Head>Отгрузка</Head>
              </>
            )}
          </tr>
        </thead>
        <tbody role="rowgroup">
          {items.map((item) => {
            if (isNew) return <NewRow key={item.id} item={item} />;
            if (!isPriced(item)) return <OpenRow key={item.id} item={item} state={state} />;
            return (
              <PricedRow
                key={item.id}
                item={item}
                shipping={shippingText(item, state, items)}
                onReject={
                  state.stage === 'approval' ? () => dispatch({ type: 'askReplacement', itemId: item.id }) : undefined
                }
              />
            );
          })}
        </tbody>
        <Total state={state} items={items} />
      </table>
    </section>
  );
}

function Head({ className, children }: { className?: string; children: ReactNode }) {
  return <th role="columnheader" scope="col" className={className}>{children}</th>;
}

function Cell({ className, label, span, children }: { className: string; label?: string; span?: number; children?: ReactNode }) {
  return <td role="cell" className={className} data-label={label} colSpan={span}>{children}</td>;
}

function RequestCells({ item }: { item: OrderItem }) {
  return (
    <>
      <Cell className="id">{item.id}</Cell>
      <Cell className="asked" label="Вы просили">{keepUnits(item.clientName)}</Cell>
    </>
  );
}

function Quantity({ item }: { item: OrderItem }) {
  return <Cell className="num qty" label="Количество">{item.quantity} {item.unit}</Cell>;
}

function NewRow({ item }: { item: OrderItem }) {
  return (
    <tr role="row">
      <RequestCells item={item} />
      <Quantity item={item} />
    </tr>
  );
}

function PricedRow({ item, shipping, onReject }: { item: PricedItem; shipping: string; onReject?: () => void }) {
  const note = onReject && itemNotes[item.id];
  return (
    <tr role="row" id={rowId(item.id)} tabIndex={-1}>
      <RequestCells item={item} />
      <Cell className="offer" label="Мы предлагаем">
        <strong>{keepUnits(item.supplierName)}</strong>
        <span className="sku">
          {item.supplierSku && <span>Артикул {item.supplierSku}</span>}
          {onReject && (
            <button type="button" className="link" aria-label={`Не подходит, позиция ${item.id}`} onClick={onReject}>
              Не подходит
            </button>
          )}
        </span>
        {note && <span className="check">{note}</span>}
      </Cell>
      <Quantity item={item} />
      <Cell className="num price" label="Цена">{formatMoney(item.unitPriceKopecks)}</Cell>
      <Cell className="num sum" label="Сумма">{formatMoney(item.lineTotalKopecks)}</Cell>
      <Cell className="ship" label="Отгрузка">{shipping}</Cell>
    </tr>
  );
}

function OpenRow({ item, state }: { item: OrderItem; state: OrderState }) {
  const replacing = item.id === state.replacing;
  const waiting = replacing || state.openItem === 'searching';
  let [title, hint]: readonly [string, string] = OPEN_ITEM_TEXT[state.openItem];
  if (replacing) [title, hint] = ['Ищем замену', `Не подошёл товар: ${item.supplierName}`];
  else if (state.replacing !== undefined && state.openItem === 'notFound') hint = 'Решите, когда подберём замену';
  return (
    <tr role="row" className={`open open-${replacing ? 'searching' : state.openItem}`}>
      <RequestCells item={item} />
      <Cell className="offer" label="Мы предлагаем">
        <strong>{title}</strong>
        <span className="sku">{keepUnits(hint)}</span>
      </Cell>
      <Quantity item={item} />
      <Cell className="num none" span={2}>{waiting ? 'Цены пока нет' : 'Без цены'}</Cell>
      <Cell className="ship none-ship">{waiting && 'Срока пока нет'}</Cell>
    </tr>
  );
}

function Total({ state, items }: { state: OrderState; items: OrderItem[] }) {
  const pricedCount = items.filter(isPriced).length;
  const openCount = items.length - pricedCount;
  if (pricedCount === 0) return null;
  return (
    <tfoot role="rowgroup">
      <tr role="row">
        <th role="rowheader" scope="row" colSpan={5}>
          Итого за {positions(pricedCount)}
          {state.stage === 'matching' && openCount > 0 && (
            <span>
              Ещё {positions(openCount)} без цены, в сумму не {plural(openCount, 'входит', 'входят', 'входят')}
            </span>
          )}
        </th>
        <Cell className="num">{formatMoney(sumKopecks(items))}</Cell>
        <td role="cell" />
      </tr>
    </tfoot>
  );
}

function shippingText(item: PricedItem, state: OrderState, items: OrderItem[]): string {
  const part = groupByShipping(items).findIndex((group) => group.items.some((i) => i.id === item.id));
  if (part >= 0 && part < state.shippedParts) return 'Отгружено';
  return item.shippingEta ?? 'Срок уточняем';
}
