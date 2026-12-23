import React, { useState, useRef, useEffect, useMemo } from 'react';
import {
  ArrowLeft,
  PhoneCall,
  Search,
  Send,
  Image as ImageIcon,
  CheckCheck,
  Check,
  Smile,
  CreditCard,
  ShieldCheck,
  MessageSquare,
  Bell
} from 'lucide-react';
import { formatKES } from '../lib/formatters.js';

const QUICK_EMOJIS = ['👍', '🙏', '✅', '❤️', '😊', '🔥', '📦', '💰'];

// Subtle WhatsApp-like geometric SVG wallpaper tinted with Smart Trolley soft sage
const WHATSAPP_WALLPAPER_STYLE = {
  backgroundColor: '#f0f5ed',
  backgroundImage: `radial-gradient(#3b7a1f18 1px, transparent 1px), radial-gradient(#3b7a1f12 1px, #f0f5ed 1px)`,
  backgroundSize: '28px 28px',
  backgroundPosition: '0 0, 14px 14px'
};

export default function WhatsAppChatBox({
  role = 'buyer', // 'buyer' | 'seller'
  threads = [],
  activeThreadId = '',
  messages = [],
  isOtherTyping = false,
  otherPhone = '',
  headerTitle = '',
  headerSubtitle = '',
  headerAvatar = '',
  onSelectThread,
  onSendMessage,
  onNotifyTyping,
  onOpenPaymentLink,
  onOpenPushLinkModal,
  onBackFromChat
}) {
  const [searchQuery, setSearchQuery] = useState('');
  const [text, setText] = useState('');
  const [showEmojis, setShowEmojis] = useState(false);
  const [mobileShowChat, setMobileShowChat] = useState(false);
  const [newMsgBanner, setNewMsgBanner] = useState(false);

  const fileInputRef = useRef(null);
  const bottomRef = useRef(null);
  const prevLenRef = useRef(messages.length);

  const filteredThreads = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return threads;
    return threads.filter(
      (t) =>
        (t.name || '').toLowerCase().includes(q) ||
        (t.lastText || '').toLowerCase().includes(q) ||
        (t.subtitle || '').toLowerCase().includes(q)
    );
  }, [threads, searchQuery]);

  // Auto-scroll & new message alert indicator
  useEffect(() => {
    if (messages.length > prevLenRef.current) {
      const latest = messages[messages.length - 1];
      if (latest && latest.sender !== role) {
        setNewMsgBanner(true);
        const timer = setTimeout(() => setNewMsgBanner(false), 4000);
        prevLenRef.current = messages.length;
        bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
        return () => clearTimeout(timer);
      }
    }
    prevLenRef.current = messages.length;
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    return undefined;
  }, [messages, role]);

  const handleThreadClick = (threadId) => {
    if (onSelectThread) onSelectThread(threadId);
    setMobileShowChat(true);
    setNewMsgBanner(false);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const clean = text.trim();
    if (!clean || !activeThreadId) return;
    onSendMessage(activeThreadId, clean);
    setText('');
    setShowEmojis(false);
  };

  const handlePickPhoto = (e) => {
    const file = e.target.files?.[0];
    if (!file || !activeThreadId) return;
    const reader = new FileReader();
    reader.onload = () => {
      onSendMessage(activeThreadId, {
        type: 'media_attachment',
        mediaUrl: String(reader.result || ''),
        text: text.trim() || 'Sent a photo'
      });
      setText('');
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  return (
    <div className="bg-white rounded-2xl border border-[#3b7a1f]/25 shadow-md overflow-hidden grid grid-cols-1 lg:grid-cols-12 h-[76vh]">
      {/* LEFT PANEL: Conversation List */}
      <div
        className={`lg:col-span-4 border-r border-[#3b7a1f]/15 flex flex-col bg-white ${
          mobileShowChat ? 'hidden lg:flex' : 'flex'
        }`}
      >
        {/* Top Bar */}
        <div className="px-4 py-3 bg-[#3b7a1f] text-white flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2">
            <MessageSquare className="w-5 h-5" />
            <span className="font-extrabold text-sm">
              {role === 'seller' ? 'Customer Chats' : 'Smart Trolley Chats'}
            </span>
          </div>
          <span className="text-[10px] font-bold bg-white/20 px-2.5 py-0.5 rounded-full">
            {threads.length}
          </span>
        </div>

        {/* Search */}
        <div className="p-2.5 border-b border-[#3b7a1f]/10 bg-white">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[#3b7a1f] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search or start new chat..."
              className="w-full pl-9 pr-3 py-1.5 text-xs bg-[#e8f4e2]/60 border border-[#3b7a1f]/20 rounded-full focus:outline-none focus:border-[#3b7a1f]"
            />
          </div>
        </div>

        {/* Threads */}
        <div className="flex-1 overflow-y-auto divide-y divide-[#e8f4e2]">
          {filteredThreads.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500">
              No conversations yet.
            </div>
          ) : (
            filteredThreads.map((t) => {
              const active = t.id === activeThreadId;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => handleThreadClick(t.id)}
                  className={`w-full px-3.5 py-3 flex items-center gap-3 text-left cursor-pointer transition ${
                    active ? 'bg-[#e8f4e2]' : 'hover:bg-[#f4f9f1]'
                  }`}
                >
                  {t.avatar ? (
                    <img
                      src={t.avatar}
                      alt={t.name}
                      className="w-11 h-11 rounded-full object-cover border border-[#3b7a1f]/30 shrink-0"
                    />
                  ) : (
                    <div className="w-11 h-11 rounded-full bg-[#3b7a1f] text-white font-extrabold text-xs flex items-center justify-center shrink-0">
                      {(t.name || 'ST').slice(0, 2).toUpperCase()}
                    </div>
                  )}

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-extrabold text-[#255213] truncate">
                        {t.name}
                      </span>
                      <span className="text-[10px] font-semibold text-[#3b7a1f] shrink-0">
                        {t.lastTime}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2 mt-0.5">
                      <p
                        className={`text-[11px] truncate ${
                          t.isTyping
                            ? 'text-[#3b7a1f] font-bold italic'
                            : 'text-slate-600'
                        }`}
                      >
                        {t.isTyping ? 'typing...' : t.lastText}
                      </p>
                      {t.unreadCount > 0 && (
                        <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-[#3b7a1f] text-white text-[10px] font-extrabold flex items-center justify-center shrink-0">
                          {t.unreadCount}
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

      {/* RIGHT PANEL: Active Chat Window */}
      <div
        className={`lg:col-span-8 flex flex-col relative ${
          mobileShowChat ? 'flex' : 'hidden lg:flex'
        }`}
      >
        {/* Chat Header */}
        <div className="px-3.5 py-2.5 bg-[#3b7a1f] text-white flex items-center justify-between gap-2 shrink-0 shadow-xs">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => {
                setMobileShowChat(false);
                if (onBackFromChat) onBackFromChat();
              }}
              className="w-8 h-8 rounded-full hover:bg-white/15 flex items-center justify-center cursor-pointer lg:hidden"
              title="Back to chats"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            {headerAvatar ? (
              <img
                src={headerAvatar}
                alt={headerTitle}
                className="w-9 h-9 rounded-full object-cover border border-white/60 shrink-0"
              />
            ) : (
              <div className="w-9 h-9 rounded-full bg-white text-[#3b7a1f] text-xs font-extrabold flex items-center justify-center shrink-0">
                {(headerTitle || 'ST').slice(0, 2).toUpperCase()}
              </div>
            )}
            <div className="min-w-0">
              <div className="text-xs sm:text-sm font-extrabold truncate">
                {headerTitle || 'Select a conversation'}
              </div>
              <div className="text-[10px] text-[#e8f4e2] truncate">
                {isOtherTyping ? 'typing...' : headerSubtitle || 'online'}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {role === 'seller' && onOpenPushLinkModal && (
              <button
                type="button"
                onClick={onOpenPushLinkModal}
                className="px-3 py-1.5 rounded-full bg-white text-[#255213] hover:bg-[#e8f4e2] text-[11px] font-extrabold flex items-center gap-1 cursor-pointer"
              >
                <CreditCard className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Push Link</span>
              </button>
            )}
            {otherPhone && (
              <a
                href={`tel:${otherPhone}`}
                className="w-9 h-9 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center"
                title="Call"
              >
                <PhoneCall className="w-4 h-4" />
              </a>
            )}
          </div>
        </div>

        {/* New Message In-Chat Banner */}
        {newMsgBanner && (
          <div className="absolute top-14 left-1/2 -translate-x-1/2 z-20 px-3.5 py-1 rounded-full bg-[#255213] text-white text-[10px] font-extrabold shadow-md flex items-center gap-1.5">
            <Bell className="w-3 h-3" /> New message received
          </div>
        )}

        {/* Messages Area with Wallpaper */}
        <div
          style={WHATSAPP_WALLPAPER_STYLE}
          className="flex-1 overflow-y-auto p-3 sm:p-4 space-y-2.5"
        >
          <div className="flex justify-center mb-2">
            <div className="px-3 py-1 rounded-full bg-white/90 border border-[#3b7a1f]/20 text-[10px] font-bold text-[#255213] flex items-center gap-1 shadow-2xs">
              <ShieldCheck className="w-3 h-3 text-[#3b7a1f]" />
              Private 1-on-1 Chat • Smart Trolley
            </div>
          </div>

          {messages.length === 0 ? (
            <div className="h-48 flex items-center justify-center">
              <div className="bg-white/95 border border-[#3b7a1f]/20 rounded-2xl px-4 py-3 text-center text-xs text-[#255213] shadow-2xs">
                Say hello to start bargaining or send a photo!
              </div>
            </div>
          ) : (
            messages.map((m) => {
              const isMine = m.sender === role;
              return (
                <div
                  key={m.id}
                  className={`flex ${isMine ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[82%] sm:max-w-[70%] px-3 py-2 rounded-2xl text-xs shadow-xs space-y-1 ${
                      isMine
                        ? 'bg-[#d9f0c7] text-[#17330c] rounded-br-xs border border-[#3b7a1f]/20'
                        : 'bg-white text-slate-900 rounded-bl-xs border border-slate-200'
                    }`}
                  >
                    {m.mediaUrl && (
                      <img
                        src={m.mediaUrl}
                        alt="attachment"
                        className="max-h-56 w-auto rounded-xl object-contain bg-white mb-1"
                      />
                    )}
                    <p className="leading-relaxed whitespace-pre-wrap">{m.text}</p>

                    {m.type === 'payment_link' && m.request && onOpenPaymentLink && (
                      <button
                        type="button"
                        onClick={() => onOpenPaymentLink(m.request)}
                        className="mt-1.5 w-full py-2 px-3 rounded-xl bg-[#3b7a1f] hover:bg-[#2f6318] text-white font-extrabold cursor-pointer transition"
                      >
                        Pay Link ({formatKES(m.request.agreedTotal)})
                      </button>
                    )}

                    <div className="flex items-center justify-end gap-1 text-[9px] text-[#255213]/70 pt-0.5">
                      <span>{m.time}</span>
                      {isMine &&
                        (m.read ? (
                          <CheckCheck className="w-3.5 h-3.5 text-sky-600" />
                        ) : (
                          <Check className="w-3.5 h-3.5 text-[#3b7a1f]" />
                        ))}
                    </div>
                  </div>
                </div>
              );
            })
          )}
          <div ref={bottomRef} />
        </div>

        {/* Emoji Quick Picker */}
        {showEmojis && (
          <div className="px-3 py-2 bg-white border-t border-[#3b7a1f]/15 flex items-center gap-2 overflow-x-auto">
            {QUICK_EMOJIS.map((em) => (
              <button
                key={em}
                type="button"
                onClick={() => setText((prev) => `${prev}${em}`)}
                className="text-lg hover:scale-125 transition cursor-pointer"
              >
                {em}
              </button>
            ))}
          </div>
        )}

        {/* Bottom Typing Bar */}
        <form
          onSubmit={handleSubmit}
          className="p-2.5 bg-[#f0f5ed] border-t border-[#3b7a1f]/20 flex items-center gap-2 shrink-0"
        >
          <button
            type="button"
            onClick={() => setShowEmojis((v) => !v)}
            className="w-9 h-9 rounded-full bg-white hover:bg-[#e8f4e2] text-[#3b7a1f] flex items-center justify-center cursor-pointer shrink-0 border border-[#3b7a1f]/20"
            title="Emoji"
          >
            <Smile className="w-4 h-4" />
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handlePickPhoto}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="w-9 h-9 rounded-full bg-white hover:bg-[#e8f4e2] text-[#3b7a1f] flex items-center justify-center cursor-pointer shrink-0 border border-[#3b7a1f]/20"
            title="Send photo"
          >
            <ImageIcon className="w-4 h-4" />
          </button>

          <input
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              if (onNotifyTyping && activeThreadId) onNotifyTyping(activeThreadId);
            }}
            placeholder="Type a message..."
            className="flex-1 px-4 py-2 text-xs bg-white border border-[#3b7a1f]/25 rounded-full focus:outline-none focus:border-[#3b7a1f]"
          />

          <button
            type="submit"
            className="w-10 h-10 rounded-full bg-[#3b7a1f] hover:bg-[#2f6318] text-white flex items-center justify-center cursor-pointer shrink-0 shadow-xs"
            title="Send"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </div>
    </div>
  );
}