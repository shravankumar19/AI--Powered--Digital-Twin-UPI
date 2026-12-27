import "./BrandMark.css";

export default function BrandMark({ size = 48 }) {
  return (
    <div className="dt-brand-mark" style={{ "--brand-size": `${size}px` }}>
      <svg viewBox="0 0 64 64" role="img" aria-label="DT-UPI logo">
        <defs>
          <linearGradient id="dtBrandGradient" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#83d7ff"/>
            <stop offset="55%" stopColor="#378cff"/>
            <stop offset="100%" stopColor="#1746d5"/>
          </linearGradient>
        </defs>
        <rect x="5" y="5" width="54" height="54" rx="18" fill="url(#dtBrandGradient)"/>
        <rect className="brand-card-outline" x="17" y="17" width="30" height="23" rx="6"
          fill="none" stroke="white" strokeWidth="2.7"/>
        <path d="M22 24h20M22 32h10" stroke="white" strokeWidth="2.5" strokeLinecap="round"/>
        <path d="M25 47l7 5 8-5" fill="none" stroke="#b8eaff" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round"/>
        <circle className="brand-signal" cx="47" cy="17" r="4" fill="#c5ffdc"/>
        <circle cx="47" cy="17" r="7" fill="none" stroke="#c5ffdc" strokeOpacity=".65"/>
      </svg>
      <span className="brand-orbit"/>
    </div>
  );
}
