import React from 'react';
import { ShieldCheck, Scale, X } from 'lucide-react';

export default function TermsModal({ open, onClose }) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/80 flex items-center justify-center p-3 sm:p-6">
      <div className="bg-white rounded-2xl max-w-2xl w-full max-h-[85vh] flex flex-col overflow-hidden shadow-2xl border border-slate-200">
        <div className="p-4 bg-slate-950 text-white flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2">
            <Scale className="w-4 h-4 text-emerald-400" />
            <h2 className="text-sm font-extrabold">
              Smart Trolley Kenya — Terms &amp; Conditions
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-300 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4 text-xs text-slate-700 leading-relaxed">
          <section className="space-y-1">
            <h3 className="font-extrabold text-slate-950 text-sm">
              1. Marketplace Platform Role
            </h3>
            <p>
              Smart Trolley Kenya operates an online marketplace and technology platform connecting
              independent Kenyan merchants (&ldquo;Sellers&rdquo;) with shoppers (&ldquo;Buyers&rdquo;).
              Unless explicitly stated, Smart Trolley does not own, manufacture, or warehouse the
              items listed by independent shops.
            </p>
          </section>

          <section className="space-y-1.5">
            <h3 className="font-extrabold text-slate-950 text-sm">
              2. Payment Options &amp; Escrow Protection Scope
            </h3>
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-950 space-y-1">
              <div className="font-extrabold flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-emerald-700" />
                Option A: Smart Trolley 6-Hour M-Pesa Escrow (Full Buyer Protection)
              </div>
              <p>
                Funds paid into Smart Trolley Escrow are held securely until physical delivery and a{' '}
                <strong>6-hour inspection window</strong> are completed. If a Seller fails to
                dispatch, sends a counterfeit/damaged item, or the Seller&apos;s chosen rider fails
                to deliver, Smart Trolley freezes payout and refunds the Buyer&apos;s wallet upon
                reviewing chat and dispatch records.
              </p>
            </div>

            <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-950 space-y-1">
              <div className="font-extrabold">
                Option B: Direct Payment to Seller&apos;s Paybill, Till, or Phone (No Escrow Protection)
              </div>
              <p>
                Buyers and Sellers may choose to settle payments directly via the Seller&apos;s own
                M-Pesa Paybill, Buy Goods Till, Pochi, or cash.{' '}
                <strong>
                  Any payment made directly to a Seller outside Smart Trolley Escrow is a private
                  transaction between Buyer and Seller.
                </strong>{' '}
                Smart Trolley does not hold those funds, cannot reverse direct M-Pesa transfers,
                and is not liable for refunds, non-delivery, or disputes on off-escrow payments.
              </p>
            </div>
          </section>

          <section className="space-y-1">
            <h3 className="font-extrabold text-slate-950 text-sm">
              3. Delivery Mode &amp; Rider Liability Rules
            </h3>
            <ul className="list-disc pl-5 space-y-1">
              <li>
                <strong>Seller-Chosen Rider / Courier:</strong> When the Seller arranges delivery,
                the Seller must log the rider&apos;s name, phone number, and number plate/waybill
                before dispatch. Transit risk remains with the Seller until delivery at the
                Buyer&apos;s drop-off location.
              </li>
              <li>
                <strong>Buyer-Chosen Rider / App Courier:</strong> When the Buyer sends their own
                rider (e.g., personal rider, Bolt, or Uber Connect), transit risk transfers to the
                Buyer once the Seller logs the rider&apos;s details and hands over the verified
                package at the shop.
              </li>
              <li>
                <strong>In-Store Pickup:</strong> When collecting in person, the Buyer inspects the
                product at the shop counter and ticks &ldquo;Product Received&rdquo; upon handoff.
              </li>
            </ul>
          </section>

          <section className="space-y-1">
            <h3 className="font-extrabold text-slate-950 text-sm">
              4. Anti-Fraud &amp; Account Integrity
            </h3>
            <p>
              All price agreements, delivery mode choices, and arrival phone numbers must be
              confirmed inside Smart Trolley Chat or Checkout. Any Buyer or Seller attempting
              fraud—including false non-delivery claims after confirmed handoff or dispatching
              empty/fake parcels—will be permanently banned and reported to Kenyan authorities with
              full KYC and transaction logs.
            </p>
          </section>
        </div>

        <div className="p-3.5 bg-slate-50 border-t flex justify-end shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-extrabold cursor-pointer"
          >
            I Understand &amp; Close
          </button>
        </div>
      </div>
    </div>
  );
}