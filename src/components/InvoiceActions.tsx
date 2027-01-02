'use client';

import { Printer, FileSpreadsheet } from 'lucide-react';
import { downloadExcelReport } from '@/lib/exportExcel';
import { ORDER_STATUS_LABELS, PAYMENT_STATUS_LABELS } from '@/lib/format';
import type { Order } from '@/types/database';

export function InvoiceActions({ order }: { order: Order }) {
  function handleExcel() {
    downloadExcelReport(
      `${order.invoice_number}.xls`,
      `Invoice ${order.invoice_number} — Koperasi BNJ`,
      `Pelanggan: ${order.customer_name} (${order.customer_whatsapp}) | Status Bayar: ${
        PAYMENT_STATUS_LABELS[order.payment_status]
      } | Status Pesanan: ${ORDER_STATUS_LABELS[order.order_status]}`,
      [
        {
          heading: 'Rincian Produk',
          columns: ['Produk', 'Satuan', 'Harga (Rp)', 'Jumlah', 'Subtotal (Rp)'],
          rows: (order.items || []).map((it) => [
            it.variant_name ? `${it.product_name} (${it.variant_name})` : it.product_name,
            it.unit,
            it.sell_price,
            it.quantity,
            it.subtotal,
          ]),
        },
        {
          heading: 'Ringkasan Pembayaran',
          columns: ['Keterangan', 'Nominal (Rp)'],
          rows: [
            ['Subtotal Produk', order.subtotal],
            ['Ongkos Kirim', order.shipping_fee],
            ['Total Tagihan', order.total_amount],
          ],
        },
      ]
    );
  }

  return (
    <div className="flex flex-wrap gap-2">
      <button
        type="button"
        onClick={() => window.print()}
        className="px-4 py-2.5 rounded-xl bg-[#4A90E2] hover:bg-[#2F6FD0] text-white text-sm font-semibold inline-flex items-center gap-2 shadow-xs cursor-pointer"
      >
        <Printer className="w-4 h-4" />
        <span>Cetak / Simpan PDF</span>
      </button>
      <button
        type="button"
        onClick={handleExcel}
        className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold inline-flex items-center gap-2 shadow-xs cursor-pointer"
      >
        <FileSpreadsheet className="w-4 h-4" />
        <span>Download Excel</span>
      </button>
    </div>
  );
}
