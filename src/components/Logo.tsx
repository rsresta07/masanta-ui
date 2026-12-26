/** A marigold, from the outer petals to the heart. */
const PETALS = [
  "M752.0 577.0A27.5 27.5 0 0 1 803.5 590.8A27.5 27.5 0 0 1 841.2 628.5A27.5 27.5 0 0 1 855.0 680.0A27.5 27.5 0 0 1 841.2 731.5A27.5 27.5 0 0 1 803.5 769.2A27.5 27.5 0 0 1 752.0 783.0A27.5 27.5 0 0 1 700.5 769.2A27.5 27.5 0 0 1 662.8 731.5A27.5 27.5 0 0 1 649.0 680.0A27.5 27.5 0 0 1 662.8 628.5A27.5 27.5 0 0 1 700.5 590.8A27.5 27.5 0 0 1 752.0 577.0Z",
  "M775.2 608.7A23.9 23.9 0 0 1 812.7 635.9A23.9 23.9 0 0 1 827.0 680.0A23.9 23.9 0 0 1 812.7 724.1A23.9 23.9 0 0 1 775.2 751.3A23.9 23.9 0 0 1 728.8 751.3A23.9 23.9 0 0 1 691.3 724.1A23.9 23.9 0 0 1 677.0 680.0A23.9 23.9 0 0 1 691.3 635.9A23.9 23.9 0 0 1 728.8 608.7A23.9 23.9 0 0 1 775.2 608.7Z",
  "M752.0 634.0A18.1 18.1 0 0 1 784.5 647.5A18.1 18.1 0 0 1 798.0 680.0A18.1 18.1 0 0 1 784.5 712.5A18.1 18.1 0 0 1 752.0 726.0A18.1 18.1 0 0 1 719.5 712.5A18.1 18.1 0 0 1 706.0 680.0A18.1 18.1 0 0 1 719.5 647.5A18.1 18.1 0 0 1 752.0 634.0Z",
  "M752.0 660.0A10.3 10.3 0 0 1 769.3 670.0A10.3 10.3 0 0 1 769.3 690.0A10.3 10.3 0 0 1 752.0 700.0A10.3 10.3 0 0 1 734.7 690.0A10.3 10.3 0 0 1 734.7 670.0A10.3 10.3 0 0 1 752.0 660.0Z",
];

/** The Masanta mark on its own: an M that stops at a marigold, the last day of the month. Same shape as `public/icons/logo.svg`. */
export function Logo({ className }: { className?: string }) {
  return (
    <svg viewBox="204 256 677 553" className={className} aria-hidden="true">
      <path
        d="M272 700V324L512 580 752 324V470"
        fill="none"
        stroke="currentColor"
        strokeWidth={112}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {PETALS.map((d, i) => (
        <path key={d} d={d} className={i % 2 ? "fill-logo-petal-light" : "fill-logo-petal"} />
      ))}
    </svg>
  );
}
