'use client';

import { useState, useRef, useEffect } from 'react';
import { MessageCircle, X, Send, ChevronDown, Paintbrush } from 'lucide-react';
import { FREE_DELIVERY_FROM, FREE_DELIVERY_AREA } from '@/lib/order';
import { formatAmount } from '@/lib/utils';
import styles from './CustomerServiceChat.module.css';

const QUICK_REPLIES = [
  'How much is delivery?',
  'How does delivery work?',
  'What payment methods do you accept?',
  'Can I get a bulk or contractor quote?',
  'What is your returns policy?',
];

const DELIVERY_TEXT = `Delivery is **free within ${FREE_DELIVERY_AREA}** on orders of **₦${formatAmount(FREE_DELIVERY_FROM)}** or more. For all other orders, we agree the delivery price with you on **WhatsApp** after you pay, and you pay it to the driver after delivery. You can also collect free from our shop in Ajah.`;

const BOT_RESPONSES = {
  delivery: {
    keywords: ['deliver', 'delivery', 'ship', 'shipping', 'location', 'area', 'lagos', 'where'],
    text: DELIVERY_TEXT,
  },
  payment: {
    keywords: ['pay', 'payment', 'paystack', 'transfer', 'bank', 'cash', 'card', 'method'],
    text: "You pay online through Paystack. Paystack shows the payment methods available to you, such as card and bank transfer. You can also order on WhatsApp.",
  },
  discount: {
    keywords: ['discount', 'bulk', 'contractor', 'wholesale', 'cheaper', 'reduce'],
    text: "For large or contractor orders, message us on **WhatsApp** and we will give you a quote.",
  },
  quote: {
    keywords: ['quote', 'price', 'cost', 'estimate', 'how much'],
    text: "Every product on the site shows its price. Add items to your cart to see your total, or message us on **WhatsApp** for a quote on a large order.",
  },
  returns: {
    keywords: ['return', 'refund', 'exchange', 'damaged', 'wrong', 'complaint'],
    text: "All returns must be made **within 24 hours of purchase**. Contact us on WhatsApp with your order reference and a photo of the problem. Opened paint, cement and POP cannot be returned.",
  },
  hours: {
    keywords: ['hour', 'time', 'open', 'close', 'when', 'available', 'business'],
    text: "We're open:\n\n**Mon–Wed, Fri**: 8:00am – 6:00pm\n**Thursday**: 10:00am – 6:00pm\n**Saturday**: 9:00am – 4:00pm\n**Sunday**: Closed\n\nYou can leave a message on WhatsApp outside these hours.",
  },
  hello: {
    keywords: ['hi', 'hello', 'hey', 'good morning', 'good afternoon', 'good evening', 'how are you'],
    text: "Hello! Welcome to Fubach Venture. I can answer questions about delivery, payment, returns and opening hours. For anything else, message us on **WhatsApp**.",
  },
};

const FALLBACK_RESPONSE = "Thanks for your message. For help with this, please message us on **WhatsApp**.";

function findResponse(text) {
  const lower = text.toLowerCase();
  for (const [, data] of Object.entries(BOT_RESPONSES)) {
    if (data.keywords.some((kw) => lower.includes(kw))) {
      return data.text;
    }
  }
  return FALLBACK_RESPONSE;
}

function formatText(text) {
  // Simple markdown: **bold** and newlines
  return text
    .split('\n')
    .map((line, i) => {
      const parts = line.split(/\*\*(.*?)\*\*/g);
      return (
        <span key={i}>
          {parts.map((part, j) =>
            j % 2 === 1 ? <strong key={j}>{part}</strong> : part
          )}
          {i < text.split('\n').length - 1 && <br />}
        </span>
      );
    });
}

const WELCOME_MSG = {
  id: 'welcome',
  from: 'bot',
  text: "Hi there! 👋 I'm Fubach's virtual assistant. How can I help you today?",
  ts: Date.now(),
};

export default function CustomerServiceChat() {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState([WELCOME_MSG]);
  const [input, setInput] = useState('');
  const [typing, setTyping] = useState(false);
  const messagesEndRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    if (open) {
      inputRef.current?.focus();
      scrollToBottom();
    }
  }, [open]);

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  function scrollToBottom() {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }

  async function handleSend(text) {
    const userText = text || input.trim();
    if (!userText) return;
    setInput('');

    const userMsg = { id: Date.now(), from: 'user', text: userText, ts: Date.now() };
    setMessages((prev) => [...prev, userMsg]);
    setTyping(true);

    // Ask the AI assistant; if it is offline, fall back to the built-in answers
    const history = [...messages, userMsg]
      .filter((m) => m.id !== 'welcome')
      .map((m) => ({ role: m.from === 'user' ? 'user' : 'assistant', text: m.text }));
    let botMsg;
    try {
      const res = await fetch('/api/support/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: history }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.reply) {
        botMsg = { id: Date.now() + 1, from: 'bot', text: data.reply, handoff: data.handoff || null, ts: Date.now() };
      } else if (res.status === 429 && data.error) {
        botMsg = { id: Date.now() + 1, from: 'bot', text: data.error, ts: Date.now() };
      }
    } catch {
      // network problem: use the fallback below
    }
    if (!botMsg) botMsg = { id: Date.now() + 1, from: 'bot', text: findResponse(userText), ts: Date.now() };
    setTyping(false);
    setMessages((prev) => [...prev, botMsg]);
  }

  function handleKeyDown(e) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  }

  return (
    <>
      {/* Toggle button — left side */}
      <button
        className={`${styles.toggleBtn} ${open ? styles.toggleOpen : ''}`}
        onClick={() => setOpen(!open)}
        aria-label={open ? 'Close support chat' : 'Open support chat'}
        id="customer-service-chat-btn"
      >
        {open ? <X size={20} /> : <MessageCircle size={20} />}
        {!open && <span className={styles.toggleLabel}>Support</span>}
      </button>

      {/* Chat panel */}
      <div className={`${styles.panel} ${open ? styles.panelOpen : ''}`} aria-label="Customer support chat" role="dialog">
        {/* Header */}
        <div className={styles.header}>
          <div className={styles.headerAvatar}>
            <Paintbrush size={16} />
          </div>
          <div className={styles.headerInfo}>
            <p className={styles.headerName}>Fubach Support</p>
            <p className={styles.headerStatus}>
              <span className={styles.statusDot} /> Usually replies in minutes
            </p>
          </div>
          <button className={styles.closeBtn} onClick={() => setOpen(false)} aria-label="Close chat">
            <ChevronDown size={18} />
          </button>
        </div>

        {/* Messages */}
        <div className={styles.messages}>
          {messages.map((msg) => (
            <div
              key={msg.id}
              className={`${styles.message} ${msg.from === 'user' ? styles.messageUser : styles.messageBot}`}
            >
              <div className={styles.bubble}>
                {formatText(msg.text)}
                {msg.handoff && (
                  <a
                    href={msg.handoff.whatsapp_link}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={styles.handoffBtn}
                  >
                    Chat with a person on WhatsApp
                    <small>Ticket {msg.handoff.ticket}</small>
                  </a>
                )}
              </div>
            </div>
          ))}

          {typing && (
            <div className={`${styles.message} ${styles.messageBot}`}>
              <div className={`${styles.bubble} ${styles.typingBubble}`}>
                <span className={styles.dot1} />
                <span className={styles.dot2} />
                <span className={styles.dot3} />
              </div>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* Quick replies */}
        {messages.length <= 2 && (
          <div className={styles.quickReplies}>
            {QUICK_REPLIES.slice(0, 3).map((qr) => (
              <button
                key={qr}
                className={styles.quickReply}
                onClick={() => handleSend(qr)}
              >
                {qr}
              </button>
            ))}
          </div>
        )}

        {/* Input */}
        <div className={styles.inputRow}>
          <input
            ref={inputRef}
            className={styles.chatInput}
            type="text"
            placeholder="Type a message..."
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            aria-label="Chat message input"
          />
          <button
            className={styles.sendBtn}
            onClick={() => handleSend()}
            disabled={!input.trim()}
            aria-label="Send message"
            id="chat-send-btn"
          >
            <Send size={16} />
          </button>
        </div>

        {/* Footer */}
        <div className={styles.panelFooter}>
          <a
            href="https://wa.me/2348000000000"
            target="_blank"
            rel="noopener noreferrer"
            className={styles.escalateBtn}
            id="chat-whatsapp-escalate-btn"
          >
            <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor">
              <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893A11.821 11.821 0 0020.885 3.488"/>
            </svg>
            Continue on WhatsApp
          </a>
        </div>
      </div>
    </>
  );
}
