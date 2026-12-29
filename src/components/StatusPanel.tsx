import type { RefObject } from 'react';
import { itemNotes } from '../data/notes';
import { statusCopy } from '../domain/copy';
import { keepUnits, positions } from '../domain/format';
import type { OrderItem } from '../domain/order';
import { isPriced } from '../domain/order';
import type { Action, OrderState } from '../domain/workflow';
import { InvoiceLink } from './InvoiceLink';
import { rowId } from './ItemsTable';

interface Props {
  state: OrderState;
  items: OrderItem[];
  dispatch: (action: Action) => void;
  titleRef: RefObject<HTMLHeadingElement | null>;
}

export function StatusPanel({ state, items, dispatch, titleRef }: Props) {
  const { title, text, needsAction } = statusCopy(state, items);
  const count = positions(items.filter(isPriced).length);
  const toCheck = state.stage === 'approval' ? items.filter((item) => isPriced(item) && itemNotes[item.id]) : [];

  return (
    <section className={needsAction ? 'status status-action' : 'status'} aria-labelledby="status-title">
      <div aria-live="polite">
        <p className="todo">{needsAction ? 'Нужно ваше действие' : 'От вас сейчас ничего не нужно'}</p>
        <h2 id="status-title" ref={titleRef} tabIndex={-1}>{title}</h2>
        <p className="lead">{text}</p>
      </div>
      {toCheck.map((item) => (
        <p key={item.id} className="lead attention">
          Позиция {item.id}, {keepUnits(item.clientName)}. {itemNotes[item.id]}{' '}
          <button type="button" className="link" onClick={() => showRow(item.id)}>
            Посмотреть в списке
          </button>
        </p>
      ))}
      <Buttons state={state} count={count} dispatch={dispatch} />
    </section>
  );
}

/** Адрес занят этапом заявки, поэтому к строке переходим без якорной ссылки. */
function showRow(id: number) {
  const row = document.getElementById(rowId(id));
  row?.scrollIntoView({ block: 'center' });
  row?.focus({ preventScroll: true });
}

function Buttons({ state, count, dispatch }: { state: OrderState; count: string; dispatch: Props['dispatch'] }) {
  if (state.replacing !== undefined) {
    return (
      <div className="actions">
        <button type="button" className="btn btn-quiet" onClick={() => dispatch({ type: 'keepOffer' })}>
          Оставить прежний товар
        </button>
      </div>
    );
  }
  if (state.stage === 'matching') {
    return (
      <div className="actions">
        <button type="button" className="btn btn-quiet" onClick={() => dispatch({ type: 'skipOpenItem' })}>
          Не ждать, оформить {count}
        </button>
      </div>
    );
  }
  if (state.stage === 'approval') {
    return (
      <div className="actions">
        <button type="button" className="btn" onClick={() => dispatch({ type: 'confirm' })}>
          Подтвердить {count}
        </button>
        <button type="button" className="btn btn-quiet" onClick={() => dispatch({ type: 'resumeSearch' })}>
          {state.openItem === 'notFound' ? 'Искать дальше' : 'Вернуть позицию в подбор'}
        </button>
      </div>
    );
  }
  if (state.stage === 'assembling' && state.payment === 'unpaid') {
    return (
      <div className="actions">
        <InvoiceLink kind="final" main />
        <button type="button" className="btn btn-quiet" onClick={() => dispatch({ type: 'reopen' })}>
          Вернуться к проверке
        </button>
      </div>
    );
  }
  return null;
}
