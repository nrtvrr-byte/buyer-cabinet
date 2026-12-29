import type { DemoId } from '../domain/workflow';
import { DEMO_STATES } from '../domain/workflow';

interface Props {
  current: DemoId | undefined;
  onSelect: (id: DemoId) => void;
}

/** Панель для проверяющего: в рабочем кабинете её не будет. */
export function DemoBar({ current, onSelect }: Props) {
  return (
    <div className="demo" role="group" aria-label="Просмотр прототипа на разных этапах">
      <p id="demo-label">Прототип. Показать этап:</p>
      <div className="demo-buttons">
        {DEMO_STATES.map(({ id, label }) => (
          <button key={id} type="button" aria-pressed={id === current} onClick={() => onSelect(id)}>
            {label}
          </button>
        ))}
      </div>
      <select aria-labelledby="demo-label" value={current} onChange={(e) => onSelect(e.target.value as DemoId)}>
        {DEMO_STATES.map(({ id, label }) => (
          <option key={id} value={id}>
            {label}
          </option>
        ))}
      </select>
    </div>
  );
}
