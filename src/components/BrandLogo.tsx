import Image from "next/image";

/** Decorative, because the name is always beside it. White in every theme, because the picture has a white background. */
export function BrandLogo({ className }: { className?: string }) {
  return <Image src="/equiskill-logo.png" alt="" width={96} height={96} loading="eager" className={`shrink-0 bg-white object-contain ${className}`} />;
}
