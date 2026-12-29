/**
 * Собирает public/invoice-demo.pdf из тех же данных, что показывает кабинет.
 * Так сумма в счёте не может разойтись с суммой на экране.
 */
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import fontkit from '@pdf-lib/fontkit';
import { PDFDocument, rgb } from 'pdf-lib';
import type { PDFFont } from 'pdf-lib';
import { formatMoney, positions } from '../src/domain/format';
import { isPriced, order, orderItems, sumKopecks } from '../src/domain/order';

const root = new URL('..', import.meta.url);
const INK = rgb(0.12, 0.14, 0.15);
const MUTED = rgb(0.34, 0.36, 0.38);
const LINE = rgb(0.8, 0.8, 0.77);
const [WIDTH, HEIGHT] = [595, 842];
const LEFT = 40;
const RIGHT = WIDTH - 40;

const pdf = await PDFDocument.create();
pdf.registerFontkit(fontkit);
pdf.setTitle(`Учебный счёт № ${order.invoice.number}`);
pdf.setCreationDate(new Date(0));
pdf.setModificationDate(new Date(0));
const regular = await pdf.embedFont(await readFile(new URL('assets/GolosText-Regular.ttf', root)), { subset: true });
const bold = await pdf.embedFont(await readFile(new URL('assets/GolosText-Bold.ttf', root)), { subset: true });
const page = pdf.addPage([WIDTH, HEIGHT]);

function text(value: string, x: number, y: number, size = 10, font: PDFFont = regular, color = INK) {
  page.drawText(value.replace(/\u00a0/g, ' '), { x, y, size, font, color });
}
function textRight(value: string, x: number, y: number, size = 10, font: PDFFont = regular) {
  const clean = value.replace(/\u00a0/g, ' ');
  text(clean, x - font.widthOfTextAtSize(clean, size), y, size, font);
}
function rule(y: number, thickness = 0.7, color = LINE) {
  page.drawLine({ start: { x: LEFT, y }, end: { x: RIGHT, y }, thickness, color });
}
function wrap(value: string, width: number, size: number): string[] {
  const lines: string[] = [];
  let line = '';
  for (const word of value.split(' ')) {
    const next = line ? `${line} ${word}` : word;
    if (line && regular.widthOfTextAtSize(next, size) > width) {
      lines.push(line);
      line = word;
    } else line = next;
  }
  return [...lines, line];
}

let y = HEIGHT - 60;
text(`Счёт № ${order.invoice.number}`, LEFT, y, 22, bold);
y -= 20;
text(`Заявка № ${order.number}. ${order.invoice.note}`, LEFT, y, 10, regular, MUTED);

y -= 34;
const { payer } = order;
for (const [label, value] of [
  ['Плательщик', payer.name],
  ['ИНН / КПП', `${payer.inn} / ${payer.kpp}`],
  ['Адрес', payer.address],
  ['Почта', payer.email],
]) {
  text(label, LEFT, y, 10, regular, MUTED);
  text(value, LEFT + 90, y);
  y -= 16;
}

const col = { name: LEFT + 24, qty: 380, price: 465, sum: RIGHT };
y -= 18;
text('№', LEFT, y, 9, regular, MUTED);
text('Товар', col.name, y, 9, regular, MUTED);
textRight('Количество', col.qty, y, 9);
textRight('Цена', col.price, y, 9);
textRight('Сумма', col.sum, y, 9);
y -= 8;
rule(y, 1.2, INK);

const priced = orderItems.filter(isPriced);
for (const item of priced) {
  y -= 16;
  text(String(item.id), LEFT, y);
  textRight(`${item.quantity} ${item.unit}`, col.qty, y);
  textRight(formatMoney(item.unitPriceKopecks), col.price, y);
  textRight(formatMoney(item.lineTotalKopecks), col.sum, y);
  for (const line of wrap(item.supplierName, 262, 10)) {
    text(line, col.name, y);
    y -= 13;
  }
  text(`${item.supplierSku}, отгрузка через ${item.shippingEta}`, col.name, y, 8, regular, MUTED);
  y -= 9;
  rule(y);
}

y -= 26;
text(`Итого за ${positions(priced.length)}`, LEFT, y, 13, bold);
textRight(formatMoney(sumKopecks(orderItems)), col.sum, y, 13, bold);

for (const item of orderItems.filter((i) => !isPriced(i))) {
  y -= 28;
  text(`Позиция ${item.id} (${item.clientName}, ${item.quantity} ${item.unit}) в счёт не входит: цены на неё пока нет.`, LEFT, y, 9, regular, MUTED);
}
y -= 14;
text('НДС не указан: в учебных данных его нет.', LEFT, y, 9, regular, MUTED);

await mkdir(new URL('public/', root), { recursive: true });
await writeFile(new URL(`public/${order.invoice.filename}`, root), await pdf.save());
console.log(`public/${order.invoice.filename}: ${formatMoney(sumKopecks(orderItems))}`);
