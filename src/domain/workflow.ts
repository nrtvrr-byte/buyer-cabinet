/**
 * Заявка живёт в двух независимых измерениях:
 *   stage:   что с заявкой делает продавец;
 *   payment: что с деньгами.
 * Они связаны одним правилом: сборка начинается только после оплаты.
 */
export const STAGES = ['received', 'matching', 'approval', 'assembling', 'shipping'] as const;
export type Stage = (typeof STAGES)[number];

export type Payment = 'notIssued' | 'unpaid' | 'paid';

/** Что происходит с позицией, на которую пока нет предложения. */
export type OpenItem = 'searching' | 'notFound' | 'excluded';

export interface OrderState {
  stage: Stage;
  payment: Payment;
  openItem: OpenItem;
  /** Сколько частей заказа уже отгружено. */
  shippedParts: number;
}

export type Action =
  | { type: 'skipOpenItem' } // покупатель не хочет ждать последнюю позицию
  | { type: 'resumeSearch' } // покупатель просит искать дальше
  | { type: 'confirm' }; // покупатель согласен с предложением

export function reduce(state: OrderState, action: Action): OrderState {
  switch (action.type) {
    case 'skipOpenItem':
      if (state.stage !== 'matching') return state;
      return { ...state, stage: 'approval', openItem: 'excluded' };
    case 'resumeSearch':
      if (state.stage !== 'approval') return state;
      return { ...state, stage: 'matching', openItem: 'searching' };
    case 'confirm':
      if (state.stage !== 'approval') return state;
      return { ...state, stage: 'assembling', openItem: 'excluded' };
  }
}

export type StepStatus = 'done' | 'current' | 'waiting' | 'next';

export function stepStatus(step: Stage, state: OrderState, totalParts: number): StepStatus {
  const diff = STAGES.indexOf(step) - STAGES.indexOf(state.stage);
  if (diff < 0) return 'done';
  if (diff > 0) return 'next';
  if (step === 'assembling' && state.payment !== 'paid') return 'waiting';
  if (step === 'shipping' && state.shippedParts >= totalParts) return 'done';
  return 'current';
}

/** Состояния для просмотра прототипа. В рабочей системе их пришлёт сервер. */
export const DEMO_STATES = [
  { id: 'received', label: 'Принята', state: { stage: 'received', payment: 'notIssued', openItem: 'searching', shippedParts: 0 } },
  { id: 'matching', label: 'Подбор, 9 из 10', state: { stage: 'matching', payment: 'unpaid', openItem: 'searching', shippedParts: 0 } },
  { id: 'approval', label: 'Согласование', state: { stage: 'approval', payment: 'unpaid', openItem: 'notFound', shippedParts: 0 } },
  { id: 'payment', label: 'Ждём оплату', state: { stage: 'assembling', payment: 'unpaid', openItem: 'excluded', shippedParts: 0 } },
  { id: 'assembling', label: 'Сборка', state: { stage: 'assembling', payment: 'paid', openItem: 'excluded', shippedParts: 0 } },
  { id: 'partial', label: 'Отгружена часть', state: { stage: 'shipping', payment: 'paid', openItem: 'excluded', shippedParts: 1 } },
  { id: 'shipped', label: 'Отгружено всё', state: { stage: 'shipping', payment: 'paid', openItem: 'excluded', shippedParts: 2 } },
] as const satisfies readonly { id: string; label: string; state: OrderState }[];

export type DemoId = (typeof DEMO_STATES)[number]['id'];
export const DEFAULT_DEMO: DemoId = 'matching';

export function findDemo(state: OrderState): DemoId | undefined {
  return DEMO_STATES.find(
    ({ state: s }) =>
      s.stage === state.stage && s.payment === state.payment && s.shippedParts === state.shippedParts,
  )?.id;
}
