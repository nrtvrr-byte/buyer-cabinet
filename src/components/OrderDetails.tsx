import { positions } from '../domain/format';
import type { OrderItem } from '../domain/order';
import { groupByShipping, order } from '../domain/order';
import type { OrderState } from '../domain/workflow';

export function OrderDetails({ state, items }: { state: OrderState; items: OrderItem[] }) {
  const groups = groupByShipping(items);
  const { payer } = order;

  return (
    <div className="details">
      <section aria-labelledby="ship-title">
        <h2 id="ship-title">Когда отгрузим</h2>
        {groups.length === 0 ? (
          <p>Сроки появятся вместе с подобранными товарами.</p>
        ) : (
          <ol className="parts">
            {groups.map((group, index) => (
              <li key={group.eta ?? 'none'}>
                <strong>{index < state.shippedParts ? 'Отгружено' : (group.eta ?? 'Срок уточняем')}</strong>
                <span>
                  {positions(group.items.length)}: № {group.items.map((item) => item.id).join(', ')}
                </span>
              </li>
            ))}
          </ol>
        )}
      </section>
      <section aria-labelledby="payer-title">
        <h2 id="payer-title">Покупатель и плательщик</h2>
        <dl>
          <dt>Организация</dt>
          <dd>{payer.name}</dd>
          <dt>ИНН</dt>
          <dd>{payer.inn}</dd>
          <dt>КПП</dt>
          <dd>{payer.kpp}</dd>
          <dt>Адрес</dt>
          <dd>{payer.address}</dd>
          <dt>Почта</dt>
          <dd>{payer.email}</dd>
        </dl>
      </section>
    </div>
  );
}
