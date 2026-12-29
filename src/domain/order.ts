import raw from '../data/order.json';

export interface OrderItem {
  id: number;
  clientName: string;
  supplierName: string | null;
  supplierSku: string | null;
  quantity: number;
  unit: string;
  unitPriceKopecks: number | null;
  lineTotalKopecks: number | null;
  shippingEta: string | null;
}

/** Позиция, по которой есть предложение: цена и товар точно заполнены. */
export interface PricedItem extends OrderItem {
  supplierName: string;
  unitPriceKopecks: number;
  lineTotalKopecks: number;
}

export const order = raw;
export const orderItems: OrderItem[] = raw.items;

export function isPriced(item: OrderItem): item is PricedItem {
  return item.supplierName !== null && item.unitPriceKopecks !== null && item.lineTotalKopecks !== null;
}

/** Деньги считаем в целых копейках, чтобы не ловить ошибки округления. */
export function sumKopecks(items: OrderItem[]): number {
  return items.filter(isPriced).reduce((sum, item) => sum + item.unitPriceKopecks * item.quantity, 0);
}

export interface ShippingGroup {
  /** null, если поставщик ещё не назвал срок. */
  eta: string | null;
  items: PricedItem[];
}

/** Сроки у товаров разные, поэтому заказ едет частями. Товары без срока идут последней частью. */
export function groupByShipping(items: OrderItem[]): ShippingGroup[] {
  const groups = new Map<string | null, PricedItem[]>();
  for (const item of items.filter(isPriced)) {
    groups.set(item.shippingEta, [...(groups.get(item.shippingEta) ?? []), item]);
  }
  return [...groups]
    .map(([eta, grouped]) => ({ eta, items: grouped }))
    .sort((a, b) => Number(a.eta === null) - Number(b.eta === null));
}
