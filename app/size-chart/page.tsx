import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'Trousers Size Chart | AS Collection',
  description: 'Check the AS Collection trousers waist, thigh, length, and bottom measurements for sizes M, L, and XL.',
  alternates: { canonical: '/size-chart' },
};

const rows = [
  { size: 'Medium (M)', waist: '26', thigh: '30', length: '36', bottom: '7' },
  { size: 'Large (L)', waist: '28', thigh: '35', length: '38', bottom: '7.5' },
  { size: 'Extra Large (XL)', waist: '30', thigh: '40', length: '40–41', bottom: '8' },
];

export default function TrousersSizeChartPage() {
  return <main className="page-wrap size-chart-page">
    <header className="collection-title">
      <span className="eyebrow">AS COLLECTION · TROUSERS</span>
      <h1>Trousers size chart</h1>
      <p>Use these measurements to choose your standard size. All measurements are in inches.</p>
    </header>
    <div className="size-chart-table-wrap">
      <table className="size-chart-table">
        <thead><tr><th>Size</th><th>Waist belt</th><th>Thigh</th><th>Length</th><th>Bottom</th></tr></thead>
        <tbody>{rows.map(row => <tr key={row.size}><th scope="row">{row.size}</th><td>{row.waist}&quot;</td><td>{row.thigh}&quot;</td><td>{row.length}&quot;</td><td>{row.bottom}&quot;</td></tr>)}</tbody>
      </table>
    </div>
    <p className="size-chart-note">Measurements for size S were not provided in this chart. Please contact us if you need help choosing a size.</p>
    <Link className="button dark" href="/collections/trousers">Explore trousers</Link>
  </main>;
}
