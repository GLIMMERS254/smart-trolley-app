import React, { useState } from 'react';
import {
  X,
  Calendar,
  Clock,
  ShieldCheck,
  Building2,
  Utensils,
  Scissors,
  Wrench,
  Users,
  PhoneCall,
  CreditCard,
  Smartphone
} from 'lucide-react';
import { formatKES } from '../lib/formatters.js';
import { generateTransactionCode } from '../lib/securityStorage.js';

export default function ServiceBookingModal({
  open = false,
  provider = null,
  offering = null,
  buyerName = '',
  buyerPhone = '',
  onClose,
  onConfirmBooking
}) {
  const [bookingDate, setBookingDate] = useState('');
  const [checkOutDate, setCheckOutDate] = useState('');
  const [bookingTime, setBookingTime] = useState('14:00');
  const [guestsOrQty, setGuestsOrQty] = useState(1);
  const [contactPhone, setContactPhone] = useState(buyerPhone || '');
  const [specialNote, setSpecialNote] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('mpesa_escrow');
  const [errorMsg, setErrorMsg] = useState('');

  if (!open || !provider || !offering) return null;

  const isHotel = provider.providerType === 'hotel';
  const isRestaurant = provider.providerType === 'restaurant';

  const nights = (() => {
    if (!isHotel || !bookingDate || !checkOutDate) return 1;
    const d1 = new Date(bookingDate);
    const d2 = new Date(checkOutDate);
    const diff = Math.ceil((d2 - d1) / (1000 * 60 * 60 * 24));
    return diff > 0 ? diff : 1;
  })();

  const unitPrice = Number(offering.price || 0);
  const totalAmount = unitPrice * Math.max(1, Number(guestsOrQty || 1)) * (isHotel ? nights : 1);

  const handleSubmit = (e) => {
    e.preventDefault();
    setErrorMsg('');

    if (!bookingDate) {
      setErrorMsg(isHotel ? 'Please select your Check-in Date.' : 'Please select a booking date.');
      return;
    }
    if (isHotel && !checkOutDate) {
      setErrorMsg('Please select your Check-out Date.');
      return;
    }
    if (!contactPhone.trim()) {
      setErrorMsg('Please enter your phone number so the provider can confirm.');
      return;
    }

    const bookingCode = generateTransactionCode('BKG');
    onConfirmBooking({
      bookingCode,
      providerId: provider.id,
      providerName: provider.name,
      providerType: provider.providerType,
      offeringName: offering.name,
      bookingDate,
      checkOutDate: isHotel ? checkOutDate : '',
      bookingTime: isHotel ? 'Check-in 12:00 PM' : bookingTime,
      guestsOrQty: Number(guestsOrQty || 1),
      nights: isHotel ? nights : 1,
      contactPhone: contactPhone.trim(),
      specialNote: specialNote.trim(),
      paymentMethod:
        paymentMethod === 'card_diaspora'
          ? 'Visa / Mastercard / Apple Pay (Escrow)'
          : `M-Pesa Escrow (${contactPhone.trim()})`,
      totalAmount
    });
  };

  const Icon =
    provider.providerType === 'hotel'
      ? Building2
      : provider.providerType === 'restaurant'
      ? Utensils
      : provider.providerType === 'salon_spa'
      ? Scissors
      : Wrench;

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xs overflow-y-auto flex items-center justify-center p-3 sm:p-6">
      <form
        onSubmit={handleSubmit}
        className="bg-white rounded-3xl max-w-lg w-full overflow-hidden shadow-2xl border border-slate-200"
      >
        <div className="p-4 sm:p-5 bg-slate-950 text-white flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-emerald-700 flex items-center justify-center">
              <Icon className="w-5 h-5 text-white" />
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-extrabold">{offering.name}</h2>
              <p className="text-[11px] text-slate-300">
                {provider.name} • {provider.area}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 sm:p-5 space-y-3.5 text-xs">
          {errorMsg && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 font-bold">
              {errorMsg}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div>
              <label className="block text-[10px] font-bold text-slate-600 mb-1 flex items-center gap-1">
                <Calendar className="w-3 h-3 text-emerald-700" />
                {isHotel ? 'Check-in Date *' : 'Booking Date *'}
              </label>
              <input
                type="date"
                required
                value={bookingDate}
                onChange={(e) => setBookingDate(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-xl font-bold"
              />
            </div>

            {isHotel ? (
              <div>
                <label className="block text-[10px] font-bold text-slate-600 mb-1 flex items-center gap-1">
                  <Calendar className="w-3 h-3 text-emerald-700" />
                  Check-out Date *
                </label>
                <input
                  type="date"
                  required
                  value={checkOutDate}
                  onChange={(e) => setCheckOutDate(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl font-bold"
                />
              </div>
            ) : (
              <div>
                <label className="block text-[10px] font-bold text-slate-600 mb-1 flex items-center gap-1">
                  <Clock className="w-3 h-3 text-emerald-700" />
                  Preferred Time *
                </label>
                <input
                  type="time"
                  required
                  value={bookingTime}
                  onChange={(e) => setBookingTime(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl font-bold"
                />
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div>
              <label className="block text-[10px] font-bold text-slate-600 mb-1 flex items-center gap-1">
                <Users className="w-3 h-3 text-emerald-700" />
                {isHotel ? 'Number of Rooms' : isRestaurant ? 'Guests / Plates' : 'Quantity / Slots'}
              </label>
              <input
                type="number"
                min={1}
                value={guestsOrQty}
                onChange={(e) => setGuestsOrQty(Math.max(1, Number(e.target.value || 1)))}
                className="w-full px-3 py-2 border border-slate-300 rounded-xl font-bold"
              />
            </div>

            <div>
              <label className="block text-[10px] font-bold text-slate-600 mb-1 flex items-center gap-1">
                <PhoneCall className="w-3 h-3 text-emerald-700" />
                Phone to Confirm *
              </label>
              <input
                required
                value={contactPhone}
                onChange={(e) => setContactPhone(e.target.value)}
                placeholder="+2547..."
                className="w-full px-3 py-2 border border-slate-300 rounded-xl font-bold"
              />
            </div>
          </div>

          <div>
            <label className="block text-[10px] font-bold text-slate-600 mb-1">
              Special Request / Surprise Note (Optional)
            </label>
            <textarea
              rows={2}
              value={specialNote}
              onChange={(e) => setSpecialNote(e.target.value)}
              placeholder='e.g. "Window table for 2", "Braids medium size", "Late check-in 8PM"'
              className="w-full px-3 py-2 border border-slate-300 rounded-xl font-medium"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setPaymentMethod('mpesa_escrow')}
              className={`p-2.5 rounded-xl border text-left flex items-center gap-2 cursor-pointer ${
                paymentMethod === 'mpesa_escrow'
                  ? 'bg-emerald-50 border-emerald-600'
                  : 'bg-white border-slate-200'
              }`}
            >
              <Smartphone className="w-4 h-4 text-emerald-700 shrink-0" />
              <div>
                <div className="font-extrabold">M-Pesa Escrow</div>
                <div className="text-[10px] text-emerald-700">Safe Hold</div>
              </div>
            </button>
            <button
              type="button"
              onClick={() => setPaymentMethod('card_diaspora')}
              className={`p-2.5 rounded-xl border text-left flex items-center gap-2 cursor-pointer ${
                paymentMethod === 'card_diaspora'
                  ? 'bg-sky-50 border-sky-600'
                  : 'bg-white border-slate-200'
              }`}
            >
              <CreditCard className="w-4 h-4 text-sky-700 shrink-0" />
              <div>
                <div className="font-extrabold">Card / Abroad</div>
                <div className="text-[10px] text-sky-700">Diaspora Book</div>
              </div>
            </button>
          </div>

          <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200 space-y-1">
            <div className="flex justify-between">
              <span className="text-slate-600">
                {formatKES(unitPrice)} × {guestsOrQty} {isHotel ? `× ${nights} night(s)` : ''}
              </span>
              <span className="font-extrabold text-slate-950">{formatKES(totalAmount)}</span>
            </div>
            <div className="text-[10px] text-emerald-800 flex items-center gap-1 pt-1">
              <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
              Funds stay in Smart Trolley Escrow until you check in / receive the service.
            </div>
          </div>

          <button
            type="submit"
            className="w-full py-3 rounded-2xl bg-emerald-700 hover:bg-emerald-600 text-white font-extrabold cursor-pointer"
          >
            Confirm &amp; Reserve ({formatKES(totalAmount)})
          </button>
        </div>
      </form>
    </div>
  );
}