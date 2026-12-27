import { useEffect, useRef, useState } from "react";
import {
  Activity, ArrowRight, ArrowUpRight, BrainCircuit, Bot,
  Network, ShieldCheck, Sparkles
} from "lucide-react";
import "./Introduction.css";

const TITLE = "AI-Powered Digital Twin for UPI Transaction Intelligence and Fraud Detection";

const capabilities = [
  {
    icon: Activity,
    title: "Transaction Behaviour Analysis",
    description: "Amounts and frequency, behavioural patterns, and unusual transaction activity."
  },
  {
    icon: BrainCircuit,
    title: "AI Risk Prediction",
    description: "Existing XGBoost V1 model evaluates transaction behaviour and risk signals."
  },
  {
    icon: Sparkles,
    title: "Explainable AI",
    description: "SHAP feature contributions provide understandable reasons behind risk scores."
  },
  {
    icon: ShieldCheck,
    title: "Fraud Pattern Intelligence",
    description: "Identify account takeover signs, VPA spoofing, mule networks, and coordinated fraud patterns."
  }
];

function NetworkCanvas({ variant = "hero" }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext("2d");
    const architecture = variant === "architecture";
    const count = architecture ? 64 : 36;

    const nodes = Array.from({ length: count }, (_, i) => ({
      x: Math.random(),
      y: Math.random(),
      vx: (Math.random() - 0.5) * 0.00006,
      vy: (Math.random() - 0.5) * 0.00030,
      type: architecture
        ? (i >= 43 && i <= 49 ? "suspicious" : i % 3 === 0 ? "normal" : "entity")
        : ([8, 19, 27].includes(i) ? "suspicious" : "entity")
    }));

    let frame = null;
    let visible = true;
    let width = 0;
    let height = 0;
    let tick = 0;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = rect.width;
      height = rect.height;
      canvas.width = width * dpr;
      canvas.height = height * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible && frame === null && !reduced) draw();
      if (!visible && frame !== null) {
        cancelAnimationFrame(frame);
        frame = null;
      }
    }, { threshold: 0.05 });

    resize();
    observer.observe(canvas);

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    function draw() {
      if (!visible) return;

      tick += 1;
      ctx.clearRect(0, 0, width, height);

      nodes.forEach(node => {
        node.x += node.vx;
        node.y += node.vy;
        if (node.x < 0.02 || node.x > 0.98) node.vx *= -1;
        if (node.y < 0.02 || node.y > 0.98) node.vy *= -1;
      });

      const connections = [];

      nodes.forEach((a, i) => {
        nodes.forEach((b, j) => {
          if (j <= i) return;

          const dx = (a.x - b.x) * width;
          const dy = (a.y - b.y) * height;
          const distance = Math.hypot(dx, dy);
          const maxDistance = architecture ? 145 : 145;

          if (distance < maxDistance) {
            const suspicious = a.type === "suspicious" && b.type === "suspicious";
            const normal = a.type === "normal" || b.type === "normal";

            connections.push({ a, b, distance, suspicious });

            ctx.beginPath();
            ctx.moveTo(a.x * width, a.y * height);
            ctx.lineTo(b.x * width, b.y * height);
            ctx.strokeStyle = suspicious
              ? `rgba(224,72,79,${0.55 * (1 - distance / maxDistance)})`
              : normal
                ? `rgba(48,157,112,${0.32 * (1 - distance / maxDistance)})`
                : `rgba(65,125,225,${0.24 * (1 - distance / maxDistance)})`;
            ctx.lineWidth = suspicious ? 1.8 : 1;
            ctx.stroke();
          }
        });
      });

      // Moving signal particles travelling across network connections.
      if (!reduced) {
        connections.forEach((link, index) => {
          if ((index + Math.floor(tick / 3)) % 5 !== 0) return;

          const progress = ((tick * 0.004 + index * 0.173) % 1);
          const x = (link.a.x + (link.b.x - link.a.x) * progress) * width;
          const y = (link.a.y + (link.b.y - link.a.y) * progress) * height;

          ctx.beginPath();
          ctx.arc(x, y, link.suspicious ? 2.8 : 2.2, 0, Math.PI * 2);
          ctx.fillStyle = link.suspicious ? "#e0484f" : "#45b995";
          ctx.shadowBlur = 10;
          ctx.shadowColor = ctx.fillStyle;
          ctx.fill();
          ctx.shadowBlur = 0;
        });
      }

      nodes.forEach((node, i) => {
        const x = node.x * width;
        const y = node.y * height;
        const pulse = reduced ? 0 : Math.sin(tick * 0.045 + i) * 1.2;
        const color = node.type === "suspicious"
          ? "#e0484f"
          : node.type === "normal" ? "#30a779" : "#4385ef";

        ctx.beginPath();
        ctx.arc(x, y, (node.type === "suspicious" ? 4 : 3) + pulse, 0, Math.PI * 2);
        ctx.fillStyle = color;
        ctx.fill();

        ctx.beginPath();
        ctx.arc(x, y, 7 + pulse, 0, Math.PI * 2);
        ctx.fillStyle = node.type === "suspicious"
          ? "rgba(224,72,79,.12)"
          : node.type === "normal"
            ? "rgba(48,167,121,.12)"
            : "rgba(67,133,239,.12)";
        ctx.fill();
      });

      frame = requestAnimationFrame(draw);
    }

    if (!reduced) draw();
    else {
      // Draw one still frame for users who prefer reduced motion.
      visible = true;
      tick = 0;
      drawStatic();
    }

    function drawStatic() {
      ctx.clearRect(0, 0, width, height);
      nodes.forEach(a => {
        nodes.forEach((b, j) => {
          if (nodes.indexOf(a) >= j) return;
          const dx = (a.x - b.x) * width;
          const dy = (a.y - b.y) * height;
          const distance = Math.hypot(dx, dy);
          if (distance < 145) {
            ctx.beginPath();
            ctx.moveTo(a.x * width, a.y * height);
            ctx.lineTo(b.x * width, b.y * height);
            ctx.strokeStyle = "rgba(65,125,225,.2)";
            ctx.stroke();
          }
        });
      });
      nodes.forEach(node => {
        ctx.beginPath();
        ctx.arc(node.x * width, node.y * height, 3, 0, Math.PI * 2);
        ctx.fillStyle = node.type === "suspicious" ? "#e0484f" : node.type === "normal" ? "#30a779" : "#4385ef";
        ctx.fill();
      });
    }

    const handleResize = () => resize();
    window.addEventListener("resize", handleResize);

    return () => {
      if (frame !== null) cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener("resize", handleResize);
    };
  }, [variant]);

  return <canvas ref={canvasRef} className="intro-network-canvas" aria-hidden="true" />;
}
function OpeningAnimation({ onComplete }) {
  const [skipped, setSkipped] = useState(false);

  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const timer = window.setTimeout(onComplete, reduced ? 100 : 3000);
    return () => window.clearTimeout(timer);
  }, [onComplete]);

  return (
    <div className={`intro-opening${skipped ? " intro-opening-hidden" : ""}`}>
      <NetworkCanvas variant="opening" />
      <div className="intro-opening-content">
        <div className="intro-logo-letters" aria-label="DT-UPI">
          {"DT-UPI".split("").map((letter, index) => (
            <span key={index} style={{ animationDelay: `${250 + index * 90}ms` }}>
              {letter}
            </span>
          ))}
        </div>
        <h1 className="intro-opening-title">{TITLE}</h1>
        <p className="intro-opening-tagline">Intelligence Behind Every UPI Transaction.</p>
      </div>
      <button className="intro-skip" onClick={() => { setSkipped(true); onComplete(); }}>
        Skip intro <ArrowRight size={14} />
      </button>
    </div>
  );
}

export default function Introduction({ onEnter }) {
  const [showOpening, setShowOpening] = useState(true);
  const [activeSection, setActiveSection] = useState("overview");

  useEffect(() => {
    const sections = ["overview", "intelligence"];
    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (entry.isIntersecting) setActiveSection(entry.target.id);
      });
    }, { rootMargin: "-35% 0px -55% 0px" });

    sections.forEach(id => {
      const element = document.getElementById(id);
      if (element) observer.observe(element);
    });

    return () => observer.disconnect();
  }, []);



  const enter = () => onEnter?.();

  return (
    <div className="dt-intro-page">
      {showOpening && <OpeningAnimation onComplete={() => setShowOpening(false)} />}

      <div className="intro-orb intro-orb-one" />
      <div className="intro-orb intro-orb-two" />

      <header className="intro-nav">
        <a className="intro-brand" href="#overview">
          <span className="intro-brand-icon">DT</span>
          <span>
            <strong>DT-UPI</strong>
            <small>Digital Twin Intelligence</small>
          </span>
        </a>

        <nav className="intro-nav-links" aria-label="Main navigation">
          {[
            ["overview", "Overview"],
            ["intelligence", "AI Intelligence"]
          ].map(([id, label]) => (
            <a key={id} className={activeSection === id ? "active" : ""} href={`#${id}`}>
              {label}
            </a>
          ))}
        </nav>

        <button className="intro-nav-cta" onClick={enter}>
          Enter Workspace <ArrowUpRight size={15} />
        </button>
      </header>

      <main>
        <section className="intro-hero intro-section" id="overview">
          <div className="intro-hero-copy">
            <div className="intro-eyebrow"><span /> INTELLIGENT FINANCIAL ECOSYSTEM</div>
            <h1>DT-UPI<span>.</span></h1>
            <h2>{TITLE}</h2>
            <p>
              An AI-powered financial transaction intelligence platform that creates a
              Digital Twin of UPI transaction behaviour, models relationships between
              entities, analyses transaction patterns, identifies suspicious payment
              activity, and supports fraud investigation through explainable AI and
              intelligent simulation.
            </p>

            <div className="intro-chips">
              <span>Real-Time Transaction Intelligence</span>
              <span>AI-Powered Fraud Detection</span>
              <span>Digital Twin Graph Modelling</span>
              <span>Intelligent UPI Risk Simulation</span>
            </div>

            <div className="intro-actions">
              <button className="intro-primary" onClick={enter}>
                Explore DT-UPI <ArrowRight size={17} />
              </button>
            </div>
          </div>

          <div className="intro-hero-visual">
            <NetworkCanvas />
            <div className="intro-visual-center">
              <div className="intro-visual-ring" />
              <div className="intro-visual-core">
                <BrainCircuit size={48} />
                <strong>DT-UPI</strong>
                <small>Digital Twin Engine</small>
              </div>
            </div>
            <div className="intro-float-card intro-float-one">
              <span className="intro-float-icon blue"><BrainCircuit size={17}/></span>
              <div><strong>AI Risk Engine</strong><small>Evaluates transaction behaviour and risk signals.</small></div>
            </div>
            <div className="intro-float-card intro-float-two">
              <span className="intro-float-icon green"><Network size={17}/></span>
              <div><strong>Transaction Graph</strong><small>Represents entities and payment relationships.</small></div>
            </div>
            <div className="intro-float-card intro-float-three">
              <span className="intro-float-icon red"><ShieldCheck size={17}/></span>
              <div><strong>Fraud Intelligence</strong><small>Highlights suspicious connections and coordinated activity.</small></div>
            </div>
          </div>
        </section>

        <section className="intro-section" id="intelligence">
          <div className="intro-section-heading">
            <span className="intro-eyebrow">EXPLAINABLE ARTIFICIAL INTELLIGENCE</span>
            <h2>Intelligence Behind Every UPI Transaction.</h2>
            <p>Multiple intelligence layers work together to support transaction understanding and fraud analysis.</p>
          </div>
          <div className="intro-capability-grid">
            {capabilities.map(({ icon: Icon, title, description }, index) => (
              <article className="intro-glass intro-capability-card" key={title} style={{ animationDelay: `${index * 100}ms` }}>
                <span className="intro-capability-icon"><Icon size={23}/></span>
                <h3>{title}</h3>
                <p>{description}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="intro-final-cta">
          <div className="intro-final-glow" />
          <span className="intro-eyebrow">EXPLORE THE ECOSYSTEM</span>
          <h2>Ready to Explore the Future of UPI Intelligence?</h2>
          <p>Enter the DT-UPI ecosystem and explore intelligent transaction monitoring, Digital Twin simulation, explainable AI, and advanced fraud intelligence.</p>
          <button className="intro-primary intro-final-button" onClick={enter}>
            Enter DT-UPI Workspace <ArrowRight size={18}/>
          </button>
        </section>
      </main>

      <footer className="intro-footer">
        <div className="intro-footer-inner">
          <div className="intro-footer-copy">
            <span className="intro-footer-icon"><Bot size={25} strokeWidth={1.8} /></span>
            <div>
              <b>DT-UPI AI Assistant</b>
              <span>Your intelligent support companion for DT-UPI.</span>
            </div>
          </div>

          <a className="intro-footer-contact" href="mailto:dtupi.support@gmail.com">
            <span>CONTACT SUPPORT</span>
            <strong>dtupi.support@gmail.com</strong>
            <span className="intro-footer-arrow">↗</span>
          </a>
        </div>

        <div className="intro-footer-bottom">
          <span>© 2026 DT-UPI. All rights reserved.</span>
          <span>Intelligence Behind Every UPI Transaction.</span>
        </div>
      </footer>
    </div>
  );
}
