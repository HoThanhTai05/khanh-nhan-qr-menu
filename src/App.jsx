import React, { useEffect, useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import confetti from 'canvas-confetti';
import {
  CupSoda, MapPin, ChevronDown, ReceiptText, QrCode, ShieldCheck, Sun, Moon,
  Search, X, Plus, Minus, ShoppingBag, Trash2, Send, CheckCircle2, ChevronUp, Info
} from 'lucide-react';
import {
  CATEGORIES, QUICK_NOTES, formatVND, getAllMenuItems, getCurrentVariantPrice,
  getItemPricing, getItemVariants, hasOrderPriceDrift, normalizeText
} from './data/menu';
import { formatDateKey, formatFullDateTime, playTingSound, syncService } from './services/orderSyncService';
import SmartImage from './components/SmartImage';
import QrManagerModal from './components/QrManagerModal';
import AdminDashboard from './components/AdminDashboard';

const STATUS_BADGE = {
  pending: { label: 'Chờ xác nhận', cls: 'bg-amber-500/20 text-amber-500 border-amber-500/35' },
  preparing: { label: 'Đang làm / Mang ra', cls: 'bg-sky-500/20 text-sky-400 border-sky-500/35' },
  completed: { label: 'Hoàn thành (Đã thu)', cls: 'bg-emerald-500/20 text-emerald-400 border-emerald-500/35' },
  debt: { label: 'Đã chuyển Ghi nợ', cls: 'bg-rose-500/20 text-rose-400 border-rose-500/35' },
};

export default function App() {
  const [dark, setDark] = useState(() => syncService.getTheme() !== 'light');
  const [mode, setMode] = useState('customer'); // 'customer' | 'admin'
  const [activeCat, setActiveCat] = useState('all');
  const [search, setSearch] = useState('');
  const [table, setTable] = useState(() => {
    const ban = new URLSearchParams(window.location.search).get('ban');
    if (ban && ban.trim()) {
      const clean = ban.trim();
      const label = /^\d+$/.test(clean) ? `Bàn ${clean}` : clean;
      syncService.setTable(label);
      return label;
    }
    return syncService.getTable();
  });

  const [cart, setCart] = useState([]);
  const [orders, setOrders] = useState(() => syncService.getOrders());
  const [debts, setDebts] = useState(() => syncService.getDebts());
  const [imageOverrides, setImageOverrides] = useState(() => syncService.getImageOverrides());
  const [priceOverrides, setPriceOverrides] = useState(() => syncService.getPriceOverrides());
  const [customProducts, setCustomProducts] = useState(() => syncService.getCustomProducts());
  const [productOverrides, setProductOverrides] = useState(() => syncService.getProductOverrides());

  const [detailItem, setDetailItem] = useState(null);
  const [detailVariantKey, setDetailVariantKey] = useState('unit');
  const [detailQty, setDetailQty] = useState(1);
  const [detailNotes, setDetailNotes] = useState([]);
  const [detailCustomNote, setDetailCustomNote] = useState('');

  const [cartOpen, setCartOpen] = useState(false);
  const [tableModalOpen, setTableModalOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [qrOpen, setQrOpen] = useState(false);
  const [receipt, setReceipt] = useState(null);
  const [generalNote, setGeneralNote] = useState('');
  const [badgeBounce, setBadgeBounce] = useState(0);

  // Admin PIN & sound
  const [pinModal, setPinModal] = useState(null); // null | 'login' | 'change'
  const [pinInput, setPinInput] = useState('');
  const [pinErr, setPinErr] = useState('');
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [toast, setToast] = useState('');

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast((cur) => (cur === msg ? '' : cur)), 2400);
  };

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
    syncService.setTheme(dark ? 'dark' : 'light');
  }, [dark]);

  useEffect(() => {
    return syncService.subscribe((evt) => {
      setOrders(syncService.getOrders());
      setDebts(syncService.getDebts());
      setImageOverrides(syncService.getImageOverrides());
      setPriceOverrides(syncService.getPriceOverrides());
      setCustomProducts(syncService.getCustomProducts());
      setProductOverrides(syncService.getProductOverrides());
      if (evt?.isNewOrder && mode === 'admin') {
        if (soundEnabled) playTingSound();
        showToast('🔔 Có đơn gọi món mới vừa gửi tới!');
      }
    });
  }, [mode, soundEnabled]);

  const allMenuItems = useMemo(
    () => getAllMenuItems(customProducts, productOverrides),
    [customProducts, productOverrides]
  );

  const filteredItems = useMemo(() => {
    const q = normalizeText(search.trim());
    return allMenuItems.filter((item) => {
      const okCat = activeCat === 'all' || item.category === activeCat;
      const okSearch = !q || normalizeText(item.name).includes(q) || normalizeText(item.badge).includes(q);
      return okCat && okSearch;
    });
  }, [allMenuItems, activeCat, search]);

  const totalCount = cart.reduce((s, c) => s + c.qty, 0);
  const totalPrice = cart.reduce((s, c) => s + (c.unitPrice ?? c.price) * c.qty, 0);
  const pendingCount = orders.filter((o) => o.status === 'pending').length;

  const getItemCartQty = (id) => cart.filter((c) => c.itemId === id).reduce((s, c) => s + c.qty, 0);

  const selectTable = (label) => {
    setTable(label);
    syncService.setTable(label);
    setTableModalOpen(false);
    showToast(`Đã chọn ${label}`);
  };

  const openDetail = (item) => {
    const variants = getItemVariants(item, priceOverrides);
    setDetailItem(item);
    setDetailVariantKey(variants[0].key);
    setDetailQty(1);
    setDetailNotes([]);
    setDetailCustomNote('');
  };

  const addToCart = (item, qty = 1, note = '', variantKey = null) => {
    const variants = getItemVariants(item, priceOverrides);
    const chosenVar = variants.find((v) => v.key === variantKey) || variants[0];
    const unitPrice = chosenVar.price;
    const clean = note.trim();
    const key = `${item.id}::${chosenVar.key}::${clean}`;
    setCart((prev) => {
      const idx = prev.findIndex((x) => x.key === key);
      if (idx > -1) {
        const next = [...prev];
        const nextQty = next[idx].qty + qty;
        next[idx] = { ...next[idx], qty: nextQty, lineTotal: next[idx].unitPrice * nextQty };
        return next;
      }
      return [
        ...prev,
        {
          key,
          itemId: item.id,
          name: item.name,
          variantKey: chosenVar.key,
          variantLabel: variants.length > 1 ? chosenVar.label : '',
          unitPrice,
          price: unitPrice,
          image: item.image,
          qty,
          lineTotal: unitPrice * qty,
          note: clean,
        },
      ];
    });
    setBadgeBounce((b) => b + 1);
  };

  const updateCartQty = (key, delta) => {
    setCart((prev) =>
      prev
        .map((c) => {
          if (c.key !== key) return c;
          const nextQty = c.qty + delta;
          const up = c.unitPrice ?? c.price;
          return { ...c, qty: nextQty, lineTotal: up * nextQty };
        })
        .filter((c) => c.qty > 0)
    );
  };

  const handleSubmitOrder = () => {
    if (!cart.length) return;
    if (!table) {
      showToast('Vui lòng chọn số bàn trước khi gửi đơn!');
      setTableModalOpen(true);
      return;
    }
    const now = new Date();
    const snapshotItems = cart.map((c) => {
      const unitPrice = Number(c.unitPrice ?? c.price) || 0;
      return {
        itemId: c.itemId,
        name: c.name,
        variantKey: c.variantKey || 'unit',
        variantLabel: c.variantLabel || '',
        unitPrice,
        price: unitPrice,
        qty: c.qty,
        lineTotal: unitPrice * c.qty,
        note: c.note || '',
      };
    });
    const subtotal = snapshotItems.reduce((s, i) => s + i.lineTotal, 0);
    const order = {
      id: `ord_${Date.now()}_${Math.floor(Math.random() * 999)}`,
      code: `KN-${Math.floor(1000 + Math.random() * 9000)}`,
      table,
      createdAt: now.toISOString(),
      priceSnapshotAt: now.toISOString(),
      dateKey: formatDateKey(now),
      timeStr: formatFullDateTime(now),
      status: 'pending',
      items: snapshotItems,
      generalNote: generalNote.trim(),
      count: totalCount,
      subtotal,
      total: subtotal,
    };
    syncService.saveOrders([order, ...syncService.getOrders()], true);
    setCart([]);
    setGeneralNote('');
    setCartOpen(false);
    setReceipt(order);
    confetti({ particleCount: 65, spread: 70, origin: { y: 0.62 }, colors: ['#f59e0b', '#fb923c', '#fde047', '#ffffff'] });
  };

  const handlePinConfirm = () => {
    const val = pinInput.trim();
    if (pinModal === 'login') {
      if (val === syncService.getPin()) {
        setPinModal(null);
        setMode('admin');
        showToast('Đã vào chế độ Admin');
      } else {
        setPinErr('Mã PIN chưa đúng (mặc định: 1234).');
      }
    } else {
      if (val.length < 4) {
        setPinErr('Mã PIN cần ít nhất 4 ký tự.');
        return;
      }
      syncService.setPin(val);
      setPinModal(null);
      showToast('Đã cập nhật mã PIN mới!');
    }
  };

  const detailVariants = detailItem ? getItemVariants(detailItem, priceOverrides) : [];
  const activeDetailVariant = detailVariants.find((v) => v.key === detailVariantKey) || detailVariants[0];
  const detailPricing = detailItem ? getItemPricing(detailItem, priceOverrides) : null;

  return (
    <div className="min-h-screen relative">
      <div className="ambient-bg">
        <div className="ambient-orb-1" />
        <div className="ambient-orb-2" />
      </div>

      {/* Toast */}
      {toast && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-[70] px-4 py-2.5 rounded-2xl glass-strong border border-amber-500/40 text-xs font-bold shadow-xl flex items-center gap-2 max-w-[92vw]">
          <span className="w-2 h-2 rounded-full bg-amber-500 shrink-0" />
          <span className="truncate">{toast}</span>
        </div>
      )}

      {mode === 'admin' ? (
        <AdminDashboard
          dark={dark}
          onToggleTheme={() => setDark((d) => !d)}
          onExit={() => setMode('customer')}
          orders={orders}
          debts={debts}
          allMenuItems={allMenuItems}
          customProducts={customProducts}
          productOverrides={productOverrides}
          imageOverrides={imageOverrides}
          priceOverrides={priceOverrides}
          soundEnabled={soundEnabled}
          onToggleSound={() => setSoundEnabled((s) => !s)}
          onOpenChangePin={() => { setPinInput(''); setPinErr(''); setPinModal('change'); }}
          showToast={showToast}
        />
      ) : (
        <div className="relative z-10 max-w-3xl mx-auto min-h-screen flex flex-col pb-32">
          {/* Header */}
          <header className="sticky top-0 z-30 glass-strong border-b border-black/5 dark:border-white/10 px-4 py-3 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <img
                src="./logo.png"
                alt="Khánh Nhân"
                className="w-10 h-10 rounded-2xl object-cover shadow-glow shrink-0 border border-amber-500/40 bg-slate-950"
              />
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <h1 className="font-extrabold text-base sm:text-lg tracking-tight truncate">KHÁNH NHÂN</h1>
                  <span className="hidden sm:inline-flex px-1.5 py-0.5 rounded-md text-[10px] font-bold uppercase bg-amber-500/15 text-amber-500">QR Menu</span>
                </div>
                <button onClick={() => setTableModalOpen(true)} className="mt-0.5 inline-flex items-center gap-1 text-xs font-semibold text-amber-500">
                  <MapPin className="w-3.5 h-3.5" />
                  <span>{table || 'Chọn số bàn'}</span>
                  <ChevronDown className="w-3 h-3 opacity-75" />
                </button>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button onClick={() => setHistoryOpen(true)} title="Lịch sử đơn" className="relative w-9 h-9 rounded-xl glass-panel flex items-center justify-center">
                <ReceiptText className="w-4 h-4" />
                {orders.length > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-amber-500 text-slate-950 text-[10px] font-extrabold flex items-center justify-center">
                    {orders.length}
                  </span>
                )}
              </button>
              <button onClick={() => setQrOpen(true)} title="Quản lý mã QR" className="w-9 h-9 rounded-xl glass-panel flex items-center justify-center text-amber-500">
                <QrCode className="w-4 h-4" />
              </button>
              <button
                onClick={() => { setPinInput(''); setPinErr(''); setPinModal('login'); }}
                title="Chế độ Admin"
                className="relative w-9 h-9 rounded-xl glass-panel flex items-center justify-center text-emerald-500"
              >
                <ShieldCheck className="w-4 h-4" />
                {pendingCount > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-500 text-white text-[10px] font-extrabold flex items-center justify-center animate-pulse">
                    {pendingCount}
                  </span>
                )}
              </button>
              <button onClick={() => setDark((d) => !d)} className="w-9 h-9 rounded-xl glass-panel flex items-center justify-center">
                {dark ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
              </button>
            </div>
          </header>

          {/* Hero Banner */}
          <section className="px-4 pt-4">
            <div className="relative rounded-3xl overflow-hidden border border-black/10 dark:border-white/10 h-40 sm:h-48 shadow-xl">
              <img src="./hero.jpg" alt="Quán nước Khánh Nhân" className="w-full h-full object-cover" />
              <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/45 to-black/15 p-4 sm:p-5 flex flex-col justify-end">
                <div className="flex items-center gap-2 mb-1">
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-amber-500 text-slate-950">
                    <span className="w-1.5 h-1.5 rounded-full bg-slate-950 animate-pulse" /> Đang phục vụ
                  </span>
                  <span className="text-xs text-white/85 font-medium">{allMenuItems.length} món • Ảnh thực tế sắc nét</span>
                </div>
                <h2 className="text-xl sm:text-2xl font-extrabold text-white tracking-tight">Quán Nước Khánh Nhân</h2>
                <p className="text-xs sm:text-sm text-white/80 mt-0.5">Chạm ảnh món để chọn Lẻ / Lốc / Thùng & ghi chú đá — Gửi đơn trực tiếp tới quầy.</p>
              </div>
            </div>
          </section>

          {/* Unselected Table Prompt */}
          {!table && (
            <div className="px-4 pt-3">
              <div className="rounded-2xl bg-amber-500/12 border border-amber-500/30 px-3.5 py-2.5 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-xs sm:text-sm text-amber-500 font-medium">
                  <Info className="w-4 h-4 shrink-0" />
                  <span>Bạn chưa chọn số bàn. Chọn bàn để quán phục vụ nhanh hơn nhé!</span>
                </div>
                <button onClick={() => setTableModalOpen(true)} className="shrink-0 px-3 py-1.5 rounded-xl bg-amber-500 text-slate-950 text-xs font-bold">
                  Chọn bàn
                </button>
              </div>
            </div>
          )}

          {/* Search */}
          <section className="px-4 pt-4">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 z-10" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Tìm món nhanh (vd: Sting, Huda, Bò húc, Ngựa...)"
                className="w-full pl-10 pr-10 py-3 rounded-2xl glass-panel text-sm focus:outline-none focus:ring-2 focus:ring-amber-500/60"
              />
              {search && (
                <button onClick={() => setSearch('')} className="absolute right-3 top-1/2 -translate-y-1/2 z-10">
                  <X className="w-4 h-4 text-slate-400" />
                </button>
              )}
            </div>
          </section>

          {/* Sticky Category Tabs */}
          <nav className="sticky top-[64px] z-20 px-4 py-3 bg-[var(--bg-app)]/85 backdrop-blur-xl">
            <div className="flex items-center gap-1 p-1 rounded-2xl glass-panel overflow-x-auto no-scrollbar">
              {CATEGORIES.map((cat) => {
                const active = activeCat === cat.id;
                const cnt = cat.id === 'all' ? allMenuItems.length : allMenuItems.filter((i) => i.category === cat.id).length;
                return (
                  <button
                    key={cat.id}
                    onClick={() => setActiveCat(cat.id)}
                    className={`relative px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-colors flex items-center gap-1.5 ${
                      active ? 'text-slate-950' : 'text-slate-500 dark:text-slate-300'
                    }`}
                  >
                    {active && (
                      <motion.div
                        layoutId="activeCategoryPill"
                        transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                        className="absolute inset-0 rounded-xl bg-gradient-to-r from-amber-500 to-orange-600 shadow-glow"
                      />
                    )}
                    <span className="relative z-10">{cat.label}</span>
                    <span className={`relative z-10 text-[10px] px-1.5 py-0.5 rounded-md ${active ? 'bg-slate-950/15 text-slate-950' : 'bg-slate-500/15 text-slate-400'}`}>
                      {cnt}
                    </span>
                  </button>
                );
              })}
            </div>
          </nav>

          {/* Menu Grid */}
          <main className="px-4 flex-1">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                {CATEGORIES.find((c) => c.id === activeCat)?.label} ({filteredItems.length})
              </h3>
              <span className="text-xs text-slate-400">Nhấn ảnh để chọn quy cách & ghi chú</span>
            </div>

            <motion.div layout className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {filteredItems.map((item, idx) => {
                const inCart = getItemCartQty(item.id);
                const pricing = getItemPricing(item, priceOverrides);
                return (
                  <motion.div
                    key={item.id}
                    initial={{ opacity: 0, y: 16 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: Math.min(idx * 0.025, 0.32), duration: 0.3 }}
                    whileHover={{ y: -3 }}
                    whileTap={{ scale: 0.985 }}
                    onClick={() => openDetail(item)}
                    className="glass-panel rounded-2xl p-3 flex items-center gap-3.5 cursor-pointer hover:border-amber-500/50 transition"
                  >
                    <div className="relative w-20 h-20 rounded-2xl overflow-hidden shrink-0 bg-slate-900 border border-white/10 shadow-md">
                      <SmartImage rawUrl={imageOverrides[item.id] || item.image} alt={item.name} className="w-full h-full object-cover" />
                      <span className="absolute bottom-1 left-1 px-1.5 py-0.5 rounded-md text-[9px] font-extrabold uppercase bg-black/70 text-amber-300 backdrop-blur-sm">
                        {item.badge}
                      </span>
                      {pricing.trend !== 'none' && (
                        <span
                          className={`absolute top-1 left-1 px-1.5 py-0.5 rounded-md text-[9px] font-extrabold uppercase shadow ${
                            pricing.trend === 'sale'
                              ? 'bg-gradient-to-r from-rose-500 to-pink-600 text-white'
                              : pricing.trend === 'up'
                                ? 'bg-rose-500 text-white'
                                : 'bg-emerald-500 text-slate-950'
                          }`}
                        >
                          {pricing.badgeText}
                        </span>
                      )}
                      {inCart > 0 && (
                        <span className="absolute top-1 right-1 px-1.5 py-0.5 rounded-md text-[10px] font-extrabold bg-amber-500 text-slate-950 shadow">
                          ×{inCart}
                        </span>
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <h4 className="font-bold text-sm leading-snug line-clamp-2">{item.name}</h4>
                      <div className="flex items-baseline gap-1.5 mt-1 flex-wrap">
                        <span className={`text-base font-extrabold ${pricing.trend === 'sale' ? 'text-rose-500' : 'text-amber-500'}`}>
                          {formatVND(pricing.currentPrice)}
                        </span>
                        {pricing.comparePrice && pricing.comparePrice !== pricing.currentPrice && (
                          <span className="text-[11px] text-slate-400 line-through">{formatVND(pricing.comparePrice)}</span>
                        )}
                      </div>
                      {pricing.deltaText ? (
                        <div className={`text-[10px] font-bold mt-0.5 ${pricing.trend === 'up' ? 'text-rose-400' : 'text-emerald-400'}`}>
                          {pricing.deltaText}
                        </div>
                      ) : (
                        <div className="text-[11px] text-slate-400 mt-0.5 truncate">
                          {item.sellMode === 'can'
                            ? 'Lẻ / Lốc 6 / Thùng 24'
                            : item.sellMode === 'pack_only'
                              ? 'Lẻ / Lốc 4'
                              : item.sellMode === 'beer_crate'
                                ? 'Nguyên thùng / Không đá (-5k) / Nửa thùng'
                                : QUICK_NOTES[item.category]?.length
                                  ? '+ Chọn đá / ghi chú'
                                  : 'Chạm ảnh xem lớn'}
                        </div>
                      )}
                    </div>
                    <motion.button
                      whileTap={{ scale: 0.85 }}
                      onClick={(e) => { e.stopPropagation(); addToCart(item, 1, ''); }}
                      className="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-400 to-orange-600 text-slate-950 flex items-center justify-center shrink-0 shadow-md"
                    >
                      <Plus className="w-5 h-5 stroke-[2.6]" />
                    </motion.button>
                  </motion.div>
                );
              })}
            </motion.div>
          </main>

          {/* Floating Cart Bar */}
          <AnimatePresence>
            {totalCount > 0 && (
              <motion.div
                initial={{ y: 100, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 100, opacity: 0 }}
                className="fixed bottom-4 left-0 right-0 z-30 px-4"
              >
                <div className="max-w-3xl mx-auto">
                  <button
                    onClick={() => setCartOpen(true)}
                    className="w-full rounded-2xl bg-gradient-to-r from-amber-500 to-orange-600 text-slate-950 p-3.5 shadow-glow flex items-center justify-between"
                  >
                    <div className="flex items-center gap-3">
                      <motion.div key={badgeBounce} initial={{ scale: 1.25 }} animate={{ scale: 1 }} className="relative w-10 h-10 rounded-xl bg-slate-950/15 flex items-center justify-center">
                        <ShoppingBag className="w-5 h-5" />
                        <span className="absolute -top-1.5 -right-1.5 min-w-[20px] h-5 px-1 rounded-full bg-slate-950 text-amber-400 text-[11px] font-extrabold flex items-center justify-center">
                          {totalCount}
                        </span>
                      </motion.div>
                      <div className="text-left">
                        <div className="text-xs font-bold uppercase opacity-80">Giỏ hàng của bạn</div>
                        <div className="text-xs font-semibold">{totalCount} món • {table || 'Chưa chọn bàn'}</div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 font-extrabold text-lg">
                      <span>{formatVND(totalPrice)}</span>
                      <ChevronUp className="w-4 h-4" />
                    </div>
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      )}

      {/* Item Detail Lightbox */}
      <AnimatePresence>
        {detailItem && activeDetailVariant && detailPricing && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setDetailItem(null)} className="fixed inset-0 z-40 bg-black/70 backdrop-blur-sm flex items-end sm:items-center justify-center sm:p-4">
            <motion.div initial={{ y: 80 }} animate={{ y: 0 }} exit={{ y: 80 }} onClick={(e) => e.stopPropagation()} className="w-full max-w-md rounded-t-3xl sm:rounded-3xl glass-strong p-5 space-y-4 max-h-[92vh] overflow-y-auto">
              <div className="relative rounded-2xl overflow-hidden bg-slate-900 aspect-square max-h-60 w-full mx-auto border border-white/10 shadow-xl">
                <SmartImage rawUrl={imageOverrides[detailItem.id] || detailItem.image} alt={detailItem.name} className="w-full h-full object-cover" />
                <button onClick={() => setDetailItem(null)} className="absolute top-3 right-3 w-8 h-8 rounded-xl bg-black/60 text-white flex items-center justify-center"><X className="w-4 h-4" /></button>
                <span className="absolute bottom-3 left-3 px-2.5 py-1 rounded-lg text-[11px] font-extrabold uppercase bg-black/65 text-amber-400">{detailItem.badge}</span>
                {detailPricing.trend !== 'none' && (
                  <span
                    className={`absolute top-3 left-3 px-2.5 py-1 rounded-lg text-[11px] font-extrabold uppercase shadow ${
                      detailPricing.trend === 'sale'
                        ? 'bg-gradient-to-r from-rose-500 to-pink-600 text-white'
                        : detailPricing.trend === 'up'
                          ? 'bg-rose-500 text-white'
                          : 'bg-emerald-500 text-slate-950'
                    }`}
                  >
                    {detailPricing.badgeText}
                  </span>
                )}
              </div>

              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-xl font-extrabold">{detailItem.name}</h3>
                  {detailPricing.deltaText && (
                    <p className={`text-xs font-bold mt-0.5 ${detailPricing.trend === 'up' ? 'text-rose-400' : 'text-emerald-400'}`}>
                      {detailPricing.deltaText}
                    </p>
                  )}
                </div>
                <div className="text-right">
                  <p className="text-lg font-extrabold text-amber-500">{formatVND(activeDetailVariant.price)}</p>
                  {activeDetailVariant.key === 'unit' && detailPricing.comparePrice && detailPricing.comparePrice !== detailPricing.currentPrice && (
                    <p className="text-xs text-slate-400 line-through">{formatVND(detailPricing.comparePrice)}</p>
                  )}
                </div>
              </div>

              {/* Variant Selector for Canned Soft Drinks (Lẻ / Lốc / Thùng) */}
              {detailVariants.length > 1 && (
                <div className="space-y-1.5">
                  <div className="text-xs font-bold uppercase text-slate-400">Chọn quy cách bán</div>
                  <div className={`grid gap-2 ${detailVariants.length === 2 ? 'grid-cols-2' : 'grid-cols-3'}`}>
                    {detailVariants.map((v) => {
                      const active = v.key === activeDetailVariant.key;
                      return (
                        <button
                          key={v.key}
                          onClick={() => setDetailVariantKey(v.key)}
                          className={`p-2.5 rounded-xl border text-center transition ${
                            active
                              ? 'border-amber-500 bg-amber-500/20 text-amber-400 shadow-sm'
                              : 'glass-panel text-slate-300'
                          }`}
                        >
                          <div className="text-xs font-extrabold">{v.shortLabel}</div>
                          <div className="text-[11px] font-bold mt-0.5">{formatVND(v.price)}</div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {QUICK_NOTES[detailItem.category]?.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {QUICK_NOTES[detailItem.category].map((n) => {
                    const active = detailNotes.includes(n);
                    return (
                      <button key={n} onClick={() => setDetailNotes((p) => (active ? p.filter((x) => x !== n) : [...p, n]))} className={`px-3 py-1.5 rounded-xl text-xs font-bold border ${active ? 'border-amber-500 bg-amber-500/20 text-amber-400' : 'glass-panel'}`}>
                        {n}
                      </button>
                    );
                  })}
                </div>
              )}
              <input value={detailCustomNote} onChange={(e) => setDetailCustomNote(e.target.value)} placeholder="Ghi chú thêm..." className="w-full px-3.5 py-2.5 rounded-xl glass-panel text-sm" />
              <div className="flex items-center gap-3">
                <div className="flex items-center gap-2 p-1 rounded-xl glass-panel">
                  <button onClick={() => setDetailQty((q) => Math.max(1, q - 1))} className="w-9 h-9 rounded-lg flex items-center justify-center"><Minus className="w-4 h-4" /></button>
                  <span className="w-7 text-center font-extrabold text-sm">{detailQty}</span>
                  <button onClick={() => setDetailQty((q) => q + 1)} className="w-9 h-9 rounded-lg flex items-center justify-center"><Plus className="w-4 h-4" /></button>
                </div>
                <button
                  onClick={() => {
                    addToCart(
                      detailItem,
                      detailQty,
                      [...detailNotes, detailCustomNote.trim()].filter(Boolean).join(', '),
                      activeDetailVariant.key
                    );
                    setDetailItem(null);
                    showToast(`Đã thêm ${detailQty}× ${detailItem.name}${detailVariants.length > 1 ? ` (${activeDetailVariant.shortLabel})` : ''}`);
                  }}
                  className="flex-1 py-3 rounded-xl bg-gradient-to-r from-amber-500 to-orange-600 text-slate-950 font-extrabold text-sm shadow-glow"
                >
                  Thêm vào giỏ • {formatVND(activeDetailVariant.price * detailQty)}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Cart Drawer */}
      <AnimatePresence>
        {cartOpen && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setCartOpen(false)} className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm flex items-end sm:items-center justify-center sm:p-4">
            <motion.div initial={{ y: 100 }} animate={{ y: 0 }} exit={{ y: 100 }} onClick={(e) => e.stopPropagation()} className="w-full max-w-lg rounded-t-3xl sm:rounded-3xl glass-strong max-h-[90vh] flex flex-col overflow-hidden">
              <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between">
                <div>
                  <h3 className="text-lg font-extrabold">Giỏ hàng</h3>
                  <button onClick={() => setTableModalOpen(true)} className="text-xs font-semibold text-amber-500">{table || 'Chưa chọn bàn'} • Đổi bàn</button>
                </div>
                <button onClick={() => setCartOpen(false)} className="w-8 h-8 rounded-xl glass-panel flex items-center justify-center"><X className="w-4 h-4" /></button>
              </div>
              <div className="flex-1 overflow-y-auto p-5 space-y-3">
                {cart.map((c) => {
                  const lockedUnit = Number(c.unitPrice ?? c.price) || 0;
                  const liveUnit = getCurrentVariantPrice(c.itemId, c.variantKey || 'unit', priceOverrides, allMenuItems);
                  const drifted = liveUnit !== null && liveUnit !== lockedUnit;
                  return (
                    <div key={c.key} className="glass-panel rounded-2xl p-3 flex items-center gap-3">
                      <SmartImage rawUrl={imageOverrides[c.itemId] || c.image} alt={c.name} className="w-12 h-12 rounded-xl object-cover shrink-0 bg-slate-900" />
                      <div className="flex-1 min-w-0">
                        <div className="font-bold text-sm truncate">
                          {c.name}
                          {c.variantLabel && <span className="ml-1.5 text-[11px] text-amber-400 font-bold">({c.variantLabel})</span>}
                        </div>
                        {c.note && <div className="text-xs text-amber-400 truncate">{c.note}</div>}
                        <div className="text-xs font-extrabold text-slate-400">
                          {formatVND(lockedUnit)} × {c.qty} = <span className="text-amber-500">{formatVND(lockedUnit * c.qty)}</span>
                        </div>
                        {drifted && <div className="text-[10px] text-sky-400 mt-0.5">Đã chốt theo giá lúc thêm vào giỏ</div>}
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button onClick={() => updateCartQty(c.key, -1)} className="w-7 h-7 rounded-lg glass-panel">-</button>
                        <span className="w-6 text-center text-xs font-bold">{c.qty}</span>
                        <button onClick={() => updateCartQty(c.key, 1)} className="w-7 h-7 rounded-lg glass-panel">+</button>
                        <button onClick={() => updateCartQty(c.key, -c.qty)} className="w-7 h-7 rounded-lg text-rose-500 flex items-center justify-center"><Trash2 className="w-3.5 h-3.5" /></button>
                      </div>
                    </div>
                  );
                })}
              </div>
              <div className="p-5 border-t border-white/10 space-y-3">
                <input value={generalNote} onChange={(e) => setGeneralNote(e.target.value)} placeholder="Ghi chú chung cho quán..." className="w-full px-3.5 py-2.5 rounded-xl glass-panel text-sm" />
                <div className="flex items-center justify-between">
                  <div className="text-xl font-extrabold text-amber-500">{formatVND(totalPrice)}</div>
                  <button onClick={handleSubmitOrder} className="px-6 py-3 rounded-2xl bg-gradient-to-r from-amber-500 to-orange-600 text-slate-950 font-extrabold text-sm flex items-center gap-2 shadow-glow">
                    <Send className="w-4 h-4" /> Gửi đơn gọi món
                  </button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Table Modal */}
      <AnimatePresence>
        {tableModalOpen && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setTableModalOpen(false)} className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-end sm:items-center justify-center sm:p-4">
            <motion.div initial={{ y: 80 }} animate={{ y: 0 }} exit={{ y: 80 }} onClick={(e) => e.stopPropagation()} className="w-full max-w-md rounded-t-3xl sm:rounded-3xl glass-strong p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-extrabold">Chọn số bàn</h3>
                <button onClick={() => setTableModalOpen(false)} className="w-8 h-8 rounded-xl glass-panel flex items-center justify-center"><X className="w-4 h-4" /></button>
              </div>
              <button onClick={() => selectTable('Mang về')} className="w-full py-2.5 rounded-xl bg-amber-500/15 border border-amber-500/40 text-amber-400 font-bold text-sm">Mang về (Takeaway)</button>
              <div className="grid grid-cols-4 gap-2">
                {Array.from({ length: 20 }, (_, i) => `Bàn ${i + 1}`).map((label) => (
                  <button key={label} onClick={() => selectTable(label)} className={`py-2.5 rounded-xl text-xs font-bold ${table === label ? 'bg-amber-500 text-slate-950' : 'glass-panel'}`}>
                    {label}
                  </button>
                ))}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Receipt Modal */}
      <AnimatePresence>
        {receipt && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setReceipt(null)} className="fixed inset-0 z-50 bg-black/70 backdrop-blur-md flex items-center justify-center p-4">
            <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.9, opacity: 0 }} onClick={(e) => e.stopPropagation()} className="w-full max-w-md rounded-3xl glass-strong p-5 space-y-4">
              <div className="text-center">
                <CheckCircle2 className="w-14 h-14 text-emerald-400 mx-auto mb-2" />
                <h3 className="text-xl font-extrabold">Đã gửi đơn thành công!</h3>
                <p className="text-xs text-slate-400">#{receipt.code} • {receipt.table} • {receipt.timeStr}</p>
              </div>
              <div className="rounded-2xl glass-panel p-4 space-y-2 text-xs">
                {receipt.items.map((i, k) => {
                  const unitPrice = Number(i.unitPrice ?? i.price) || 0;
                  const lineTotal = Number(i.lineTotal) || unitPrice * i.qty;
                  return (
                    <div key={k} className="flex justify-between gap-2">
                      <span>
                        <b>{i.qty}×</b> {i.name}
                        {i.variantLabel ? ` (${i.variantLabel})` : ''}
                        {i.note ? ` — ${i.note}` : ''}
                      </span>
                      <span className="font-bold shrink-0">{formatVND(lineTotal)}</span>
                    </div>
                  );
                })}
                <div className="pt-2 border-t border-white/10 flex justify-between text-base font-extrabold text-amber-500">
                  <span>Tổng cộng</span>
                  <span>{formatVND(receipt.total)}</span>
                </div>
              </div>
              <button onClick={() => setReceipt(null)} className="w-full py-3 rounded-xl bg-gradient-to-r from-amber-500 to-orange-600 text-slate-950 font-extrabold text-sm">
                Đóng & Gọi thêm món
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Customer Order History Drawer */}
      <AnimatePresence>
        {historyOpen && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setHistoryOpen(false)} className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm flex items-end sm:items-center justify-center sm:p-4">
            <motion.div initial={{ y: 80 }} animate={{ y: 0 }} exit={{ y: 80 }} onClick={(e) => e.stopPropagation()} className="w-full max-w-lg rounded-t-3xl sm:rounded-3xl glass-strong max-h-[85vh] flex flex-col overflow-hidden">
              <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between">
                <h3 className="font-extrabold">Lịch sử đơn hàng</h3>
                <button onClick={() => setHistoryOpen(false)} className="w-8 h-8 rounded-xl glass-panel flex items-center justify-center"><X className="w-4 h-4" /></button>
              </div>
              <div className="flex-1 overflow-y-auto p-5 space-y-3">
                {orders.length === 0 ? (
                  <p className="text-center text-sm text-slate-400 py-8">Chưa có đơn hàng nào.</p>
                ) : (
                  orders.map((o) => {
                    const st = STATUS_BADGE[o.status] || STATUS_BADGE.pending;
                    const drifted = hasOrderPriceDrift(o, priceOverrides, allMenuItems);
                    return (
                      <div key={o.id} className="glass-panel rounded-2xl p-4 space-y-2 text-xs">
                        <div className="flex justify-between items-center font-bold">
                          <span className="text-amber-500">#{o.code} • {o.table}</span>
                          <span className={`px-2 py-0.5 rounded-lg border text-[10px] ${st.cls}`}>{st.label}</span>
                        </div>
                        <div className="text-[11px] text-slate-400">{o.timeStr}</div>
                        {o.items.map((i, k) => {
                          const unitPrice = Number(i.unitPrice ?? i.price) || 0;
                          const lineTotal = Number(i.lineTotal) || unitPrice * i.qty;
                          return (
                            <div key={k} className="flex justify-between gap-2">
                              <span>
                                {i.qty}× {i.name}
                                {i.variantLabel ? ` (${i.variantLabel})` : ''}
                              </span>
                              <span className="shrink-0">{formatVND(lineTotal)}</span>
                            </div>
                          );
                        })}
                        {drifted && (
                          <div className="text-[10px] text-sky-400 italic">Đã chốt theo giá lúc đặt</div>
                        )}
                        <div className="pt-1 border-t border-white/10 flex justify-between font-extrabold text-amber-500">
                          <span>{o.count} món</span>
                          <span>{formatVND(o.total)}</span>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Admin PIN Modal */}
      {pinModal && (
        <div onClick={() => setPinModal(null)} className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-center justify-center p-4">
          <div onClick={(e) => e.stopPropagation()} className="w-full max-w-xs rounded-3xl glass-strong p-6 text-center space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-amber-500/15 text-amber-500 flex items-center justify-center mx-auto">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <h3 className="text-lg font-extrabold">{pinModal === 'login' ? 'Đăng nhập Admin' : 'Đổi mã PIN Admin'}</h3>
            <p className="text-xs text-slate-400">
              {pinModal === 'login' ? 'Nhập mã PIN chủ quán (mặc định: 1234)' : 'Nhập mã PIN mới (4–8 chữ số)'}
            </p>
            <input
              type="password"
              inputMode="numeric"
              maxLength={8}
              value={pinInput}
              onChange={(e) => { setPinInput(e.target.value); setPinErr(''); }}
              onKeyDown={(e) => e.key === 'Enter' && handlePinConfirm()}
              placeholder="••••"
              className="w-full text-center tracking-[0.5em] text-xl font-extrabold py-3 px-4 rounded-2xl glass-panel"
            />
            {pinErr && <p className="text-xs font-semibold text-rose-500">{pinErr}</p>}
            <div className="flex gap-2 pt-1">
              <button onClick={() => setPinModal(null)} className="flex-1 py-2.5 rounded-xl glass-panel text-xs font-bold">Hủy</button>
              <button onClick={handlePinConfirm} className="flex-1 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-600 text-slate-950 text-xs font-extrabold shadow-glow">
                Xác nhận
              </button>
            </div>
          </div>
        </div>
      )}

      <QrManagerModal open={qrOpen} onClose={() => setQrOpen(false)} onSelectTable={selectTable} />
    </div>
  );
}
