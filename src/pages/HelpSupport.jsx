import { useMemo, useState } from "react";
import {
  Search, MessageCircle, Mail, BookOpen, ShieldCheck, Bug,
  ChevronDown, ArrowRight, LifeBuoy, CreditCard, Lock,
  Activity, Send, CircleHelp, Sparkles, Clock, CheckCircle2
} from "lucide-react";
import "./HelpSupport.css";

const faqs = [
  { category: "Transactions", question: "How do I create a transaction?", answer: "Open UPI Transaction Simulator, enter the transaction details and run the simulation. The platform will display the model's risk assessment." },
  { category: "Transactions", question: "Where can I view my transaction history?", answer: "Open My Transactions to view the transactions associated with your signed-in account." },
  { category: "Transactions", question: "Why is my transaction history empty?", answer: "Make sure you are signed in and have created transactions using your account. Your personal history only displays records associated with your account." },
  { category: "Security", question: "Does DT-UPI transfer real money?", answer: "No. DT-UPI is a research and learning simulation. It does not perform real UPI payments or transfer funds." },
  { category: "Security", question: "How should I protect my account?", answer: "Use a strong unique password, sign out on shared devices and never share passwords or one-time passwords." },
  { category: "AI & Risk", question: "What do APPROVE, REVIEW and BLOCK mean?", answer: "These are model-generated simulation decisions based on the configured risk thresholds. They are not real banking authorisations." },
  { category: "AI & Risk", question: "Why can the AI risk score change?", answer: "Risk predictions depend on the transaction features supplied to the model. Changing the amount, balances, merchant or transaction type can change the prediction." },
];

const categories = ["All", "Transactions", "Security", "AI & Risk"];

export default function HelpSupport() {
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("All");
  const [expanded, setExpanded] = useState(0);
  const [supportType, setSupportType] = useState("General question");
  const [message, setMessage] = useState("");
  const [email, setEmail] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [activePanel, setActivePanel] = useState("faq");

  const [aiMessages, setAiMessages] = useState([
    { role: "assistant", text: "Hi! I'm the DT-UPI Support Assistant. Ask me about transactions, risk insights, notifications, login or security." }
  ]);
  const [aiInput, setAiInput] = useState("");
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState("");
  const [aiStatus, setAiStatus] = useState("ready");


  const filtered = useMemo(() => faqs.filter(item => {
    const matchesCategory = category === "All" || item.category === category;
    const text = `${item.question} ${item.answer}`.toLowerCase();
    return matchesCategory && text.includes(search.toLowerCase());
  }), [search, category]);


  async function sendAiMessage(event) {
    event.preventDefault();
    const question = aiInput.trim();
    if (!question || aiLoading) return;

    setAiMessages(previous => [...previous, { role: "user", text: question }]);
    setAiInput("");
    setAiError("");
    setAiStatus("connecting");
    setAiLoading(true);

    try {
      const response = await fetch("http://localhost:8000/support/assistant", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: question })
      });

      const result = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(result.detail || "Unable to contact the assistant. Please sign in again and retry.");
      }

      setAiMessages(previous => [
        ...previous,
        { role: "assistant", text: result.reply }
      ]);
      setAiStatus("connected");
    } catch (error) {
      setAiStatus("error");
      setAiError(error.message || "Assistant connection failed. Check that the backend is running.");
    } finally {
      setAiLoading(false);
    }
  }

  function submitSupport(event) {
    event.preventDefault();
    if (!message.trim() || !email.trim()) return;
    const subject = encodeURIComponent(`DT-UPI Support: ${supportType}`);
    const body = encodeURIComponent(`Reply email: ${email}\nCategory: ${supportType}\n\n${message}`);
    window.location.href = `mailto:dtupi.support@gmail.com?subject=${subject}&body=${body}`;
    setSubmitted(true);
  }

  return (
    <main className="hs-page">
      <header className="hs-heading">
        <div>
          <div className="hs-eyebrow"><Sparkles size={14}/> DT-UPI HELP CENTRE</div>
          <h1>How can we help?</h1>
          <p>Find answers, troubleshoot issues and get help with your DT-UPI workspace.</p>
        </div>
        <div className="hs-heading-icon"><LifeBuoy size={34}/></div>
      </header>

      <section className="hs-search">
        <Search size={21}/>
        <input value={search} onChange={e => {setSearch(e.target.value); setActivePanel("faq");}} placeholder="Search questions, transactions, security..." aria-label="Search help articles"/>
        <span>HELP SEARCH</span>
      </section>

      <section className="hs-quick-grid">
        <button className="hs-quick-card" onClick={() => setActivePanel("faq")}>
          <span className="hs-icon hs-blue"><BookOpen/></span>
          <strong>FAQs & Guides</strong>
          <small>Find quick answers</small>
          <ArrowRight size={17}/>
        </button>
        <button className="hs-quick-card" onClick={() => setActivePanel("trouble")}>
          <span className="hs-icon hs-purple"><Activity/></span>
          <strong>Troubleshooting</strong>
          <small>Resolve common issues</small>
          <ArrowRight size={17}/>
        </button>
        <button className="hs-quick-card" onClick={() => setActivePanel("contact")}>
          <span className="hs-icon hs-green"><Mail/></span>
          <strong>Contact support</strong>
          <small>Send us your question</small>
          <ArrowRight size={17}/>
        </button>
        <button className="hs-quick-card" onClick={() => setActivePanel("ai")}>
          <span className="hs-icon hs-orange"><MessageCircle/></span>
          <strong>AI Assistant</strong>
          <small>DT-UPI help assistant</small>
          <ArrowRight size={17}/>
        </button>
      </section>

      <nav className="hs-tabs" aria-label="Help centre sections">
        {[
          ["faq", "FAQs & Guides"],
          ["trouble", "Troubleshooting"],
          ["contact", "Contact Support"],
          ["ai", "AI Assistant"],
        ].map(([id, label]) => (
          <button key={id} className={activePanel === id ? "active" : ""} onClick={() => setActivePanel(id)}>{label}</button>
        ))}
      </nav>

      {activePanel === "faq" && <section className="hs-panel">
        <div className="hs-panel-heading"><div><span className="hs-eyebrow">KNOWLEDGE BASE</span><h2>Frequently asked questions</h2><p>Answers to common questions about your workspace.</p></div><CircleHelp size={25}/></div>
        <div className="hs-category-list">
          {categories.map(item => <button key={item} className={category === item ? "selected" : ""} onClick={() => {setCategory(item);setExpanded(-1);}}>{item}</button>)}
        </div>
        <div className="hs-faq-list">
          {filtered.map((item, index) => <article className="hs-faq" key={item.question}>
            <button onClick={() => setExpanded(expanded === index ? -1 : index)} aria-expanded={expanded === index}>
              <span><small>{item.category}</small>{item.question}</span><ChevronDown className={expanded === index ? "rotated" : ""} size={19}/>
            </button>
            {expanded === index && <p>{item.answer}</p>}
          </article>)}
          {!filtered.length && <p className="hs-empty">No matching articles. Try another search or category.</p>}
        </div>
      </section>}

      {activePanel === "trouble" && <section className="hs-panel">
        <div className="hs-panel-heading"><div><span className="hs-eyebrow">QUICK SOLUTIONS</span><h2>Troubleshooting centre</h2><p>Start with these common checks.</p></div><Activity size={25}/></div>
        <div className="hs-trouble-list">
          <article><CreditCard/><div><strong>Transaction simulator not responding</strong><p>Check that the backend is running, confirm you are signed in and try refreshing the page.</p></div></article>
          <article><Lock/><div><strong>Unable to sign in</strong><p>Check your email and password. If your session has expired, sign in again.</p></div></article>
          <article><Activity/><div><strong>Dashboard data not loading</strong><p>Confirm the FastAPI server is running at localhost:8000 and retry the request.</p></div></article>
          <article><ShieldCheck/><div><strong>Unexpected risk result</strong><p>Review the transaction inputs and remember that the prediction is a model-based simulation, not a real banking decision.</p></div></article>
          <article><Bug/><div><strong>Something looks broken</strong><p>Note the page, action and error message, then contact support with those details.</p></div></article>
        </div>
      </section>}

      {activePanel === "contact" && <section className="hs-panel">
        <div className="hs-panel-heading"><div><span className="hs-eyebrow">WE'RE HERE TO HELP</span><h2>Contact support</h2><p>Describe your question or issue. Your email app will open with a prepared message.</p></div><Mail size={25}/></div>
        <form className="hs-contact-form" onSubmit={submitSupport}>
          <label>Your email<input type="email" required value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com"/></label>
          <label>What do you need help with?<select value={supportType} onChange={e => setSupportType(e.target.value)}><option>General question</option><option>Transaction issue</option><option>Account and login</option><option>AI risk insights</option><option>Bug report</option><option>Security concern</option></select></label>
          <label>Describe your issue<textarea required rows="5" value={message} onChange={e => setMessage(e.target.value)} placeholder="Tell us what happened and which page you were using..."/></label>
          <button className="hs-submit" type="submit"><Send size={16}/> Prepare support email</button>
          {submitted && <p className="hs-success"><CheckCircle2 size={16}/> Your email app should open with the support message.</p>}
          <p className="hs-disclaimer">Support email: dtupi.support@gmail.com. This form opens your email app; it does not submit or store a ticket inside DT-UPI yet.</p>
        </form>
      </section>}

      {activePanel === "ai" && <section className="hs-panel hs-ai-panel">
        <div className="hs-panel-heading">
          <div>
            <span className="hs-eyebrow">DT-UPI INTELLIGENCE</span>
            <h2>AI Help Assistant</h2>
            <p>Ask questions about your DT-UPI workspace and get guided support.</p>
          </div>
          <div className="hs-ai-avatar"><MessageCircle size={25}/></div>
        </div>
        <div className={`hs-ai-status hs-ai-status-${aiStatus}`} role="status" aria-live="polite">
          <span/>
          {aiStatus === "ready" && "Assistant ready"}
          {aiStatus === "connecting" && "Connecting to support assistant..."}
          {aiStatus === "connected" && "Support assistant connected"}
          {aiStatus === "error" && "Assistant connection error"}
        </div>
        <div className="hs-chat-messages" aria-live="polite">
          {aiMessages.map((item, index) => (
            <div key={index} className={`hs-chat-message ${item.role === "user" ? "hs-chat-user" : "hs-chat-bot"}`}>
              <span>{item.role === "user" ? "You" : "DT-UPI Assistant"}</span>
              <p>{item.text}</p>
            </div>
          ))}
          {aiLoading && <div className="hs-chat-message hs-chat-bot"><span>DT-UPI Assistant</span><p>Thinking...</p></div>}
        </div>
        {aiError && <p className="hs-chat-error">{aiError}</p>}
        <form className="hs-chat-form" onSubmit={sendAiMessage}>
          <input
            value={aiInput}
            onChange={event => setAiInput(event.target.value)}
            placeholder="Ask about transactions, risk insights..."
            maxLength={1000}
            aria-label="Ask the DT-UPI assistant"
            disabled={aiLoading}
          />
          <button className="hs-submit" type="submit" disabled={aiLoading || !aiInput.trim()}>
            <Send size={16}/> Send
          </button>
        </form>
        <p className="hs-disclaimer">This lightweight support assistant uses DT-UPI help topics. It does not access real bank accounts, process payments or change risk decisions. Never share passwords or OTPs.</p>
      </section>}

      <footer className="hs-footer"><ShieldCheck size={15}/> DT-UPI is a research simulation, not a real banking or payment service. Never share passwords or OTPs.</footer>
    </main>
  );
}
