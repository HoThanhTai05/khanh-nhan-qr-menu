import React, { useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { QRCodeCanvas } from 'qrcode.react';
import { QrCode, X, Download, Copy } from 'lucide-react';

export default function QrManagerModal({ open, onClose, onSelectTable }) {
  const [mode, setMode] = useState('single');
  const [baseUrl, setBaseUrl] = useState(() => window.location.origin + window.location.pathname);
  const [singleTable, setSingleTable] = useState('1');
  const [batchFrom, setBatchFrom] = useState(1);
  const [batchTo, setBatchTo] = useState(10);
  const qrRefs = useRef({});

  const tables =
    mode === 'single'
      ? [singleTable.trim() || '1']
      : Array.from(
          { length: Math.max(1, Math.min(50, batchTo) - Math.max(1, batchFrom) + 1) },
          (_, i) => String(Math.max(1, batchFrom) + i)
        );

  const buildUrl = (t) => `${baseUrl.trim().replace(/\?.*$/, '')}?ban=${encodeURIComponent(t)}`;

  const downloadCardPng = (t) => {
    const srcCanvas = qrRefs.current[t]?.querySelector('canvas');
    if (!srcCanvas) return;
    const label = /^\d+$/.test(t) ? `BÀN ${t}` : t.toUpperCase();
    const canvas = document.createElement('canvas');
    canvas.width = 720;
    canvas.height = 980;
    const ctx = canvas.getContext('2d');

    const grad = ctx.createLinearGradient(0, 0, 720, 980);
    grad.addColorStop(0, '#0f141e');
    grad.addColorStop(1, '#1a1612');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 720, 980);

    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.roundRect(28, 28, 664, 924, 42);
    ctx.stroke();

    ctx.fillStyle = '#fbbf24';
    ctx.font = '800 54px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('KHÁNH NHÂN', 360, 152);

    ctx.fillStyle = '#f59e0b';
    ctx.beginPath();
    ctx.roundRect(170, 214, 380, 82, 24);
    ctx.fill();

    ctx.fillStyle = '#090b10';
    ctx.font = '800 44px Inter, sans-serif';
    ctx.fillText(label, 360, 270);

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.roundRect(140, 332, 440, 440, 32);
    ctx.fill();
    ctx.drawImage(srcCanvas, 172, 364, 376, 376);

    ctx.fillStyle = '#f8fafc';
    ctx.font = '700 26px Inter, sans-serif';
    ctx.fillText('Quét mã để xem menu & gọi món', 360, 845);

    const link = document.createElement('a');
    link.download = `KHANH-NHAN-${label.replace(/\s+/g, '-')}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <motion.div
            initial={{ y: 60, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 60, opacity: 0 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl rounded-t-3xl sm:rounded-3xl glass-strong flex flex-col max-h-[92vh] overflow-hidden shadow-2xl"
          >
            <div className="px-5 py-4 border-b border-black/5 dark:border-white/10 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-amber-500/15 text-amber-500 flex items-center justify-center">
                  <QrCode className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-extrabold text-base">Quản lý Mã QR — Khánh Nhân</h3>
                  <p className="text-xs text-slate-400">Tạo & tải ảnh PNG thẻ QR để in đặt tại bàn</p>
                </div>
              </div>
              <button onClick={onClose} className="w-8 h-8 rounded-xl glass-panel flex items-center justify-center">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="px-5 py-3.5 border-b border-black/5 dark:border-white/10 space-y-3">
              <div className="flex gap-2 p-1 rounded-xl glass-panel">
                <button
                  onClick={() => setMode('single')}
                  className={`flex-1 py-2 rounded-lg text-xs font-bold ${mode === 'single' ? 'bg-amber-500 text-slate-950' : 'text-slate-400'}`}
                >
                  Tạo 1 bàn cụ thể
                </button>
                <button
                  onClick={() => setMode('batch')}
                  className={`flex-1 py-2 rounded-lg text-xs font-bold ${mode === 'batch' ? 'bg-amber-500 text-slate-950' : 'text-slate-400'}`}
                >
                  Tạo hàng loạt (Bàn 1 – 10)
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input
                  value={baseUrl}
                  onChange={(e) => setBaseUrl(e.target.value)}
                  className="px-3 py-2 rounded-xl glass-panel text-xs font-mono"
                  placeholder="URL ứng dụng..."
                />
                {mode === 'single' ? (
                  <div className="flex gap-2">
                    <input
                      value={singleTable}
                      onChange={(e) => setSingleTable(e.target.value)}
                      className="flex-1 px-3 py-2 rounded-xl glass-panel text-xs font-bold"
                      placeholder="Số bàn..."
                    />
                    <button
                      onClick={() => navigator.clipboard?.writeText(buildUrl(singleTable))}
                      className="px-3 py-2 rounded-xl glass-panel text-xs font-semibold flex items-center gap-1"
                    >
                      <Copy className="w-3.5 h-3.5" /> Link
                    </button>
                  </div>
                ) : (
                  <div className="flex items-center gap-2">
                    <input type="number" min={1} max={50} value={batchFrom} onChange={(e) => setBatchFrom(Number(e.target.value))} className="w-20 px-3 py-2 rounded-xl glass-panel text-xs font-bold text-center" />
                    <span className="text-xs text-slate-400">đến</span>
                    <input type="number" min={1} max={50} value={batchTo} onChange={(e) => setBatchTo(Number(e.target.value))} className="w-20 px-3 py-2 rounded-xl glass-panel text-xs font-bold text-center" />
                  </div>
                )}
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-5">
              <div className={mode === 'single' ? 'flex justify-center' : 'grid grid-cols-1 sm:grid-cols-2 gap-4'}>
                {tables.map((t) => {
                  const url = buildUrl(t);
                  const label = /^\d+$/.test(t) ? `BÀN ${t}` : t.toUpperCase();
                  return (
                    <div
                      key={t}
                      className="w-full max-w-[280px] mx-auto rounded-3xl bg-gradient-to-b from-[#121722] to-[#1a1510] border-2 border-amber-500/70 p-5 text-center text-white shadow-xl flex flex-col items-center"
                    >
                      <div className="text-xl font-extrabold text-amber-400">KHÁNH NHÂN</div>
                      <div className="mt-2 px-5 py-1.5 rounded-xl bg-amber-500 text-slate-950 font-extrabold text-lg">{label}</div>
                      <div ref={(el) => (qrRefs.current[t] = el)} className="my-3.5 bg-white p-3 rounded-2xl">
                        <QRCodeCanvas value={url} size={160} level="M" />
                      </div>
                      <p className="text-xs font-bold">Quét mã để xem menu & gọi món</p>
                      <div className="mt-3.5 w-full flex gap-2">
                        <button
                          onClick={() => downloadCardPng(t)}
                          className="flex-1 py-2.5 px-3 rounded-xl bg-gradient-to-r from-amber-500 to-orange-600 text-slate-950 text-xs font-extrabold flex items-center justify-center gap-1.5"
                        >
                          <Download className="w-3.5 h-3.5" /> Tải ảnh PNG
                        </button>
                        <button
                          onClick={() => {
                            onSelectTable(/^\d+$/.test(t) ? `Bàn ${t}` : t);
                            onClose();
                          }}
                          className="px-3 py-2.5 rounded-xl bg-white/10 text-xs font-bold"
                        >
                          Thử
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
