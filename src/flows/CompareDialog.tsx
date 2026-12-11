import { DialogSheet } from '../components/DialogSheet';
import type { DemoUser, Product } from '../domain/types';
import { formatINR } from '../utils/format';

interface CompareDialogProps {
  products: Product[];
  user: DemoUser;
  onClose: () => void;
}

export default function CompareDialog({ products, user, onClose }: CompareDialogProps) {
  return (
    <DialogSheet
      open
      onClose={onClose}
      title={`Compare Products (${products.length})`}
      maxWidth={760}
      footer={
        <button type="button" className="btn btn-accent" onClick={onClose}>
          Close
        </button>
      }
    >
      <div className="table-scroll">
        <table className="data-table">
          <thead>
            <tr>
              <th className="sticky-col">Feature</th>
              {products.map((p) => (
                <th key={p.id}>{p.name}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            <tr>
              <td className="sticky-col">Category</td>
              {products.map((p) => (
                <td key={p.id}>{p.category.replace('_', ' ')}</td>
              ))}
            </tr>
            <tr>
              <td className="sticky-col">Status for {user.name}</td>
              {products.map((p) => (
                <td key={p.id}>{user.holdings[p.id] ?? 'Available'}</td>
              ))}
            </tr>
            <tr>
              <td className="sticky-col">Rate / Return</td>
              {products.map((p) => (
                <td key={p.id}>{p.sortRate !== null ? `${p.sortRate.toFixed(2)}%` : '—'}</td>
              ))}
            </tr>
            <tr>
              <td className="sticky-col">Limit / Min</td>
              {products.map((p) => (
                <td key={p.id} className="tabular-nums">
                  {p.sortLimit !== null ? formatINR(p.sortLimit) : '—'}
                </td>
              ))}
            </tr>
            <tr>
              <td className="sticky-col">Interest type</td>
              {products.map((p) => (
                <td key={p.id}>{p.interestType ?? '—'}</td>
              ))}
            </tr>
            <tr>
              <td className="sticky-col">Key detail</td>
              {products.map((p) => (
                <td key={p.id}>
                  {p.details[0] ? `${p.details[0].label}: ${p.details[0].value}` : '—'}
                </td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>
    </DialogSheet>
  );
}
