import { asset } from './api';
import { formatMarks } from './media-formats';

export function AspectFrame({ ratio }) {
  const width = Math.min(3, Math.max(1, parseFloat(ratio) || 1.78)) * 8;
  return <span className="aspect-frame" style={{ width }} aria-hidden="true" />;
}

export function FormatMark({ mark, label, suffix }) {
  if (mark === 'aspect') return <span className="format-mark"><AspectFrame ratio={label} />{label}</span>;
  if (mark === '4K') return <span className="format-wordmark resolution-mark">4K</span>;
  if (mark === 'HDR10' || mark === 'HDR10+') return <span className="format-wordmark hdr-mark">{mark}</span>;
  return formatMarks[mark] ? <span className="format-mark">
    <img src={asset('art/formats/' + formatMarks[mark])} alt={label} />
    {suffix && <span aria-hidden="true">{suffix}</span>}
  </span> : label;
}
