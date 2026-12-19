const STORAGE_KEYS = {
  ORDERS: 'khanh_nhan_orders_v2',
  DEBTS: 'khanh_nhan_debts_v2',
  IMG_OVERRIDES: 'khanh_nhan_img_overrides_v1',
  PRICE_OVERRIDES: 'khanh_nhan_price_overrides_v1',
  CUSTOM_PRODUCTS: 'khanh_nhan_custom_products_v1',
  PRODUCT_OVERRIDES: 'khanh_nhan_product_overrides_v1',
  PIN: 'khanh_nhan_admin_pin_v2',
  THEME: 'khanh_nhan_theme',
  TABLE: 'khanh_nhan_table',
};

const safeGet = (key, fallback) => {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
};

const safeSet = (key, val) => {
  try {
    localStorage.setItem(key, JSON.stringify(val));
  } catch {}
};

class OrderSyncService {
  constructor() {
    this.listeners = new Set();
    this.channel = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('khanh_nhan_realtime_v2') : null;
    if (this.channel) {
      this.channel.onmessage = (e) => this.emit(e.data);
    }
    window.addEventListener('storage', (e) => {
      if (e.key === STORAGE_KEYS.ORDERS) this.emit({ type: 'ORDERS_UPDATED', isNewOrder: true });
      if (e.key === STORAGE_KEYS.DEBTS) this.emit({ type: 'DEBTS_UPDATED' });
      if (e.key === STORAGE_KEYS.IMG_OVERRIDES) this.emit({ type: 'IMAGES_UPDATED' });
      if (e.key === STORAGE_KEYS.PRICE_OVERRIDES) this.emit({ type: 'PRICES_UPDATED' });
      if (e.key === STORAGE_KEYS.CUSTOM_PRODUCTS || e.key === STORAGE_KEYS.PRODUCT_OVERRIDES) {
        this.emit({ type: 'PRODUCTS_UPDATED' });
      }
    });
  }
  subscribe(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }
  emit(payload) {
    this.listeners.forEach((fn) => fn(payload));
  }
  broadcast(payload) {
    try { this.channel?.postMessage(payload); } catch {}
    this.emit(payload);
  }
  getOrders() { return safeGet(STORAGE_KEYS.ORDERS, []); }
  saveOrders(list, isNewOrder = false) {
    safeSet(STORAGE_KEYS.ORDERS, list);
    this.broadcast({ type: 'ORDERS_UPDATED', isNewOrder });
  }
  getDebts() { return safeGet(STORAGE_KEYS.DEBTS, []); }
  saveDebts(list) {
    safeSet(STORAGE_KEYS.DEBTS, list);
    this.broadcast({ type: 'DEBTS_UPDATED' });
  }
  getImageOverrides() { return safeGet(STORAGE_KEYS.IMG_OVERRIDES, {}); }
  saveImageOverrides(map) {
    safeSet(STORAGE_KEYS.IMG_OVERRIDES, map);
    this.broadcast({ type: 'IMAGES_UPDATED' });
  }
  getPriceOverrides() { return safeGet(STORAGE_KEYS.PRICE_OVERRIDES, {}); }
  savePriceOverrides(map) {
    safeSet(STORAGE_KEYS.PRICE_OVERRIDES, map);
    this.broadcast({ type: 'PRICES_UPDATED' });
  }
  getCustomProducts() { return safeGet(STORAGE_KEYS.CUSTOM_PRODUCTS, []); }
  saveCustomProducts(list) {
    safeSet(STORAGE_KEYS.CUSTOM_PRODUCTS, list);
    this.broadcast({ type: 'PRODUCTS_UPDATED' });
  }
  getProductOverrides() { return safeGet(STORAGE_KEYS.PRODUCT_OVERRIDES, {}); }
  saveProductOverrides(map) {
    safeSet(STORAGE_KEYS.PRODUCT_OVERRIDES, map);
    this.broadcast({ type: 'PRODUCTS_UPDATED' });
  }
  exportBackup() {
    return {
      app: 'Khánh Nhân QR Menu',
      version: 4,
      exportedAt: new Date().toISOString(),
      orders: this.getOrders(),
      debts: this.getDebts(),
      imageOverrides: this.getImageOverrides(),
      priceOverrides: this.getPriceOverrides(),
      customProducts: this.getCustomProducts(),
      productOverrides: this.getProductOverrides(),
    };
  }
  importBackup(data) {
    if (!data || typeof data !== 'object') throw new Error('File sao lưu không hợp lệ');
    if (Array.isArray(data.orders)) safeSet(STORAGE_KEYS.ORDERS, data.orders);
    if (Array.isArray(data.debts)) safeSet(STORAGE_KEYS.DEBTS, data.debts);
    if (data.imageOverrides && typeof data.imageOverrides === 'object') safeSet(STORAGE_KEYS.IMG_OVERRIDES, data.imageOverrides);
    if (data.priceOverrides && typeof data.priceOverrides === 'object') safeSet(STORAGE_KEYS.PRICE_OVERRIDES, data.priceOverrides);
    if (Array.isArray(data.customProducts)) safeSet(STORAGE_KEYS.CUSTOM_PRODUCTS, data.customProducts);
    if (data.productOverrides && typeof data.productOverrides === 'object') safeSet(STORAGE_KEYS.PRODUCT_OVERRIDES, data.productOverrides);
    this.broadcast({ type: 'BACKUP_RESTORED' });
  }
  getPin() { return safeGet(STORAGE_KEYS.PIN, '1234'); }
  setPin(pin) { safeSet(STORAGE_KEYS.PIN, String(pin)); }
  getTheme() { return safeGet(STORAGE_KEYS.THEME, 'dark'); }
  setTheme(t) { safeSet(STORAGE_KEYS.THEME, t); }
  getTable() { return safeGet(STORAGE_KEYS.TABLE, ''); }
  setTable(t) { safeSet(STORAGE_KEYS.TABLE, t); }
}

export const syncService = new OrderSyncService();

export const playTingSound = () => {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const gain = ctx.createGain();
    osc1.type = 'sine';
    osc2.type = 'triangle';
    osc1.frequency.setValueAtTime(1046.5, now);
    osc2.frequency.setValueAtTime(1567.98, now + 0.08);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(0.22, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.65);
    osc1.connect(gain);
    osc2.connect(gain);
    gain.connect(ctx.destination);
    osc1.start(now);
    osc2.start(now + 0.08);
    osc1.stop(now + 0.65);
    osc2.stop(now + 0.65);
  } catch {}
};

export const pad2 = (n) => String(n).padStart(2, '0');
export const formatDateKey = (d) => `${pad2(d.getDate())}/${pad2(d.getMonth() + 1)}/${d.getFullYear()}`;
export const formatTimeHM = (d) => `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
export const formatFullDateTime = (d) => `${formatDateKey(d)} ${formatTimeHM(d)}`;
