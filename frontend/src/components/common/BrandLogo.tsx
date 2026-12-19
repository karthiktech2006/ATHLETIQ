import { Link } from "react-router-dom";

interface BrandLogoProps {
  to?: string;
  size?: "sm" | "md" | "lg";
  lightText?: boolean;
}

export function BrandLogo({
  to = "/",
  size = "md",
  lightText = false,
}: BrandLogoProps) {
  const boxSize =
    size === "lg" ? "h-11 w-11" : size === "sm" ? "h-9 w-9" : "h-10 w-10";
  const textSize =
    size === "lg" ? "text-xl" : size === "sm" ? "text-base" : "text-lg";

  const content = (
    <div className="flex items-center gap-3">
      <div
        className={`${boxSize} flex shrink-0 items-center justify-center overflow-hidden rounded-xl bg-navy-900 p-1 ring-1 ring-white/15`}
      >
        <img
          src="/logo.png"
          alt="ATHLETIQ logo"
          className="h-full w-full object-contain"
        />
      </div>
      <span
        className={`font-display ${textSize} font-extrabold tracking-tight ${
          lightText ? "text-white" : "text-navy dark:text-white"
        }`}
      >
        ATHLETIQ
      </span>
    </div>
  );

  if (!to) return content;
  return (
    <Link
      to={to}
      className="inline-flex items-center rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-electric"
    >
      {content}
    </Link>
  );
}
