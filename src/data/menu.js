export const CATEGORIES = [
  { id: 'all', label: 'Tất cả' },
  { id: 'drinks', label: 'Nước giải khát & Bia lẻ' },
  { id: 'crates', label: 'Bia thùng' },
  { id: 'tobacco', label: 'Thuốc lá & Phụ kiện' },
];

export const QUICK_NOTES = {
  drinks: ['Đá riêng', 'Ít đá', 'Không đá', 'Ướp lạnh'],
  crates: ['Ướp xô đá', 'Kèm ly đá'],
  tobacco: [],
};

export const SELL_MODE_OPTIONS = [
  { value: 'bottle', label: 'Nước chai / hộp (1 quy cách)' },
  { value: 'can', label: 'Nước ngọt / Nước chai (Lẻ / Lốc 6 / Thùng 24)' },
  { value: 'pack_only', label: 'Sữa / Hộp (Lẻ / Lốc 4)' },
  { value: 'beer_single', label: 'Bia lẻ (chỉ Lẻ — không có Lốc)' },
  { value: 'beer_crate', label: 'Bia thùng (Nguyên thùng / Không đá -5k / Nửa thùng)' },
  { value: 'unit', label: 'Thuốc lá / Phụ kiện (1 quy cách)' },
];

export const MENU_ITEMS = [
  { id: 1, name: '7Up chai', price: 6000, category: 'drinks', badge: 'Chai', sellMode: 'bottle', image: './images/menu/01-7up-chai.jpg' },
  { id: 2, name: 'Nước suối', price: 6000, category: 'drinks', badge: 'Chai', sellMode: 'can', image: './images/menu/02-nuoc-suoi.jpg' },
  { id: 3, name: 'Pepsi chai', price: 6000, category: 'drinks', badge: 'Chai', sellMode: 'bottle', image: './images/menu/03-pepsi-chai.jpg' },
  { id: 4, name: 'Sting vàng chai', price: 7000, category: 'drinks', badge: 'Chai', sellMode: 'bottle', image: './images/menu/04-sting-vang-chai.jpg' },
  { id: 5, name: 'Sting đỏ chai', price: 8000, category: 'drinks', badge: 'Chai', sellMode: 'bottle', image: './images/menu/05-sting-do-chai.jpg' },
  { id: 6, name: 'Sữa Milo', price: 8000, category: 'drinks', badge: 'Hộp', sellMode: 'pack_only', image: './images/menu/06-sua-milo.png' },
  { id: 7, name: 'Pepsi lon', price: 10000, category: 'drinks', badge: 'Lon', sellMode: 'can', image: './images/menu/07-pepsi-lon.jpg' },
  { id: 8, name: 'Coca-Cola', price: 10000, category: 'drinks', badge: 'Lon', sellMode: 'can', image: './images/menu/08-cocacola-lon.jpg' },
  { id: 9, name: 'Sting lon', price: 10000, category: 'drinks', badge: 'Lon', sellMode: 'can', image: './images/menu/09-sting-lon.jpg' },
  { id: 10, name: 'Nutriboost', price: 10000, category: 'drinks', badge: 'Chai', sellMode: 'can', image: './images/menu/10-nutriboost.png' },
  { id: 11, name: 'Revive chanh muối', price: 10000, category: 'drinks', badge: 'Chai', sellMode: 'can', image: './images/menu/11-revive-chanh-muoi.png' },
  { id: 12, name: 'Revive thường', price: 10000, category: 'drinks', badge: 'Chai', sellMode: 'can', image: './images/menu/12-revive-thuong.png' },
  { id: 13, name: 'Trà xanh Không Độ', price: 10000, category: 'drinks', badge: 'Chai', sellMode: 'can', image: './images/menu/13-khong-do.png' },
  { id: 14, name: 'Lipovitan', price: 10000, category: 'drinks', badge: 'Lon', sellMode: 'can', image: './images/menu/14-lipovitan.png' },
  { id: 15, name: 'Nước yến lon', price: 10000, category: 'drinks', badge: 'Lon', sellMode: 'can', image: './images/menu/15-nuoc-yen-lon.png' },
  { id: 16, name: 'Nước nha đam', price: 10000, category: 'drinks', badge: 'Chai', sellMode: 'can', image: './images/menu/16-nha-dam.png' },
  { id: 17, name: 'Bia lẻ Huda', price: 13000, category: 'drinks', badge: 'Lẻ', sellMode: 'beer_single', image: './images/menu/17-bia-huda-le.jpg' },
  { id: 18, name: 'Bò húc (Red Bull)', price: 15000, category: 'drinks', badge: 'Lon', sellMode: 'can', image: './images/menu/18-bo-huc.jpg' },
  { id: 19, name: 'Thùng bia Huda', price: 280000, category: 'crates', badge: 'Thùng', sellMode: 'beer_crate', image: './images/menu/19-thung-bia-huda.png' },
  { id: 20, name: 'Thùng bia Larue', price: 290000, category: 'crates', badge: 'Thùng', sellMode: 'beer_crate', image: './images/menu/20-thung-bia-larue.png' },
  { id: 21, name: 'Thùng bia Tiger nhỏ', price: 330000, category: 'crates', badge: 'Thùng', sellMode: 'beer_crate', image: './images/menu/21-thung-bia-tiger-nho.png' },
  { id: 22, name: 'Hộp quẹt (Bật lửa)', price: 3000, category: 'tobacco', badge: 'Cái', sellMode: 'unit', image: './images/menu/22-hop-quet.jpg' },
  { id: 23, name: 'Fin ngắn', price: 14000, category: 'tobacco', badge: 'Lẻ', sellMode: 'unit', image: './images/menu/23-fin-ngan.png' },
  { id: 24, name: 'Fin dài', price: 16000, category: 'tobacco', badge: 'Lẻ', sellMode: 'unit', image: './images/menu/24-fin-dai.png' },
  { id: 25, name: 'Mèo', price: 19000, category: 'tobacco', badge: 'Lẻ', sellMode: 'unit', image: './images/menu/25-meo.png' },
  { id: 26, name: 'Sài Gòn Bạc', price: 20000, category: 'tobacco', badge: 'Lẻ', sellMode: 'unit', image: './images/menu/26-sai-gon-bac.png' },
  { id: 27, name: 'Zec (Jet)', price: 27000, category: 'tobacco', badge: 'Lẻ', sellMode: 'unit', image: './images/menu/27-zec-jet.png' },
  { id: 28, name: 'Ngựa (Marlboro / Ngựa trắng)', price: 30000, category: 'tobacco', badge: 'Lẻ', sellMode: 'unit', image: './images/menu/28-ngua.png' },
];

export const getAllMenuItems = (customProducts = [], productOverrides = {}) => {
  const baseWithEdits = MENU_ITEMS.map((item) => {
    const ov = productOverrides?.[item.id];
    return ov ? { ...item, ...ov, id: item.id, isEdited: true } : item;
  });
  const safeCustom = Array.isArray(customProducts)
    ? customProducts.filter((p) => p && p.id && p.name).map((p) => ({ ...p, isCustom: true }))
    : [];
  return [...baseWithEdits, ...safeCustom];
};

export const formatVND = (n) => `${Math.round(Number(n) || 0).toLocaleString('vi-VN')}đ`;

export const formatShortK = (n) => {
  const num = Number(n) || 0;
  if (num >= 1000 && num % 1000 === 0) return `${num / 1000}k`;
  if (num >= 1000) return `${(num / 1000).toFixed(1).replace(/\.0$/, '')}k`;
  return `${num}đ`;
};

export const normalizeText = (s) =>
  String(s || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd');

export const resolveImageUrl = (rawUrl) => {
  const url = String(rawUrl || '').trim();
  const m =
    url.match(/drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]+)/) ||
    url.match(/drive\.google\.com\/(?:open|uc|thumbnail)\?[^#]*id=([a-zA-Z0-9_-]+)/);
  if (m && m[1]) {
    return {
      primary: `https://lh3.googleusercontent.com/d/${m[1]}=w600`,
      fallback: `https://drive.google.com/thumbnail?id=${m[1]}&sz=w600`,
    };
  }
  return { primary: url, fallback: url };
};

export const getItemPricing = (item, priceOverrides = {}) => {
  const ov = priceOverrides?.[item.id] || null;
  const basePrice = item.price;
  const currentPrice = ov && Number(ov.currentPrice) > 0 ? Number(ov.currentPrice) : basePrice;
  const previousPrice = ov && Number(ov.previousPrice) > 0 ? Number(ov.previousPrice) : null;
  const isSale = Boolean(ov?.isSale);
  const priceUpdatedAt = ov?.priceUpdatedAt || null;
  const priceHistory = Array.isArray(ov?.priceHistory) ? ov.priceHistory : [];

  let trend = 'none';
  let comparePrice = null;
  let badgeText = '';
  let deltaText = '';
  let salePercent = 0;

  if (isSale) {
    comparePrice = previousPrice && previousPrice > currentPrice ? previousPrice : basePrice > currentPrice ? basePrice : previousPrice;
    salePercent =
      Number(ov?.salePercent) > 0
        ? Number(ov.salePercent)
        : comparePrice && comparePrice > currentPrice
          ? Math.max(1, Math.round(((comparePrice - currentPrice) / comparePrice) * 100))
          : 0;
    trend = 'sale';
    badgeText = salePercent > 0 ? `SALE -${salePercent}%` : 'SALE';
    deltaText =
      comparePrice && comparePrice > currentPrice
        ? `↓ ${formatShortK(comparePrice)} → ${formatShortK(currentPrice)}`
        : 'Đang khuyến mãi';
  } else if (previousPrice && currentPrice > previousPrice) {
    trend = 'up';
    comparePrice = previousPrice;
    badgeText = 'TĂNG';
    deltaText = `↑ ${formatShortK(previousPrice)} → ${formatShortK(currentPrice)}`;
  } else if (previousPrice && currentPrice < previousPrice) {
    trend = 'down';
    comparePrice = previousPrice;
    salePercent = Math.max(1, Math.round(((previousPrice - currentPrice) / previousPrice) * 100));
    badgeText = `GIẢM -${salePercent}%`;
    deltaText = `↓ ${formatShortK(previousPrice)} → ${formatShortK(currentPrice)}`;
  }

  return {
    basePrice,
    currentPrice,
    previousPrice,
    comparePrice,
    isSale,
    salePercent,
    trend,
    badgeText,
    deltaText,
    priceUpdatedAt,
    priceHistory,
    hasOverride: Boolean(ov),
    variantPrices: ov?.variantPrices || {},
  };
};

export const getItemVariants = (item, priceOverrides = {}) => {
  const pricing = getItemPricing(item, priceOverrides);
  const unitPrice = pricing.currentPrice;
  const unitWord = (item.badge || 'lon').toLowerCase();

  if (item.sellMode === 'can') {
    const customPack = Number(pricing.variantPrices?.pack);
    const customCase = Number(pricing.variantPrices?.case);
    return [
      { key: 'unit', label: `Lẻ (1 ${unitWord})`, shortLabel: 'Lẻ', multiplier: 1, price: unitPrice },
      { key: 'pack', label: `Lốc (6 ${unitWord})`, shortLabel: 'Lốc 6', multiplier: 6, price: customPack > 0 ? customPack : unitPrice * 6 },
      { key: 'case', label: `Thùng (24 ${unitWord})`, shortLabel: 'Thùng 24', multiplier: 24, price: customCase > 0 ? customCase : unitPrice * 24 },
    ];
  }

  if (item.sellMode === 'pack_only') {
    const customPack = Number(pricing.variantPrices?.pack);
    return [
      { key: 'unit', label: `Lẻ (1 ${unitWord})`, shortLabel: 'Lẻ', multiplier: 1, price: unitPrice },
      { key: 'pack', label: `Lốc (4 ${unitWord})`, shortLabel: 'Lốc 4', multiplier: 4, price: customPack > 0 ? customPack : unitPrice * 4 },
    ];
  }

  if (item.sellMode === 'beer_crate') {
    const noIcePrice = Math.max(0, unitPrice - 5000);
    const halfPrice = Math.round(unitPrice / 2);
    return [
      { key: 'case', label: 'Nguyên thùng (Có đá)', shortLabel: 'Nguyên thùng', multiplier: 1, price: unitPrice },
      { key: 'no_ice', label: 'Không đá (-5k)', shortLabel: 'Không đá (-5k)', multiplier: 1, price: noIcePrice },
      { key: 'half', label: 'Nửa thùng (1/2)', shortLabel: 'Nửa thùng', multiplier: 0.5, price: halfPrice },
    ];
  }

  return [{ key: 'unit', label: item.badge, shortLabel: item.badge, multiplier: 1, price: unitPrice }];
};


export const getCurrentVariantPrice = (itemId, variantKey = 'unit', priceOverrides = {}, allItems = MENU_ITEMS) => {
  const item = allItems.find((m) => m.id === itemId);
  if (!item) return null;
  const variants = getItemVariants(item, priceOverrides);
  const found = variants.find((v) => v.key === variantKey) || variants[0];
  return found ? found.price : null;
};

export const hasOrderPriceDrift = (order, priceOverrides = {}, allItems = MENU_ITEMS) => {
  if (!order?.items?.length) return false;
  return order.items.some((line) => {
    const locked = Number(line.unitPrice ?? line.price);
    const live = getCurrentVariantPrice(line.itemId, line.variantKey || 'unit', priceOverrides, allItems);
    return live !== null && live !== locked;
  });
};
