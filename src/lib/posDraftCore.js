/**
 * Helper murni untuk fitur Hold / Draft Keranjang POS berbasis localStorage per shift kasir.
 * Draft hanya menyimpan snapshot keranjang tanpa memotong stok database.
 */

export function getPosDraftStorageKey(userId, shiftId) {
  const uid = Number(userId);
  const sid = Number(shiftId);
  if (!Number.isSafeInteger(uid) || uid <= 0) return null;
  if (!Number.isSafeInteger(sid) || sid <= 0) return null;
  return `freshstock_pos_drafts_u${uid}_s${sid}`;
}

export function loadPosDraftsFromStorage(storage, storageKey) {
  if (!storage || !storageKey) return [];
  try {
    const raw = storage.getItem(storageKey);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function savePosDraftsToStorage(storage, storageKey, drafts) {
  if (!storage || !storageKey) return false;
  try {
    storage.setItem(storageKey, JSON.stringify(Array.isArray(drafts) ? drafts : []));
    return true;
  } catch {
    return false;
  }
}

export function createPosDraft({
  cart = [],
  idPelanggan = "",
  customerName = "Pelanggan Umum",
  metode = "Tunai",
  label = "",
}) {
  if (!Array.isArray(cart) || cart.length === 0) {
    throw new Error("Keranjang kosong tidak dapat disimpan ke draft.");
  }

  const items = cart
    .map((item) => {
      const jumlah = Math.max(1, Math.floor(Number(item.jumlah) || 1));
      const hargaJual = Number(item.harga_jual) || 0;
      return {
        id_produk: Number(item.id_produk),
        nama_produk: String(item.nama_produk || "Produk"),
        satuan: String(item.satuan || "pcs"),
        harga_jual: hargaJual,
        jumlah,
      };
    })
    .filter((item) => Number.isSafeInteger(item.id_produk) && item.id_produk > 0);

  if (items.length === 0) {
    throw new Error("Tidak ada item valid untuk disimpan ke draft.");
  }

  const total_qty = items.reduce((sum, item) => sum + item.jumlah, 0);
  const total_preview = items.reduce(
    (sum, item) => sum + item.harga_jual * item.jumlah,
    0
  );
  const cleanLabel = String(label || "").trim();
  const cleanCustomer = String(customerName || "").trim() || "Pelanggan Umum";

  return {
    id: `draft-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    label: cleanLabel || cleanCustomer,
    id_pelanggan: idPelanggan ? String(idPelanggan) : "",
    customer_name: cleanCustomer,
    metode: String(metode || "Tunai"),
    items,
    total_qty,
    total_preview,
    created_at: new Date().toISOString(),
  };
}

/**
 * Memulihkan draft ke format keranjang POS dengan memvalidasi ulang stok & harga terkini.
 */
export function restorePosDraft(draft, latestProducts = []) {
  if (!draft || !Array.isArray(draft.items)) {
    return { cart: [], idPelanggan: "", metode: "Tunai", warnings: [] };
  }

  const productMap = new Map(
    (Array.isArray(latestProducts) ? latestProducts : []).map((p) => [
      Number(p.id_produk),
      p,
    ])
  );

  const restoredCart = [];
  const warnings = [];

  for (const item of draft.items) {
    const live = productMap.get(Number(item.id_produk));
    const available = Number(live?.stok_tersedia) || 0;
    if (!live || live.is_active === false || available <= 0) {
      warnings.push(
        `${item.nama_produk} dihapus karena stok habis atau produk nonaktif.`
      );
      continue;
    }

    const requested = Math.max(1, Math.floor(Number(item.jumlah) || 1));
    const finalQty = Math.min(requested, available);
    if (finalQty < requested) {
      warnings.push(
        `Jumlah ${live.nama_produk} disesuaikan menjadi ${finalQty} (stok tersisa ${available}).`
      );
    }

    restoredCart.push({
      id_produk: Number(live.id_produk),
      nama_produk: live.nama_produk,
      satuan: live.satuan,
      harga_jual: Number(live.harga_jual),
      stok_tersedia: available,
      jumlah: finalQty,
    });
  }

  return {
    cart: restoredCart,
    idPelanggan: draft.id_pelanggan ? String(draft.id_pelanggan) : "",
    metode: String(draft.metode || "Tunai"),
    warnings,
  };
}
