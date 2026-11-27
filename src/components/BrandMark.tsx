export function BrandMark({ className = '' }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 ${className}`}>
      <svg
        width="26"
        height="26"
        viewBox="0 0 32 32"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect x="1.5" y="1.5" width="29" height="29" rx="6" fill="#13141D" stroke="rgba(255,255,255,0.16)" strokeWidth="1.5" />
        <path d="M8 9H17.5L15.2 13H11.8V15.4H16.2L14.5 18.8H11.8V23H8V9Z" fill="#F4F4F8" />
        <path d="M16.5 9L24 23H20.1L16.3 15.8L19.9 9H16.5Z" fill="#8B5CF6" />
        <path d="M24 9L16.5 23H20.1L24 15.6V9Z" fill="#F4F4F8" opacity="0.88" />
      </svg>
      <span className="font-display text-lg font-bold tracking-tight text-[#F4F4F8]">
        FANTASTIC <span className="text-[#8B5CF6]">X</span>
      </span>
    </span>
  );
}
