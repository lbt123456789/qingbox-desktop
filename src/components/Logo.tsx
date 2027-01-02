export function Logo({ size = 28 }: { size?: number }) {
  return (
    <img
      src="/lumi-mark.png"
      alt="Lumi"
      width={size}
      height={size}
      className="object-contain"
    />
  );
}
