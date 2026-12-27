'use client';
// Share dialog (THEME.md §5.16): preview row, link + Copy link, the phone's share sheet, QR code.

import QRCode from 'qrcode';
import { useEffect, useRef, useState } from 'react';
import Icon from '@/components/ui/Icon';

export default function ShareDialog({ title, subtitle, image, url, onClose }: {
  title: string; subtitle?: string; image?: string; url: string; onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [svg, setSvg] = useState('');
  const [copied, setCopied] = useState(false);
  const canShare = typeof navigator !== 'undefined' && !!navigator.share;
  const copyLink = async () => {
    try {
      if (navigator.clipboard?.writeText) await navigator.clipboard.writeText(url);
      else throw new Error('Clipboard API unavailable');
      setCopied(true);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = url; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      const ok = document.execCommand('copy');
      ta.remove();
      setCopied(ok);
    }
  };

  useEffect(() => {
    ref.current?.showModal();
    QRCode.toString(url, { type: 'svg', margin: 1, errorCorrectionLevel: 'M', color: { dark: '#1F1F1F', light: '#FFFFFF' } })
      .then(setSvg).catch(() => setSvg(''));
  }, [url]);

  return (
    <dialog ref={ref} onClose={onClose} onClick={(e) => e.target === ref.current && ref.current?.close()} aria-labelledby="share-title"
      className="m-auto w-[min(420px,92vw)] rounded-[28px] bg-surface p-0 text-fg shadow-e3 backdrop:bg-[var(--scrim)]">
      <div className="p-6">
        <div className="flex items-center justify-between">
          <h2 id="share-title" className="t-title-lg">Share</h2>
          <button type="button" onClick={() => ref.current?.close()} aria-label="Close"
            className="grid size-10 place-items-center rounded-full text-fg2 hover:bg-surface-dim"><Icon name="close" /></button>
        </div>
        <div className="mt-4 flex items-center gap-4">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {image ? <img src={image} alt="" className="size-16 rounded-lg bg-surface-dim object-cover" />
            : <span className="grid size-16 place-items-center rounded-lg bg-surface-dim text-fg2"><Icon name="location_on" size={28} /></span>}
          <div className="min-w-0">
            <p className="truncate t-title-md">{title}</p>
            {subtitle && <p className="truncate text-fg2 t-body-md">{subtitle}</p>}
          </div>
        </div>
        <div className="mt-5 flex items-center gap-2 rounded-lg border border-outline py-1 pr-1 pl-3">
          <Icon name="link" size={20} className="text-fg2" />
          <input readOnly value={url} aria-label="Link" onFocus={(e) => e.target.select()} className="min-w-0 flex-1 bg-transparent text-fg2 outline-none t-body-md" />
          <button type="button" onClick={copyLink}
            className="h-10 rounded-full px-4 text-primary t-label-lg hover:bg-primary-container/40">
            {copied ? 'Copied' : 'Copy link'}
          </button>
        </div>
        {canShare && (
          <button type="button" onClick={() => navigator.share({ title, url }).catch(() => {})}
            className="mt-3 flex h-10 w-full items-center justify-center gap-2 rounded-full border border-outline text-primary t-label-lg hover:bg-surface-container">
            <Icon name="share" size={18} /> Share with an app
          </button>
        )}
        {svg && (
          <figure className="mt-5 flex items-center gap-4 rounded-lg bg-surface-container p-3">
            <div className="size-28 shrink-0 rounded bg-white p-1" role="img" aria-label={`QR code for ${url}`} dangerouslySetInnerHTML={{ __html: svg }} />
            <figcaption className="text-fg2 t-body-md">
              <span className="mb-1 flex items-center gap-1.5 text-fg t-label-lg"><Icon name="qr_code_2" size={18} /> Open on your phone</span>
              Scan the code with your phone&apos;s camera.
            </figcaption>
          </figure>
        )}
      </div>
    </dialog>
  );
}
