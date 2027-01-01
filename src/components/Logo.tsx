export function Logo({ size = 40 }: { size?: number }) {
  return (
    <img
      src="/qingbox-logo.png"
      alt="QingBox"
      width={size}
      height={size}
      className="rounded-xl bg-white object-contain"
    />
  );
}
