import React, { useState } from 'react';
import { AlertTriangle, X, Camera, ShieldAlert } from 'lucide-react';
import { formatKES } from '../lib/formatters.js';

const DISPUTE_REASONS = [
  'Item not delivered / Rider never arrived',
  'Wrong item or wrong pack size delivered',
  'Item arrived damaged, broken, or spoiled',
  'Missing items / incomplete quantity',
  'Fake or not matching product description',
  'Other issue'
];

export default function DisputeModal({ order, onClose, onSubmitDispute }) {
  const [reason, setReason] = useState(DISPUTE_REASONS[0]);
  const [details, setDetails] = useState('');
  const [evidencePhoto, setEvidencePhoto] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (!order) return null;

  const handlePhotoChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setEvidencePhoto(String(reader.result || ''));
    reader.readAsDataURL(file);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!details.trim()) return;
    setSubmitting(true);
    try {
      onSubmitDispute({
        orderId: order.id,
        reason,
        details: details.trim(),
        evidencePhoto,
        reportedAt: new Date().toISOString()
      });
      setDetails('');
      setEvidencePhoto('');
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/80 flex items-center justify-center p-4">
      <form
        onSubmit={handleSubmit}
        className="bg-white rounded-2xl max-w-md w-full overflow-hidden shadow-2xl border border-slate-200 text-xs"
      >
        <div className="p-4 bg-rose-900 text-white flex items-center justify-between">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-300" />
            <h3 className="text-sm font-extrabold">Report Dispute &amp; Freeze Escrow</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg hover:bg-rose-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-3.5">
          <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-950 space-y-0.5">
            <div className="font-extrabold">
              Order {order.id} • {order.shopName} • {formatKES(order.buyerPaidTotal)}
            </div>
            <div className="text-[11px] flex items-center gap-1">
              <ShieldAlert className="w-3.5 h-3.5 text-amber-700 shrink-0" />
              <span>
                Reporting pauses the 6-hour escrow timer until Admin reviews evidence and issues a
                refund or payout.
              </span>
            </div>
          </div>

          <div>
            <label className="block font-bold text-slate-700 mb-1">Reason for Dispute *</label>
            <select
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-xl font-semibold bg-white"
            >
              {DISPUTE_REASONS.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block font-bold text-slate-700 mb-1">
              Describe what happened *
            </label>
            <textarea
              required
              rows={3}
              value={details}
              onChange={(e) => setDetails(e.target.value)}
              placeholder="Explain clearly what went wrong (e.g. paid for 5kg bag but received 2kg, or item arrived broken)..."
              className="w-full px-3 py-2 border border-slate-300 rounded-xl"
            />
          </div>

          <div className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-slate-50 border">
            <label className="px-3 py-1.5 rounded-lg bg-slate-900 text-white font-bold flex items-center gap-1.5 cursor-pointer">
              <Camera className="w-3.5 h-3.5" />
              {evidencePhoto ? 'Change Proof Photo' : 'Attach Proof Photo'}
              <input
                type="file"
                accept="image/*"
                onChange={handlePhotoChange}
                className="hidden"
              />
            </label>
            {evidencePhoto ? (
              <img
                src={evidencePhoto}
                alt="Dispute Proof"
                className="w-12 h-12 rounded-lg object-cover border"
              />
            ) : (
              <span className="text-[10px] text-slate-500">Optional</span>
            )}
          </div>

          <div className="flex gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-2.5 rounded-xl border font-bold text-slate-600 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="flex-1 py-2.5 rounded-xl bg-rose-700 hover:bg-rose-600 text-white font-extrabold cursor-pointer"
            >
              Freeze Escrow &amp; Submit
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}