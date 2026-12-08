export function BrandMark({ size = 32 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 36 36"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <rect width="36" height="36" rx="10" fill="#020202" />
      <path
        d="M18 5L20.8 12.2L28 9.4L24.2 16.2L31 18L24.2 19.8L28 26.6L20.8 23.8L18 31L15.2 23.8L8 26.6L11.8 19.8L5 18L11.8 16.2L8 9.4L15.2 12.2L18 5Z"
        fill="#C268ED"
      />
      <circle cx="18" cy="18" r="3.2" fill="#020202" />
    </svg>
  );
}
