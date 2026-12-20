import Image from "next/image";

export function BrandMark({ className = "size-8" }: { className?: string }) {
  return (
    <Image
      src="/icons/icon-192.png"
      alt=""
      width={192}
      height={192}
      unoptimized
      className={className}
    />
  );
}
