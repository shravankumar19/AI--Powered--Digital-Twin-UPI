
import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  ShieldCheck,
  Mail,
  Lock,
  Eye,
  EyeOff,
  ArrowRight,
  ArrowLeft,
  Sparkles,
  User,
} from "lucide-react";
import "./Auth.css";

const API_BASE = "http://localhost:8000";

const initialForm = {
  name: "",
  email: "",
  password: "",
  confirmPassword: "",
};

const emailPattern =
  /^[A-Za-z0-9](?:[A-Za-z0-9._%+-]*[A-Za-z0-9])?@[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?(?:\.[A-Za-z]{2,})+$/;

const namePattern = /^[A-Za-z][A-Za-z.'-]{1,59}$/;

export default function Auth() {
  const [intro, setIntro] = useState(false);
  const [screen, setScreen] = useState("login");

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  const [message, setMessage] = useState("");
  const [messageType, setMessageType] = useState("success");

  const [errors, setErrors] = useState({});
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [loading, setLoading] = useState(false);

  const [form, setForm] = useState(initialForm);
  // DT_UPI_OTP_FRONTEND_STAGE6B
  // DT_UPI_OTP_FRONTEND_STAGE6A
  const [otp, setOtp] = useState("");
  const [pendingEmail, setPendingEmail] = useState("");
  const [resendCooldown, setResendCooldown] = useState(0);

  useEffect(() => {
    if (resendCooldown <= 0) return;

    const timer = setTimeout(() => {
      setResendCooldown((value) => Math.max(0, value - 1));
    }, 1000);

    return () => clearTimeout(timer);
  }, [resendCooldown]);


  useEffect(() => {
    const timer = setTimeout(() => setIntro(false), 2300);
    return () => clearTimeout(timer);
  }, []);

  // FORM INPUT HANDLING
  const update = (e) => {
    const { name, value } = e.target;

    setForm((previous) => ({
      ...previous,
      [name]: value,
    }));

    setErrors((previous) => ({
      ...previous,
      [name]: "",
      ...(name === "password" ? { confirmPassword: "" } : {}),
    }));

    setMessage("");
  };

  // SCREEN NAVIGATION
  const changeScreen = (next) => {
    setScreen(next);
    setMessage("");
    setErrors({});
    setTermsAccepted(false);
    setShowPassword(false);
    setShowConfirm(false);
  };

  // PASSWORD VALIDATION
  const getPasswordError = (password) => {
    if (password.length < 8)
      return "Password must contain at least 8 characters.";

    if (!/[A-Z]/.test(password))
      return "Include at least one uppercase letter (A-Z).";

    if (!/[a-z]/.test(password))
      return "Include at least one lowercase letter (a-z).";

    if (!/[0-9]/.test(password))
      return "Include at least one number (0-9).";

    if (!/[^A-Za-z0-9\s]/.test(password))
      return "Include at least one special character.";

    if (/\s/.test(password))
      return "Password must not contain spaces.";

    return "";
  };

  // COMPLETE FORM VALIDATION
  const validate = () => {
    const nextErrors = {};
    const email = form.email;

    if (!email) {
      nextErrors.email = "Email address is required.";
    } else if (
      email !== email.trim() ||
      /\\s/.test(email) ||
      !emailPattern.test(email)
    ) {
      nextErrors.email = "Enter a valid email address without spaces.";
    }

    if (screen === "login" && !form.password) {
      nextErrors.password = "Password is required.";
    }

    if (screen === "signup") {
      const name = form.name;

      if (!name) {
        nextErrors.name = "Full name is required.";
      } else if (name !== name.trim() || /\\s/.test(name)) {
        nextErrors.name = "Spaces are not allowed in the name.";
      } else if (name.length < 2 || !namePattern.test(name)) {
        nextErrors.name = "Enter a valid name using letters and basic punctuation.";
      }

      if (!form.password) {
        nextErrors.password = "Password is required.";
      } else {
        const passwordError = getPasswordError(form.password);
        if (passwordError) nextErrors.password = passwordError;
      }

      if (!form.confirmPassword) {
        nextErrors.confirmPassword = "Please confirm your password.";
      } else if (form.password !== form.confirmPassword) {
        nextErrors.confirmPassword = "Passwords do not match.";
      }

      if (!termsAccepted) {
        nextErrors.terms = "Please accept the terms to continue.";
      }
    }

    if (screen === "verify" && !/^\d{6}$/.test(otp)) {
      nextErrors.otp = "Enter the 6-digit verification code.";
    }

    if (screen === "reset") {
      if (!/^\d{6}$/.test(otp)) {
        nextErrors.otp = "Enter the 6-digit verification code.";
      }

      if (!form.password) {
        nextErrors.password = "New password is required.";
      } else {
        const passwordError = getPasswordError(form.password);
        if (passwordError) nextErrors.password = passwordError;
      }

      if (!form.confirmPassword) {
        nextErrors.confirmPassword = "Please confirm your password.";
      } else if (form.password !== form.confirmPassword) {
        nextErrors.confirmPassword = "Passwords do not match.";
      }
    }

    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  // BACKEND AUTHENTICATION AND OTP FLOWS
  const submit = async (e) => {
    e.preventDefault();
    setMessage("");

    if (loading || !validate()) return;

    setLoading(true);

    try {
      let endpoint = "";
      let payload = {};

      if (screen === "signup") {
        endpoint = `${API_BASE}/auth/register`;
        payload = {
          full_name: form.name,
          email: form.email.trim().toLowerCase(),
          password: form.password,
          confirm_password: form.confirmPassword,
        };
      } else if (screen === "login") {
        endpoint = `${API_BASE}/auth/login`;
        payload = {
          email: form.email.trim().toLowerCase(),
          password: form.password,
        };
      } else if (screen === "forgot") {
        endpoint = `${API_BASE}/auth/forgot-password`;
        payload = { email: form.email.trim().toLowerCase() };
      } else if (screen === "verify") {
        endpoint = `${API_BASE}/auth/verify-email`;
        payload = {
          email: pendingEmail || form.email.trim().toLowerCase(),
          otp,
        };
      } else if (screen === "reset") {
        endpoint = `${API_BASE}/auth/reset-password`;
        payload = {
          email: pendingEmail || form.email.trim().toLowerCase(),
          otp,
          new_password: form.password,
          confirm_password: form.confirmPassword,
        };
      }

      const response = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        credentials: "include",
        body: JSON.stringify(payload),
      });

      const data = await response.json();

      if (!response.ok) {
        let errorMessage =
          data.detail || data.message || "Request failed.";

        if (Array.isArray(errorMessage)) {
          errorMessage = errorMessage.map((item) => item.msg).join(" ");
        }

        throw new Error(errorMessage);
      }

      if (screen === "signup") {
        const email = data.email || form.email.trim().toLowerCase();
        setPendingEmail(email);
        setForm((previous) => ({ ...previous, email }));
        setOtp("");
        setErrors({});
        setResendCooldown(60);
        setMessageType("success");
        setMessage(data.message || "Verification code sent to your email.");
        setScreen("verify");
      } else if (screen === "verify") {
        setOtp("");
        setMessageType("success");
        setMessage(data.message || "Email verified. You can now sign in.");
        setScreen("login");
      } else if (screen === "forgot") {
        const email = form.email.trim().toLowerCase();
        setPendingEmail(email);
        setForm((previous) => ({ ...previous, email }));
        setOtp("");
        setErrors({});
        setResendCooldown(60);
        setMessageType("success");
        setMessage(data.message || "If your account is eligible, a code will be sent.");
        setScreen("reset");
      } else if (screen === "reset") {
        setOtp("");
        setForm((previous) => ({
          ...initialForm,
          email: pendingEmail || previous.email,
        }));
        setMessageType("success");
        setMessage(data.message || "Password reset successfully. Please sign in.");
        setScreen("login");
      } else {
        setMessageType("success");
        setMessage(`Welcome back, ${data.user.full_name}! Login successful.`);

        console.log("Authenticated user:", data.user);
        window.dispatchEvent(
          new CustomEvent("dtupi:login", {
            detail: data.user,
          })
        );
      }
    } catch (error) {
      console.error("Authentication error:", error);
      setMessageType("error");

      if (
        error instanceof TypeError &&
        error.message.toLowerCase().includes("fetch")
      ) {
        setMessage(
          "Cannot connect to the backend. Make sure the backend server is running."
        );
      } else {
        setMessage(error.message || "Something went wrong. Please try again.");
      }
    } finally {
      setLoading(false);
    }
  };

  // RESEND EMAIL VERIFICATION OR PASSWORD RESET CODE
  const resendOtp = async () => {
    if (loading || resendCooldown > 0) return;

    const email = pendingEmail || form.email.trim().toLowerCase();
    if (!email) {
      setMessageType("error");
      setMessage("Enter your email address first.");
      return;
    }

    setLoading(true);
    setMessage("");

    try {
      const response = await fetch(`${API_BASE}/auth/resend-otp`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        credentials: "include",
        body: JSON.stringify({
          email,
          purpose: screen === "reset" ? "password_reset" : "signup",
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        let detail = data.detail || "Could not resend the code.";
        if (Array.isArray(detail)) {
          detail = detail.map((item) => item.msg).join(" ");
        }
        throw new Error(detail);
      }

      setResendCooldown(60);
      setMessageType("success");
      setMessage(data.message || "A new verification code has been sent.");
    } catch (error) {
      setMessageType("error");
      setMessage(error.message || "Could not resend the code.");
    } finally {
      setLoading(false);
    }
  };

  // GOOGLE SIGN-IN PLACEHOLDER
  const handleGoogle = () => {
    setMessageType("error");
    setMessage(
      "Google sign-in is not configured yet. Please use email and password."
    );
  };

  return (
    <main className="auth-shell">
      {/* ANIMATED BACKGROUND */}
      <div className="auth-bg">
        <div className="auth-glow auth-glow-one" />
        <div className="auth-glow auth-glow-two" />
        <div className="auth-light-line" />
        <div className="auth-floating-dot dot-one" />
        <div className="auth-floating-dot dot-two" />
        <div className="auth-floating-dot dot-three" />
      </div>

      <AnimatePresence mode="wait">
        {intro ? (
          /* LOGO INTRO */
          <motion.section
            key="intro"
            className="auth-intro"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{
              opacity: 0,
              scale: 1.08,
              filter: "blur(12px)",
            }}
            transition={{ duration: 0.65 }}
          >
            <motion.div
              className="intro-logo"
              initial={{
                scale: 0.35,
                opacity: 0,
                rotate: -25,
              }}
              animate={{
                scale: 1,
                opacity: 1,
                rotate: 0,
              }}
              transition={{
                type: "spring",
                stiffness: 130,
                damping: 12,
              }}
            >
              <motion.div
                className="intro-logo-ring"
                initial={{ scale: 0.6, opacity: 0 }}
                animate={{
                  scale: 1.5,
                  opacity: [0, 0.7, 0],
                }}
                transition={{
                  duration: 2,
                  repeat: Infinity,
                }}
              />

              <svg
                viewBox="0 0 64 64"
                width="58"
                height="58"
                fill="none"
              >
                <path
                  d="M32 5L53 16V35C53 47 44 55 32 60C20 55 11 47 11 35V16L32 5Z"
                  stroke="white"
                  strokeWidth="2.8"
                  strokeLinejoin="round"
                />
                <circle cx="23" cy="28" r="4" fill="#A9C8FF" />
                <circle cx="41" cy="28" r="4" fill="white" />
                <circle cx="32" cy="43" r="4" fill="#A9C8FF" />
                <path
                  d="M26 30L30 39M38 30L34 39M27 28H37"
                  stroke="white"
                  strokeWidth="2.3"
                  strokeLinecap="round"
                />
              </svg>
            </motion.div>

            <motion.h1
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.7, duration: 0.7 }}
            >
              DT-UPI
            </motion.h1>

            <motion.p
              initial={{
                opacity: 0,
                letterSpacing: "7px",
              }}
              animate={{
                opacity: 1,
                letterSpacing: "3px",
              }}
              transition={{ delay: 1.1, duration: 0.8 }}
            >
              DIGITAL TWIN INTELLIGENCE
            </motion.p>

            <motion.div
              className="intro-loader"
              initial={{ scaleX: 0 }}
              animate={{ scaleX: 1 }}
              transition={{
                delay: 1.3,
                duration: 1.4,
              }}
            />

            <motion.span
              className="intro-tagline"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 1.6 }}
            >
              Understand. Simulate. Detect.
            </motion.span>
          </motion.section>
        ) : (
          /* LOGIN / SIGNUP / FORGOT */
          <motion.section
            key="auth"
            className="auth-content"
            initial={{ opacity: 0, y: 25 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.65 }}
          >
            <motion.header
              className="auth-header"
              initial={{ opacity: 0, y: -15 }}
              animate={{ opacity: 1, y: 0 }}
            >
              <div className="auth-mini-logo">
                <svg
                  viewBox="0 0 64 64"
                  width="34"
                  height="34"
                  fill="none"
                  aria-hidden="true"
                >
                  <path
                    d="M18 22L43 18L34 45L18 22Z"
                    stroke="#2563D8"
                    strokeWidth="3"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <path
                    d="M18 22L34 45M43 18L34 45"
                    stroke="#2563D8"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                  />
                  <circle cx="18" cy="22" r="6" fill="#2563D8" />
                  <circle cx="43" cy="18" r="6" fill="#5B8DEF" />
                  <circle cx="34" cy="45" r="6" fill="#8B5CF6" />
                  <circle cx="18" cy="22" r="2" fill="white" />
                  <circle cx="43" cy="18" r="2" fill="white" />
                  <circle cx="34" cy="45" r="2" fill="white" />
                </svg>
              </div>

              <h1>DT-UPI</h1>
              <p>Digital Twin Intelligence</p>
            </motion.header>

            <AnimatePresence mode="wait">
              <motion.div
                key={screen}
                className="auth-card"
                initial={{
                  opacity: 0,
                  y: 18,
                  scale: 0.97,
                }}
                animate={{
                  opacity: 1,
                  y: 0,
                  scale: 1,
                }}
                exit={{
                  opacity: 0,
                  y: -12,
                }}
                transition={{ duration: 0.3 }}
              >
                {screen !== "login" && (
                  <button
                    className="auth-back"
                    type="button"
                    onClick={() => changeScreen("login")}
                    disabled={loading}
                  >
                    <ArrowLeft size={16} />
                    Back to login
                  </button>
                )}

                <div className="auth-heading">
                  <span className="auth-welcome-icon">
                    <Sparkles size={19} />
                  </span>

                  <h2>
                    {screen === "login" && "Welcome"}
                    {screen === "signup" && "Create account"}
                    {screen === "forgot" && "Forgot password?"}
                    {screen === "verify" && "Verify your email"}
                    {screen === "reset" && "Reset your password"}
                  </h2>

                  <p>
                    {screen === "login" &&
                      "Sign in to your workspace."}

                    {screen === "signup" &&
                      "Create your account and explore DT-UPI."}

                    {screen === "forgot" &&
                      "Enter your email to receive a password-reset code."}

                    {screen === "verify" &&
                      "Enter the 6-digit code sent to your email address."}

                    {screen === "reset" &&
                      "Verify your code and choose a new password."}
                  </p>
                </div>

                {/* GOOGLE BUTTON */}
                {!["forgot", "verify", "reset"].includes(screen) && (
                  <>
                    <button
                      className="auth-google"
                      type="button"
                      onClick={handleGoogle}
                      disabled={loading}
                    >
                      <svg
                        width="22"
                        height="22"
                        viewBox="0 0 48 48"
                        aria-hidden="true"
                      >
                        <path
                          fill="#4285F4"
                          d="M43.6 24.5c0-1.4-.1-2.8-.4-4.1H24v7.8h11a9.4 9.4 0 0 1-4.1 6.2v5.1h6.7c3.9-3.6 6-8.9 6-15z"
                        />
                        <path
                          fill="#34A853"
                          d="M24 44c5.5 0 10.1-1.8 13.5-4.8l-6.7-5.1c-1.8 1.2-4.1 2-6.8 2-5.2 0-9.6-3.5-11.2-8.2H5.9v5.3A20 20 0 0 0 24 44z"
                        />
                        <path
                          fill="#FBBC05"
                          d="M12.8 27.9a12 12 0 0 1 0-7.8v-5.3H5.9a20 20 0 0 0 0 18.4l6.9-5.3z"
                        />
                        <path
                          fill="#EA4335"
                          d="M24 11.9c3 0 5.7 1 7.8 3.1l5.8-5.8C34.1 5.9 29.5 4 24 4A20 20 0 0 0 5.9 14.8l6.9 5.3c1.6-4.7 6-8.2 11.2-8.2z"
                        />
                      </svg>
                      Continue with Google
                    </button>

                    <div className="auth-divider">
                      <span />
                      OR
                      <span />
                    </div>
                  </>
                )}

                {/* FORM */}
                <form
                  className="auth-form"
                  onSubmit={submit}
                  noValidate
                >
                  {/* FULL NAME */}
                  {screen === "signup" && (
                    <label className="auth-field">
                      Full name

                      <div className="auth-input">
                        <User size={18} />

                        <input
                          name="name"
                          value={form.name}
                          onChange={update}
                          placeholder="Enter your full name"
                          autoComplete="name"
                          aria-invalid={!!errors.name}
                        />
                      </div>

                      {errors.name && (
                        <span className="auth-error">
                          {errors.name}
                        </span>
                      )}
                    </label>
                  )}

                  {/* EMAIL */}
                  <label className="auth-field">
                    Email address

                    <div className="auth-input">
                      <Mail size={18} />

                      <input
                        type="email"
                        name="email"
                        value={form.email}
                        onChange={update}
                        readOnly={screen === "verify" || screen === "reset"}
                        placeholder="Enter your email"
                        autoComplete="email"
                        aria-invalid={!!errors.email}
                      />
                    </div>

                    {errors.email && (
                      <span className="auth-error">
                        {errors.email}
                      </span>
                    )}
                  </label>

                  {/* EMAIL OTP */}
                  {(screen === "verify" || screen === "reset") && (
                    <label className="auth-field">
                      6-digit verification code

                      <div className="auth-input">
                        <Mail size={18} />
                        <input
                          type="text"
                          inputMode="numeric"
                          autoComplete="one-time-code"
                          name="otp"
                          value={otp}
                          onChange={(e) => {
                            setOtp(e.target.value.replace(/\D/g, "").slice(0, 6));
                            setErrors((previous) => ({ ...previous, otp: "" }));
                            setMessage("");
                          }}
                          placeholder="Enter 6-digit code"
                          maxLength={6}
                          aria-invalid={!!errors.otp}
                        />
                      </div>

                      {errors.otp && (
                        <span className="auth-error">{errors.otp}</span>
                      )}

                      <button
                        type="button"
                        className="auth-back"
                        onClick={resendOtp}
                        disabled={loading || resendCooldown > 0}
                      >
                        {resendCooldown > 0
                          ? `Resend code in ${resendCooldown}s`
                          : "Resend verification code"}
                      </button>
                    </label>
                  )}

                  {/* PASSWORD */}
                  {["login", "signup", "reset"].includes(screen) && (
                    <label className="auth-field">
                      Password

                      <div className="auth-input">
                        <Lock size={18} />

                        <input
                          type={showPassword ? "text" : "password"}
                          name="password"
                          value={form.password}
                          onChange={update}
                          placeholder="Enter your password"
                          autoComplete={
                            screen === "signup"
                              ? "new-password"
                              : "current-password"
                          }
                          aria-invalid={!!errors.password}
                        />

                        <button
                          type="button"
                          className="auth-eye"
                          aria-label={
                            showPassword
                              ? "Hide password"
                              : "Show password"
                          }
                          onClick={() =>
                            setShowPassword(!showPassword)
                          }
                        >
                          {showPassword ? (
                            <EyeOff size={18} />
                          ) : (
                            <Eye size={18} />
                          )}
                        </button>
                      </div>

                      {errors.password && (
                        <span className="auth-error">
                          {errors.password}
                        </span>
                      )}
                    </label>
                  )}

                  {/* CONFIRM PASSWORD */}
                  {(screen === "signup" || screen === "reset") && (
                    <label className="auth-field">
                      Confirm password

                      <div className="auth-input">
                        <Lock size={18} />

                        <input
                          type={showConfirm ? "text" : "password"}
                          name="confirmPassword"
                          value={form.confirmPassword}
                          onChange={update}
                          placeholder="Confirm your password"
                          autoComplete="new-password"
                          aria-invalid={!!errors.confirmPassword}
                        />

                        <button
                          type="button"
                          className="auth-eye"
                          aria-label={
                            showConfirm
                              ? "Hide confirm password"
                              : "Show confirm password"
                          }
                          onClick={() =>
                            setShowConfirm(!showConfirm)
                          }
                        >
                          {showConfirm ? (
                            <EyeOff size={18} />
                          ) : (
                            <Eye size={18} />
                          )}
                        </button>
                      </div>

                      {form.confirmPassword && (
                        <span
                          className={
                            form.password === form.confirmPassword
                              ? "auth-confirm-valid"
                              : "auth-error"
                          }
                        >
                          {form.password === form.confirmPassword
                            ? "Passwords match"
                            : "Passwords do not match"}
                        </span>
                      )}

                      {errors.confirmPassword &&
                        !form.confirmPassword && (
                          <span className="auth-error">
                            {errors.confirmPassword}
                          </span>
                        )}
                    </label>
                  )}

                  {/* TERMS */}
                  {screen === "signup" && (
                    <div className="auth-terms">
                      <label>
                        <input
                          type="checkbox"
                          checked={termsAccepted}
                          onChange={(e) => {
                            setTermsAccepted(e.target.checked);

                            setErrors((previous) => ({
                              ...previous,
                              terms: "",
                            }));
                          }}
                        />

                        I agree to the terms and privacy policy.
                      </label>

                      {errors.terms && (
                        <span className="auth-error">
                          {errors.terms}
                        </span>
                      )}
                    </div>
                  )}

                  {/* LOGIN OPTIONS */}
                  {screen === "login" && (
                    <div className="auth-options">
                      <label>
                        <input type="checkbox" />
                        Remember me
                      </label>

                      <button
                        type="button"
                        onClick={() => changeScreen("forgot")}
                      >
                        Forgot password?
                      </button>
                    </div>
                  )}

                  {/* STATUS MESSAGE */}
                  {message && (
                    <div
                      className="auth-message"
                      role="status"
                      aria-live="polite"
                      style={{
                        color:
                          messageType === "error"
                            ? "#dc3545"
                            : "#16834a",
                      }}
                    >
                      {message}
                    </div>
                  )}

                  {/* SUBMIT */}
                  <button
                    className="auth-submit"
                    type="submit"
                    disabled={loading}
                  >
                    {loading
                      ? "Please wait..."
                      : screen === "login"
                      ? "Sign in to DT-UPI"
                      : screen === "signup"
                      ? "Create account"
                      : screen === "verify"
                      ? "Verify email"
                      : screen === "reset"
                      ? "Reset password"
                      : "Send reset code"}

                    {!loading && <ArrowRight size={19} />}
                  </button>
                </form>

                {/* SCREEN SWITCH */}
                <div className="auth-switch">
                  {screen === "login" && (
                    <>
                      New to DT-UPI?

                      <button
                        type="button"
                        onClick={() => changeScreen("signup")}
                      >
                        Create Account
                      </button>
                    </>
                  )}

                  {screen === "signup" && (
                    <>
                      Already have an account?

                      <button
                        type="button"
                        onClick={() => changeScreen("login")}
                      >
                        Sign in
                      </button>
                    </>
                  )}

                  {(screen === "forgot" || screen === "verify" || screen === "reset") && (
                    <button
                      type="button"
                      onClick={() => {
                        setOtp("");
                        changeScreen("login");
                      }}
                    >
                      Return to login
                    </button>
                  )}
                </div>

                <div className="auth-secure">
                  <ShieldCheck size={15} />
                  Secure access to your workspace
                </div>
              </motion.div>
            </AnimatePresence>

            <footer className="auth-footer">
              © 2026 DT-UPI · Digital Twin Intelligence
            </footer>
          </motion.section>
        )}
      </AnimatePresence>
    </main>
  );
}
