import React, { useState, useEffect } from "react";
import { useUserContext } from '../UserContext';
import { formatMarkdownToHtml } from "../utils/formatMarkdown";

interface Message {
  sender: "user" | "bot";
  text: string;
}

const Chatbot: React.FC = () => {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const { sessionId: ctxSessionId, setSessionId } = useUserContext();
  const [sessionId, setLocalSessionId] = useState<string>(() => ctxSessionId ?? crypto.randomUUID());

  useEffect(() => {
    if (!ctxSessionId) setSessionId(sessionId);
    else setLocalSessionId(ctxSessionId);
  }, [ctxSessionId, sessionId, setSessionId]);

  const sendMessage = async () => {
    if (!input.trim()) return;

    const newMessages: Message[] = [...messages, { sender: "user", text: input }];
    setMessages(newMessages);
    setInput("");
    setLoading(true);

    try {
      const response = await fetch("http://localhost:8080/chat/message", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionId, message: input }),
      });

      if (!response.ok) throw new Error("Failed to contact backend");

      const data = await response.json();
      const botReply = data.assistantMessage ?? JSON.stringify(data, null, 2);

      setMessages([...newMessages, { sender: "bot", text: botReply }]);
    } catch (err) {
      console.error(err);
      setMessages([...newMessages, { sender: "bot", text: "❌ Error talking to backend" }]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="text-black" style={{
      display: "flex",
      justifyContent: "center",
      alignItems: "center",
      height: "100vh",
      background: "#f5f5f5"
    }}>
      <div style={{
        width: "600px",
        background: "#fff",
        borderRadius: "16px",
        boxShadow: "0 4px 20px rgba(0,0,0,0.1)",
        padding: "20px",
        display: "flex",
        flexDirection: "column",
      }}>
        <h2 style={{ textAlign: "center", marginBottom: "20px" }}>🌱 Sprinklify Chatbot</h2>
        <div style={{
          flex: 1,
          overflowY: "auto",
          border: "1px solid #eee",
          borderRadius: "12px",
          padding: "15px",
          marginBottom: "15px",
          background: "#fafafa",
        }}>
          {messages.map((msg, idx) => (
            <div key={idx} style={{ marginBottom: "12px", textAlign: "center" }}>
              {msg.sender === "user" ? (
                <div style={{
                  display: "inline-block",
                  background: "#d1e7dd",
                  padding: "10px 16px",
                  borderRadius: "16px",
                  maxWidth: "80%",
                }}>
                  <div dangerouslySetInnerHTML={{__html: formatMarkdownToHtml(msg.text)}} />
                </div>
              ) : (
                <div style={{ maxWidth: "80%", margin: "0 auto" }}>
                  <div dangerouslySetInnerHTML={{__html: formatMarkdownToHtml(msg.text)}} />
                </div>
              )}
            </div>
          ))}
          {loading && <p style={{ textAlign: "center" }}>⏳ Thinking…</p>}
        </div>
        <div style={{ display: "flex" }}>
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            style={{
              flex: 1,
              padding: "12px",
              borderRadius: "8px",
              border: "1px solid #ccc",
            }}
            placeholder="Describe your lawn..."
            onKeyDown={(e) => e.key === "Enter" && sendMessage()}
          />
          <button onClick={sendMessage} style={{
            marginLeft: "8px",
            padding: "12px 20px",
            borderRadius: "8px",
            border: "none",
            background: "#4caf50",
            color: "white",
            cursor: "pointer"
          }}>
            Send
          </button>
        </div>
      </div>
    </div>
  );
};

export default Chatbot;
