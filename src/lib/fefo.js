import { withTransaction } from "./db";
import {
  BusinessError,
  METODE_PEMBAYARAN_LIST,
  executeBatchStockAdjustment,
  executeCancelTransaction,
  executeSaleTransaction,
  recordStockMovement,
} from "./fefoCore";

export { BusinessError, METODE_PEMBAYARAN_LIST, recordStockMovement };

/**
 * Membuat transaksi penjualan secara atomik dengan alokasi batch FEFO
 * (First Expired, First Out) dan penguncian baris FOR UPDATE.
 */
export async function createSaleTransaction(params) {
  return executeSaleTransaction(withTransaction, params);
}

/**
 * Membatalkan transaksi berhasil dan mengembalikan stok ke batch asal secara atomik.
 */
export async function cancelSaleTransaction(idTransaksi, idPengguna = null) {
  return executeCancelTransaction(withTransaction, idTransaksi, idPengguna);
}

/**
 * Memusnahkan atau menyesuaikan stok tersisa sebuah batch secara atomik.
 */
export async function adjustBatchStock(params) {
  return executeBatchStockAdjustment(withTransaction, params);
}
