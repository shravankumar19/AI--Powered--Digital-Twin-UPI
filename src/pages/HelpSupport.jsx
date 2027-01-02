import { API_BASE as API_BASE } from "../config/api.js";
import { useMemo, useState } from "react";
import {
  Search, Mail, BookOpen, ShieldCheck, ChevronDown, LifeBuoy,
  CreditCard, Lock, Activity, Send, CircleHelp, Copy, CheckCircle2
} from "lucide-react";
import "./HelpSupport.css";

const supportEmail = "dtupi.support@gmail.com";

const faqs = [
  {
    category: "Account and login",
    question: "How do I log in to my account?",
    answer: "Open the sign-in page, enter your registered email and password, and select Sign in. If you have forgotten your password, use the password reset option on the sign-in page."
  },
  {
    category: "Account and login",
    question: "How do I view my profile?",
    answer: "Open My Profile from the workspace menu to view your account information and profile details."
  },
  {
    category: "UPI transactions",
    question: "How do I create a transaction?",
    answer: "Open UPI Transaction Simulator, enter the transaction details and run the simulation. The platform will display the model's risk assessment."
  },
  {
    category: "UPI transactions",
    question: "Where can I view my transaction history?",
    answer: "Open My Transactions from the workspace menu to view records associated with your signed-in account."
  },
  {
    category: "UPI transactions",
    question: "Why is my transaction history empty?",
    answer: "Make sure you are signed in and have created transactions using your account. Your personal history only displays records associated with your account."
  },
  {
    category: "UPI transactions",
    question: "What do APPROVE, REVIEW and BLOCK mean?",
    answer: "These are model-generated simulation decisions based on configured risk thresholds. They are not real banking authorisations or guarantees about a transaction."
  },
  {
    category: "UPI transactions",
    question: "Why can a transaction risk score change?",
    answer: "Risk predictions depend on the transaction features supplied to the model. Changing the amount, balances, merchant or transaction type can change the prediction."
  },
  {
    category: "Security and privacy",
    question: "Does DT-UPI transfer real money?",
    answer: "No. DT-UPI is a research and learning simulation. It does not perform real UPI payments or transfer funds."
  },
  {
    category: "Security and privacy",
    question: "How should I protect my account?",
    answer: "Use a strong, unique password, sign out on shared devices and never share passwords or one-time passwords. Review your Account Settings and Security & Privacy options regularly."
  },
  {
    category: "Security and privacy",
    question: "What happens when my session expires?",
    answer: "Your session can expire after inactivity or when its maximum lifetime is reached. Sign in again to continue using your workspace."
  },
  {
    category: "Security and privacy",
    question: "Does changing a privacy preference change backend security?",
    answer: "Some workspace preferences are stored locally in your browser. They do not change server-side permissions, authentication rules or backend security controls."
  },
  {
    category: "Digital Twin",
    question: "What is a digital twin in DT-UPI?",
    answer: "A digital twin is a simulated profile of transaction behaviour. My Digital Twin presents insights based on activity associated with your account."
  }
];

const categories = [
  "All",
  "Account and login",
  "UPI transactions",
  "Security and privacy",
  "Digital Twin"
];

const guides = [
  {
    title: "How to use the UPI Transaction Simulator",
    steps: [
      "Open UPI Transaction Simulator.",
      "Enter the transaction details.",
      "Run the simulation.",
      "Read the model-generated risk assessment."
    ]
  },
  {
    title: "How to send and receive money",
    steps: [
      "Open the available send or receive flow in your workspace.",
      "Enter the required account and transaction details.",
      "Review the transaction information.",
      "Submit the simulation or transfer flow and check its status."
    ],
    note: "DT-UPI is a research simulation. These features do not make real UPI bank payments."
  },
  {
    title: "How to view transaction history",
    steps: [
      "Open My Transactions.",
      "Use the search and filters to find a transaction.",
      "Select a transaction to inspect its details."
    ]
  },
  {
    title: "How to understand risk insights",
    steps: [
      "Open My AI Risk Insights.",
      "Review the decision and risk score.",
      "Inspect the available factors and explanation.",
      "Remember that model predictions are not confirmed findings of fraud."
    ]
  },
  {
    title: "How to manage account security",
    steps: [
      "Open Account Settings to review your preferences.",
      "Use the available authentication options to manage your account credentials.",
      "Open Security & Privacy to review session information and security activity.",
      "Never share your password or OTP."
    ]
  }
];

export default function HelpSupport() {
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("All");
  const [expanded, setExpanded] = useState(2);
  const [activePanel, setActivePanel] = useState("faq");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [topic, setTopic] = useState("Account and login");
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    return faqs.filter(item => {
      const matchesCategory = category === "All" || item.category === category;
      const content = `${item.question} ${item.answer} ${item.category}`.toLowerCase();
      return matchesCategory && content.includes(query);
    });
  }, [search, category]);

  async function copySupportEmail() {
    try {
      await navigator.clipboard.writeText(supportEmail);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setError("Unable to copy the address. Please copy it manually: " + supportEmail);
    }
  }

  async function submitSupport(event) {
    event.preventDefault();
    setStatus("");
    setError("");

    const cleanName = name.trim();
    const cleanEmail = email.trim();
    const cleanMessage = message.trim();

    if (cleanName.length < 2) {
      setError("Please enter your name (at least 2 characters).");
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cleanEmail)) {
      setError("Please enter a valid email address.");
      return;
    }

    if (cleanMessage.length < 10) {
      setError("Please write at least 10 characters in your message.");
      return;
    }

    setSending(true);

    try {
      const response = await fetch(`${API_BASE}/support/contact`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({
          name: cleanName,
          email: cleanEmail,
          topic,
          message: cleanMessage
        })
      });

      const result = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(result.detail || "Unable to send your support message. Please try again.");
      }

      setStatus("Your message was sent successfully to our support team. We will reply to your email address.");
      setName("");
      setEmail("");
      setTopic("Account and login");
      setMessage("");
    } catch (submitError) {
      setError(submitError.message || "We could not send your message. Please try again or email us directly.");
    } finally {
      setSending(false);
    }
  }

  return (
    <main className="hs-page">
      <header className="hs-brand">
        <div className="hs-brand-mark">DT UPI</div>
        <p>Help &amp; Support — Intelligence Behind Every UPI Transaction.</p>
      </header>

      <header className="hs-heading">
        <div>
          <span className="hs-eyebrow">DT-UPI HELP CENTRE</span>
          <h1>How can we help?</h1>
          <p>Find answers, learn how to use the workspace, or send us a message.</p>
        </div>
        <div className="hs-heading-icon"><LifeBuoy size={34} /></div>
      </header>

      <section className="hs-search">
        <Search size={20} />
        <input
          value={search}
          onChange={event => {
            setSearch(event.target.value);
            setActivePanel("faq");
          }}
          placeholder="Search questions, transactions, security..."
          aria-label="Search help articles"
        />
        <span>HELP SEARCH</span>
      </section>

      <nav className="hs-tabs" aria-label="Help sections">
        <button className={activePanel === "faq" ? "active" : ""} onClick={() => setActivePanel("faq")}>Frequently asked questions</button>
        <button className={activePanel === "guides" ? "active" : ""} onClick={() => setActivePanel("guides")}>Guides</button>
        <button className={activePanel === "contact" ? "active" : ""} onClick={() => setActivePanel("contact")}>Contact support</button>
      </nav>

      {activePanel === "faq" && (
        <section className="hs-panel">
          <div className="hs-panel-heading">
            <div>
              <span className="hs-eyebrow">KNOWLEDGE BASE</span>
              <h2>Frequently asked questions</h2>
              <p>Answers about your account, transactions and security.</p>
            </div>
            <CircleHelp size={27} />
          </div>

          <div className="hs-category-list">
            {categories.map(item => (
              <button
                key={item}
                className={category === item ? "selected" : ""}
                onClick={() => {
                  setCategory(item);
                  setExpanded(-1);
                }}
              >
                {item}
              </button>
            ))}
          </div>

          <div className="hs-faq-list">
            {filtered.map(item => (
              <article className="hs-faq" key={item.question}>
                <button
                  onClick={() => setExpanded(expanded === item.question ? "" : item.question)}
                  aria-expanded={expanded === item.question}
                >
                  <span>
                    <small>{item.category}</small>
                    {item.question}
                  </span>
                  <ChevronDown className={expanded === item.question ? "rotated" : ""} size={19} />
                </button>
                {expanded === item.question && <p>{item.answer}</p>}
              </article>
            ))}
            {!filtered.length && <p className="hs-empty">No matching articles. Try another search or category.</p>}
          </div>
        </section>
      )}

      {activePanel === "guides" && (
        <section className="hs-panel">
          <div className="hs-panel-heading">
            <div>
              <span className="hs-eyebrow">STEP-BY-STEP HELP</span>
              <h2>Guides</h2>
              <p>Simple instructions for common workspace activities.</p>
            </div>
            <BookOpen size={27} />
          </div>
          <div className="hs-guides">
            {guides.map(guide => (
              <article className="hs-guide-card" key={guide.title}>
                <h3>{guide.title}</h3>
                <ol>
                  {guide.steps.map(step => <li key={step}>{step}</li>)}
                </ol>
                {guide.note && <p className="hs-guide-note">{guide.note}</p>}
              </article>
            ))}
          </div>
        </section>
      )}

      {activePanel === "contact" && (
        <section className="hs-panel">
          <div className="hs-panel-heading">
            <div>
              <span className="hs-eyebrow">WE'RE HERE TO HELP</span>
              <h2>Contact support</h2>
              <p>Send your question to our support team. We will reply by email.</p>
            </div>
            <Mail size={27} />
          </div>

          <div className="hs-email-box">
            <div>
              <span>Support email</span>
              <code>{supportEmail}</code>
            </div>
            <button className="hs-copy-button" type="button" onClick={copySupportEmail}>
              {copied ? <CheckCircle2 size={15} /> : <Copy size={15} />}
              {copied ? "Copied" : "Copy email"}
            </button>
          </div>

          <form className="hs-contact-form" onSubmit={submitSupport}>
            <label>
              Your name
              <input value={name} onChange={event => setName(event.target.value)} autoComplete="name" minLength={2} maxLength={80} required placeholder="Enter your name" />
            </label>
            <label>
              Your email
              <input type="email" value={email} onChange={event => setEmail(event.target.value)} autoComplete="email" maxLength={254} required placeholder="you@example.com" />
            </label>
            <label>
              Topic
              <select value={topic} onChange={event => setTopic(event.target.value)}>
                {categories.slice(1).map(item => <option key={item}>{item}</option>)}
                <option>AI risk decisions</option>
                <option>Other</option>
              </select>
            </label>
            <label>
              Message
              <textarea value={message} onChange={event => setMessage(event.target.value)} minLength={10} maxLength={3000} required rows={6} placeholder="Tell us what happened and which page you were using..." />
            </label>

            <button className="hs-submit" type="submit" disabled={sending}>
              <Send size={16} />
              {sending ? "Sending..." : "Send message"}
            </button>

            {status && <p className="hs-success" role="status"><CheckCircle2 size={17} />{status}</p>}
            {error && <p className="hs-error" role="alert">{error}</p>}

            <p className="hs-disclaimer">
              Your message is sent through the DT-UPI support email service. Never include passwords, OTPs or other confidential credentials.
            </p>
          </form>
        </section>
      )}

      <footer className="hs-footer">
        <ShieldCheck size={16} />
        DT-UPI is a research simulation, not a real banking or payment service. Never share passwords or OTPs.
      </footer>
    </main>
  );
}
