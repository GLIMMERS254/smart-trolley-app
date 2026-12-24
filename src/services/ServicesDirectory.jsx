import React, { useState, useMemo } from 'react';
import {
  Building2,
  Utensils,
  Scissors,
  Wrench,
  MapPin,
  Clock,
  Plus,
  Search,
  Sparkles
} from 'lucide-react';
import { formatKES } from '../lib/formatters.js';
import ServiceBookingModal from './ServiceBookingModal.jsx';

const PROVIDER_CATEGORIES = [
  { id: 'ALL', label: 'All Services & Places', icon: Sparkles },
  { id: 'hotel', label: 'Hotels & Rooms', icon: Building2 },
  { id: 'restaurant', label: 'Restaurants & Menus', icon: Utensils },
  { id: 'salon_spa', label: 'Salons, Barbers & Spas', icon: Scissors },
  { id: 'service', label: 'Local Services', icon: Wrench }
];

export default function ServicesDirectory({
  providers = [],
  buyerName = '',
  buyerPhone = '',
  onCreateProviderListing,
  onConfirmBooking,
  notify
}) {
  const [selectedCat, setSelectedCat] = useState('ALL');
  const [search, setSearch] = useState('');
  const [showAddProviderForm, setShowAddProviderForm] = useState(false);

  // Booking Modal State
  const [bookingTarget, setBookingTarget] = useState(null);

  // New Provider / Offering Form (KES 2,500/mo Plan)
  const [bizName, setBizName] = useState('');
  const [bizType, setBizType] = useState('hotel');
  const [bizArea, setBizArea] = useState('');
  const [bizPhone, setBizPhone] = useState('');
  const [itemName, setItemName] = useState('');
  const [itemPrice, setItemPrice] = useState('');
  const [itemDuration, setItemDuration] = useState('');
  const [itemDesc, setItemDesc] = useState('');
  const [itemImage, setItemImage] = useState('');
  const canCreateListing = typeof onCreateProviderListing === 'function';

  const filteredProviders = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (providers || []).filter((p) => {
      if (p.active === false) return false;
      if (selectedCat !== 'ALL' && p.providerType !== selectedCat) return false;
      if (!q) return true;
      const inBiz =
        (p.name || '').toLowerCase().includes(q) ||
        (p.area || '').toLowerCase().includes(q);
      const inOfferings = (p.offerings || []).some(
        (o) =>
          (o.name || '').toLowerCase().includes(q) ||
          (o.description || '').toLowerCase().includes(q)
      );
      return inBiz || inOfferings;
    });
  }, [providers, selectedCat, search]);

  const handleImagePick = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setItemImage(String(reader.result || ''));
    reader.readAsDataURL(file);
  };

  const handleSubmitListing = (e) => {
    e.preventDefault();
    if (!bizName.trim() || !bizArea.trim() || !itemName.trim() || Number(itemPrice) <= 0) {
      if (notify) notify('Please fill business name, area, service/menu/room name, and price.');
      return;
    }

    const newProvider = {
      id: `srv-${Date.now()}`,
      name: bizName.trim(),
      providerType: bizType,
      area: bizArea.trim(),
      phone: bizPhone.trim(),
      planKes: 2500,
      verified: true,
      rating: 5.0,
      offerings: [
        {
          id: `off-${Date.now()}`,
          name: itemName.trim(),
          price: Number(itemPrice),
          duration: itemDuration.trim(),
          description: itemDesc.trim(),
          image: itemImage
        }
      ]
    };

    if (onCreateProviderListing) {
      onCreateProviderListing(newProvider);
    }

    setBizName('');
    setBizArea('');
    setBizPhone('');
    setItemName('');
    setItemPrice('');
    setItemDuration('');
    setItemDesc('');
    setItemImage('');
    setShowAddProviderForm(false);
    if (notify) notify('Service / Hotel / Menu listing published (KES 2,500/mo plan)!');
  };

  return (
    <div className="space-y-4">
      {/* Header & KES 2,500/mo Provider CTA */}
      <div className="bg-slate-950 text-white rounded-2xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base sm:text-lg font-extrabold">
            Services, Salons, Restaurants &amp; Hotels
          </h2>
          <p className="text-[11px] text-slate-300 mt-0.5">
            Reserve hotel rooms, restaurant menus, salon styles &amp; local services safely with Smart Trolley Escrow.
          </p>
        </div>
        {canCreateListing && (
          <button
            type="button"
            onClick={() => setShowAddProviderForm((v) => !v)}
            className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            List Your Service / Hotel (KES 2,500/mo)
          </button>
        )}
      </div>

      {/* Provider Upload Form */}
      {canCreateListing && showAddProviderForm && (
        <form
          onSubmit={handleSubmitListing}
          className="bg-white rounded-2xl border border-emerald-200 p-4 sm:p-5 space-y-3 text-xs shadow-sm"
        >
          <div className="font-extrabold text-sm text-emerald-950">
            Publish Your Services / Menu / Styles / Rooms — KES 2,500/month (0% Commission)
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            <input
              required
              value={bizName}
              onChange={(e) => setBizName(e.target.value)}
              placeholder="Business / Hotel Name *"
              className="px-3 py-2 border border-slate-300 rounded-xl font-bold"
            />
            <select
              value={bizType}
              onChange={(e) => setBizType(e.target.value)}
              className="px-3 py-2 border border-slate-300 rounded-xl font-bold bg-slate-50"
            >
              <option value="hotel">Hotel / Airbnb / Lodge</option>
              <option value="restaurant">Restaurant / Cafe / Lounge (Menu)</option>
              <option value="salon_spa">Salon / Barber / Spa (Styles)</option>
              <option value="service">Local Service (Plumber, Mechanic, etc.)</option>
            </select>
            <input
              required
              value={bizArea}
              onChange={(e) => setBizArea(e.target.value)}
              placeholder="Location / Town *"
              className="px-3 py-2 border border-slate-300 rounded-xl font-bold"
            />
            <input
              value={bizPhone}
              onChange={(e) => setBizPhone(e.target.value)}
              placeholder="Booking Phone (+254...)"
              className="px-3 py-2 border border-slate-300 rounded-xl font-bold"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <input
              required
              value={itemName}
              onChange={(e) => setItemName(e.target.value)}
              placeholder='Service / Menu / Style / Room (e.g. "Deluxe Room") *'
              className="px-3 py-2 border border-slate-300 rounded-xl font-bold"
            />
            <input
              type="number"
              required
              value={itemPrice}
              onChange={(e) => setItemPrice(e.target.value)}
              placeholder="Price in KES *"
              className="px-3 py-2 border border-slate-300 rounded-xl font-extrabold"
            />
            <input
              value={itemDuration}
              onChange={(e) => setItemDuration(e.target.value)}
              placeholder='Duration / Unit (e.g. "Per Night", "45 mins", "Full Plate")'
              className="px-3 py-2 border border-slate-300 rounded-xl"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 items-center">
            <input
              value={itemDesc}
              onChange={(e) => setItemDesc(e.target.value)}
              placeholder="Short description (breakfast included, style details, etc.)"
              className="px-3 py-2 border border-slate-300 rounded-xl"
            />
            <input
              type="file"
              accept="image/*"
              onChange={handleImagePick}
              className="text-[11px]"
            />
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAddProviderForm(false)}
              className="px-4 py-2 rounded-xl border border-slate-300 font-bold cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-600 text-white font-extrabold cursor-pointer"
            >
              Publish Live (KES 2,500/mo)
            </button>
          </div>
        </form>
      )}

      {/* Search & Category Pills */}
      <div className="bg-white p-3.5 rounded-2xl border border-slate-200 space-y-3">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder='Search "hotel in Kisumu", "braids", "nyama choma", "Deluxe Room"...'
            className="w-full pl-9 pr-3.5 py-2 text-xs border border-slate-300 rounded-xl font-medium"
          />
        </div>
        <div className="flex flex-wrap gap-1.5">
          {PROVIDER_CATEGORIES.map((c) => {
            const Icon = c.icon;
            const active = selectedCat === c.id;
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => setSelectedCat(c.id)}
                className={`px-3 py-1.5 rounded-full text-[11px] font-extrabold flex items-center gap-1.5 cursor-pointer ${
                  active
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {c.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Providers Grid */}
      {filteredProviders.length === 0 ? (
        <div className="bg-white rounded-2xl border p-10 text-center text-xs text-slate-500">
          {search.trim() || selectedCat !== 'ALL'
            ? 'No active providers match this search or category.'
            : 'No service providers are listed yet. Providers can publish services from the seller portal.'}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredProviders.map((prov) => (
            <div
              key={prov.id}
              className="bg-white rounded-2xl border border-slate-200 overflow-hidden flex flex-col justify-between shadow-2xs"
            >
              <div className="p-3.5 bg-slate-50 border-b border-slate-100 flex items-center justify-between gap-2">
                <div>
                  <div className="font-extrabold text-xs text-slate-950">{prov.name}</div>
                  <div className="text-[10px] text-slate-500 flex items-center gap-1">
                    <MapPin className="w-3 h-3 text-emerald-700" />
                    {prov.area} • ★ {Number(prov.rating || 5).toFixed(1)}
                  </div>
                </div>
                <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-900 text-[9px] font-extrabold uppercase">
                  {prov.providerType.replace('_', ' ')}
                </span>
              </div>

              <div className="p-3.5 space-y-2.5 flex-1">
                {(prov.offerings || []).map((off) => (
                  <div
                    key={off.id}
                    className="p-2.5 rounded-xl border border-slate-200 bg-slate-50/60 space-y-2"
                  >
                    {off.image && (
                      <img
                        src={off.image}
                        alt={off.name}
                        className="w-full h-36 object-cover rounded-lg"
                      />
                    )}
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="font-extrabold text-xs text-slate-950">{off.name}</div>
                        {off.duration && (
                          <div className="text-[10px] text-slate-500 flex items-center gap-1">
                            <Clock className="w-3 h-3" /> {off.duration}
                          </div>
                        )}
                      </div>
                      <span className="font-extrabold text-xs text-emerald-800 shrink-0">
                        {formatKES(off.price)}
                      </span>
                    </div>
                    {off.description && (
                      <p className="text-[11px] text-slate-600">{off.description}</p>
                    )}
                    <button
                      type="button"
                      onClick={() => setBookingTarget({ provider: prov, offering: off })}
                      className="w-full py-2 rounded-xl bg-emerald-700 hover:bg-emerald-600 text-white text-[11px] font-extrabold cursor-pointer"
                    >
                      {prov.providerType === 'hotel'
                        ? 'Reserve Room Now'
                        : prov.providerType === 'restaurant'
                        ? 'Book Table / Order Menu'
                        : 'Book Service Now'}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      <ServiceBookingModal
        open={Boolean(bookingTarget)}
        provider={bookingTarget?.provider}
        offering={bookingTarget?.offering}
        buyerName={buyerName}
        buyerPhone={buyerPhone}
        onClose={() => setBookingTarget(null)}
        onConfirmBooking={(booking) => {
          if (onConfirmBooking) onConfirmBooking(booking);
          setBookingTarget(null);
        }}
      />
    </div>
  );
}