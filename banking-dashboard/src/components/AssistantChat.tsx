import { useState, useEffect, useRef, type JSX } from "react";
import type { User } from "../domain/types.js";
import { askAssistant } from "../api/assistantApi.js";

export interface ChatMessage {
  id: string;
  sender: "user" | "assistant";
  text: string;
  timestamp: string;
}

export interface AssistantChatProps {
  user: User;
}

const QUICK_QUESTIONS = [
  "What are my dues this month?",
  "Am I eligible for a home loan?",
  "How can I improve my credit score?",
  "What is my total account balance?",
];

export default function AssistantChat({ user }: AssistantChatProps): JSX.Element {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isTyping, setIsTyping] = useState(false);
  const [isFallbackMode, setIsFallbackMode] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const launcherRef = useRef<HTMLButtonElement | null>(null);
  const chatBottomRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  // Initialize greeting on first load or user switch
  useEffect(() => {
    setMessages([
      {
        id: "msg-welcome",
        sender: "assistant",
        text: `Hello ${user.name}! I am your Prasanna Banking Assistant. I have real-time access to your balances, loans, and credit profile. How can I help you today?`,
        timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      },
    ]);
  }, [user.id, user.name]);

  // Handle focus trapping and Escape key
  useEffect(() => {
    if (!isOpen) return;

    const timer = setTimeout(() => {
      inputRef.current?.focus();
    }, 100);

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setIsOpen(false);
        launcherRef.current?.focus();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen]);

  // Auto-scroll to latest message
  useEffect(() => {
    chatBottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isTyping]);

  const handleSendMessage = async (textToSend?: string) => {
    const rawText = textToSend !== undefined ? textToSend : input;
    const text = rawText.trim();
    if (!text || isLoading) return;

    const userMsg: ChatMessage = {
      id: `msg-u-${Date.now()}`,
      sender: "user",
      text,
      timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    };

    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setErrorMsg(null);
    setIsLoading(true);
    setIsTyping(true);

    try {
      const response = await askAssistant(text);
      setIsFallbackMode(response.isFallback);

      // Typing effect delay
      setTimeout(() => {
        setIsTyping(false);
        const assistantMsg: ChatMessage = {
          id: `msg-a-${Date.now()}`,
          sender: "assistant",
          text: response.reply,
          timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        };
        setMessages((prev) => [...prev, assistantMsg]);
        setIsLoading(false);
      }, 400);
    } catch (err: unknown) {
      setIsTyping(false);
      setIsLoading(false);
      const msg = err instanceof Error ? err.message : "Failed to get response";
      setErrorMsg(msg);
      setMessages((prev) => [
        ...prev,
        {
          id: `msg-err-${Date.now()}`,
          sender: "assistant",
          text: `⚠️ ${msg}`,
          timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        },
      ]);
    }
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    handleSendMessage();
  };

  return (
    <aside className="assistant-widget-container" aria-label="Ask Prasanna AI Financial Assistant">
      {/* Floating Launcher Button */}
      <button
        ref={launcherRef}
        type="button"
        className={`assistant-launcher-btn ${isOpen ? "open" : ""}`}
        onClick={() => setIsOpen((prev) => !prev)}
        aria-expanded={isOpen}
        aria-controls="assistant-chat-drawer"
        aria-label={isOpen ? "Close Ask Prasanna AI Chat" : "Open Ask Prasanna AI Financial Assistant"}
      >
        <span className="launcher-icon" aria-hidden="true">
          💬
        </span>
        <span className="launcher-label">Ask Prasanna</span>
        <span className="launcher-status-dot" aria-hidden="true" />
      </button>

      {/* Chat Drawer */}
      {isOpen && (
        <div
          id="assistant-chat-drawer"
          className="assistant-drawer"
          role="dialog"
          aria-modal="true"
          aria-labelledby="assistant-drawer-title"
        >
          {/* Header */}
          <div className="assistant-header">
            <div className="assistant-title-group">
              <span className="assistant-bot-avatar" aria-hidden="true">
                ✨
              </span>
              <div>
                <h3 id="assistant-drawer-title" className="assistant-title">
                  Ask Prasanna AI
                </h3>
                <span className="assistant-subtitle">
                  Financial Assistant • Grounded on your records
                </span>
              </div>
            </div>
            <button
              type="button"
              className="assistant-close-btn"
              onClick={() => {
                setIsOpen(false);
                launcherRef.current?.focus();
              }}
              aria-label="Close assistant chat"
            >
              ✕
            </button>
          </div>

          {/* Fallback Banner */}
          {isFallbackMode && (
            <div className="assistant-fallback-banner" role="status">
              <span className="fallback-banner-icon" aria-hidden="true">
                ℹ️
              </span>
              <span>Demo mode: AI key not configured; responses generated locally</span>
            </div>
          )}

          {errorMsg && (
            <div className="assistant-error-banner" role="alert">
              <span>⚠️ {errorMsg}</span>
            </div>
          )}

          {/* Quick Questions Chips */}
          <div className="assistant-chips-container" aria-label="Quick financial questions">
            <span className="chips-label">Suggested questions:</span>
            <div className="assistant-chips-scroll">
              {QUICK_QUESTIONS.map((question) => (
                <button
                  key={question}
                  type="button"
                  className="quick-question-chip"
                  onClick={() => handleSendMessage(question)}
                  disabled={isLoading}
                >
                  {question}
                </button>
              ))}
            </div>
          </div>

          {/* Messages Thread */}
          <div className="assistant-messages-list" role="log" aria-live="polite">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`assistant-msg-row ${msg.sender === "user" ? "user-row" : "assistant-row"}`}
              >
                {msg.sender === "assistant" && (
                  <span className="msg-avatar" aria-hidden="true">
                    PV
                  </span>
                )}
                <div className="msg-bubble">
                  <div className="msg-text">{msg.text}</div>
                  <span className="msg-time">{msg.timestamp}</span>
                </div>
              </div>
            ))}

            {isTyping && (
              <div className="assistant-msg-row assistant-row">
                <span className="msg-avatar" aria-hidden="true">
                  PV
                </span>
                <div className="msg-bubble typing-bubble" aria-label="Assistant is generating response">
                  <span className="typing-dot" />
                  <span className="typing-dot" />
                  <span className="typing-dot" />
                </div>
              </div>
            )}
            <div ref={chatBottomRef} />
          </div>

          {/* Input Form */}
          <form className="assistant-input-form" onSubmit={handleFormSubmit}>
            <div className="input-field-wrap">
              <input
                ref={inputRef}
                type="text"
                className="assistant-text-input"
                placeholder="Ask about dues, balances, loan eligibility..."
                value={input}
                maxLength={800}
                onChange={(e) => setInput(e.target.value)}
                disabled={isLoading}
                aria-label="Ask your financial assistant"
              />
              <span className="char-counter">{input.length}/800</span>
            </div>
            <button
              type="submit"
              className="assistant-send-btn"
              disabled={isLoading || !input.trim()}
              aria-label="Send message"
            >
              ➤
            </button>
          </form>

          {/* Disclaimer Footer */}
          <footer className="assistant-disclaimer-footer">
            AI responses are illustrative. Not financial, tax or legal advice.
          </footer>
        </div>
      )}
    </aside>
  );
}
