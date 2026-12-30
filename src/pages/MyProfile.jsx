import { motion } from "framer-motion";
import {
  UserRound,
  Mail,
  ShieldCheck,
  CheckCircle2,
  LockKeyhole,
  Activity,
  Fingerprint,
  CreditCard,
  Settings,
  LifeBuoy,
  ArrowRight,
  Info,
} from "lucide-react";
import "./MyProfile.css";

const ease = [0.22, 1, 0.36, 1];

const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { staggerChildren: 0.08 },
  },
};

const itemVariants = {
  hidden: { opacity: 0, y: 16 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.45, ease },
  },
};

function InfoField({ icon: Icon, label, value, description, wide = false }) {
  return (
    <div className={`mp-field ${wide ? "mp-field-wide" : ""}`}>
      <div className="mp-field-top">
        <span className="mp-field-icon">
          <Icon size={17} />
        </span>
        <span className="mp-field-label">{label}</span>
      </div>
      <strong className="mp-field-value">{value}</strong>
      <p className="mp-field-description">{description}</p>
    </div>
  );
}

function SecurityItem({ icon: Icon, title, description, tone = "blue" }) {
  return (
    <div className="mp-security-item">
      <span className={`mp-security-icon ${tone}`}>
        <Icon size={18} />
      </span>
      <div className="mp-security-copy">
        <strong>{title}</strong>
        <p>{description}</p>
      </div>
      <CheckCircle2 className="mp-security-check" size={18} />
    </div>
  );
}

function NextStep({ icon: Icon, title, description }) {
  return (
    <div className="mp-next-step">
      <span className="mp-next-icon">
        <Icon size={18} />
      </span>
      <div className="mp-next-copy">
        <strong>{title}</strong>
        <p>{description}</p>
      </div>
      <ArrowRight size={17} className="mp-next-arrow" />
    </div>
  );
}

export default function MyProfile({ user }) {
  const name = user?.full_name || "DT-UPI User";
  const email = user?.email || "Email unavailable";

  const role = String(user?.role || "simulation_user")
    .replaceAll("_", " ")
    .replace(/\b\w/g, (character) => character.toUpperCase());

  const active =
    String(user?.status || "ACTIVE").toUpperCase() !== "DISABLED";

  const initials =
    name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase())
      .join("") || "U";

  const accountId = user?.id ?? user?.user_id ?? null;
  const accountReference =
    accountId !== null ? `DTU-${accountId}` : "Unavailable";

  return (
    <motion.main
      className="mp-page"
      variants={containerVariants}
      initial="hidden"
      animate="visible"
    >
      <motion.header className="mp-heading" variants={itemVariants}>
        <div>
          <span className="mp-eyebrow">
            <span className="mp-eyebrow-dot" />
            PERSONAL ACCOUNT
          </span>
          <h1>My Profile</h1>
          <p>
            Your registered details and account security, in one place.
          </p>
        </div>

        <span className={`mp-status ${active ? "active" : "disabled"}`}>
          <span className="mp-status-dot" />
          {active ? "Account active" : "Account disabled"}
        </span>
      </motion.header>

      <motion.div className="mp-view-notice" variants={itemVariants}>
        <span className="mp-notice-icon">
          <Info size={18} />
        </span>
        <div>
          <strong>This page is for viewing only</strong>
          <p>
            Your details come from your signed-in account. Profile editing
            is not enabled yet.
          </p>
        </div>
      </motion.div>

      <motion.section className="mp-identity-card" variants={itemVariants}>
        <div className="mp-identity-main">
          <div className="mp-avatar">{initials}</div>

          <div className="mp-identity-copy">
            <span className="mp-overline">ACCOUNT HOLDER</span>
            <h2>{name}</h2>
            <p className="mp-identity-email">
              <Mail size={15} />
              {email}
            </p>

            <div className="mp-identity-tags">
              <span className="mp-role-tag">{role}</span>
              <span className="mp-signed-tag">
                <CheckCircle2 size={14} />
                Signed in
              </span>
            </div>
          </div>
        </div>

        <div className="mp-identity-side">
          <div className="mp-identity-symbol">
            <Fingerprint size={30} />
          </div>
          <span>DT-UPI ACCOUNT</span>
          <small>Research simulation</small>
        </div>
      </motion.section>

      <div className="mp-main-grid">
        <motion.section
          className="mp-card mp-details-card"
          variants={itemVariants}
        >
          <div className="mp-card-heading">
            <span className="mp-card-icon blue">
              <UserRound size={19} />
            </span>
            <div>
              <h3>Personal information</h3>
              <p>Your registered account details.</p>
            </div>
          </div>

          <div className="mp-info-grid">
            <InfoField
              icon={UserRound}
              label="Full name"
              value={name}
              description="The name shown across your workspace."
            />
            <InfoField
              icon={Mail}
              label="Email address"
              value={email}
              description="Used to identify your sign-in."
            />
            <InfoField
              icon={ShieldCheck}
              label="Account type"
              value={role}
              description="A sandbox account for research use."
            />
            <InfoField
              icon={Activity}
              label="Account status"
              value={active ? "Active" : "Disabled"}
              description="Your account can use the workspace."
            />
            <InfoField
              icon={CreditCard}
              label="Account reference"
              value={accountReference}
              description="Internal reference code. Quote it when you contact support."
              wide
            />
          </div>

          <div className="mp-readonly-note">
            <LockKeyhole size={18} />
            <div>
              <strong>Protected account details</strong>
              <p>
                These details are provided by your authenticated account.
                Profile editing is not enabled here.
              </p>
            </div>
          </div>
        </motion.section>

        <div className="mp-side-column">
          <motion.section
            className="mp-card mp-security-card"
            variants={itemVariants}
          >
            <div className="mp-card-heading">
              <span className="mp-card-icon green">
                <ShieldCheck size={19} />
              </span>
              <div>
                <h3>Security overview</h3>
                <p>Account access and data protection.</p>
              </div>
            </div>

            <div className="mp-security-list">
              <SecurityItem
                icon={CheckCircle2}
                title="Authenticated session"
                description="You are currently signed in."
                tone="green"
              />
              <SecurityItem
                icon={LockKeyhole}
                title="Personal data access"
                description="Your transaction history is linked to your account."
                tone="blue"
              />
              <SecurityItem
                icon={ShieldCheck}
                title="Simulation environment"
                description="DT-UPI does not start real UPI payments."
                tone="purple"
              />
            </div>
          </motion.section>

          <motion.section
            className="mp-environment-card"
            variants={itemVariants}
          >
            <div className="mp-environment-top">
              <span className="mp-card-icon environment">
                <Fingerprint size={19} />
              </span>
              <span>DT-UPI ENVIRONMENT</span>
            </div>

            <h3>Your account is part of a research simulation.</h3>
            <p>
              Transactions in this workspace are simulated for payment
              intelligence and fraud-detection research.
            </p>

            <div className="mp-environment-footer">
              <span />
              Research workspace
            </div>
          </motion.section>
        </div>
      </div>

      <motion.section
        className="mp-card mp-next-card"
        variants={itemVariants}
      >
        <div className="mp-card-heading">
          <span className="mp-card-icon purple">
            <ArrowRight size={19} />
          </span>
          <div>
            <h3>Where to go next</h3>
            <p>Explore other areas of your account workspace.</p>
          </div>
        </div>

        <div className="mp-next-grid">
          <NextStep
            icon={Settings}
            title="Account Settings"
            description="Preferences for your workspace."
          />
          <NextStep
            icon={ShieldCheck}
            title="Security & Privacy"
            description="How your data is protected."
          />
          <NextStep
            icon={LifeBuoy}
            title="Help & Support"
            description="Ask a question or report a problem."
          />
        </div>
      </motion.section>

      <motion.footer className="mp-footer" variants={itemVariants}>
        <span>
          <ShieldCheck size={16} />
          DT-UPI Account Centre
        </span>
        <span>Personal account information</span>
      </motion.footer>
    </motion.main>
  );
}
