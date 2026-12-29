import { statusCopy } from '../domain/copy';
import { positions } from '../domain/format';
import type { OrderItem } from '../domain/order';
import { isPriced } from '../domain/order';
import type { Action, OrderState } from '../domain/workflow';

interface Props {
  state: OrderState;
  items: OrderItem[];
  dispatch: (action: Action) => void;
}

export function StatusPanel({ state, items, dispatch }: Props) {
  const { title, text, needsAction } = statusCopy(state, items);
  const count = positions(items.filter(isPriced).length);

  return (
    <section className={needsAction ? 'status status-action' : 'status'} aria-live="polite">
      <p className="todo">{needsAction ? 'Нужно ваше действие' : 'От вас сейчас ничего не нужно'}</p>
      <h2>{title}</h2>
      <p className="lead">{text}</p>
      {state.stage === 'matching' && (
        <div className="actions">
          <button type="button" className="btn btn-quiet" onClick={() => dispatch({ type: 'skipOpenItem' })}>
            Не ждать, оформить {count}
          </button>
        </div>
      )}
      {state.stage === 'approval' && (
        <div className="actions">
          <button type="button" className="btn" onClick={() => dispatch({ type: 'confirm' })}>
            Подтвердить {count}
          </button>
          <button type="button" className="btn btn-quiet" onClick={() => dispatch({ type: 'resumeSearch' })}>
            {state.openItem === 'notFound' ? 'Искать дальше' : 'Вернуть позицию в подбор'}
          </button>
        </div>
      )}
    </section>
  );
}
