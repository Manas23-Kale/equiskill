import Image from "next/image";
// Imported, not linked by address, so a new logo file never shows an old cached copy.
import logo from "../../public/equiskill-logo.png";

// Follows the shape of the transparent logo, so its dark green letters stay readable on dark blue. Cannot be seen on white.
const GLOW = "[filter:drop-shadow(0_0_1px_#fff)_drop-shadow(0_0_1px_#fff)_drop-shadow(0_0_2px_#fff)]";

/** Decorative, because the name is always beside it. */
export function BrandLogo({ className }: { className?: string }) {
  return <Image src={logo} alt="" width={96} height={96} loading="eager" className={`shrink-0 object-contain ${GLOW} ${className}`} />;
}
