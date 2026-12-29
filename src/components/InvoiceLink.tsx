import type { InvoiceKind } from '../domain/invoices';
import { INVOICES } from '../domain/invoices';

export function InvoiceLink({ kind, main = false }: { kind: InvoiceKind; main?: boolean }) {
  const { file, saveAs, label } = INVOICES[kind];
  return (
    <a className={main ? 'btn' : 'btn btn-quiet'} href={`./${file}`} download={saveAs}>
      {label}
    </a>
  );
}
