import { useEffect, useRef, useState } from 'react';
import { DemoBar } from './components/DemoBar';
import { InvoiceCard } from './components/InvoiceCard';
import { ItemsTable } from './components/ItemsTable';
import { OrderDetails } from './components/OrderDetails';
import { PipeProgress } from './components/PipeProgress';
import { StatusPanel } from './components/StatusPanel';
import { order, orderItems } from './domain/order';
import type { Action, OrderState } from './domain/workflow';
import { fromHash, reduce, toHash, visibleItems } from './domain/workflow';

/** Второй щелчок двойного нажатия не должен попасть в кнопку следующего этапа. */
const CLICK_PAUSE_MS = 700;

/** Состояние хранится в адресе (#approval): работают ссылки на этап, обновление страницы и кнопка «Назад». */
const stateFromAddress = () => fromHash(window.location.hash, orderItems);

export function App() {
  const [state, setState] = useState<OrderState>(stateFromAddress);
  const statusTitle = useRef<HTMLHeadingElement>(null);
  const changedAt = useRef(0);

  useEffect(() => {
    const onHashChange = () => setState(stateFromAddress());
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const items = visibleItems(state, orderItems);

  const show = (next: OrderState) => {
    const hash = toHash(next);
    if (hash !== toHash(state)) window.history.pushState(null, '', `#${hash}`);
    setState(next);
  };

  const dispatch = (action: Action) => {
    if (performance.now() - changedAt.current < CLICK_PAUSE_MS) return;
    changedAt.current = performance.now();
    show(reduce(state, action));
    // Нажатая кнопка исчезает вместе с этапом, поэтому фокус переводим на новый статус
    window.scrollTo({ top: 0 });
    statusTitle.current?.focus({ preventScroll: true });
  };

  return (
    <>
      <DemoBar current={state} onSelect={show} />
      <header className="top">
        <h1>Заявка № {order.number}</h1>
        <p>{order.payer.name}</p>
      </header>
      <main>
        <div className="summary">
          <div className="summary-main">
            <StatusPanel state={state} items={items} dispatch={dispatch} titleRef={statusTitle} />
            <PipeProgress state={state} items={items} />
          </div>
          <InvoiceCard state={state} items={items} />
        </div>
        <ItemsTable state={state} items={items} dispatch={dispatch} />
        <OrderDetails state={state} items={items} />
      </main>
      <footer>Учебный прототип. Реквизиты и счёт вымышленные, оплачивать их нельзя.</footer>
    </>
  );
}
