import type { OrderState } from '../domain/workflow';
import { DEMO_STATES, findDemo } from '../domain/workflow';

interface Props {
  current: OrderState;
  onSelect: (state: OrderState) => void;
}

const TABS = DEMO_STATES.filter((demo) => 'label' in demo);

/** Панель для проверяющего: в рабочем кабинете её не будет. */
export function DemoBar({ current, onSelect }: Props) {
  // У поиска замены и отказа ждать своей кнопки нет, подсвечиваем этап, к которому они относятся
  const active = findDemo(current) ?? current.stage;
  const isActive = (id: string) => id === active || active.startsWith(`${id}-`);
  const select = (id: string) => onSelect(TABS.find((demo) => demo.id === id)!.state);

  return (
    <aside className="demo" aria-label="Просмотр прототипа на разных этапах">
      <p id="demo-label">Прототип. Показать этап:</p>
      <div className="demo-buttons">
        {TABS.map(({ id, label }) => (
          <button key={id} type="button" aria-pressed={isActive(id)} onClick={() => select(id)}>
            {label}
          </button>
        ))}
      </div>
      <select aria-labelledby="demo-label" value={TABS.find(({ id }) => isActive(id))?.id} onChange={(e) => select(e.target.value)}>
        {TABS.map(({ id, label }) => (
          <option key={id} value={id}>
            {label}
          </option>
        ))}
      </select>
    </aside>
  );
}
