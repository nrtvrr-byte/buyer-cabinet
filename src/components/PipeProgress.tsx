import type { CSSProperties } from 'react';
import { STAGE_LABELS, stepCaption, stepFill } from '../domain/copy';
import type { OrderItem } from '../domain/order';
import { groupByShipping } from '../domain/order';
import type { OrderState } from '../domain/workflow';
import { STAGES, stepStatus } from '../domain/workflow';

/** Ход заявки в виде трубопровода: пройденные участки заполнены, текущий заполнен частично. */
export function PipeProgress({ state, items }: { state: OrderState; items: OrderItem[] }) {
  const parts = groupByShipping(items).length;

  return (
    <section className="progress" aria-label="Этапы обработки заявки">
      <ol>
        {STAGES.map((stage) => {
          const status = stepStatus(stage, state, parts);
          const fill = stepFill(stage, status, state, items);
          const isNow = status === 'current' || status === 'waiting';
          return (
            <li
              key={stage}
              className={`step step-${status}`}
              style={{ '--fill': fill } as CSSProperties}
              aria-current={isNow ? 'step' : undefined}
            >
              <span className="pipe" aria-hidden="true" />
              <strong>{STAGE_LABELS[stage]}</strong>
              <span className="step-caption">{stepCaption(stage, status, state, items)}</span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
