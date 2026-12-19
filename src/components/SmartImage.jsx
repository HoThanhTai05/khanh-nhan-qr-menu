import React, { useEffect, useState } from 'react';
import { resolveImageUrl } from '../data/menu';

const FALLBACK_SVG =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200" viewBox="0 0 200 200"><rect width="200" height="200" fill="#141822"/><circle cx="100" cy="86" r="34" fill="#f59e0b" fill-opacity="0.2"/><text x="100" y="96" text-anchor="middle" fill="#f59e0b" font-family="sans-serif" font-size="30" font-weight="800">KN</text><text x="100" y="148" text-anchor="middle" fill="#94a3b8" font-family="sans-serif" font-size="13">Khánh Nhân</text></svg>`
  );

export default function SmartImage({ rawUrl, alt = '', className = '' }) {
  const resolved = resolveImageUrl(rawUrl);
  const [src, setSrc] = useState(resolved.primary || FALLBACK_SVG);
  const [step, setStep] = useState(0);

  useEffect(() => {
    const r = resolveImageUrl(rawUrl);
    setSrc(r.primary || FALLBACK_SVG);
    setStep(0);
  }, [rawUrl]);

  const handleError = () => {
    if (step === 0 && resolved.fallback && resolved.fallback !== resolved.primary) {
      setStep(1);
      setSrc(resolved.fallback);
    } else if (step < 2) {
      setStep(2);
      setSrc(FALLBACK_SVG);
    }
  };

  return <img src={src} alt={alt} onError={handleError} loading="lazy" className={className} />;
}
