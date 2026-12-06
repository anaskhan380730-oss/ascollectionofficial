import Link from 'next/link';
import type { Metadata } from 'next';

export const metadata: Metadata = {
    title: 'Palazzo & Flapper Size Chart | AS Collection',
    description: 'View AS Collection Palazzo and Flapper standard measurements for sizes M, L, and XL.',
    alternates: { canonical: '/size-chart/palazzo' },
};

const sizes = [
    { size: 'Medium (M)', waist: '26', thigh: '30', length: '36', bottom: '12' },
    { size: 'Large (L)', waist: '28', thigh: '35', length: '38', bottom: '13' },
    { size: 'Extra Large (XL)', waist: '30', thigh: '40', length: '40–41', bottom: '14' },
];

export default function PalazzoSizeChartPage() {
    return (
        <main className="page-wrap size-chart-page">
            <header className="collection-title">
                <span className="eyebrow">AS COLLECTION · PALAZZO &amp; FLAPPER</span>
                <h1>Palazzo &amp; Flapper size chart</h1>
                <p>Premium fancy and casual trousers</p>
            </header>

            <section aria-label="Palazzo and Flapper measurements" className="size-chart-card">
                <p>Experience comfort, elegance, and style with our supreme quality trousers, available in a variety of premium fabrics.</p>
                <div className="size-chart-table-wrap">
                    <table className="size-chart-table">
                        <thead>
                            <tr><th>Size</th><th>Waist belt (in)</th><th>Thigh (in)</th><th>Length (in)</th><th>Bottom (in)</th></tr>
                        </thead>
                        <tbody>
                            {sizes.map(row => (
                                <tr key={row.size}>
                                    <th scope="row">{row.size}</th>
                                    <td>{row.waist}</td>
                                    <td>{row.thigh}</td>
                                    <td>{row.length}</td>
                                    <td>{row.bottom}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
                <p className="size-chart-note">All measurements are in inches. If you are between sizes, contact us before ordering.</p>
                <Link className="button dark" href="/shop">Continue shopping</Link>
            </section>
        </main>
    );
}
