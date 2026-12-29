import type { OrderItem } from './order';

/**
 * Заявка живёт в двух независимых измерениях:
 *   stage:   что с заявкой делает продавец;
 *   payment: что с деньгами.
 * Они связаны одним правилом: сборка начинается только после оплаты.
 */
export const STAGES = ['received', 'matching', 'approval', 'assembling', 'shipping'] as const;
export type Stage = (typeof STAGES)[number];

/** outdated: покупатель попросил замену, прежний счёт больше не действует. */
export type Payment = 'notIssued' | 'unpaid' | 'outdated' | 'paid';

/** Что происходит с позицией, на которую пока нет предложения. */
export type OpenItem = 'searching' | 'notFound' | 'excluded';

export interface OrderState {
  stage: Stage;
  payment: Payment;
  openItem: OpenItem;
  /** Сколько частей заказа уже отгружено. */
  shippedParts: number;
  /** Номер позиции, для которой покупатель попросил другой товар. */
  replacing?: number;
}

export type Action =
  | { type: 'skipOpenItem' } // покупатель не хочет ждать последнюю позицию
  | { type: 'resumeSearch' } // покупатель просит искать дальше
  | { type: 'confirm' } // покупатель согласен с предложением
  | { type: 'reopen' } // передумал до оплаты
  | { type: 'askReplacement'; itemId: number } // предложенный товар не подходит
  | { type: 'keepOffer' }; // всё-таки согласен на прежний товар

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
    case 'reopen':
      if (state.stage !== 'assembling' || state.payment === 'paid') return state;
      return { ...state, stage: 'approval' };
    case 'askReplacement':
      if (state.stage !== 'approval') return state;
      return { ...state, stage: 'matching', payment: 'outdated', replacing: action.itemId };
    case 'keepOffer': {
      if (state.replacing === undefined) return state;
      const { replacing: _, ...rest } = state;
      return { ...rest, stage: 'approval', payment: 'unpaid' };
    }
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

/**
 * Состояния прототипа, id каждого стоит в адресе страницы. В рабочей системе состояние пришлёт сервер.
 * Состояния без label на панели проверяющего не показаны: в них попадают кнопками кабинета.
 */
export const DEMO_STATES = [
  { id: 'received', label: 'Принята', state: { stage: 'received', payment: 'notIssued', openItem: 'searching', shippedParts: 0 } },
  { id: 'matching', label: 'Подбор, 9 из 10', state: { stage: 'matching', payment: 'unpaid', openItem: 'searching', shippedParts: 0 } },
  { id: 'approval', label: 'Согласование', state: { stage: 'approval', payment: 'unpaid', openItem: 'notFound', shippedParts: 0 } },
  { id: 'approval-skipped', state: { stage: 'approval', payment: 'unpaid', openItem: 'excluded', shippedParts: 0 } },
  { id: 'payment', label: 'Ждём оплату', state: { stage: 'assembling', payment: 'unpaid', openItem: 'excluded', shippedParts: 0 } },
  { id: 'assembling', label: 'Сборка', state: { stage: 'assembling', payment: 'paid', openItem: 'excluded', shippedParts: 0 } },
  { id: 'partial', label: 'Отгружена часть', state: { stage: 'shipping', payment: 'paid', openItem: 'excluded', shippedParts: 1 } },
  { id: 'shipped', label: 'Отгружено всё', state: { stage: 'shipping', payment: 'paid', openItem: 'excluded', shippedParts: 2 } },
] as const satisfies readonly { id: string; label?: string; state: OrderState }[];

export type DemoId = (typeof DEMO_STATES)[number]['id'];
export const DEFAULT_DEMO: DemoId = 'matching';

export function findDemo(state: OrderState): DemoId | undefined {
  return DEMO_STATES.find(({ state: s }: { state: OrderState }) =>
    (['stage', 'payment', 'openItem', 'shippedParts', 'replacing'] as const).every((key) => s[key] === state[key]),
  )?.id;
}

/** Состояние целиком помещается в адрес: «approval» или «approval-replace-8». */
export function toHash(state: OrderState): string | undefined {
  if (state.replacing === undefined) return findDemo(state);
  return `${findDemo(reduce(state, { type: 'keepOffer' }))}-replace-${state.replacing}`;
}

export function fromHash(hash: string, items: OrderItem[]): OrderState {
  const [, id, itemId] = hash.match(/^#?(.*?)(?:-replace-(\d+))?$/) ?? [];
  const demo = DEMO_STATES.find((d) => d.id === id) ?? DEMO_STATES.find((d) => d.id === DEFAULT_DEMO)!;
  const offered = items.some((item) => item.id === Number(itemId) && item.supplierName !== null);
  return offered ? reduce(demo.state, { type: 'askReplacement', itemId: Number(itemId) }) : demo.state;
}

const noOffer = { unitPriceKopecks: null, lineTotalKopecks: null, shippingEta: null };

/** Какие предложения видит покупатель на этом этапе. */
export function visibleItems(state: OrderState, items: OrderItem[]): OrderItem[] {
  if (state.stage === 'received') {
    return items.map((item) => ({ ...item, ...noOffer, supplierName: null, supplierSku: null }));
  }
  return items.map((item) => (item.id === state.replacing ? { ...item, ...noOffer } : item));
}
