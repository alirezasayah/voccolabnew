import symbol from '../assets/brand/vocco-symbol.png';
/* VOCCO Lab wordmark: brand symbol + name. */
export function Brand({ size = 28 }: { size?: number }) {
  return <span className="brand" data-cc="brand"><img src={symbol} alt="" width={size} height={Math.round(size * 1.05)} /><span>VOCCO Lab</span></span>;
}
