import React, { useRef, useState } from 'react';
import { ImageUp, Trash2 } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useAuth } from '../../context/AuthContext';
import { dbStore } from '../../services/dbStore';
import { ConfirmDialog } from '../common/ConfirmDialog';
import { Button, Card } from '../ui';

const MAX_BYTES = 3 * 1024 * 1024;

/**
 * Prepares an uploaded signature: crops to the ink, scales it to at most 600x200 and turns
 * the near-white paper background transparent, so it sits cleanly on the invoice.
 */
const prepareSignature = (file: File) =>
  new Promise<string>((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const src = document.createElement('canvas');
      src.width = img.naturalWidth;
      src.height = img.naturalHeight;
      const sx = src.getContext('2d', { willReadFrequently: true })!;
      sx.drawImage(img, 0, 0);
      const data = sx.getImageData(0, 0, src.width, src.height);
      const px = data.data;
      let minX = src.width, minY = src.height, maxX = -1, maxY = -1;
      for (let i = 0; i < px.length; i += 4) {
        const light = (px[i] + px[i + 1] + px[i + 2]) / 3;
        if (light > 225 || px[i + 3] < 20) {
          px[i + 3] = 0; // paper becomes transparent
        } else {
          // soften the edge between ink and paper
          if (light > 170) px[i + 3] = Math.round(px[i + 3] * ((225 - light) / 55));
          const p = i / 4;
          const x = p % src.width;
          const y = Math.floor(p / src.width);
          if (x < minX) minX = x;
          if (y < minY) minY = y;
          if (x > maxX) maxX = x;
          if (y > maxY) maxY = y;
        }
      }
      URL.revokeObjectURL(url);
      if (maxX < 0) return reject(new Error('No signature found in this image. Use a photo or scan of dark ink on light paper.'));
      sx.putImageData(data, 0, 0);
      const pad = 8;
      const cw = maxX - minX + 1 + pad * 2;
      const ch = maxY - minY + 1 + pad * 2;
      const scale = Math.min(1, 600 / cw, 200 / ch);
      const out = document.createElement('canvas');
      out.width = Math.round(cw * scale);
      out.height = Math.round(ch * scale);
      out.getContext('2d')!.drawImage(src, minX - pad, minY - pad, cw, ch, 0, 0, out.width, out.height);
      resolve(out.toDataURL('image/png'));
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("This file couldn't be read as an image."));
    };
    img.src = url;
  });

/** Settings → Signature: the authorised signatory's signature for invoices and receipts. */
export const SignatureSettings: React.FC = () => {
  const { settings, addToast, refreshData } = useApp();
  const { isAdmin } = useAuth();
  const inputRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [dragging, setDragging] = useState(false);

  const handle = async (file?: File) => {
    setError(null);
    if (!file) return;
    if (!/^image\/(png|jpe?g|webp)$/.test(file.type)) return setError('Use a PNG, JPG or WebP image.');
    if (file.size > MAX_BYTES) return setError('The image is larger than 3 MB. Use a smaller photo or scan.');
    setBusy(true);
    try {
      const dataUrl = await prepareSignature(file);
      dbStore.setSignatureImage(dataUrl);
      refreshData();
      addToast('success', 'Signature saved', 'It now appears on invoices, receipts and invoice images.');
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_360px] gap-5 items-start">
      <Card className="p-5 sm:p-6">
        <h3 className="display text-[15px] text-zinc-900">Authorised signature</h3>

        <div
          onDragOver={(e) => {
            e.preventDefault();
            if (isAdmin) setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            if (isAdmin) handle(e.dataTransfer.files?.[0]);
          }}
          className={`mt-5 rounded-2xl border-2 border-dashed px-6 py-8 text-center transition-colors ${dragging ? 'border-emerald-500 bg-emerald-50' : 'border-zinc-300 bg-zinc-50'}`}
        >
          <ImageUp className="w-6 h-6 mx-auto text-zinc-500" aria-hidden />
          <p className="mt-2 text-[13px] text-zinc-700">{isAdmin ? 'Drop an image here, or' : 'Only admins can change the signature.'}</p>
          {isAdmin && (
            <>
              <Button variant="primary" className="mt-3" onClick={() => inputRef.current?.click()} disabled={busy}>
                {busy ? 'Preparing…' : settings.signatureImage ? 'Replace signature' : 'Upload signature'}
              </Button>
              <input ref={inputRef} type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" onChange={(e) => handle(e.target.files?.[0])} aria-label="Signature image" />
            </>
          )}
          {error && (
            <p role="alert" className="mt-3 text-xs text-red-700">
              {error}
            </p>
          )}
        </div>
      </Card>

      {/* How it looks on the invoice */}
      <Card className="p-5">
        <p className="text-[13px] font-medium text-zinc-700 mb-3">On the invoice</p>
        <div className="printable-document rounded-xl bg-white px-6 py-6 shadow-card">
          <div className="h-[84px] flex items-end justify-center">
            {settings.signatureImage ? (
              <img src={settings.signatureImage} alt={`Signature of ${settings.authorizedSignatoryName}`} className="max-h-[80px] max-w-full object-contain" />
            ) : (
              <span className="text-xs text-zinc-500 pb-3">No signature yet</span>
            )}
          </div>
          <div className="h-px bg-zinc-900 mt-1" />
          <p className="mt-2 text-center text-[13px] font-semibold text-zinc-900">{settings.authorizedSignatoryName}</p>
          <p className="text-center text-xs text-zinc-500">{settings.authorizedSignatoryDesignation}</p>
        </div>
        {settings.signatureImage && isAdmin && (
          <Button variant="ghost" icon={Trash2} onClick={() => setConfirmRemove(true)} className="mt-3 text-red-700 hover:text-red-800">
            Remove signature
          </Button>
        )}
      </Card>

      <ConfirmDialog
        open={confirmRemove}
        danger
        title="Remove the signature?"
        description="Invoices and receipts will show only the signatory's name until a new signature is uploaded."
        confirmLabel="Remove"
        onCancel={() => setConfirmRemove(false)}
        onConfirm={() => {
          dbStore.setSignatureImage(null);
          refreshData();
          setConfirmRemove(false);
          addToast('info', 'Signature removed', 'Documents now show the name only.');
        }}
      />
    </div>
  );
};
