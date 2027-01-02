import { API_BASE as API_BASE } from "../config/api.js";
import { useState } from "react";
import {
  Search, MessageCircle, Send, ShieldAlert,
  BrainCircuit, ClipboardList, FileText,
  Bell, ChevronDown, ChevronUp, Mail
} from "lucide-react";
import "./AnalystHelpSupport.css";

const faqs = [
  {
    question: "How do I investigate a suspicious transaction?",
    answer: "Open Investigations, select a case and review its transaction details, risk score and available explanation before updating its status."
  },
  {
    question: "How should I interpret an XGBoost risk score?",
    answer: "The score is a model-generated prediction based on transaction features. It is a risk indicator, not proof that a transaction is fraudulent."
  },
  {
    question: "What does a SHAP explanation show?",
    answer: "SHAP helps explain how individual input features contributed to a model prediction. Review the explanation alongside the transaction context."
  },
  {
    question: "What do APPROVE, REVIEW and BLOCK mean?",
    answer: "These are simulated decisions based on configured risk thresholds. REVIEW indicates that additional investigation may be appropriate."
  },
  {
    question: "Can Fraud Analysts change risk thresholds?",
    answer: "Fraud Analysts can inspect and simulate risk rules. Saving changes to the configured rules is restricted to administrators."
  },
  {
    question: "Where can I view audit records?",
    answer: "Open Audit Log to review recorded platform actions and help trace investigation or case updates."
  },
  {
    question: "Why am I not receiving fraud alerts?",
    answer: "Open Notification Centre and check the alerts available to your account. Confirm that the backend is running and your session is active."
  }
];

export default function AnalystHelpSupport() {
  const [search, setSearch] = useState("");
  const [expanded, setExpanded] = useState(0);
  const [message, setMessage] = useState("");
  const [chat, setChat] = useState([]);
  const [loading, setLoading] = useState(false);

  const filteredFaqs = faqs.filter((faq) =>
    `${faq.question} ${faq.answer}`.toLowerCase().includes(search.toLowerCase())
  );

  async function askAssistant(e) {
    e.preventDefault();
    const question = message.trim();
    if (!question || loading) return;

    setChat((old) => [...old, { role: "user", text: question }]);
    setMessage("");
    setLoading(true);

    try {
      const response = await fetch(`${API_BASE}/support/assistant`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: question })
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.detail || "Unable to contact the support assistant.");
      }

      setChat((old) => [...old, {
        role: "assistant",
        text: data.reply || "I couldn't generate a response."
      }]);
    } catch (error) {
      setChat((old) => [...old, {
        role: "assistant",
        text: error.message || "Please check your connection to the DT-UPI backend."
      }]);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="hs-page">
      <div className="hs-header">
        <div>
          <h1>Fraud Analyst Help & Support</h1>
          <p>Guidance for investigations, AI risk analysis and platform operations.</p>
        </div>
        <div className="hs-header-icon"><ShieldAlert size={28} /></div>
      </div>

      <div className="hs-stats">
        <div className="hs-stat-card"><ClipboardList /><span>Case investigations</span></div>
        <div className="hs-stat-card"><BrainCircuit /><span>AI risk explanations</span></div>
        <div className="hs-stat-card"><Bell /><span>Fraud alerts</span></div>
        <div className="hs-stat-card"><FileText /><span>Audit guidance</span></div>
      </div>

      <section className="hs-contact-card">
        <div className="hs-contact-icon"><Mail size={24} /></div>
        <div className="hs-contact-content">
          <span className="hs-contact-label">NEED PERSONALIZED ASSISTANCE?</span>
          <h2>Email &amp; Helpline Support</h2>
          <p>Contact the DT-UPI support team for technical issues, account assistance and platform feedback.</p>
          <a className="hs-contact-email" href="mailto:dtupi.support@gmail.com?subject=DT-UPI%20Support%20Request">
            <Mail size={17} />
            dtupi.support@gmail.com
          </a>
        </div>
        <a className="hs-contact-button" href="mailto:dtupi.support@gmail.com?subject=DT-UPI%20Support%20Request">
          Contact Support
        </a>
      </section>

      <section className="hs-section">
        <div className="hs-section-heading">
          <div>
            <h2>Frequently Asked Questions</h2>
            <p>Find answers to common Fraud Analyst questions.</p>
          </div>
        </div>

        <div className="hs-search">
          <Search size={18} />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search investigations, risk scores, SHAP..."
          />
        </div>

        <div className="hs-faq-list">
          {filteredFaqs.map((faq, index) => (
            <div className="hs-faq-item" key={faq.question}>
              <button
                className="hs-faq-question"
                onClick={() => setExpanded(expanded === index ? -1 : index)}
              >
                <span>{faq.question}</span>
                {expanded === index ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
              </button>
              {expanded === index && <p className="hs-faq-answer">{faq.answer}</p>}
            </div>
          ))}
          {filteredFaqs.length === 0 && <p>No matching questions found.</p>}
        </div>
      </section>

      <section className="hs-section hs-chat-section">
        <div className="hs-section-heading">
          <div>
            <h2><MessageCircle size={21} /> Fraud Analyst AI Assistant</h2>
            <p>Ask about investigations, model explanations, alerts and audit records.</p>
          </div>
        </div>

        <div className="hs-chat-messages">
          {chat.length === 0 && (
            <div className="hs-chat-empty">
              <BrainCircuit size={30} />
              <p>Hello! I'm your DT-UPI Fraud Analyst Assistant.</p>
              <span>Ask me a question about your analyst workspace.</span>
            </div>
          )}
          {chat.map((item, index) => (
            <div className={`hs-chat-message ${item.role}`} key={index}>
              <span>{item.text}</span>
            </div>
          ))}
          {loading && <div className="hs-chat-message assistant"><span>Thinking...</span></div>}
        </div>

        <form className="hs-chat-input" onSubmit={askAssistant}>
          <input
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Ask about fraud investigations or risk analysis..."
            maxLength={1000}
          />
          <button type="submit" disabled={!message.trim() || loading}>
            <Send size={18} />
          </button>
        </form>
      </section>
    </div>
  );
}
