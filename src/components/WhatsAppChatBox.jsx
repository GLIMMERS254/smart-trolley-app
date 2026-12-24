import React, { useState, useMemo, useRef, useEffect } from 'react';
import {
  Send,
  Search,
  Check,
  CheckCheck,
  Smile,
  Receipt,
  Tag,
  PhoneCall,
  Image as ImageIcon
} from 'lucide-react';
import { formatKES } from '../lib/formatters.js';

const QUICK_EMOJIS = ['👍', '🙏', '🔥', '✅', '💰', '📦', '🤝', '😊', '❤️', '🧾', '🚚', '⭐'];

export default function WhatsAppChatBox({
  currentRole = 'buyer', // 'buyer' | 'seller' | 'provider'
  threads = [],
  activeThreadId = '',
  onSelectThread,
  messagesByThread = {},
  typingByThread = {},
  onSendMessage,
  onMarkRead,
  onNotifyTyping,
  onOpenBargainLinkModal,
  onSendReceipt,
  onPayLink
}) {
  const [query, setQuery] = useState('');
  const [draft, setDraft] = useState('');
  const [showEmojis, setShowEmojis] = useState(false);
  const [bargainPrice, setBargainPrice] = useState('');
  const [showBargainBar, setShowBargainBar] = useState(false);
  const bottomRef = useRef(null);

  const filteredThreads = useMemo(() => {
    const q = query.trim().toLowerCase();
    return threads.filter((t) => {
      const msgs = messagesByThread[t.id] || [];
      const last = msgs[msgs.length - 1];
      const blob = `${t.title || ''} ${t.subtitle || ''} ${last?.text || ''}`.toLowerCase();
      return !q || blob.includes(q);
    });
  }, [threads, messagesByThread, query]);

  const activeThread =
    threads.find((t) => t.id === activeThreadId) || filteredThreads[0] || null;
  const activeMessages = activeThread ? messagesByThread[activeThread.id] || [] : [];
  const typingInfo = activeThread ? typingByThread[activeThread.id] : null;

  useEffect(() => {
    if (!activeThread?.id || !onMarkRead) return;
    const hasUnread = activeMessages.some((m) => m.senderRole !== currentRole && !m.read);
    if (hasUnread) onMarkRead(activeThread.id);
  }, [activeThread?.id, activeMessages, currentRole, onMarkRead]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [activeMessages.length, activeThread?.id]);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!activeThread || !draft.trim()) return;
    onSendMessage(activeThread.id, {
      type: 'text',
      text: draft.trim()
    });
    setDraft('');
    setShowEmojis(false);
  };

  const handleSendBargainOffer = () => {
    if (!activeThread || Number(bargainPrice) <= 0) return;
    onSendMessage(activeThread.id, {
      type: 'bargain_offer',
      offerPrice: Number(bargainPrice),
      text: `🤝 Bargain Offer: Can we do ${formatKES(Number(bargainPrice))}?`
    });
    setBargainPrice('');
    setShowBargainBar(false);
  };

  const renderTicks = (msg) => {
    if (msg.senderRole !== currentRole) return null;
    if (msg.read) {
      return (
        <span className="inline-flex items-center gap-0.5 text-sky-200 font-extrabold" title="Read">
          <CheckCheck className="w-3.5 h-3.5" />
        </span>
      );
    }
    if (msg.delivered) {
      return (
        <span className="inline-flex items-center gap-0.5 text-white/85" title="Delivered">
          <CheckCheck className="w-3.5 h-3.5" />
        </span>
      );
    }
    return (
      <span className="inline-flex items-center text-white/75" title="Sent">
        <Check className="w-3.5 h-3.5" />
      </span>
    );
  };

  return (
    <div className="bg-white rounded-2xl border border-[#4d8c32]/25 shadow-sm overflow-hidden grid grid-cols-1 lg:grid-cols-12 h-[76vh]">
      {/* Threads Pane */}
      <div className="lg:col-span-4 border-r border-[#edf5e6] flex flex-col bg-white min-h-0">
        <div className="p-3 bg-[#4d8c32] text-white flex items-center justify-between shrink-0">
          <span className="text-sm font-extrabold">Smart Trolley Chats</span>
          <span className="text-[10px] font-bold bg-white/20 px-2 py-0.5 rounded-full">
            {threads.length}
          </span>
        </div>

        <div className="p-2 border-b border-[#edf5e6]">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[#4d8c32] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search chats or messages..."
              className="w-full pl-8 pr-3 py-1.5 text-xs bg-[#f5f8f1] border border-[#4d8c32]/25 rounded-full outline-none"
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-[#edf5e6] min-h-0">
          {filteredThreads.length === 0 ? (
            <div className="p-6 text-center text-xs text-slate-500">No conversations yet.</div>
          ) : (
            filteredThreads.map((t) => {
              const msgs = messagesByThread[t.id] || [];
              const last = msgs[msgs.length - 1];
              const unread = msgs.filter((m) => m.senderRole !== currentRole && !m.read).length;
              const isSelected = activeThread?.id === t.id;
              const isTyping = typingByThread[t.id]?.active && typingByThread[t.id]?.role !== currentRole;

              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => onSelectThread && onSelectThread(t.id)}
                  className={`w-full px-3 py-3 text-left flex items-center gap-3 cursor-pointer transition ${
                    isSelected ? 'bg-[#edf5e6]' : 'hover:bg-[#f5f8f1]'
                  }`}
                >
                  <div className="w-10 h-10 rounded-full bg-[#4d8c32] text-white text-xs font-extrabold flex items-center justify-center shrink-0">
                    {(t.title || 'ST').slice(0, 2).toUpperCase()}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-extrabold text-[#254a1c] truncate">
                        {t.title}
                      </span>
                      <span className="text-[10px] text-[#4d8c32] shrink-0">
                        {last?.time || ''}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2 mt-0.5">
                      <p
                        className={`text-[11px] truncate ${
                          isTyping ? 'text-[#4d8c32] font-extrabold italic' : 'text-slate-600'
                        }`}
                      >
                        {isTyping ? 'typing...' : last?.text || 'Tap to chat & bargain'}
                      </p>
                      {unread > 0 && (
                        <span className="min-w-[19px] h-[19px] px-1.5 rounded-full bg-[#4d8c32] text-white text-[10px] font-extrabold flex items-center justify-center shrink-0">
                          {unread}
                        </span>
                      )}
                    </div>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>

      {/* Messages Pane */}
      <div className="lg:col-span-8 flex flex-col bg-[#f5f8f1] min-h-0">
        <div className="px-4 py-2.5 bg-[#4d8c32] text-white flex items-center justify-between shrink-0">
          <div className="min-w-0">
            <div className="text-xs font-extrabold truncate">
              {activeThread?.title || 'Select a conversation'}
            </div>
            <div className="text-[10px] text-[#edf5e6] truncate">
              {typingInfo?.active && typingInfo?.role !== currentRole
                ? 'typing...'
                : activeThread?.subtitle || 'Bargain • Payment Links • Receipts'}
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            {currentRole === 'buyer' ? (
              <button
                type="button"
                onClick={() => setShowBargainBar((v) => !v)}
                className="px-2.5 py-1.5 rounded-xl bg-white text-[#254a1c] text-[10px] font-extrabold flex items-center gap-1 cursor-pointer"
              >
                <Tag className="w-3 h-3" /> Bargain
              </button>
            ) : (
              <>
                {onOpenBargainLinkModal && (
                  <button
                    type="button"
                    onClick={() => onOpenBargainLinkModal(activeThread?.id)}
                    className="px-2.5 py-1.5 rounded-xl bg-white text-[#254a1c] text-[10px] font-extrabold cursor-pointer"
                  >
                    + Payment Link
                  </button>
                )}
                {onSendReceipt && (
                  <button
                    type="button"
                    onClick={() => onSendReceipt(activeThread?.id)}
                    className="px-2.5 py-1.5 rounded-xl bg-[#254a1c] text-white text-[10px] font-extrabold flex items-center gap-1 cursor-pointer"
                  >
                    <Receipt className="w-3 h-3" /> Receipt
                  </button>
                )}
              </>
            )}
            {activeThread?.phone && (
              <a
                href={`tel:${activeThread.phone}`}
                className="px-2.5 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-white text-[10px] font-extrabold flex items-center gap-1"
              >
                <PhoneCall className="w-3 h-3" /> Call
              </a>
            )}
          </div>
        </div>

        {showBargainBar && currentRole === 'buyer' && (
          <div className="px-3 py-2 bg-[#edf5e6] border-b border-[#4d8c32]/20 flex items-center gap-2 text-xs shrink-0">
            <input
              type="number"
              value={bargainPrice}
              onChange={(e) => setBargainPrice(e.target.value)}
              placeholder="Your offer price (KES)"
              className="flex-1 px-3 py-1.5 rounded-xl border border-[#4d8c32]/35 bg-white font-extrabold"
            />
            <button
              type="button"
              onClick={handleSendBargainOffer}
              className="px-3.5 py-1.5 rounded-xl bg-[#4d8c32] text-white font-extrabold cursor-pointer"
            >
              Send Offer
            </button>
          </div>
        )}

        <div className="flex-1 overflow-y-auto p-4 space-y-2.5 min-h-0">
          {activeMessages.length === 0 ? (
            <div className="h-full flex items-center justify-center">
              <div className="bg-white border border-[#4d8c32]/25 rounded-2xl px-4 py-3 text-xs text-[#254a1c]">
                Start chatting, bargain a lower price, receive payment links, and get receipts here.
              </div>
            </div>
          ) : (
            activeMessages.map((m) => {
              const mine = m.senderRole === currentRole;
              return (
                <div key={m.id} className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
                  <div
                    className={`max-w-[82%] px-3.5 py-2.5 rounded-2xl text-xs shadow-2xs space-y-1.5 ${
                      mine
                        ? 'bg-[#4d8c32] text-white rounded-br-xs'
                        : 'bg-white text-[#254a1c] border border-[#4d8c32]/25 rounded-bl-xs'
                    }`}
                  >
                    {m.type === 'receipt' && (
                      <div className="text-[10px] font-extrabold uppercase tracking-wide opacity-90 flex items-center gap-1">
                        <Receipt className="w-3.5 h-3.5" /> Receipt • {m.receiptId || 'PAID'}
                      </div>
                    )}
                    <p className="whitespace-pre-wrap leading-relaxed">{m.text}</p>

                    {m.type === 'payment_link' && m.amount > 0 && currentRole === 'buyer' && (
                      <button
                        type="button"
                        onClick={() => onPayLink && onPayLink(m)}
                        className="w-full py-2 px-3 rounded-xl bg-white text-[#254a1c] hover:bg-[#edf5e6] font-extrabold cursor-pointer border border-[#4d8c32]/30"
                      >
                        Pay Agreed Price ({formatKES(m.amount)})
                      </button>
                    )}

                    <div
                      className={`text-[9px] flex items-center justify-end gap-1 ${
                        mine ? 'text-[#edf5e6]' : 'text-[#4d8c32]/70'
                      }`}
                    >
                      <span>{m.time || ''}</span>
                      {renderTicks(m)}
                    </div>
                  </div>
                </div>
              );
            })
          )}
          <div ref={bottomRef} />
        </div>

        {showEmojis && (
          <div className="px-3 py-2 bg-white border-t border-[#edf5e6] flex flex-wrap gap-1.5 shrink-0">
            {QUICK_EMOJIS.map((em) => (
              <button
                key={em}
                type="button"
                onClick={() => setDraft((d) => `${d}${em}`)}
                className="px-2 py-1 rounded-lg hover:bg-[#edf5e6] text-sm cursor-pointer"
              >
                {em}
              </button>
            ))}
          </div>
        )}

        <form
          onSubmit={handleSubmit}
          className="p-2.5 bg-white border-t border-[#4d8c32]/25 flex items-center gap-2 shrink-0"
        >
          <button
            type="button"
            onClick={() => setShowEmojis((v) => !v)}
            className="w-9 h-9 rounded-full bg-[#edf5e6] text-[#254a1c] flex items-center justify-center cursor-pointer shrink-0"
            title="Emojis"
          >
            <Smile className="w-4 h-4" />
          </button>
          <input
            value={draft}
            onChange={(e) => {
              setDraft(e.target.value);
              if (activeThread && onNotifyTyping) onNotifyTyping(activeThread.id);
            }}
            placeholder="Message, bargain price, share link..."
            className="flex-1 px-4 py-2 text-xs bg-[#f5f8f1] border border-[#4d8c32]/25 rounded-full outline-none focus:border-[#4d8c32]"
          />
          <button
            type="submit"
            className="w-10 h-10 rounded-full bg-[#4d8c32] hover:bg-[#356e24] text-white flex items-center justify-center cursor-pointer shrink-0"
            title="Send"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </div>
    </div>
  );
}