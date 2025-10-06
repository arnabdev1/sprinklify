import React, { useState, useRef, useEffect } from 'react';
import { useUserContext } from '../UserContext';
import { formatMarkdownToHtml } from '../utils/formatMarkdown';
import backend from '../api/backend';
import { motion, AnimatePresence } from 'framer-motion';

type Message = { sender: 'user' | 'bot'; text: string };

const TypingDots: React.FC = () => (
  <div className="flex items-center gap-1">
    <div className="w-2 h-2 bg-gray-300 rounded-full animate-pulse" />
    <div className="w-2 h-2 bg-gray-300 rounded-full animate-pulse delay-75" />
    <div className="w-2 h-2 bg-gray-300 rounded-full animate-pulse delay-150" />
  </div>
);

const LawnAdvisor: React.FC = () => {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const { sessionId: ctxSessionId, setSessionId } = useUserContext();
  const [sessionId, setLocalSessionId] = useState<string>(() => ctxSessionId ?? crypto.randomUUID());
  const [agent, setAgent] = useState<'designer'|'personal'|'eco'|null>(null);
  const introTimerRef = useRef<number | null>(null);
  const [introLoading, setIntroLoading] = useState(false);
  // when an agent is selected, show a short intro message describing the agent's skills
  useEffect(() => {
    // clear any pending timer if no agent or agent changed
    if (!agent) {
      if (introTimerRef.current) {
        clearTimeout(introTimerRef.current);
        introTimerRef.current = null;
      }
      setIntroLoading(false);
      return;
    }

    const greetings: Record<string, string> = {
      designer: "Hi — I'm the Lawn Designer. I specialize in layout and sprinkler placement, creating efficient watering zones, advising on nozzle angles and overlap, and converting sketches into GeoJSON-ready plans. Ask me about placement, coverage, or layout trade-offs.",
      personal: "Hi — I'm your Personal Advisor. I remember your past plans and session context, and I can recommend schedules and personalized tips based on your lawn and past conversations. Ask follow-ups and I'll incorporate prior details.",
      eco: "Hi — I'm the Eco-Optimizer. I focus on saving water and improving sustainability: suggesting watering strategies, estimating water and cost savings, and balancing coverage vs efficiency. Ask about water-saving tactics or trade-offs."
    };
    const greeting = greetings[agent];

    // show a brief typing/loading indicator before the greeting to make it feel more natural
    setIntroLoading(true);
    if (introTimerRef.current) clearTimeout(introTimerRef.current);
    introTimerRef.current = window.setTimeout(() => {
      setMessages((prev) => {
        if (prev.length > 0 && prev[prev.length - 1].text === greeting) return prev;
        return [...prev, { sender: 'bot', text: greeting }];
      });
      setIntroLoading(false);
      introTimerRef.current = null;
    }, 2000);

    return () => {
      if (introTimerRef.current) {
        clearTimeout(introTimerRef.current);
        introTimerRef.current = null;
      }
      setIntroLoading(false);
    };
  }, [agent]);

  useEffect(() => {
    if (!ctxSessionId) setSessionId(sessionId);
    else setLocalSessionId(ctxSessionId);
  }, [ctxSessionId, sessionId, setSessionId]);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    containerRef.current?.scrollTo({ top: containerRef.current.scrollHeight });
  }, [messages, loading]);

  const send = async () => {
    if (!input.trim()) return;
    const userMsg = { sender: 'user' as const, text: input };
    setMessages((m) => [...m, userMsg]);
    setInput('');
    setLoading(true);

    try {
  // include agent hint in the message so backend can route/handle if needed
  const prefixed = agent ? `[Agent:${agent}] ` + userMsg.text.replaceAll('\n',' ') : userMsg.text.replaceAll('\n',' ');
  const data = await backend.postAdvisorMessage(sessionId, prefixed);
      const assistant = data?.assistantMessage ?? data?.message ?? 'Sorry, no reply.';
      setMessages((m) => [...m, { sender: 'bot', text: assistant }]);
    } catch (err) {
      console.error(err);
      setMessages((m) => [...m, { sender: 'bot', text: '❌ Advisor unavailable' }]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen w-full flex items-center justify-center bg-black text-white">
      <div className="w-full max-w-3xl h-[85vh] bg-gradient-to-b from-black/70 to-neutral-900 border border-blue-900/40 rounded-2xl p-6 flex flex-col shadow-2xl">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-2xl font-bold text-white">Lawn Advisor</h2>
            <p className="text-sm text-gray-300">Choose an AI specialist and start the conversation.</p>
          </div>
          <div className="text-sm text-gray-400">Session: {sessionId.slice(0,8)}</div>
        </div>

        <AnimatePresence>
          {!agent ? (
            <motion.div key="chooser" initial={{opacity:0, y:10}} animate={{opacity:1, y:0}} exit={{opacity:0, y:-10}} className="mt-6 flex-1 flex flex-col items-center justify-center">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 w-full">
                <button onClick={() => setAgent('designer')} className="p-6 rounded-xl bg-gradient-to-br from-blue-700 to-indigo-700 hover:scale-105 transform transition">🧠 Lawn Designer<br/><span className="text-sm text-gray-200">Layout, placement, best practices</span></button>
                <button onClick={() => setAgent('personal')} className="p-6 rounded-xl bg-gradient-to-br from-purple-700 to-pink-700 hover:scale-105 transform transition">👤 Personal Advisor<br/><span className="text-sm text-gray-200">Historical data + weather</span></button>
                <button onClick={() => setAgent('eco')} className="p-6 rounded-xl bg-gradient-to-br from-green-700 to-emerald-700 hover:scale-105 transform transition">🌍 Eco-Optimizer<br/><span className="text-sm text-gray-200">Save water & sustainability</span></button>
              </div>
              <div className="mt-6 text-gray-400 text-sm text-center">Select an agent to continue. You can switch agents anytime using the selector above.</div>
            </motion.div>
          ) : (
            <motion.div key="chat" initial={{opacity:0, y:10}} animate={{opacity:1, y:0}} exit={{opacity:0, y:-10}} className="mt-4 flex-1 flex flex-col">
              <div className="mb-3 flex items-center gap-3">
                <div className="text-sm text-gray-300">Current agent:</div>
                <div className="px-3 py-1 rounded bg-white/6 text-sm">{agent === 'designer' ? 'Lawn Designer' : agent === 'personal' ? 'Personal Advisor' : 'Eco-Optimizer'}</div>
                <button onClick={() => setAgent(null)} className="ml-auto text-sm text-blue-400 underline">Change agent</button>
              </div>

              <div ref={containerRef} className="flex-1 overflow-auto p-4 rounded-xl bg-black/40 border border-blue-800/30">
                {messages.length === 0 && !loading && (
                  <div className="text-center text-gray-400 mt-12">Start a conversation — try: "How can I save water this summer?"</div>
                )}
                {messages.map((m, i) => (
                  <div key={i} className={`my-3 flex ${m.sender === 'user' ? 'justify-end' : 'justify-start'}`}>
                    <div className={`${m.sender === 'user' ? 'bg-blue-600 text-white' : 'bg-gray-800 text-gray-200'} max-w-[80%] rounded-xl px-4 py-3 shadow`}>
                      <div dangerouslySetInnerHTML={{ __html: formatMarkdownToHtml(m.text) }} />
                    </div>
                  </div>
                ))}
                {introLoading && (
                  <div className="my-3 flex justify-start"><div className="bg-gray-800 text-gray-200 rounded-xl px-4 py-3 shadow"><TypingDots/></div></div>
                )}
                {loading && (
                  <div className="my-3 flex justify-start"><div className="bg-gray-800 text-gray-200 rounded-xl px-4 py-3 shadow"><TypingDots/></div></div>
                )}
              </div>

              <div className="mt-4 flex gap-3">
                <input
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && send()}
                  className="flex-1 px-4 py-3 rounded-lg bg-black/60 border border-blue-800/50 focus:outline-none"
                  placeholder="Describe your lawn or ask a question..."
                />
                <button onClick={send} disabled={loading} className="px-4 py-3 bg-gradient-to-r from-blue-600 to-purple-600 rounded-lg font-semibold disabled:opacity-60">
                  {loading ? 'Thinking…' : 'Send'}
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
};

export default LawnAdvisor;
