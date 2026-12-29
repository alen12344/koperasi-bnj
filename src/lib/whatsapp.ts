/**
 * Modul WhatsApp Terpisah (Gratis via wa.me)
 * Dirancang modular agar mudah diganti ke WhatsApp API berbayar di masa depan.
 */

import { formatRupiah, ORDER_STATUS_LABELS } from './format';
import type { OrderStatus } from '@/types/database';

/**
 * Normalisasi nomor HP Indonesia menjadi format 628xxx (tanpa +, spasi, atau tanda hubung)
 */
export function normalizeWhatsAppNumber(phone: string | null | undefined): string {
  if (!phone) return '';
  let cleaned = phone.replace(/\D/g, '');
  if (cleaned.startsWith('0')) {
    cleaned = '62' + cleaned.slice(1);
  } else if (cleaned.startsWith('8')) {
    cleaned = '62' + cleaned;
  }
  return cleaned;
}

/**
 * Membuat URL wa.me dengan pesan ter-encode
 */
export function buildWhatsAppUrl(phone: string, message: string): string {
  const normalized = normalizeWhatsAppNumber(phone);
  const encoded = encodeURIComponent(message);
  return `https://wa.me/${normalized}?text=${encoded}`;
}

export interface AdminConfirmationPayload {
  adminPhone: string;
  template: string;
  invoiceNumber: string;
  customerName: string;
  totalAmount: number;
  paymentMethodName: string;
  proofUrl?: string | null;
}

/**
 * ALUR 1: Pesan konfirmasi pembayaran dari Pelanggan -> Admin
 */
export function createAdminConfirmationLink(payload: AdminConfirmationPayload): string {
  const replacements: Record<string, string> = {
    '{invoice}': payload.invoiceNumber,
    '{nama}': payload.customerName,
    '{total}': formatRupiah(payload.totalAmount),
    '{metode}': payload.paymentMethodName,
    '{link_bukti}': payload.proofUrl || '(Belum ada / COD)',
  };

  let message = payload.template;
  for (const [key, value] of Object.entries(replacements)) {
    message = message.split(key).join(value);
  }

  return buildWhatsAppUrl(payload.adminPhone, message);
}

export interface CustomerNotificationPayload {
  customerPhone: string;
  template: string;
  customerName: string;
  invoiceNumber: string;
  orderStatus: OrderStatus;
  courierName?: string | null;
  trackingNumber?: string | null;
  invoiceUrl: string;
}

/**
 * ALUR 2: Pesan notifikasi status/resi dari Admin -> Pelanggan
 */
export function createCustomerNotificationLink(payload: CustomerNotificationPayload): string {
  const resiText =
    payload.courierName || payload.trackingNumber
      ? `${payload.courierName || 'Kurir'} (${payload.trackingNumber || '-'})`
      : 'Belum ada / Ambil di Tempat';

  const replacements: Record<string, string> = {
    '{nama}': payload.customerName,
    '{invoice}': payload.invoiceNumber,
    '{status}': ORDER_STATUS_LABELS[payload.orderStatus] || payload.orderStatus,
    '{resi}': resiText,
    '{link_invoice}': payload.invoiceUrl,
  };

  let message = payload.template;
  for (const [key, value] of Object.entries(replacements)) {
    message = message.split(key).join(value);
  }

  return buildWhatsAppUrl(payload.customerPhone, message);
}
