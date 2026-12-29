import { order } from './order';

export type InvoiceKind = 'draft' | 'final';

const { number, filename } = order.invoice;

export const INVOICES = {
  draft: { file: 'invoice-draft.pdf', saveAs: `Предварительный счёт ${number}.pdf`, label: 'Предварительный счёт, PDF' },
  final: { file: filename, saveAs: `Счёт ${number}.pdf`, label: 'Скачать счёт, PDF' },
} as const satisfies Record<InvoiceKind, object>;
