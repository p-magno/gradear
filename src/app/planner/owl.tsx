import Image from "next/image";

/** The mark of Gradear; `mood` picks the expression for empty screens. */
export function Owl({
  mood,
  className = "size-8",
}: {
  mood?: "choosing" | "happy" | "mono" | "nothing" | "thinking";
  className?: string;
}) {
  return (
    <Image
      src={mood ? `/brand/owl-${mood}.svg` : "/brand/owl.svg"}
      alt=""
      width={64}
      height={64}
      unoptimized
      className={className}
    />
  );
}
