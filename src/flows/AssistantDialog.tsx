import { useState } from 'react';
import { api, ApiError } from '../api/client';
import { DialogSheet } from '../components/DialogSheet';

interface Message {
  role: 'user' | 'assistant';
  content: string;
  mode?: 'live' | 'offline';
}

interface AssistantDialogProps {
  userName: string;
  onClose: () => void;
}

export default function AssistantDialog({ userName, onClose }: AssistantDialogProps) {
  const [messages, setMessages] = useState<Message[]>([
    {
      role: 'assistant',
      content: `Hi ${userName}, ask me about your balances, upcoming dues, or loan eligibility. (Fictional demo — not financial advice.)`,
      mode: 'offline',
    },
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = input.trim();
    if (!q || loading) return;
    setInput('');
    setError(null);
    const nextHistory = messages.slice(-6).map((m) => ({ role: m.role, content: m.content }));
    setMessages((prev) => [...prev, { role: 'user', content: q }]);
    setLoading(true);
    try {
      const res = await api.askAssistant(q, nextHistory);
      setMessages((prev) => [...prev, { role: 'assistant', content: res.answer, mode: res.mode }]);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Assistant unavailable');
    } finally {
      setLoading(false);
    }
  };

  return (
    <DialogSheet open onClose={onClose} title="Ask Prasanna">
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        {messages.map((m, idx) => (
          <div
            key={idx}
            className="nw-box"
            style={{
              alignSelf: m.role === 'user' ? 'flex-end' : 'stretch',
              background: m.role === 'user' ? 'var(--held-tint)' : 'var(--surface-2)',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
              <strong>{m.role === 'user' ? userName : 'Prasanna'}</strong>
              {m.mode ? (
                <span className="status-pill pill-neutral">
                  {m.mode === 'offline' ? 'Offline answer' : 'Live AI'}
                </span>
              ) : null}
            </div>
            <p style={{ margin: 0, whiteSpace: 'pre-wrap' }}>{m.content}</p>
          </div>
        ))}
      </div>

      {error ? (
        <div className="status-pill pill-danger" role="alert">
          {error}
        </div>
      ) : null}

      <form onSubmit={handleSend} style={{ display: 'flex', gap: 8, marginTop: 8 }}>
        <input
          type="text"
          className="field-input"
          style={{ flex: 1 }}
          maxLength={800}
          placeholder="Ask about balances, dues, or eligibility…"
          value={input}
          onChange={(e) => setInput(e.target.value)}
        />
        <button type="submit" className="btn btn-accent" disabled={loading || !input.trim()}>
          {loading ? 'Thinking…' : 'Send'}
        </button>
      </form>
    </DialogSheet>
  );
}
