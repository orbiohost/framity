'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Download, Eye, Loader2 } from 'lucide-react';
import { billingApi, invoicePdfUrl } from '@/features/billing/api';
import { fmtDate, inr } from '@/features/account/api';
import { btn } from '@/features/account/settings';
import { StatusBadge } from '@/features/account/ui';

export default function InvoicesPage() {
  const [invoices, setInvoices] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    billingApi
      .invoices()
      .then((r) => setInvoices(r.invoices))
      .catch((e) => setError(e.message));
  }, []);

  if (!invoices) {
    return (
      <div className="flex justify-center py-24">
        {error ? <p className="text-ios-red text-sm">{error}</p> : <Loader2 className="w-7 h-7 text-brand-soft animate-spin" />}
      </div>
    );
  }

  const paid = invoices.filter((i) => i.status === 'paid');
  const totalPaid = paid.reduce((s, i) => s + i.total, 0);
  const totalGst = paid.reduce((s, i) => s + (i.cgst || 0) + (i.sgst || 0) + (i.igst || 0), 0);

  return (
    <div>
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-5">
        <div>
          <h2 className="text-[17px] font-semibold text-white">GST invoices</h2>
          <p className="mt-1 text-[13.5px] text-white/55">
            {invoices.length ? `${invoices.length} invoice${invoices.length === 1 ? '' : 's'} · ${inr(totalPaid)} paid, of that ${inr(totalGst)} GST` : 'Add your GSTIN in the billing details to claim input tax credit.'}
          </p>
        </div>
        <Link href="/billing#billing-details" className={btn.secondary}>Edit billing details</Link>
      </div>

      {invoices.length === 0 ? (
        <div className="text-center py-14 px-6 rounded-xl border border-dashed border-white/[0.1]">
            <h3 className="text-[15px] font-medium text-white/90">No invoices yet</h3>
            <p className="text-sm text-white/50 mt-1">You&apos;ll get a GST invoice here as soon as you buy or renew a plan.</p>
            <Link href="/billing" className={`${btn.primary} mt-5`}>
              See plans
            </Link>
        </div>
      ) : (
        <div className="rounded-xl border border-white/[0.08] bg-[#131111] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-[12.5px] text-white/55 border-b border-white/[0.07]">
                  <th className="px-5 py-3 font-semibold">Invoice</th>
                  <th className="px-5 py-3 font-semibold">Date</th>
                  <th className="px-5 py-3 font-semibold">Description</th>
                  <th className="px-5 py-3 font-semibold text-right">Amount</th>
                  <th className="px-5 py-3 font-semibold">Status</th>
                  <th className="px-5 py-3" />
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {invoices.map((inv) => (
                  <tr key={inv.id} className="hover:bg-white/[0.03]">
                    <td className="px-5 py-3.5 font-mono text-xs text-white whitespace-nowrap">{inv.number}</td>
                    <td className="px-5 py-3.5 text-white/50 whitespace-nowrap">{fmtDate(inv.issuedAt)}</td>
                    <td className="px-5 py-3.5 text-white/70">
                      {inv.planName ? `${inv.planName} · ${inv.cycle || ''}` : 'Service'}
                      {inv.periodStart && (
                        <div className="text-[11px] text-white/40">
                          {fmtDate(inv.periodStart)} – {fmtDate(inv.periodEnd)}
                        </div>
                      )}
                    </td>
                    <td className="px-5 py-3.5 text-right tabular-nums text-white font-semibold whitespace-nowrap">{inr(inv.total)}</td>
                    <td className="px-5 py-3.5">
                      <StatusBadge status={inv.status} />
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="flex items-center justify-end gap-1">
                        <Link
                          href={`/billing/invoices/${inv.id}`}
                          title="View"
                          className="p-2 rounded-lg text-white/50 hover:text-white hover:bg-white/[0.07]"
                        >
                          <Eye className="w-4 h-4" />
                        </Link>
                        <a
                          href={invoicePdfUrl(inv.id)}
                          download
                          title="Download PDF"
                          className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-brand-soft hover:text-white hover:bg-brand/15"
                        >
                          <Download className="w-4 h-4" /> PDF
                        </a>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
