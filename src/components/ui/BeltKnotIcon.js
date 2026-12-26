export default function BeltKnotIcon({ size = 20, strokeWidth = 2, className }) {
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d="M6 12c0-3.3 2.7-6 6-6 1.2 0 2.3.3 3.3.9" />
      <path d="M18 12c0 3.3-2.7 6-6 6-1.2 0-2.3-.3-3.3-.9" />
      <path d="M8 10.5c1.5-.8 3.2-.8 4.8 0 1.6.8 3.3.8 4.8 0" />
      <path d="M9 13.5c1 .6 2.1.9 3.2.9 1.1 0 2.2-.3 3.2-.9" />
    </svg>
  )
}
