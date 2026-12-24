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
              Smart Trolley Kenya is a marketplace connecting independent shops, service providers
              (&ldquo;Providers&rdquo;), and customers (&ldquo;Buyers&rdquo;). Sellers and Providers
              control their own listings, availability, pricing, fulfilment, and service quality.
              Smart Trolley does not own or warehouse listed products and is not the provider of
              third-party services.
            </p>
          </section>

          <section className="space-y-1.5">
            <h3 className="font-extrabold text-slate-950 text-sm">
              2. Payment Options &amp; Escrow Protection Scope
            </h3>
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-950 space-y-1">
              <div className="font-extrabold flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-emerald-700" />
                Wallet Test Mode — Not Yet a Money-Transfer Service
              </div>
              <p>
                Wallet top-ups, purchases, refunds, and seller payout actions change simulated
                amounts in this browser only. They are not cash, M-Pesa funds, a bank deposit, or
                proof that money has been received or paid out. No Safaricom payment prompt or
                payout is sent, and test orders are not shared to the cloud. Do not use real funds
                or rely on these records as a real-money escrow service. Real payment features
                require Safaricom approval, server-side financial processing, and secured database
                policies.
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
                Smart Trolley cannot reverse direct M-Pesa transfers or credit an escrow refund for
                a payment the platform did not receive. Buyers must request any direct-payment
                refund from the receiving Seller or payment provider.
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
              4. Service Listings, Bookings &amp; Changes
            </h3>
            <p>
              A booking request is not a confirmed appointment until the Provider accepts it in the
              platform or directly confirms it. Buyers must check the date, quantity, duration,
              location, cancellation terms, and final price before submitting a request. Providers
              must keep availability and offering details current and promptly tell Buyers about
              changes, unavailable slots, expired products, or cancellations. Any service payment
              protection applies only when the payment is explicitly processed through Smart
              Trolley Escrow.
            </p>
          </section>

          <section className="space-y-1">
            <h3 className="font-extrabold text-slate-950 text-sm">
              5. Refunds, Wallet Credits &amp; Electronic Receipts
            </h3>
            <p>
              A Seller can refund an eligible, unpaid-out escrow order when they cannot supply the
              item, including when it is unavailable or expired. The full recorded buyer-paid total
              is credited to the Buyer&apos;s Smart Trolley in-app wallet and a refund reference is
              recorded in the order and chat. This is an in-app wallet credit, not a reversal to
              M-Pesa, a bank account, or a card. Direct/off-escrow payments and already-released
              orders are not eligible for this seller refund action.
            </p>
            <p>
              Electronic order receipts generated in chat summarize the platform order record.
              Unless explicitly issued by an authorized payment processor, they are not tax invoices,
              proof of settlement by a bank/M-Pesa provider, or a guarantee of payment-provider
              funds. Uploaded receipts and attachments may contain personal or payment information;
              share only what is needed for the transaction.
            </p>
          </section>

          <section className="space-y-1">
            <h3 className="font-extrabold text-slate-950 text-sm">
              6. Messaging, Account Security &amp; Conduct
            </h3>
            <p>
              Chat, offers, payment links, uploaded images/PDF receipts, and read indicators are
              transaction records and may be used to resolve disputes. Do not send PINs, passwords,
              full card details, or other credentials in chat. Keep offers and final agreements in
              the conversation. Users must not impersonate others, send unlawful or abusive content,
              manipulate receipts, or make fraudulent delivery/refund claims. Accounts may be
              restricted after review of credible abuse reports.
            </p>
          </section>

          <section className="space-y-1">
            <h3 className="font-extrabold text-slate-950 text-sm">
              7. Availability, Privacy &amp; Liability
            </h3>
            <p>
              Listings, messages, and bookings depend on device connectivity and configured cloud
              services; temporary delays or outages can occur. Users are responsible for accurate
              contact and delivery details and should avoid sharing unnecessary personal data.
              Smart Trolley does not guarantee third-party inventory, provider availability, delivery
              times, or outcomes. Nothing in these terms removes rights that cannot be excluded
              under applicable Kenyan law.
            </p>
          </section>

          <section className="space-y-1">
            <h3 className="font-extrabold text-slate-950 text-sm">
              8. Delivery Records &amp; Disputes
            </h3>
            <p>
              Record rider details and handoff status accurately. Buyers should inspect goods within
              the applicable inspection period and report problems promptly through the order or
              chat. Sellers must not mark an order fulfilled or issue a receipt that misrepresents
              its status. Smart Trolley may review platform records and request additional
              information before handling a dispute or wallet adjustment.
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