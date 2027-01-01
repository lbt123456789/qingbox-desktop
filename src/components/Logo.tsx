export function Logo({ size = 28 }: { size?: number }) {
  return (
    <img
      src="/qingbox-mark.png"
      alt="QingBox"
      width={size}
      height={size}
      className="rounded-md object-contain"
    />
  );
}
