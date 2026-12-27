import { motion } from "framer-motion";
import {
  UserRound, Mail, ShieldCheck, CheckCircle2,
  LockKeyhole, Activity, Fingerprint, CreditCard
} from "lucide-react";
import "./MyProfile.css";

const ease = [0.22, 1, 0.36, 1];

const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { staggerChildren: 0.08 }
  }
};

const itemVariants = {
  hidden: { opacity: 0, y: 16 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.45, ease }
  }
};

function InfoRow({ icon: Icon, label, value, status }) {
  return (
    <div className="mp-info-row">
      <div className="mp-info-label">
        <span className="mp-row-icon"><Icon size={17} /></span>
        <span>{label}</span>
      </div>
      <strong className={status ? "mp-value-status" : ""}>{value}</strong>
    </div>
  );
}

function SecurityItem({ icon: Icon, title, description, tone = "blue" }) {
  return (
    <div className="mp-security-item">
      <span className={`mp-security-icon ${tone}`}>
        <Icon size={18} />
      </span>
      <div>
        <strong>{title}</strong>
        <p>{description}</p>
      </div>
    </div>
  );
}

export default function MyProfile({ user }) {
  const name = user?.full_name || "DT-UPI User";
  const email = user?.email || "Email unavailable";
  const role = String(user?.role || "simulation_user")
    .replaceAll("_", " ")
    .replace(/\b\w/g, c => c.toUpperCase());

  const active = String(user?.status || "ACTIVE").toUpperCase() !== "DISABLED";
  const initials = name.trim().split(/\s+/).slice(0, 2)
    .map(part => part[0]?.toUpperCase()).join("") || "U";

  const accountId = user?.id ?? user?.user_id ?? null;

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
          <p>View your registered details and account security information.</p>
        </div>

        <span className={`mp-status ${active ? "active" : "disabled"}`}>
          <span />
          {active ? "Account active" : "Account disabled"}
        </span>
      </motion.header>

      <motion.section className="mp-identity-card" variants={itemVariants}>
        <div className="mp-identity-main">
          <div className="mp-avatar">{initials}</div>
          <div className="mp-identity-copy">
            <span className="mp-overline">ACCOUNT HOLDER</span>
            <h2>{name}</h2>
            <p><Mail size={15} /> {email}</p>
            <div className="mp-identity-tags">
              <span className="mp-role-tag">{role}</span>
              <span className="mp-signed-tag">
                <CheckCircle2 size={14} /> Signed in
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
        <motion.section className="mp-card mp-details-card" variants={itemVariants}>
          <div className="mp-card-heading">
            <span className="mp-card-icon blue"><UserRound size={19} /></span>
            <div>
              <h3>Personal information</h3>
              <p>Your registered account details.</p>
            </div>
          </div>

          <div className="mp-info-list">
            <InfoRow icon={UserRound} label="Full name" value={name} />
            <InfoRow icon={Mail} label="Email address" value={email} />
            <InfoRow icon={ShieldCheck} label="Account type" value={role} />
            <InfoRow
              icon={Activity}
              label="Account status"
              value={active ? "Active" : "Disabled"}
              status
            />
            {accountId !== null && (
              <InfoRow
                icon={CreditCard}
                label="Account reference"
                value={`DTU-${accountId}`}
              />
            )}
          </div>

          <div className="mp-readonly-note">
            <LockKeyhole size={17} />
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
          <motion.section className="mp-card mp-security-card" variants={itemVariants}>
            <div className="mp-card-heading">
              <span className="mp-card-icon green"><ShieldCheck size={19} /></span>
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
                description="Your transaction history is associated with your account."
                tone="blue"
              />
              <SecurityItem
                icon={ShieldCheck}
                title="Simulation environment"
                description="DT-UPI does not initiate real UPI payments."
                tone="purple"
              />
            </div>
          </motion.section>

          <motion.section className="mp-environment-card" variants={itemVariants}>
            <div className="mp-environment-top">
              <span className="mp-card-icon purple"><Fingerprint size={19} /></span>
              <span>DT-UPI ENVIRONMENT</span>
            </div>
            <h3>Your account is part of a research simulation.</h3>
            <p>
              Transactions in this workspace are simulated for payment
              intelligence and fraud-detection research.
            </p>
            <div className="mp-environment-footer">
              <span className="mp-environment-dot" />
              Research workspace
            </div>
          </motion.section>
        </div>
      </div>

      <motion.footer className="mp-footer" variants={itemVariants}>
        <span><ShieldCheck size={16} /> DT-UPI Account Centre</span>
        <span>Personal account information</span>
      </motion.footer>
    </motion.main>
  );
}
