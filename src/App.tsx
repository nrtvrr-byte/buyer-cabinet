import { useEffect, useState } from 'react';
import { DemoBar } from './components/DemoBar';
import { InvoiceCard } from './components/InvoiceCard';
import { ItemsTable } from './components/ItemsTable';
import { OrderDetails } from './components/OrderDetails';
import { PipeProgress } from './components/PipeProgress';
import { StatusPanel } from './components/StatusPanel';
import { order, orderItems } from './domain/order';
import type { OrderItem } from './domain/order';
import type { Action, DemoId, OrderState } from './domain/workflow';
import { DEFAULT_DEMO, DEMO_STATES, findDemo, reduce } from './domain/workflow';

/** Состояние хранится в адресе (#approval), поэтому на любой этап можно дать ссылку. */
function stateFromHash(): OrderState {
  const id = window.location.hash.slice(1);
  const demo = DEMO_STATES.find((d) => d.id === id) ?? DEMO_STATES.find((d) => d.id === DEFAULT_DEMO)!;
  return demo.state;
}

/** Пока заявку только приняли, предложений поставщиков ещё нет. */
function visibleItems(state: OrderState): OrderItem[] {
  if (state.stage !== 'received') return orderItems;
  return orderItems.map((item) => ({
    ...item,
    supplierName: null,
    supplierSku: null,
    unitPriceKopecks: null,
    lineTotalKopecks: null,
    shippingEta: null,
  }));
}

export function App() {
  const [state, setState] = useState<OrderState>(stateFromHash);

  useEffect(() => {
    const onHashChange = () => setState(stateFromHash());
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const items = visibleItems(state);

  const dispatch = (action: Action) => {
    const next = reduce(state, action);
    setState(next);
    const id = findDemo(next);
    // replaceState не вызывает hashchange, поэтому выбор покупателя не сбрасывается
    if (id) window.history.replaceState(null, '', `#${id}`);
    window.scrollTo({ top: 0 });
  };

  const showDemo = (id: DemoId) => {
    window.history.replaceState(null, '', `#${id}`);
    setState(stateFromHash());
  };

  return (
    <>
      <DemoBar current={findDemo(state)} onSelect={showDemo} />
      <header className="top">
        <h1>Заявка № {order.number}</h1>
        <p>{order.payer.name}</p>
      </header>
      <main>
        <div className="summary">
          <div className="summary-main">
            <StatusPanel state={state} items={items} dispatch={dispatch} />
            <PipeProgress state={state} items={items} />
          </div>
          <InvoiceCard state={state} items={items} />
        </div>
        <ItemsTable state={state} items={items} />
        <OrderDetails state={state} items={items} />
      </main>
      <footer>Учебный прототип. Реквизиты и счёт вымышленные, оплачивать их нельзя.</footer>
    </>
  );
}
