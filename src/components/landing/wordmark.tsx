import Link from "next/link";
export function Wordmark() {
  return (
    <Link href="/" className="flex items-center gap-2.5 group">
      <span className="w-3 h-3 border border-chalk inline-flex items-center justify-center">
        <span className="w-1.5 h-1.5 bg-chalk"></span>
      </span>
      <span className="font-mono text-sm font-semibold tracking-[0.22em] uppercase text-chalk">
        WITNESS
      </span>
    </Link>
  );
}
