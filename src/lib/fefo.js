import { withTransaction } from "./db";
import {
  BusinessError,
  CANCEL_TYPES,
  METODE_PEMBAYARAN_LIST,
  executeBatchStockAdjustment,
  executeCancelTransaction,
  executeSaleTransaction,
  recordAuditLog,
  recordStockMovement,
} from "./fefoCore";

export {
  BusinessError,
  CANCEL_TYPES,
  METODE_PEMBAYARAN_LIST,
  recordAuditLog,
  recordStockMovement,
};

/**
 * Membuat transaksi penjualan secara atomik dengan penguncian shift, idempotency,
 * alokasi batch FEFO, dan penguncian baris FOR UPDATE.
 */
export async function createSaleTransaction(params) {
  return executeSaleTransaction(withTransaction, params);
}

/**
 * Membatalkan / void / refund transaksi berhasil dan mengembalikan stok secara atomik.
 */
export async function cancelSaleTransaction(
  idTransaksi,
  idPengguna = null,
  options = {}
) {
  return executeCancelTransaction(withTransaction, idTransaksi, idPengguna, options);
}

/**
 * Memusnahkan atau menyesuaikan stok tersisa sebuah batch secara atomik.
 */
export async function adjustBatchStock(params) {
  return executeBatchStockAdjustment(withTransaction, params);
}
