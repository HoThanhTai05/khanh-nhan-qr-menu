import React, { useMemo, useState } from 'react';
import {
  ArrowLeft, Volume2, VolumeX, KeyRound, Sun, Moon, ShoppingBag, Wallet,
  BookOpenCheck, BellRing, NotebookPen, Package, Zap, Clock, PlusCircle,
  Search, Users, Calendar, Upload, X, Trash2, Tag, RotateCcw, TrendingUp,
  TrendingDown, Sparkles, History, Download, FolderUp, Pencil, Plus
} from 'lucide-react';
import {
  CATEGORIES, MENU_ITEMS, SELL_MODE_OPTIONS, formatShortK, formatVND, getItemPricing,
  getItemVariants, hasOrderPriceDrift, normalizeText, resolveImageUrl
} from '../data/menu';
import { formatDateKey, formatFullDateTime, formatTimeHM, playTingSound, syncService } from '../services/orderSyncService';
import SmartImage from './SmartImage';

const STATUS_META = {
  pending: { label: 'Chờ xác nhận', cls: 'bg-amber-500/20 text-amber-500 border-amber-500/35' },
  preparing: { label: 'Đang làm / Mang ra', cls: 'bg-sky-500/20 text-sky-400 border-sky-500/35' },
  completed: { label: 'Hoàn thành (Đã thu)', cls: 'bg-emerald-500/20 text-emerald-400 border-emerald-500/35' },
  debt: { label: 'Đã chuyển Ghi nợ', cls: 'bg-rose-500/20 text-rose-400 border-rose-500/35' },
};

const EMPTY_PRODUCT_FORM = {
  mode: 'add', // 'add' | 'edit'
  id: null,
  isCustom: true,
  name: '',
  category: 'drinks',
  price: 10000,
  badge: 'Chai',
  sellMode: 'bottle',
  image: '',
};

const compressImage = (file, cb) => {
  const reader = new FileReader();
  reader.onload = () => {
    const img = new Image();
    img.onload = () => {
      const maxDim = 420;
      let w = img.width, h = img.height;
      if (w > h && w > maxDim) { h = Math.round((h * maxDim) / w); w = maxDim; }
      else if (h >= w && h > maxDim) { w = Math.round((w * maxDim) / h); h = maxDim; }
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      canvas.getContext('2d').drawImage(img, 0, 0, w, h);
      cb(canvas.toDataURL('image/jpeg', 0.82));
    };
    img.src = reader.result;
  };
  reader.readAsDataURL(file);
};

export default function AdminDashboard({
  dark, onToggleTheme, onExit, orders, debts, allMenuItems = MENU_ITEMS,
  customProducts = [], productOverrides = {}, imageOverrides, priceOverrides,
  soundEnabled, onToggleSound, onOpenChangePin, showToast
}) {
  const [tab, setTab] = useState('orders');
  const [orderFilter, setOrderFilter] = useState('all');

  // Debt picker & ledger (keyed by `${itemId}::${variantKey}`)
  const [debtDraft, setDebtDraft] = useState({});
  const [debtSelectedVariant, setDebtSelectedVariant] = useState({});
  const [debtMenuSearch, setDebtMenuSearch] = useState('');
  const [debtFilter, setDebtFilter] = useState('unpaid');
  const [debtSearchDebtor, setDebtSearchDebtor] = useState('');
  const [saveDebtCtx, setSaveDebtCtx] = useState(null);
  const [debtorName, setDebtorName] = useState('');
  const [debtNote, setDebtNote] = useState('');

  // Freeform retail debt mode ('menu' | 'custom')
  const [debtInputMode, setDebtInputMode] = useState('menu');
  const [customDebtorName, setCustomDebtorName] = useState('');
  const [customDebtNote, setCustomDebtNote] = useState('');
  const [customDebtRows, setCustomDebtRows] = useState([{ name: '', qty: 1, price: '' }]);

  // Price manager
  const [priceSearch, setPriceSearch] = useState('');
  const [priceCat, setPriceCat] = useState('all');
  const [priceInputs, setPriceInputs] = useState({});
  const [saleDrafts, setSaleDrafts] = useState({});
  const [variantInputs, setVariantInputs] = useState({});
  const [openHistoryId, setOpenHistoryId] = useState(null);

  // Unified Product Manager (Add + Edit Name/Info + Image)
  const [prodSearch, setProdSearch] = useState('');
  const [prodCat, setProdCat] = useState('all');
  const [urlInputs, setUrlInputs] = useState({});
  const [productModal, setProductModal] = useState(null);

  // Confirm dialog
  const [confirmDlg, setConfirmDlg] = useState(null);

  const todayKey = formatDateKey(new Date());
  const todayOrders = orders.filter((o) => o.dateKey === todayKey);
  const pendingCount = orders.filter((o) => o.status === 'pending').length;

  // Revenue today = completed orders today + debts collected today (no double count because debt orders have status 'debt')
  const orderRevenueToday = todayOrders
    .filter((o) => o.status === 'completed')
    .reduce((s, o) => s + (o.total || 0), 0);
  const debtCollectedToday = debts
    .filter((d) => d.paid && (d.paidDateKey || (d.paidAt ? d.paidAt.split(' ')[0] : '')) === todayKey)
    .reduce((s, d) => s + (d.total || 0), 0);
  const revenueToday = orderRevenueToday + debtCollectedToday;

  const unpaidDebts = debts.filter((d) => !d.paid);
  const totalDebt = unpaidDebts.reduce((s, d) => s + (d.total || 0), 0);
  const uniqueDebtors = new Set(unpaidDebts.map((d) => normalizeText(d.debtorName))).size;
  const modifiedPriceCount = Object.keys(priceOverrides || {}).length;
  const hasAnyImageOverride = Object.keys(imageOverrides || {}).length > 0;

  // JSON Backup & Restore
  const handleExportBackup = () => {
    const payload = syncService.exportBackup();
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const d = new Date();
    a.href = url;
    a.download = `khanh-nhan-backup-${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Đã tải file sao lưu JSON!');
  };

  const handleImportBackupFile = (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || '{}'));
        if (!parsed || typeof parsed !== 'object') throw new Error('Invalid');
        setConfirmDlg({
          title: 'Khôi phục dữ liệu từ file JSON?',
          desc: `Dữ liệu hiện tại (đơn hàng, sổ nợ, giá, món mới & ảnh) sẽ được thay bằng bản sao lưu${parsed.exportedAt ? ` (${new Date(parsed.exportedAt).toLocaleString('vi-VN')})` : ''}.`,
          onOk: () => {
            syncService.importBackup(parsed);
            showToast('Đã khôi phục toàn bộ dữ liệu thành công!');
          },
        });
      } catch {
        showToast('File JSON không hợp lệ hoặc bị lỗi!');
      }
    };
    reader.readAsText(file);
  };

  const setOrderStatus = (id, status) => {
    const next = syncService.getOrders().map((o) => (o.id === id ? { ...o, status } : o));
    syncService.saveOrders(next, false);
    showToast(`Đã cập nhật: ${STATUS_META[status].label}`);
  };

  const simulateOrder = () => {
    const s1 = allMenuItems.find((m) => m.sellMode === 'can') || allMenuItems[0];
    const s2 = allMenuItems.find((m) => m.sellMode === 'beer_crate') || allMenuItems[1] || allMenuItems[0];
    const v1List = getItemVariants(s1, priceOverrides);
    const v1 = v1List[1] || v1List[0];
    const v2 = getItemVariants(s2, priceOverrides)[0];
    const now = new Date();
    const items = [
      {
        itemId: s1.id, name: s1.name, variantKey: v1.key, variantLabel: v1.label,
        unitPrice: v1.price, price: v1.price, qty: 1, lineTotal: v1.price, note: 'Ướp lạnh',
      },
      {
        itemId: s2.id, name: s2.name, variantKey: v2.key, variantLabel: v2.label,
        unitPrice: v2.price, price: v2.price, qty: 1, lineTotal: v2.price, note: 'Ướp xô đá',
      },
    ];
    const subtotal = items.reduce((s, i) => s + i.lineTotal, 0);
    const order = {
      id: `ord_${Date.now()}`,
      code: `KN-${Math.floor(1000 + Math.random() * 9000)}`,
      table: `Bàn ${Math.floor(1 + Math.random() * 12)}`,
      createdAt: now.toISOString(),
      priceSnapshotAt: now.toISOString(),
      dateKey: formatDateKey(now),
      timeStr: formatFullDateTime(now),
      status: 'pending',
      items,
      generalNote: 'Đơn test real-time (đã chốt snapshot giá)',
      count: 2,
      subtotal,
      total: subtotal,
    };
    syncService.saveOrders([order, ...syncService.getOrders()], true);
  };

  // Build snapshot items from quick debt picker
  const draftItems = useMemo(() => {
    return Object.entries(debtDraft)
      .filter(([, q]) => q > 0)
      .map(([draftKey, qty]) => {
        const [idStr, variantKey = 'unit'] = draftKey.split('::');
        const m = allMenuItems.find((x) => String(x.id) === String(idStr));
        if (!m) return null;
        const variants = getItemVariants(m, priceOverrides);
        const v = variants.find((x) => x.key === variantKey) || variants[0];
        return {
          itemId: m.id,
          name: m.name,
          variantKey: v.key,
          variantLabel: v.label,
          unitPrice: v.price,
          price: v.price,
          qty,
          lineTotal: v.price * qty,
        };
      })
      .filter(Boolean);
  }, [debtDraft, priceOverrides, allMenuItems]);

  const draftCount = draftItems.reduce((s, i) => s + i.qty, 0);
  const draftTotal = draftItems.reduce((s, i) => s + i.lineTotal, 0);

  const openSaveDebt = (items, defaultNote = '', fromOrderId = null, lockedTotal = null) => {
    const normalized = items.map((i) => {
      const unitPrice = Number(i.unitPrice ?? i.price) || 0;
      const qty = Number(i.qty) || 1;
      return {
        itemId: i.itemId,
        name: i.name,
        variantKey: i.variantKey || 'unit',
        variantLabel: i.variantLabel || '',
        unitPrice,
        price: unitPrice,
        qty,
        lineTotal: Number(i.lineTotal) || unitPrice * qty,
        note: i.note || '',
      };
    });
    const computedTotal = lockedTotal !== null ? Number(lockedTotal) : normalized.reduce((s, i) => s + i.lineTotal, 0);
    setSaveDebtCtx({ items: normalized, lockedTotal: computedTotal, fromOrderId });
    setDebtorName('');
    setDebtNote(defaultNote);
  };

  const handleConfirmSaveDebt = () => {
    if (!debtorName.trim()) {
      showToast('Vui lòng nhập tên người nợ!');
      return;
    }
    const now = new Date();
    const total = saveDebtCtx.lockedTotal;
    const entry = {
      id: `debt_${Date.now()}_${Math.floor(Math.random() * 999)}`,
      debtorName: debtorName.trim(),
      note: debtNote.trim(),
      items: saveDebtCtx.items,
      subtotal: total,
      total,
      fromOrderId: saveDebtCtx.fromOrderId || null,
      createdAt: now.toISOString(),
      priceSnapshotAt: now.toISOString(),
      dateKey: formatDateKey(now),
      timeHM: formatTimeHM(now),
      timeStr: formatFullDateTime(now),
      paid: false,
      paidAt: null,
      paidDateKey: null,
    };
    syncService.saveDebts([entry, ...syncService.getDebts()]);
    if (saveDebtCtx.fromOrderId) setOrderStatus(saveDebtCtx.fromOrderId, 'debt');
    else setDebtDraft({});
    setSaveDebtCtx(null);
    showToast(`Đã ghi nợ ${formatVND(total)} cho ${entry.debtorName}`);
  };

  const customDebtTotal = useMemo(() => {
    return customDebtRows.reduce((sum, r) => {
      const qty = Math.max(1, Number(r.qty) || 1);
      const price = Math.max(0, Number(r.price) || 0);
      return sum + qty * price;
    }, 0);
  }, [customDebtRows]);

  const handleSaveCustomDebt = () => {
    const cleanDebtor = customDebtorName.trim();
    if (!cleanDebtor) {
      showToast('Vui lòng nhập tên người nợ!');
      return;
    }
    const validItems = customDebtRows
      .map((r, idx) => {
        const name = (r.name || '').trim();
        const qty = Math.max(1, Math.round(Number(r.qty) || 1));
        const unitPrice = Math.round(Number(r.price) || 0);
        if (!name || unitPrice <= 0) return null;
        return {
          itemId: `manual_${Date.now()}_${idx}`,
          name,
          variantKey: 'manual',
          variantLabel: 'Bán lẻ',
          unitPrice,
          price: unitPrice,
          qty,
          lineTotal: unitPrice * qty,
          note: '',
        };
      })
      .filter(Boolean);

    if (validItems.length === 0) {
      showToast('Vui lòng nhập ít nhất 1 sản phẩm có tên và giá tiền (> 0đ)!');
      return;
    }

    const now = new Date();
    const total = validItems.reduce((s, i) => s + i.lineTotal, 0);
    const entry = {
      id: `debt_${Date.now()}_${Math.floor(Math.random() * 999)}`,
      debtorName: cleanDebtor,
      note: customDebtNote.trim(),
      items: validItems,
      subtotal: total,
      total,
      fromOrderId: null,
      createdAt: now.toISOString(),
      priceSnapshotAt: now.toISOString(),
      dateKey: formatDateKey(now),
      timeHM: formatTimeHM(now),
      timeStr: formatFullDateTime(now),
      paid: false,
      paidAt: null,
      paidDateKey: null,
    };
    syncService.saveDebts([entry, ...syncService.getDebts()]);
    setCustomDebtorName('');
    setCustomDebtNote('');
    setCustomDebtRows([{ name: '', qty: 1, price: '' }]);
    showToast(`Đã ghi nợ tự do ${formatVND(total)} cho ${entry.debtorName}`);
  };

  // Price editor save handler
  const handleSaveItemPrice = (item) => {
    const pricing = getItemPricing(item, priceOverrides);
    const rawNew = priceInputs[item.id] !== undefined ? Number(priceInputs[item.id]) : pricing.currentPrice;
    if (!Number.isFinite(rawNew) || rawNew <= 0) {
      showToast('Vui lòng nhập giá hợp lệ (> 0đ).');
      return;
    }
    const newPrice = Math.round(rawNew);
    const saleState = saleDrafts[item.id] || { isSale: pricing.isSale, salePercent: pricing.salePercent };
    const prevPrice = newPrice !== pricing.currentPrice ? pricing.currentPrice : pricing.previousPrice;

    let finalIsSale = Boolean(saleState.isSale);
    let finalSalePercent = Number(saleState.salePercent) || 0;
    const refCompare = prevPrice || item.price;
    if (finalIsSale && newPrice >= refCompare && newPrice >= item.price) {
      finalIsSale = false;
      finalSalePercent = 0;
    } else if (finalIsSale && finalSalePercent <= 0 && refCompare > newPrice) {
      finalSalePercent = Math.max(1, Math.round(((refCompare - newPrice) / refCompare) * 100));
    }

    const vDraft = variantInputs[item.id] || {};
    const variantPrices = {};
    if (item.sellMode === 'can') {
      const pPack = vDraft.pack !== undefined ? Number(vDraft.pack) : Number(pricing.variantPrices?.pack || 0);
      const pCase = vDraft.case !== undefined ? Number(vDraft.case) : Number(pricing.variantPrices?.case || 0);
      if (pPack > 0) variantPrices.pack = Math.round(pPack);
      if (pCase > 0) variantPrices.case = Math.round(pCase);
    } else if (item.sellMode === 'pack_only') {
      const pPack = vDraft.pack !== undefined ? Number(vDraft.pack) : Number(pricing.variantPrices?.pack || 0);
      if (pPack > 0) variantPrices.pack = Math.round(pPack);
    }

    const now = new Date();
    const existingHistory = pricing.priceHistory || [];
    const nextHistory =
      newPrice !== pricing.currentPrice || finalIsSale !== pricing.isSale
        ? [
            {
              from: pricing.currentPrice,
              to: newPrice,
              at: formatFullDateTime(now),
              isSale: finalIsSale,
            },
            ...existingHistory,
          ].slice(0, 20)
        : existingHistory;

    const nextOverrides = {
      ...syncService.getPriceOverrides(),
      [item.id]: {
        currentPrice: newPrice,
        previousPrice: prevPrice || null,
        priceUpdatedAt: now.toISOString(),
        isSale: finalIsSale,
        salePercent: finalSalePercent,
        variantPrices,
        priceHistory: nextHistory,
      },
    };
    syncService.savePriceOverrides(nextOverrides);
    showToast(`Đã lưu giá ${item.name}: ${formatVND(newPrice)} (đơn cũ giữ nguyên)`);
  };

  const handleRestoreItemPrice = (item) => {
    const next = { ...syncService.getPriceOverrides() };
    delete next[item.id];
    syncService.savePriceOverrides(next);
    setPriceInputs((p) => { const c = { ...p }; delete c[item.id]; return c; });
    setSaleDrafts((p) => { const c = { ...p }; delete c[item.id]; return c; });
    setVariantInputs((p) => { const c = { ...p }; delete c[item.id]; return c; });
    showToast(`Đã khôi phục giá gốc ${item.name} (${formatVND(item.price)})`);
  };

  // Unified Product Add / Edit Handlers
  const openAddProductModal = () => {
    setProductModal({ ...EMPTY_PRODUCT_FORM });
  };

  const openEditProductModal = (item) => {
    setProductModal({
      mode: 'edit',
      id: item.id,
      isCustom: Boolean(item.isCustom),
      name: item.name,
      category: item.category,
      price: item.price,
      badge: item.badge,
      sellMode: item.sellMode,
      image: imageOverrides[item.id] || item.image || '',
      originalImage: imageOverrides[item.id] || item.image || '',
    });
  };

  const handleSaveProductModal = () => {
    if (!productModal) return;
    const cleanName = productModal.name.trim();
    const cleanBadge = productModal.badge.trim() || 'Món';
    const numPrice = Math.round(Number(productModal.price) || 0);
    if (!cleanName) {
      showToast('Vui lòng nhập tên sản phẩm!');
      return;
    }
    if (numPrice <= 0) {
      showToast('Vui lòng nhập giá gốc hợp lệ (> 0đ)!');
      return;
    }

    const cleanImg = (productModal.image || '').trim();

    if (productModal.mode === 'add') {
      const newId = `custom_${Date.now()}`;
      const newItem = {
        id: newId,
        name: cleanName,
        price: numPrice,
        category: productModal.category,
        badge: cleanBadge,
        sellMode: productModal.sellMode,
        image: cleanImg,
        isCustom: true,
      };
      syncService.saveCustomProducts([...syncService.getCustomProducts(), newItem]);
      setProductModal(null);
      showToast(`Đã thêm món mới: ${cleanName}`);
      return;
    }

    if (productModal.isCustom) {
      const nextCustom = syncService.getCustomProducts().map((p) =>
        p.id === productModal.id
          ? {
              ...p,
              name: cleanName,
              price: numPrice,
              category: productModal.category,
              badge: cleanBadge,
              sellMode: productModal.sellMode,
              image: cleanImg,
            }
          : p
      );
      syncService.saveCustomProducts(nextCustom);
      if (cleanImg !== productModal.originalImage) {
        const nextImgOv = { ...syncService.getImageOverrides() };
        delete nextImgOv[productModal.id];
        syncService.saveImageOverrides(nextImgOv);
      }
      setProductModal(null);
      showToast(`Đã cập nhật món: ${cleanName}`);
    } else {
      const nextProdOv = {
        ...syncService.getProductOverrides(),
        [productModal.id]: {
          name: cleanName,
          price: numPrice,
          category: productModal.category,
          badge: cleanBadge,
          sellMode: productModal.sellMode,
        },
      };
      syncService.saveProductOverrides(nextProdOv);

      if (cleanImg !== productModal.originalImage) {
        const nextImgOv = { ...syncService.getImageOverrides() };
        const builtIn = MENU_ITEMS.find((m) => m.id === productModal.id);
        if (cleanImg && cleanImg !== builtIn?.image) nextImgOv[productModal.id] = cleanImg;
        else delete nextImgOv[productModal.id];
        syncService.saveImageOverrides(nextImgOv);
      }
      setProductModal(null);
      showToast(`Đã lưu thay đổi cho: ${cleanName}`);
    }
  };

  const handleRestoreBuiltInProduct = (item) => {
    const nextProdOv = { ...syncService.getProductOverrides() };
    delete nextProdOv[item.id];
    syncService.saveProductOverrides(nextProdOv);
    const nextImgOv = { ...syncService.getImageOverrides() };
    delete nextImgOv[item.id];
    syncService.saveImageOverrides(nextImgOv);
    setUrlInputs((p) => ({ ...p, [item.id]: '' }));
    const orig = MENU_ITEMS.find((m) => m.id === item.id);
    showToast(`Đã khôi phục mặc định: ${orig?.name || item.name}`);
  };

  const handleDeleteCustomProduct = (item) => {
    setConfirmDlg({
      title: `Xóa món "${item.name}"?`,
      desc: 'Món sẽ bị ẩn khỏi Menu. Các đơn hàng và sổ nợ cũ có món này vẫn giữ nguyên số tiền đã chốt.',
      onOk: () => {
        syncService.saveCustomProducts(syncService.getCustomProducts().filter((p) => p.id !== item.id));
        const nextImg = { ...syncService.getImageOverrides() };
        if (nextImg[item.id]) {
          delete nextImg[item.id];
          syncService.saveImageOverrides(nextImg);
        }
        const nextPrice = { ...syncService.getPriceOverrides() };
        if (nextPrice[item.id]) {
          delete nextPrice[item.id];
          syncService.savePriceOverrides(nextPrice);
        }
        showToast(`Đã xóa món ${item.name}`);
      },
    });
  };

  const debtorSummary = useMemo(() => {
    const map = new Map();
    unpaidDebts.forEach((d) => {
      const k = normalizeText(d.debtorName);
      const cur = map.get(k) || { name: d.debtorName, total: 0 };
      cur.total += d.total || 0;
      map.set(k, cur);
    });
    return Array.from(map.values()).sort((a, b) => b.total - a.total);
  }, [unpaidDebts]);

  const groupedDebts = useMemo(() => {
    const q = normalizeText(debtSearchDebtor.trim());
    const filtered = debts.filter((d) => {
      const okSt = debtFilter === 'all' || (debtFilter === 'unpaid' ? !d.paid : d.paid);
      const okName = !q || normalizeText(d.debtorName).includes(q) || normalizeText(d.note).includes(q);
      return okSt && okName;
    });
    const map = new Map();
    filtered.forEach((d) => {
      const key = d.dateKey || 'Khác';
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(d);
    });
    return Array.from(map.entries());
  }, [debts, debtFilter, debtSearchDebtor]);

  const knownDebtors = useMemo(
    () => Array.from(new Set(debts.map((d) => d.debtorName.trim()).filter(Boolean))).slice(0, 10),
    [debts]
  );

  const filteredOrders = orders.filter((o) => orderFilter === 'all' || o.status === orderFilter);

  const filteredPriceItems = useMemo(() => {
    const q = normalizeText(priceSearch.trim());
    return allMenuItems.filter((item) => {
      const okCat = priceCat === 'all' || item.category === priceCat;
      const okQ = !q || normalizeText(item.name).includes(q);
      return okCat && okQ;
    });
  }, [allMenuItems, priceSearch, priceCat]);

  const filteredProductItems = useMemo(() => {
    const q = normalizeText(prodSearch.trim());
    return allMenuItems.filter((item) => {
      const okCat = prodCat === 'all' || item.category === prodCat;
      const okQ = !q || normalizeText(item.name).includes(q) || normalizeText(item.badge).includes(q);
      return okCat && okQ;
    });
  }, [allMenuItems, prodSearch, prodCat]);

  const activeTabCls = 'py-2.5 px-2 sm:px-3 rounded-xl text-[11px] sm:text-xs font-extrabold flex items-center justify-center gap-1.5 transition bg-gradient-to-r from-amber-500 to-orange-600 text-slate-950 shadow-glow';
  const idleTabCls = 'py-2.5 px-2 sm:px-3 rounded-xl text-[11px] sm:text-xs font-bold flex items-center justify-center gap-1.5 transition text-slate-500 dark:text-slate-300 hover:text-amber-500';

  return (
    <div className="relative z-10 max-w-5xl mx-auto min-h-screen flex flex-col pb-12">
      {/* Admin Header */}
      <header className="sticky top-0 z-30 glass-strong border-b border-black/5 dark:border-white/10 px-4 py-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <button onClick={onExit} className="w-9 h-9 rounded-xl glass-panel flex items-center justify-center hover:border-amber-500/40 shrink-0">
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="font-extrabold text-base sm:text-lg tracking-tight truncate">ADMIN • KHÁNH NHÂN</h1>
              <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${syncService.isCloudMode() ? 'bg-emerald-500/15 text-emerald-500' : 'bg-amber-500/15 text-amber-500'}`}>
                <span className={`w-1.5 h-1.5 rounded-full animate-pulse ${syncService.isCloudMode() ? 'bg-emerald-500' : 'bg-amber-500'}`} />
                {syncService.isCloudMode() ? 'Cloud Real-time' : 'Local'}
              </span>
            </div>
            <p className="text-[11px] text-slate-400 truncate">Đơn hàng • Sổ Ghi nợ • Quản lý giá • Quản lý sản phẩm</p>
          </div>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            onClick={handleExportBackup}
            title="Sao lưu dữ liệu JSON"
            className="px-2.5 h-9 rounded-xl glass-panel flex items-center gap-1.5 text-xs font-bold text-sky-400 hover:border-sky-400/40"
          >
            <Download className="w-3.5 h-3.5" />
            <span className="hidden md:inline">Sao lưu</span>
          </button>
          <label
            title="Khôi phục dữ liệu từ file JSON"
            className="cursor-pointer px-2.5 h-9 rounded-xl glass-panel flex items-center gap-1.5 text-xs font-bold text-emerald-400 hover:border-emerald-400/40"
          >
            <FolderUp className="w-3.5 h-3.5" />
            <span className="hidden md:inline">Khôi phục</span>
            <input type="file" accept="application/json,.json" className="hidden" onChange={handleImportBackupFile} />
          </label>
          <button
            onClick={() => { onToggleSound(); if (!soundEnabled) playTingSound(); }}
            className="w-9 h-9 rounded-xl glass-panel flex items-center justify-center text-amber-500"
          >
            {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4 text-slate-400" />}
          </button>
          <button onClick={onOpenChangePin} className="px-2.5 sm:px-3 h-9 rounded-xl glass-panel flex items-center gap-1.5 text-xs font-bold">
            <KeyRound className="w-3.5 h-3.5 text-amber-500" />
            <span className="hidden sm:inline">Đổi PIN</span>
          </button>
          <button onClick={onToggleTheme} className="w-9 h-9 rounded-xl glass-panel flex items-center justify-center">
            {dark ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
          </button>
        </div>
      </header>

      {/* Stats */}
      <section className="px-4 pt-4 grid grid-cols-3 gap-2.5 sm:gap-4">
        <div className="glass-panel rounded-2xl p-3 sm:p-4">
          <div className="flex items-center justify-between text-slate-400 mb-1">
            <span className="text-[11px] font-bold uppercase">Đơn hôm nay</span>
            <ShoppingBag className="w-4 h-4 text-amber-500 hidden sm:block" />
          </div>
          <div className="text-xl sm:text-2xl font-extrabold">{todayOrders.length}</div>
          <div className="text-[11px] text-amber-500 font-semibold mt-0.5">{pendingCount} chờ xác nhận</div>
        </div>
        <div className="glass-panel rounded-2xl p-3 sm:p-4">
          <div className="flex items-center justify-between text-slate-400 mb-1">
            <span className="text-[11px] font-bold uppercase">Đã thu hôm nay</span>
            <Wallet className="w-4 h-4 text-emerald-500 hidden sm:block" />
          </div>
          <div className="text-lg sm:text-2xl font-extrabold text-emerald-500 truncate">{formatVND(revenueToday)}</div>
          <div className="text-[10px] sm:text-[11px] text-slate-400 mt-0.5 truncate">
            Đơn: <b className="text-emerald-400">{formatShortK(orderRevenueToday)}</b> • Thu nợ: <b className="text-sky-400">{formatShortK(debtCollectedToday)}</b>
          </div>
        </div>
        <div className="glass-panel rounded-2xl p-3 sm:p-4">
          <div className="flex items-center justify-between text-slate-400 mb-1">
            <span className="text-[11px] font-bold uppercase">Đang ghi nợ</span>
            <BookOpenCheck className="w-4 h-4 text-rose-500 hidden sm:block" />
          </div>
          <div className="text-lg sm:text-2xl font-extrabold text-rose-500 truncate">{formatVND(totalDebt)}</div>
          <div className="text-[11px] text-slate-400 mt-0.5">{uniqueDebtors} người đang nợ</div>
        </div>
      </section>

      {/* Main 4 Tabs */}
      <section className="px-4 pt-4">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 p-1.5 rounded-2xl glass-panel">
          <button onClick={() => setTab('orders')} className={tab === 'orders' ? activeTabCls : idleTabCls}>
            <BellRing className="w-4 h-4 shrink-0" />
            <span className="truncate">Đơn gọi món</span>
            {pendingCount > 0 && <span className="px-1.5 py-0.5 rounded-full bg-rose-600 text-white text-[10px] font-extrabold">{pendingCount}</span>}
          </button>
          <button onClick={() => setTab('debt')} className={tab === 'debt' ? activeTabCls : idleTabCls}>
            <NotebookPen className="w-4 h-4 shrink-0" />
            <span className="truncate">Sổ Ghi nợ</span>
            {unpaidDebts.length > 0 && <span className="px-1.5 py-0.5 rounded-full bg-rose-500/20 text-rose-500 text-[10px] font-extrabold">{unpaidDebts.length}</span>}
          </button>
          <button onClick={() => setTab('prices')} className={tab === 'prices' ? activeTabCls : idleTabCls}>
            <Tag className="w-4 h-4 shrink-0" />
            <span className="truncate">Quản lý giá</span>
            {modifiedPriceCount > 0 && <span className="px-1.5 py-0.5 rounded-full bg-amber-500/25 text-amber-400 text-[10px] font-extrabold">{modifiedPriceCount}</span>}
          </button>
          <button onClick={() => setTab('products')} className={tab === 'products' ? activeTabCls : idleTabCls}>
            <Package className="w-4 h-4 shrink-0" />
            <span className="truncate">Quản lý sản phẩm</span>
            <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-extrabold ${tab === 'products' ? 'bg-slate-950/20 text-slate-950' : 'bg-slate-500/20 text-slate-400'}`}>
              {allMenuItems.length}
            </span>
          </button>
        </div>
      </section>

      {/* TAB 1: ORDERS */}
      {tab === 'orders' && (
        <section className="px-4 pt-4 flex-1 space-y-4">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
              {[
                ['all', 'Tất cả'],
                ['pending', 'Chờ xác nhận'],
                ['preparing', 'Đang làm'],
                ['completed', 'Hoàn thành'],
                ['debt', 'Đã chuyển nợ'],
              ].map(([k, lbl]) => (
                <button
                  key={k}
                  onClick={() => setOrderFilter(k)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap ${
                    orderFilter === k ? 'bg-amber-500 text-slate-950' : 'glass-panel'
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>
            <button onClick={simulateOrder} className="px-3 py-1.5 rounded-xl glass-panel border border-amber-500/35 text-amber-500 text-xs font-bold flex items-center gap-1.5">
              <Zap className="w-3.5 h-3.5" /> Test đơn mới
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {filteredOrders.length === 0 ? (
              <div className="md:col-span-2 py-14 text-center glass-panel rounded-3xl text-slate-400 text-sm font-semibold">
                Chưa có đơn hàng nào ở mục này.
              </div>
            ) : (
              filteredOrders.map((order) => {
                const st = STATUS_META[order.status] || STATUS_META.pending;
                const priceDrifted = hasOrderPriceDrift(order, priceOverrides, allMenuItems);
                return (
                  <div key={order.id} className={`glass-panel rounded-3xl p-4 space-y-3 border ${order.status === 'pending' ? 'border-amber-500/50 shadow-glow' : ''}`}>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="px-2.5 py-0.5 rounded-lg bg-amber-500 text-slate-950 text-xs font-extrabold">{order.table}</span>
                          <span className="text-xs font-extrabold text-amber-500">#{order.code}</span>
                        </div>
                        <div className="text-[11px] text-slate-400 mt-1 flex items-center gap-1">
                          <Clock className="w-3 h-3" /> {order.timeStr}
                        </div>
                      </div>
                      <span className={`px-2.5 py-1 rounded-xl border text-[11px] font-bold ${st.cls}`}>{st.label}</span>
                    </div>

                    <div className="space-y-1.5 border-y border-black/5 dark:border-white/10 py-2.5">
                      {order.items.map((i, idx) => {
                        const unitPrice = Number(i.unitPrice ?? i.price) || 0;
                        const lineTotal = Number(i.lineTotal) || unitPrice * i.qty;
                        return (
                          <div key={idx} className="flex justify-between gap-2 text-xs">
                            <div>
                              <b className="text-amber-500">{i.qty}×</b>{' '}
                              <span className="font-semibold">{i.name}</span>
                              {i.variantLabel && (
                                <span className="ml-1.5 px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-400 text-[10px] font-bold">
                                  {i.variantLabel}
                                </span>
                              )}
                              <span className="text-[10px] text-slate-400 ml-1">({formatVND(unitPrice)})</span>
                              {i.note && <div className="text-[11px] text-amber-400 pl-4">• {i.note}</div>}
                            </div>
                            <span className="font-bold shrink-0">{formatVND(lineTotal)}</span>
                          </div>
                        );
                      })}
                    </div>

                    {priceDrifted && (
                      <div className="text-[11px] rounded-xl bg-sky-500/10 border border-sky-500/25 text-sky-400 px-3 py-1.5 font-semibold">
                        Đã chốt theo giá lúc đặt (giá menu hiện tại đã thay đổi — không tính lại đơn cũ).
                      </div>
                    )}

                    {order.generalNote && (
                      <div className="text-xs rounded-xl bg-amber-500/10 text-amber-500 px-3 py-2">
                        <b>Ghi chú:</b> {order.generalNote}
                      </div>
                    )}

                    <div className="flex items-center justify-between">
                      <span className="text-xs text-slate-400">{order.count} món</span>
                      <span className="text-base font-extrabold text-amber-500">{formatVND(order.total)}</span>
                    </div>

                    <div className="flex flex-wrap gap-2 pt-1">
                      {order.status === 'pending' && (
                        <button onClick={() => setOrderStatus(order.id, 'preparing')} className="flex-1 py-2 px-3 rounded-xl bg-sky-500 text-slate-950 text-xs font-extrabold">
                          Xác nhận & Đang làm
                        </button>
                      )}
                      {(order.status === 'pending' || order.status === 'preparing') && (
                        <>
                          <button onClick={() => setOrderStatus(order.id, 'completed')} className="flex-1 py-2 px-3 rounded-xl bg-emerald-500 text-slate-950 text-xs font-extrabold">
                            Hoàn thành (Đã thu)
                          </button>
                          <button
                            onClick={() =>
                              openSaveDebt(
                                order.items,
                                `${order.table} • Đơn #${order.code}${priceDrifted ? ' (Giá chốt lúc đặt)' : ''}`,
                                order.id,
                                order.total
                              )
                            }
                            className="py-2 px-3 rounded-xl bg-rose-500/15 text-rose-500 border border-rose-500/30 text-xs font-bold"
                          >
                            Chuyển Ghi nợ
                          </button>
                        </>
                      )}
                      {order.status === 'completed' && (
                        <button onClick={() => setOrderStatus(order.id, 'preparing')} className="py-1.5 px-3 rounded-xl glass-panel text-xs font-semibold text-slate-400">
                          Hoàn tác trạng thái
                        </button>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </section>
      )}

      {/* TAB 2: DEBT LEDGER */}
      {tab === 'debt' && (
        <section className="px-4 pt-4 flex-1 grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Quick Picker + Freeform Retail Debt */}
          <div className="lg:col-span-6 glass-panel rounded-3xl p-4 space-y-3.5">
            <div className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl bg-black/5 dark:bg-white/[0.04]">
              <button
                onClick={() => setDebtInputMode('menu')}
                className={`py-2 px-3 rounded-xl text-xs font-extrabold transition flex items-center justify-center gap-1.5 ${
                  debtInputMode === 'menu' ? 'bg-amber-500 text-slate-950 shadow-sm' : 'text-slate-400 hover:text-amber-500'
                }`}
              >
                <PlusCircle className="w-3.5 h-3.5" /> Chọn từ Menu
              </button>
              <button
                onClick={() => setDebtInputMode('custom')}
                className={`py-2 px-3 rounded-xl text-xs font-extrabold transition flex items-center justify-center gap-1.5 ${
                  debtInputMode === 'custom' ? 'bg-amber-500 text-slate-950 shadow-sm' : 'text-slate-400 hover:text-amber-500'
                }`}
              >
                <Pencil className="w-3.5 h-3.5" /> Ghi nợ tự do
              </button>
            </div>

            {debtInputMode === 'custom' ? (
              <div className="space-y-3.5">
                <div>
                  <h3 className="font-extrabold text-sm sm:text-base flex items-center gap-2">
                    <NotebookPen className="w-4 h-4 text-amber-500" /> Ghi nợ tự do (Bán lẻ ngoài menu)
                  </h3>
                  <p className="text-[11px] text-slate-400">Tự nhập tên sản phẩm, số lượng, giá tiền và tên người nợ</p>
                </div>

                <div>
                  <label className="text-xs font-bold uppercase text-slate-400 block mb-1">Tên người nợ *</label>
                  <input
                    value={customDebtorName}
                    onChange={(e) => setCustomDebtorName(e.target.value)}
                    placeholder="Ví dụ: Anh Tuấn, Cô Ba..."
                    className="w-full px-3.5 py-2.5 rounded-xl glass-panel text-sm font-semibold"
                  />
                  {knownDebtors.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {knownDebtors.map((n) => (
                        <button
                          key={n}
                          type="button"
                          onClick={() => setCustomDebtorName(n)}
                          className="px-2.5 py-1 rounded-lg glass-panel text-xs font-semibold hover:border-amber-500/40"
                        >
                          {n}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-bold uppercase text-slate-400">Sản phẩm & Giá tiền *</label>
                    <button
                      type="button"
                      onClick={() => setCustomDebtRows((rows) => [...rows, { name: '', qty: 1, price: '' }])}
                      className="text-xs font-bold text-amber-500 flex items-center gap-1 px-2 py-1 rounded-lg hover:bg-amber-500/10"
                    >
                      <Plus className="w-3.5 h-3.5" /> Thêm dòng
                    </button>
                  </div>

                  {customDebtRows.map((row, idx) => (
                    <div key={idx} className="rounded-2xl glass-panel p-2.5 space-y-2 border border-white/5">
                      <div className="flex items-center gap-2">
                        <input
                          value={row.name}
                          onChange={(e) =>
                            setCustomDebtRows((rows) =>
                              rows.map((r, i) => (i === idx ? { ...r, name: e.target.value } : r))
                            )
                          }
                          placeholder={`Tên sản phẩm ${idx + 1} (VD: Nước đá, Bánh mì, Thẻ cào...)`}
                          className="flex-1 px-3 py-2 rounded-xl bg-black/5 dark:bg-white/[0.04] text-sm font-semibold"
                        />
                        {customDebtRows.length > 1 && (
                          <button
                            type="button"
                            onClick={() => setCustomDebtRows((rows) => rows.filter((_, i) => i !== idx))}
                            className="w-8 h-8 rounded-xl bg-rose-500/15 text-rose-500 flex items-center justify-center shrink-0"
                            title="Xóa dòng"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                      <div className="grid grid-cols-12 gap-2">
                        <div className="col-span-4">
                          <label className="text-[10px] font-bold text-slate-400 block mb-0.5">Số lượng</label>
                          <input
                            type="number"
                            min="1"
                            inputMode="numeric"
                            value={row.qty}
                            onChange={(e) =>
                              setCustomDebtRows((rows) =>
                                rows.map((r, i) => (i === idx ? { ...r, qty: e.target.value } : r))
                              )
                            }
                            className="w-full px-3 py-2 rounded-xl bg-black/5 dark:bg-white/[0.04] text-sm font-bold text-center"
                          />
                        </div>
                        <div className="col-span-8">
                          <label className="text-[10px] font-bold text-slate-400 block mb-0.5">Đơn giá (VNĐ)</label>
                          <input
                            type="number"
                            min="0"
                            step="1000"
                            inputMode="numeric"
                            value={row.price}
                            onChange={(e) =>
                              setCustomDebtRows((rows) =>
                                rows.map((r, i) => (i === idx ? { ...r, price: e.target.value } : r))
                              )
                            }
                            placeholder="VD: 15000"
                            className="w-full px-3 py-2 rounded-xl bg-black/5 dark:bg-white/[0.04] text-sm font-extrabold text-amber-500"
                          />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                <div>
                  <label className="text-xs font-bold uppercase text-slate-400 block mb-1">Ghi chú (tùy chọn)</label>
                  <input
                    value={customDebtNote}
                    onChange={(e) => setCustomDebtNote(e.target.value)}
                    placeholder="Ví dụ: Mua lẻ buổi chiều, cuối tuần trả..."
                    className="w-full px-3.5 py-2.5 rounded-xl glass-panel text-sm"
                  />
                </div>

                <div className="pt-3 border-t border-white/10 flex items-center justify-between gap-3">
                  <div>
                    <div className="text-[11px] text-slate-400">Tổng tiền ghi nợ</div>
                    <div className="text-lg font-extrabold text-amber-500">{formatVND(customDebtTotal)}</div>
                  </div>
                  <button
                    type="button"
                    disabled={customDebtTotal <= 0}
                    onClick={handleSaveCustomDebt}
                    className="px-5 py-3 rounded-2xl bg-gradient-to-r from-amber-500 to-orange-600 text-slate-950 font-extrabold text-xs sm:text-sm shadow-glow disabled:opacity-40 flex items-center gap-2"
                  >
                    <NotebookPen className="w-4 h-4" /> Lưu sổ nợ
                  </button>
                </div>
              </div>
            ) : (
            <>
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-extrabold text-sm sm:text-base flex items-center gap-2">
                  <PlusCircle className="w-4 h-4 text-amber-500" /> Chọn món ghi nợ nhanh
                </h3>
                <p className="text-[11px] text-slate-400">Nước ngọt lon hỗ trợ Lẻ / Lốc 6 / Thùng 24 • Bia chỉ Lẻ hoặc Thùng</p>
              </div>
              {draftCount > 0 && (
                <button onClick={() => setDebtDraft({})} className="text-xs font-bold text-rose-500 px-2.5 py-1 rounded-lg hover:bg-rose-500/10">
                  Xóa chọn
                </button>
              )}
            </div>
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 z-10" />
              <input
                value={debtMenuSearch}
                onChange={(e) => setDebtMenuSearch(e.target.value)}
                placeholder={`Tìm nhanh trong ${allMenuItems.length} món...`}
                className="w-full pl-9 pr-3 py-2.5 rounded-xl glass-panel text-xs"
              />
            </div>
            <div className="max-h-[420px] overflow-y-auto space-y-2 pr-1">
              {allMenuItems.filter((i) => !debtMenuSearch.trim() || normalizeText(i.name).includes(normalizeText(debtMenuSearch))).map((item) => {
                const variants = getItemVariants(item, priceOverrides);
                const selectedKey = debtSelectedVariant[item.id] || variants[0].key;
                const activeVar = variants.find((v) => v.key === selectedKey) || variants[0];
                const draftKey = `${item.id}::${activeVar.key}`;
                const qty = debtDraft[draftKey] || 0;
                const totalItemDraftQty = variants.reduce((s, v) => s + (debtDraft[`${item.id}::${v.key}`] || 0), 0);

                return (
                  <div key={item.id} className={`rounded-2xl p-2.5 space-y-2 border ${totalItemDraftQty > 0 ? 'bg-amber-500/12 border-amber-500/45' : 'glass-panel border-transparent'}`}>
                    <div className="flex items-center gap-2.5">
                      <SmartImage rawUrl={imageOverrides[item.id] || item.image} alt={item.name} className="w-11 h-11 rounded-xl object-cover shrink-0 bg-slate-900" />
                      <div className="flex-1 min-w-0">
                        <div className="font-bold text-xs truncate">{item.name}</div>
                        <div className="text-[11px] font-extrabold text-amber-500">
                          {formatVND(activeVar.price)}
                          {variants.length > 1 && <span className="text-slate-400 font-semibold"> / {activeVar.label}</span>}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={() => setDebtDraft((p) => ({ ...p, [draftKey]: Math.max(0, (p[draftKey] || 0) - 1) }))}
                          className="w-7 h-7 rounded-lg glass-panel font-bold text-xs"
                        >-</button>
                        <span className="w-6 text-center text-xs font-extrabold">{qty}</span>
                        <button
                          onClick={() => setDebtDraft((p) => ({ ...p, [draftKey]: (p[draftKey] || 0) + 1 }))}
                          className="w-7 h-7 rounded-lg bg-amber-500 text-slate-950 font-extrabold text-xs"
                        >+</button>
                      </div>
                    </div>
                    {variants.length > 1 && (
                      <div className="flex items-center gap-1.5 pl-13">
                        {variants.map((v) => {
                          const vQty = debtDraft[`${item.id}::${v.key}`] || 0;
                          const isSel = v.key === activeVar.key;
                          return (
                            <button
                              key={v.key}
                              onClick={() => setDebtSelectedVariant((p) => ({ ...p, [item.id]: v.key }))}
                              className={`px-2 py-1 rounded-lg text-[10px] font-bold border transition ${
                                isSel
                                  ? 'bg-amber-500 text-slate-950 border-amber-500'
                                  : 'glass-panel text-slate-400 hover:text-amber-400'
                              }`}
                            >
                              {v.shortLabel} ({formatShortK(v.price)}){vQty > 0 ? ` ×${vQty}` : ''}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
            <div className="pt-3 border-t border-white/10 flex items-center justify-between gap-3">
              <div>
                <div className="text-[11px] text-slate-400">Tổng món đang chọn ({draftCount})</div>
                <div className="text-lg font-extrabold text-amber-500">{formatVND(draftTotal)}</div>
              </div>
              <button
                disabled={draftCount === 0}
                onClick={() => openSaveDebt(draftItems)}
                className="px-5 py-3 rounded-2xl bg-gradient-to-r from-amber-500 to-orange-600 text-slate-950 font-extrabold text-xs sm:text-sm shadow-glow disabled:opacity-40 flex items-center gap-2"
              >
                <NotebookPen className="w-4 h-4" /> Ghi nợ
              </button>
            </div>
            </>
            )}
          </div>

          {/* Ledger */}
          <div className="lg:col-span-6 space-y-4">
            <div className="glass-panel rounded-3xl p-4 space-y-3">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <h3 className="font-extrabold text-sm sm:text-base flex items-center gap-2">
                  <Users className="w-4 h-4 text-rose-500" /> Danh sách sổ nợ
                </h3>
                <div className="flex items-center gap-1 p-0.5 rounded-xl glass-panel text-[11px] font-bold">
                  {[['unpaid', 'Chưa trả'], ['paid', 'Đã trả'], ['all', 'Tất cả']].map(([k, lbl]) => (
                    <button key={k} onClick={() => setDebtFilter(k)} className={`px-2.5 py-1 rounded-lg ${debtFilter === k ? 'bg-rose-500 text-white' : 'text-slate-400'}`}>
                      {lbl}
                    </button>
                  ))}
                </div>
              </div>
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 z-10" />
                <input
                  value={debtSearchDebtor}
                  onChange={(e) => setDebtSearchDebtor(e.target.value)}
                  placeholder="Lọc theo tên người nợ..."
                  className="w-full pl-9 pr-8 py-2.5 rounded-xl glass-panel text-xs"
                />
                {debtSearchDebtor && (
                  <button onClick={() => setDebtSearchDebtor('')} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 z-10">
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {debtorSummary.length === 0 ? (
                  <span className="text-xs text-emerald-500 font-semibold">Tuyệt vời! Hiện không có ai đang nợ.</span>
                ) : (
                  debtorSummary.map((p) => {
                    const active = normalizeText(debtSearchDebtor) === normalizeText(p.name);
                    return (
                      <button
                        key={p.name}
                        onClick={() => setDebtSearchDebtor(active ? '' : p.name)}
                        className={`px-2.5 py-1.5 rounded-xl text-xs font-bold border flex items-center gap-1.5 ${
                          active ? 'bg-amber-500 text-slate-950 border-transparent' : 'bg-rose-500/10 text-rose-500 border-rose-500/25'
                        }`}
                      >
                        <span>{p.name}</span><span>{formatVND(p.total)}</span>
                      </button>
                    );
                  })
                )}
              </div>
            </div>

            {groupedDebts.length === 0 ? (
              <div className="glass-panel rounded-3xl py-10 text-center text-slate-400 text-xs font-semibold">
                Không có khoản nợ nào phù hợp bộ lọc.
              </div>
            ) : (
              groupedDebts.map(([dateKey, entries]) => (
                <div key={dateKey} className="space-y-2.5">
                  <div className="flex items-center justify-between px-1">
                    <span className="text-xs font-extrabold uppercase text-amber-500 flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5" /> Ngày {dateKey}
                    </span>
                    <span className="text-xs font-bold text-slate-400">
                      {entries.length} lượt • {formatVND(entries.reduce((s, e) => s + (e.total || 0), 0))}
                    </span>
                  </div>
                  {entries.map((entry) => (
                    <div key={entry.id} className={`glass-panel rounded-2xl p-3.5 space-y-2.5 border ${entry.paid ? 'opacity-80 border-emerald-500/25' : 'border-rose-500/25'}`}>
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-extrabold text-sm">{entry.debtorName}</span>
                            <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${entry.paid ? 'bg-emerald-500/20 text-emerald-400' : 'bg-rose-500/20 text-rose-400'}`}>
                              {entry.paid ? 'Đã trả' : 'Chưa trả'}
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-400 mt-0.5">
                            {entry.timeStr}{entry.note && <> • <span className="text-amber-400">{entry.note}</span></>}
                          </div>
                          {entry.paid && entry.paidAt && (
                            <div className="text-[10px] text-emerald-400 font-semibold mt-0.5">
                              Đã thu tiền lúc {entry.paidAt} (đã cộng vào doanh thu)
                            </div>
                          )}
                        </div>
                        <div className={`text-base font-extrabold ${entry.paid ? 'text-emerald-400 line-through' : 'text-rose-500'}`}>
                          {formatVND(entry.total)}
                        </div>
                      </div>
                      <div className="rounded-xl bg-black/5 dark:bg-white/[0.03] px-3 py-2 space-y-1 text-xs">
                        {entry.items.map((i, idx) => {
                          const unitPrice = Number(i.unitPrice ?? i.price) || 0;
                          const lineTotal = Number(i.lineTotal) || unitPrice * i.qty;
                          return (
                            <div key={idx} className="flex justify-between gap-2">
                              <span>
                                <b className="text-amber-500">{i.qty}×</b> {i.name}
                                {i.variantLabel && <span className="text-[10px] text-amber-400 ml-1">({i.variantLabel})</span>}
                              </span>
                              <span className="font-semibold shrink-0">{formatVND(lineTotal)}</span>
                            </div>
                          );
                        })}
                      </div>
                      <div className="flex justify-end gap-2">
                        <button
                          onClick={() => {
                            const now = new Date();
                            const markingPaid = !entry.paid;
                            const next = syncService.getDebts().map((d) =>
                              d.id === entry.id
                                ? {
                                    ...d,
                                    paid: markingPaid,
                                    paidAt: markingPaid ? formatFullDateTime(now) : null,
                                    paidDateKey: markingPaid ? formatDateKey(now) : null,
                                  }
                                : d
                            );
                            syncService.saveDebts(next);
                            showToast(
                              markingPaid
                                ? `Đã thu nợ ${formatVND(entry.total)} từ ${entry.debtorName} (+ vào doanh thu hôm nay)`
                                : `Đã hoàn tác chưa trả nợ của ${entry.debtorName}`
                            );
                          }}
                          className={`px-3 py-1.5 rounded-xl text-xs font-extrabold ${entry.paid ? 'glass-panel text-amber-500' : 'bg-emerald-500 text-slate-950'}`}
                        >
                          {entry.paid ? 'Hoàn tác chưa trả' : 'Đã trả nợ'}
                        </button>
                        <button
                          onClick={() => setConfirmDlg({
                            title: `Xóa khoản nợ của ${entry.debtorName}?`,
                            desc: `Số tiền ${formatVND(entry.total)} (${entry.timeStr}) sẽ bị xóa.`,
                            onOk: () => {
                              syncService.saveDebts(syncService.getDebts().filter((d) => d.id !== entry.id));
                              showToast('Đã xóa khoản nợ');
                            },
                          })}
                          className="px-3 py-1.5 rounded-xl bg-rose-500/15 text-rose-500 text-xs font-bold"
                        >
                          Xóa
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              ))
            )}
          </div>
        </section>
      )}

      {/* TAB 3: PRICE MANAGER (PRICE SNAPSHOT + SALE + VARIANTS) */}
      {tab === 'prices' && (
        <section className="px-4 pt-4 flex-1 space-y-4">
          <div className="glass-panel rounded-3xl p-4 space-y-3">
            <div className="flex items-start justify-between gap-3 flex-wrap">
              <div>
                <h3 className="font-extrabold text-sm sm:text-base flex items-center gap-2">
                  <Tag className="w-4 h-4 text-amber-500" /> Quản lý giá & Khuyến mãi (SALE)
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Đổi giá chỉ áp dụng cho đơn mới — mọi đơn cũ, lịch sử & sổ nợ đã chốt giá (Price Snapshot) tuyệt đối không bị lệch tiền.
                </p>
              </div>
              {modifiedPriceCount > 0 && (
                <button
                  onClick={() => setConfirmDlg({
                    title: 'Khôi phục toàn bộ giá gốc?',
                    desc: 'Tất cả giá đã sửa, nhãn SALE và giá Lốc/Thùng tùy chỉnh sẽ trở về mặc định.',
                    onOk: () => {
                      syncService.savePriceOverrides({});
                      setPriceInputs({});
                      setSaleDrafts({});
                      setVariantInputs({});
                      showToast('Đã khôi phục toàn bộ giá gốc');
                    },
                  })}
                  className="px-3 py-2 rounded-xl bg-rose-500/15 text-rose-500 text-xs font-bold flex items-center gap-1.5"
                >
                  <RotateCcw className="w-3.5 h-3.5" /> Khôi phục tất cả giá gốc
                </button>
              )}
            </div>

            <div className="flex flex-col sm:flex-row gap-2">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 z-10" />
                <input
                  value={priceSearch}
                  onChange={(e) => setPriceSearch(e.target.value)}
                  placeholder="Tìm món cần chỉnh giá..."
                  className="w-full pl-9 pr-3 py-2.5 rounded-xl glass-panel text-xs"
                />
              </div>
              <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
                {CATEGORIES.map((c) => (
                  <button
                    key={c.id}
                    onClick={() => setPriceCat(c.id)}
                    className={`px-3 py-2 rounded-xl text-xs font-bold whitespace-nowrap ${
                      priceCat === c.id ? 'bg-amber-500 text-slate-950' : 'glass-panel text-slate-400'
                    }`}
                  >
                    {c.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {filteredPriceItems.map((item) => {
              const pricing = getItemPricing(item, priceOverrides);
              const valPrice = priceInputs[item.id] !== undefined ? priceInputs[item.id] : pricing.currentPrice;
              const saleDraft = saleDrafts[item.id] || { isSale: pricing.isSale, salePercent: pricing.salePercent || '' };
              const vDraft = variantInputs[item.id] || {};
              const packVal = vDraft.pack !== undefined ? vDraft.pack : (pricing.variantPrices?.pack || '');
              const caseVal = vDraft.case !== undefined ? vDraft.case : (pricing.variantPrices?.case || '');

              return (
                <div key={item.id} className={`glass-panel rounded-2xl p-3.5 space-y-3 border ${pricing.hasOverride ? 'border-amber-500/40' : ''}`}>
                  <div className="flex items-center gap-3">
                    <SmartImage rawUrl={imageOverrides[item.id] || item.image} alt={item.name} className="w-14 h-14 rounded-2xl object-cover shrink-0 bg-slate-900 border border-white/10" />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="font-extrabold text-sm truncate">{item.name}</span>
                        {pricing.trend === 'sale' && (
                          <span className="px-1.5 py-0.5 rounded-md text-[10px] font-extrabold bg-gradient-to-r from-rose-500 to-pink-600 text-white">{pricing.badgeText}</span>
                        )}
                        {pricing.trend === 'up' && (
                          <span className="px-1.5 py-0.5 rounded-md text-[10px] font-extrabold bg-rose-500/20 text-rose-400 inline-flex items-center gap-0.5">
                            <TrendingUp className="w-3 h-3" /> {pricing.badgeText}
                          </span>
                        )}
                        {pricing.trend === 'down' && (
                          <span className="px-1.5 py-0.5 rounded-md text-[10px] font-extrabold bg-emerald-500/20 text-emerald-400 inline-flex items-center gap-0.5">
                            <TrendingDown className="w-3 h-3" /> {pricing.badgeText}
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-400 mt-0.5 flex items-center gap-2 flex-wrap">
                        <span>Gốc: <b>{formatVND(item.price)}</b></span>
                        <span>•</span>
                        <span className="text-amber-500 font-bold">Hiện tại: {formatVND(pricing.currentPrice)}</span>
                        {pricing.deltaText && <span className="text-[10px] text-slate-400">({pricing.deltaText})</span>}
                      </div>
                      {item.sellMode === 'can' && (
                        <div className="text-[10px] text-sky-400 font-semibold mt-0.5">Hỗ trợ Lẻ / Lốc 6 / Thùng 24</div>
                      )}
                      {item.sellMode === 'pack_only' && (
                        <div className="text-[10px] text-sky-400 font-semibold mt-0.5">Hỗ trợ Lẻ / Lốc 4</div>
                      )}
                      {item.sellMode === 'beer_crate' && (
                        <div className="text-[10px] text-sky-400 font-semibold mt-0.5">Bia thùng • Tự tính Không đá (-5k) & Nửa thùng (1/2 giá)</div>
                      )}
                    </div>
                  </div>

                  {/* Base Price & SALE Controls */}
                  <div className="grid grid-cols-12 gap-2 items-end">
                    <div className="col-span-6">
                      <label className="text-[10px] font-bold uppercase text-slate-400 block mb-1">Giá mới (VNĐ)</label>
                      <input
                        type="number"
                        step="500"
                        min="0"
                        value={valPrice}
                        onChange={(e) => setPriceInputs((p) => ({ ...p, [item.id]: e.target.value }))}
                        className="w-full px-3 py-2 rounded-xl glass-panel text-xs font-extrabold text-amber-500"
                      />
                    </div>
                    <div className="col-span-3">
                      <label className="text-[10px] font-bold uppercase text-slate-400 block mb-1">% Giảm</label>
                      <input
                        type="number"
                        min="0"
                        max="90"
                        placeholder="vd: 20"
                        value={saleDraft.salePercent}
                        onChange={(e) => {
                          const pct = Math.max(0, Math.min(90, Number(e.target.value) || 0));
                          const refBase = pricing.previousPrice || item.price;
                          setSaleDrafts((p) => ({ ...p, [item.id]: { isSale: pct > 0, salePercent: e.target.value } }));
                          if (pct > 0) {
                            const discounted = Math.max(500, Math.round((refBase * (100 - pct)) / 100 / 500) * 500);
                            setPriceInputs((p) => ({ ...p, [item.id]: discounted }));
                          }
                        }}
                        className="w-full px-2.5 py-2 rounded-xl glass-panel text-xs font-bold"
                      />
                    </div>
                    <div className="col-span-3">
                      <button
                        type="button"
                        onClick={() => setSaleDrafts((p) => ({ ...p, [item.id]: { ...saleDraft, isSale: !saleDraft.isSale } }))}
                        className={`w-full py-2 rounded-xl text-[11px] font-extrabold border flex items-center justify-center gap-1 transition ${
                          saleDraft.isSale
                            ? 'bg-gradient-to-r from-rose-500 to-pink-600 text-white border-transparent'
                            : 'glass-panel text-slate-400'
                        }`}
                      >
                        <Sparkles className="w-3 h-3" /> SALE
                      </button>
                    </div>
                  </div>

                  {/* Variant Custom Prices */}
                  {item.sellMode === 'can' && (
                    <div className="grid grid-cols-2 gap-2 pt-1 border-t border-white/10">
                      <div>
                        <label className="text-[10px] font-bold text-slate-400 block mb-1">
                          Giá Lốc 6 {(item.badge || 'lon').toLowerCase()} <span className="opacity-70">(auto: {formatShortK((Number(valPrice) || pricing.currentPrice) * 6)})</span>
                        </label>
                        <input
                          type="number"
                          step="1000"
                          min="0"
                          placeholder={`${(Number(valPrice) || pricing.currentPrice) * 6}`}
                          value={packVal}
                          onChange={(e) => setVariantInputs((p) => ({ ...p, [item.id]: { ...vDraft, pack: e.target.value } }))}
                          className="w-full px-2.5 py-1.5 rounded-xl glass-panel text-xs font-bold"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] font-bold text-slate-400 block mb-1">
                          Giá Thùng 24 {(item.badge || 'lon').toLowerCase()} <span className="opacity-70">(auto: {formatShortK((Number(valPrice) || pricing.currentPrice) * 24)})</span>
                        </label>
                        <input
                          type="number"
                          step="1000"
                          min="0"
                          placeholder={`${(Number(valPrice) || pricing.currentPrice) * 24}`}
                          value={caseVal}
                          onChange={(e) => setVariantInputs((p) => ({ ...p, [item.id]: { ...vDraft, case: e.target.value } }))}
                          className="w-full px-2.5 py-1.5 rounded-xl glass-panel text-xs font-bold"
                        />
                      </div>
                    </div>
                  )}
                  {item.sellMode === 'pack_only' && (
                    <div className="pt-1 border-t border-white/10">
                      <label className="text-[10px] font-bold text-slate-400 block mb-1">
                        Giá Lốc 4 {(item.badge || 'hộp').toLowerCase()} <span className="opacity-70">(auto: {formatShortK((Number(valPrice) || pricing.currentPrice) * 4)})</span>
                      </label>
                      <input
                        type="number"
                        step="1000"
                        min="0"
                        placeholder={`${(Number(valPrice) || pricing.currentPrice) * 4}`}
                        value={packVal}
                        onChange={(e) => setVariantInputs((p) => ({ ...p, [item.id]: { ...vDraft, pack: e.target.value } }))}
                        className="w-full px-2.5 py-1.5 rounded-xl glass-panel text-xs font-bold"
                      />
                    </div>
                  )}

                  {/* Actions & History */}
                  <div className="flex items-center justify-between gap-2 pt-1">
                    <div className="flex items-center gap-1.5">
                      {pricing.priceHistory.length > 0 && (
                        <button
                          onClick={() => setOpenHistoryId(openHistoryId === item.id ? null : item.id)}
                          className="px-2.5 py-1.5 rounded-xl glass-panel text-[11px] font-bold text-slate-400 flex items-center gap-1"
                        >
                          <History className="w-3 h-3" /> Lịch sử ({pricing.priceHistory.length})
                        </button>
                      )}
                      {pricing.hasOverride && (
                        <button
                          onClick={() => handleRestoreItemPrice(item)}
                          className="px-2.5 py-1.5 rounded-xl bg-rose-500/15 text-rose-500 text-[11px] font-bold"
                        >
                          Giá gốc
                        </button>
                      )}
                    </div>
                    <button
                      onClick={() => handleSaveItemPrice(item)}
                      className="px-4 py-1.5 rounded-xl bg-amber-500 text-slate-950 text-xs font-extrabold shadow-sm"
                    >
                      Lưu giá
                    </button>
                  </div>

                  {openHistoryId === item.id && pricing.priceHistory.length > 0 && (
                    <div className="rounded-xl bg-black/5 dark:bg-white/[0.04] p-2.5 space-y-1 text-[11px]">
                      <div className="font-bold text-slate-400 mb-1">Lịch sử đổi giá gần nhất:</div>
                      {pricing.priceHistory.slice(0, 5).map((h, idx) => (
                        <div key={idx} className="flex items-center justify-between text-slate-300">
                          <span>
                            {formatVND(h.from)} → <b className="text-amber-400">{formatVND(h.to)}</b>
                            {h.isSale && <span className="ml-1 text-rose-400 font-bold">[SALE]</span>}
                          </span>
                          <span className="text-slate-500 text-[10px]">{h.at}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* TAB 4: UNIFIED PRODUCT MANAGER (ADD + RENAME/EDIT + IMAGES) */}
      {tab === 'products' && (
        <section className="px-4 pt-4 flex-1 space-y-4">
          <div className="glass-panel rounded-3xl p-4 space-y-3">
            <div className="flex items-start justify-between gap-3 flex-wrap">
              <div>
                <h3 className="font-extrabold text-sm sm:text-base flex items-center gap-2">
                  <Package className="w-4 h-4 text-amber-500" /> Quản lý sản phẩm ({allMenuItems.length} món)
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Thêm món mới, sửa tên/danh mục/quy cách và đổi ảnh (tải từ máy hoặc dán link Google Drive) tại một nơi duy nhất. Lưu trực tiếp trên trình duyệt — bấm <b>Sao lưu</b> ở góc trên để lưu file dự phòng.
                </p>
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                <button
                  onClick={openAddProductModal}
                  className="px-4 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-orange-600 text-slate-950 text-xs font-extrabold shadow-glow flex items-center gap-1.5"
                >
                  <Plus className="w-4 h-4 stroke-[2.8]" /> Thêm món mới
                </button>
                {hasAnyImageOverride && (
                  <button
                    onClick={() => setConfirmDlg({
                      title: 'Khôi phục toàn bộ ảnh mặc định?',
                      desc: 'Các link Google Drive hoặc ảnh tải lên ghi đè sẽ bị xóa.',
                      onOk: () => { syncService.saveImageOverrides({}); showToast('Đã khôi phục toàn bộ ảnh mặc định'); },
                    })}
                    className="px-3 py-2 rounded-xl bg-rose-500/15 text-rose-500 text-xs font-bold"
                  >
                    Ảnh gốc
                  </button>
                )}
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-2">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 z-10" />
                <input
                  value={prodSearch}
                  onChange={(e) => setProdSearch(e.target.value)}
                  placeholder="Tìm món cần sửa tên, quy cách hoặc đổi ảnh..."
                  className="w-full pl-9 pr-3 py-2.5 rounded-xl glass-panel text-xs"
                />
              </div>
              <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
                {CATEGORIES.map((c) => (
                  <button
                    key={c.id}
                    onClick={() => setProdCat(c.id)}
                    className={`px-3 py-2 rounded-xl text-xs font-bold whitespace-nowrap ${
                      prodCat === c.id ? 'bg-amber-500 text-slate-950' : 'glass-panel text-slate-400'
                    }`}
                  >
                    {c.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {filteredProductItems.map((item) => {
              const override = imageOverrides[item.id] || '';
              const rawUrl = override || item.image;
              const isGDrive = resolveImageUrl(rawUrl).primary.includes('lh3.googleusercontent.com');
              const srcBadge = override
                ? (override.startsWith('data:') ? 'Ảnh từ máy' : isGDrive ? 'Google Drive' : 'Link ngoài')
                : item.isCustom
                  ? (item.image ? (item.image.startsWith('data:') ? 'Ảnh từ máy' : isGDrive ? 'Google Drive' : 'Link ngoài') : 'Chưa có ảnh')
                  : 'Mặc định';
              const val = urlInputs[item.id] !== undefined ? urlInputs[item.id] : (override.startsWith('data:') ? '' : override);
              const pricing = getItemPricing(item, priceOverrides);
              const catLabel = CATEGORIES.find((c) => c.id === item.category)?.label || item.category;

              return (
                <div key={item.id} className={`glass-panel rounded-2xl p-3.5 space-y-2.5 border ${item.isCustom ? 'border-emerald-500/35' : item.isEdited ? 'border-sky-500/35' : ''}`}>
                  <div className="flex items-start gap-3">
                    <SmartImage rawUrl={rawUrl} alt={item.name} className="w-16 h-16 rounded-2xl object-cover shrink-0 bg-slate-900 border border-white/10" />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="font-extrabold text-sm truncate">{item.name}</span>
                        {item.isCustom && (
                          <span className="px-1.5 py-0.5 rounded-md text-[10px] font-extrabold bg-emerald-500/20 text-emerald-400">Món mới</span>
                        )}
                        {!item.isCustom && item.isEdited && (
                          <span className="px-1.5 py-0.5 rounded-md text-[10px] font-extrabold bg-sky-500/20 text-sky-400">Đã sửa</span>
                        )}
                        <span className={`px-1.5 py-0.5 rounded-md text-[10px] font-bold ${override ? 'bg-amber-500/20 text-amber-400' : 'bg-slate-500/15 text-slate-400'}`}>
                          {srcBadge}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-400 mt-0.5 flex items-center gap-1.5 flex-wrap">
                        <span className="text-amber-500 font-bold">{formatVND(pricing.currentPrice)}</span>
                        <span>•</span>
                        <span>{item.badge}</span>
                        <span>•</span>
                        <span className="truncate">{catLabel}</span>
                      </div>
                      <div className="mt-2 flex items-center gap-1.5 flex-wrap">
                        <button
                          onClick={() => openEditProductModal(item)}
                          className="px-2.5 py-1 rounded-lg bg-sky-500/15 text-sky-400 text-[11px] font-bold flex items-center gap-1"
                        >
                          <Pencil className="w-3 h-3" /> Sửa tên / thông tin
                        </button>
                        <label className="cursor-pointer px-2.5 py-1 rounded-lg bg-amber-500/15 text-amber-500 text-[11px] font-bold flex items-center gap-1">
                          <Upload className="w-3 h-3" /> Đổi ảnh
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={(e) => {
                              const file = e.target.files?.[0];
                              if (!file) return;
                              compressImage(file, (dataUrl) => {
                                syncService.saveImageOverrides({ ...syncService.getImageOverrides(), [item.id]: dataUrl });
                                showToast(`Đã tải ảnh mới cho ${item.name}`);
                              });
                            }}
                          />
                        </label>
                        {!item.isCustom && (item.isEdited || override) && (
                          <button
                            onClick={() => handleRestoreBuiltInProduct(item)}
                            className="px-2.5 py-1 rounded-lg bg-slate-500/15 text-slate-300 text-[11px] font-bold flex items-center gap-1"
                          >
                            <RotateCcw className="w-3 h-3" /> Mặc định
                          </button>
                        )}
                        {item.isCustom && (
                          <button
                            onClick={() => handleDeleteCustomProduct(item)}
                            className="px-2.5 py-1 rounded-lg bg-rose-500/15 text-rose-500 text-[11px] font-bold flex items-center gap-1"
                          >
                            <Trash2 className="w-3 h-3" /> Xóa
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                  <div className="flex gap-1.5">
                    <input
                      value={val}
                      onChange={(e) => setUrlInputs((p) => ({ ...p, [item.id]: e.target.value }))}
                      placeholder="Dán link Google Drive hoặc URL ảnh..."
                      className="flex-1 px-3 py-2 rounded-xl glass-panel text-xs"
                    />
                    <button
                      onClick={() => {
                        const clean = val.trim();
                        const next = { ...syncService.getImageOverrides() };
                        if (clean) next[item.id] = clean;
                        else delete next[item.id];
                        syncService.saveImageOverrides(next);
                        showToast(clean ? `Đã cập nhật ảnh ${item.name}` : `Đã đặt lại ảnh mặc định`);
                      }}
                      className="px-3.5 py-2 rounded-xl bg-amber-500 text-slate-950 text-xs font-extrabold shrink-0"
                    >
                      Lưu ảnh
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Add / Edit Product Modal */}
      {productModal && (
        <div onClick={() => setProductModal(null)} className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-end sm:items-center justify-center sm:p-4">
          <div onClick={(e) => e.stopPropagation()} className="w-full max-w-md rounded-t-3xl sm:rounded-3xl glass-strong p-5 space-y-4 max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-extrabold flex items-center gap-2">
                <Package className="w-5 h-5 text-amber-500" />
                {productModal.mode === 'add' ? 'Thêm sản phẩm mới' : 'Chỉnh sửa sản phẩm'}
              </h3>
              <button onClick={() => setProductModal(null)} className="w-8 h-8 rounded-xl glass-panel flex items-center justify-center">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center gap-3 p-3 rounded-2xl glass-panel">
              <SmartImage rawUrl={productModal.image} alt={productModal.name || 'Preview'} className="w-16 h-16 rounded-2xl object-cover shrink-0 bg-slate-900 border border-white/10" />
              <div className="flex-1 min-w-0 space-y-1.5">
                <label className="cursor-pointer inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-500/15 text-amber-500 text-xs font-bold">
                  <Upload className="w-3.5 h-3.5" /> Tải ảnh từ máy
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      compressImage(file, (dataUrl) => setProductModal((p) => ({ ...p, image: dataUrl })));
                    }}
                  />
                </label>
                <p className="text-[10px] text-slate-400">Hoặc dán link Google Drive / URL ảnh bên dưới</p>
              </div>
            </div>

            <div className="space-y-3">
              <div>
                <label className="text-xs font-bold uppercase text-slate-400 block mb-1">Tên sản phẩm *</label>
                <input
                  value={productModal.name}
                  onChange={(e) => setProductModal((p) => ({ ...p, name: e.target.value }))}
                  placeholder="Ví dụ: Trà đào cam sả, Bia Tiger bạc..."
                  className="w-full px-3.5 py-2.5 rounded-xl glass-panel text-sm font-semibold"
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="text-xs font-bold uppercase text-slate-400 block mb-1">Giá gốc (VNĐ) *</label>
                  <input
                    type="number"
                    step="500"
                    min="0"
                    value={productModal.price}
                    onChange={(e) => setProductModal((p) => ({ ...p, price: e.target.value }))}
                    className="w-full px-3 py-2.5 rounded-xl glass-panel text-sm font-extrabold text-amber-500"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold uppercase text-slate-400 block mb-1">Nhãn đơn vị</label>
                  <input
                    value={productModal.badge}
                    onChange={(e) => setProductModal((p) => ({ ...p, badge: e.target.value }))}
                    placeholder="Chai / Lon / Ly / Gói..."
                    className="w-full px-3 py-2.5 rounded-xl glass-panel text-sm font-semibold"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-bold uppercase text-slate-400 block mb-1">Danh mục</label>
                <select
                  value={productModal.category}
                  onChange={(e) => setProductModal((p) => ({ ...p, category: e.target.value }))}
                  className="w-full px-3.5 py-2.5 rounded-xl glass-panel text-sm font-semibold bg-slate-900 text-white"
                >
                  {CATEGORIES.filter((c) => c.id !== 'all').map((c) => (
                    <option key={c.id} value={c.id}>{c.label}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-xs font-bold uppercase text-slate-400 block mb-1">Quy cách bán</label>
                <select
                  value={productModal.sellMode}
                  onChange={(e) => setProductModal((p) => ({ ...p, sellMode: e.target.value }))}
                  className="w-full px-3.5 py-2.5 rounded-xl glass-panel text-sm font-semibold bg-slate-900 text-white"
                >
                  {SELL_MODE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>{opt.label}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-xs font-bold uppercase text-slate-400 block mb-1">Link Google Drive / URL ảnh (tùy chọn)</label>
                <input
                  value={productModal.image?.startsWith('data:') ? '' : (productModal.image || '')}
                  onChange={(e) => setProductModal((p) => ({ ...p, image: e.target.value }))}
                  placeholder="https://drive.google.com/file/d/..."
                  className="w-full px-3.5 py-2.5 rounded-xl glass-panel text-xs"
                />
              </div>
            </div>

            <div className="flex gap-2 pt-1">
              <button onClick={() => setProductModal(null)} className="flex-1 py-3 rounded-xl glass-panel text-xs font-bold">
                Hủy
              </button>
              <button onClick={handleSaveProductModal} className="flex-1 py-3 rounded-xl bg-gradient-to-r from-amber-500 to-orange-600 text-slate-950 font-extrabold text-sm shadow-glow">
                {productModal.mode === 'add' ? 'Thêm vào Menu' : 'Lưu thay đổi'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Save Debt Modal */}
      {saveDebtCtx && (
        <div onClick={() => setSaveDebtCtx(null)} className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-end sm:items-center justify-center sm:p-4">
          <div onClick={(e) => e.stopPropagation()} className="w-full max-w-md rounded-t-3xl sm:rounded-3xl glass-strong p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-lg font-extrabold flex items-center gap-2"><NotebookPen className="w-5 h-5 text-amber-500" /> Lưu vào Sổ Ghi nợ</h3>
                <p className="text-xs text-amber-500 font-bold">
                  {saveDebtCtx.items.reduce((s, i) => s + i.qty, 0)} món • {formatVND(saveDebtCtx.lockedTotal)}
                </p>
              </div>
              <button onClick={() => setSaveDebtCtx(null)} className="w-8 h-8 rounded-xl glass-panel flex items-center justify-center"><X className="w-4 h-4" /></button>
            </div>
            <div>
              <label className="text-xs font-bold uppercase text-slate-400 block mb-1">Tên người nợ *</label>
              <input value={debtorName} onChange={(e) => setDebtorName(e.target.value)} placeholder="Ví dụ: Anh Tuấn, Chú Bảy..." className="w-full px-3.5 py-2.5 rounded-xl glass-panel text-sm font-semibold" />
              {knownDebtors.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {knownDebtors.map((n) => (
                    <button key={n} onClick={() => setDebtorName(n)} className="px-2.5 py-1 rounded-lg glass-panel text-xs font-semibold">{n}</button>
                  ))}
                </div>
              )}
            </div>
            <div>
              <label className="text-xs font-bold uppercase text-slate-400 block mb-1">Ghi chú (tùy chọn)</label>
              <input value={debtNote} onChange={(e) => setDebtNote(e.target.value)} placeholder="Ví dụ: Để mai trả..." className="w-full px-3.5 py-2.5 rounded-xl glass-panel text-sm" />
            </div>
            <button onClick={handleConfirmSaveDebt} className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-amber-500 to-orange-600 text-slate-950 font-extrabold text-sm shadow-glow">
              Xác nhận Ghi nợ ({formatVND(saveDebtCtx.lockedTotal)})
            </button>
          </div>
        </div>
      )}

      {/* Confirm Dialog */}
      {confirmDlg && (
        <div onClick={() => setConfirmDlg(null)} className="fixed inset-0 z-[60] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div onClick={(e) => e.stopPropagation()} className="w-full max-w-xs rounded-3xl glass-strong p-5 text-center space-y-3">
            <div className="w-11 h-11 rounded-2xl bg-rose-500/15 text-rose-500 flex items-center justify-center mx-auto"><Trash2 className="w-5 h-5" /></div>
            <h3 className="text-base font-extrabold">{confirmDlg.title}</h3>
            <p className="text-xs text-slate-400">{confirmDlg.desc}</p>
            <div className="flex gap-2 pt-1">
              <button onClick={() => setConfirmDlg(null)} className="flex-1 py-2.5 rounded-xl glass-panel text-xs font-bold">Hủy</button>
              <button onClick={() => { confirmDlg.onOk(); setConfirmDlg(null); }} className="flex-1 py-2.5 rounded-xl bg-rose-500 text-white text-xs font-extrabold">Xác nhận</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
