import { toInputDate } from './constants';

function downloadBlob(filename, blob) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

function csvCell(value) {
  const text = value == null ? '' : String(value);
  if (/[",\n]/.test(text)) return `"${text.replace(/"/g, '""')}"`;
  return text;
}

function billRows(bills) {
  const rows = [['Record', 'Title', 'Category', 'Amount', 'Due date', 'Status', 'Paid on', 'Recurrence', 'Note']];
  for (const bill of bills) {
    rows.push([
      'Bill',
      bill.title,
      bill.category,
      bill.amount,
      toInputDate(bill.dueDate),
      bill.displayStatus || bill.status,
      bill.paidAt ? toInputDate(bill.paidAt) : '',
      bill.recurrence || 'none',
      bill.note || '',
    ]);
    for (const entry of bill.paymentHistory || []) {
      rows.push([
        'Payment',
        bill.title,
        bill.category,
        entry.amount,
        entry.dueDate ? toInputDate(entry.dueDate) : toInputDate(bill.dueDate),
        'paid',
        entry.paidAt ? toInputDate(entry.paidAt) : '',
        bill.recurrence || 'none',
        entry.note || '',
      ]);
    }
  }
  return rows;
}

export function exportBillsCsv(bills) {
  const csv = billRows(bills)
    .map((row) => row.map(csvCell).join(','))
    .join('\n');
  downloadBlob('billbuddy-bills.csv', new Blob([csv], { type: 'text/csv;charset=utf-8' }));
}

function pdfEscape(text) {
  return String(text).replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
}

export function exportBillsPdf(bills) {
  const lines = ['BillBuddy export', ''];
  if (!bills.length) lines.push('No bills to export.');
  for (const bill of bills) {
    lines.push(
      `${bill.title}  |  ${bill.category}  |  ${bill.amount}  |  due ${toInputDate(bill.dueDate)}  |  ${bill.displayStatus || bill.status}`
    );
    for (const entry of bill.paymentHistory || []) {
      lines.push(`    Payment ${entry.amount} on ${entry.paidAt ? toInputDate(entry.paidAt) : '-'}`);
    }
  }

  const pageSize = 24;
  const pages = [];
  for (let index = 0; index < lines.length; index += pageSize) {
    pages.push(lines.slice(index, index + pageSize));
  }
  if (!pages.length) pages.push(['BillBuddy export']);

  const fontId = 3;
  let nextId = 4;
  const pageIds = [];
  const body = new Map();
  body.set(fontId, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>');

  for (const pageLines of pages) {
    const pageId = nextId;
    const contentId = nextId + 1;
    nextId += 2;
    pageIds.push(pageId);
    const commands = ['BT', '/F1 11 Tf', '48 760 Td', '14 TL'];
    pageLines.forEach((line, lineIndex) => {
      const text = pdfEscape(line).slice(0, 110);
      commands.push(lineIndex === 0 ? `(${text}) Tj` : `T* (${text}) Tj`);
    });
    commands.push('ET');
    const stream = commands.join('\n');
    body.set(contentId, `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`);
    body.set(
      pageId,
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents ${contentId} 0 R /Resources << /Font << /F1 ${fontId} 0 R >> >> >>`
    );
  }

  body.set(1, '<< /Type /Catalog /Pages 2 0 R >>');
  body.set(2, `<< /Type /Pages /Count ${pageIds.length} /Kids [${pageIds.map((id) => `${id} 0 R`).join(' ')}] >>`);

  const maxId = Math.max(...body.keys());
  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  for (let id = 1; id <= maxId; id += 1) {
    offsets[id] = pdf.length;
    pdf += `${id} 0 obj\n${body.get(id)}\nendobj\n`;
  }
  const xref = pdf.length;
  pdf += `xref\n0 ${maxId + 1}\n`;
  pdf += '0000000000 65535 f \n';
  for (let id = 1; id <= maxId; id += 1) {
    pdf += `${String(offsets[id]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer << /Size ${maxId + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  downloadBlob('billbuddy-bills.pdf', new Blob([pdf], { type: 'application/pdf' }));
}

export function exportBackup({ profile, prefs, categories, bills }) {
  const payload = {
    version: 1,
    exportedAt: new Date().toISOString(),
    profile,
    prefs: {
      ...prefs,
      appLockEnabled: false,
      biometricEnabled: false,
    },
    categories,
    bills: bills.map((bill) => ({
      title: bill.title,
      amount: bill.amount,
      category: bill.category,
      dueDate: bill.dueDate,
      status: bill.status,
      note: bill.note || '',
      recurrence: bill.recurrence || 'none',
    })),
  };
  downloadBlob(
    'billbuddy-backup.json',
    new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' })
  );
}
