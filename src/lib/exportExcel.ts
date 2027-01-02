/**
 * Utilitas Ekspor ke Excel (.xls) tanpa library berbayar/berat.
 * Menghasilkan file HTML-table yang dibuka rapi oleh Microsoft Excel.
 */

export interface ExcelTableSection {
  heading: string;
  columns: string[];
  rows: (string | number)[][];
}

function escapeHtml(val: string | number): string {
  return String(val)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function downloadExcelReport(
  filename: string,
  title: string,
  subtitle: string,
  sections: ExcelTableSection[]
) {
  const tablesHtml = sections
    .map((sec) => {
      const ths = sec.columns
        .map(
          (col) =>
            `<th style="background-color:#2F6FD0;color:#FFFFFF;font-weight:bold;padding:8px;border:1px solid #CBD5E1;text-align:left;">${escapeHtml(
              col
            )}</th>`
        )
        .join('');

      const trs = sec.rows
        .map((row) => {
          const tds = row
            .map((cell) => {
              const isNum = typeof cell === 'number';
              return `<td style="padding:6px 8px;border:1px solid #E2E8F0;${
                isNum ? 'text-align:right;' : ''
              }">${escapeHtml(cell)}</td>`;
            })
            .join('');
          return `<tr>${tds}</tr>`;
        })
        .join('');

      return `
        <h3 style="margin-top:16px;margin-bottom:6px;font-family:Arial,sans-serif;">${escapeHtml(
          sec.heading
        )}</h3>
        <table style="border-collapse:collapse;width:100%;font-family:Arial,sans-serif;font-size:12px;">
          <thead><tr>${ths}</tr></thead>
          <tbody>${trs}</tbody>
        </table>
      `;
    })
    .join('');

  const html = `
    <html xmlns:o="urn:schemas-microsoft-com:office:office"
          xmlns:x="urn:schemas-microsoft-com:office:excel"
          xmlns="http://www.w3.org/TR/REC-html40">
      <head>
        <meta charset="utf-8" />
      </head>
      <body>
        <h2 style="font-family:Arial,sans-serif;color:#1F2937;margin-bottom:2px;">${escapeHtml(
          title
        )}</h2>
        <p style="font-family:Arial,sans-serif;color:#64748B;font-size:12px;margin-top:0;">${escapeHtml(
          subtitle
        )}</p>
        ${tablesHtml}
      </body>
    </html>
  `;

  const blob = new Blob(['\uFEFF' + html], {
    type: 'application/vnd.ms-excel;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename.endsWith('.xls') ? filename : `${filename}.xls`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
