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
  supplierSku: string;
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
  eta: string;
  items: PricedItem[];
}

/** Сроки у товаров разные, поэтому заказ едет частями. */
export function groupByShipping(items: OrderItem[]): ShippingGroup[] {
  const groups = new Map<string, PricedItem[]>();
  for (const item of items.filter(isPriced)) {
    if (!item.shippingEta) continue;
    groups.set(item.shippingEta, [...(groups.get(item.shippingEta) ?? []), item]);
  }
  return [...groups].map(([eta, grouped]) => ({ eta, items: grouped }));
}
