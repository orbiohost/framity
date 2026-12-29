import { inr } from './api';

// Retired plans stay in the table, because users and invoices point at them. So a name alone can fit two
// plans (Plus for 399 and the old Plus for 499): every admin list gets its plan names from here.

const base = (p) => (p.isActive === false ? `${p.name} · off sale` : p.name);

/** The name of a plan (or of a code), told apart from every other plan in `plans`. */
export function planLabel(plans, planOrCode) {
  const plan = typeof planOrCode === 'string' ? plans.find((p) => p.code === planOrCode) : planOrCode;
  if (!plan) return planOrCode || '';
  const same = plans.some((p) => p.code !== plan.code && base(p).toLowerCase() === base(plan).toLowerCase());
  return same ? `${base(plan)} (${plan.code})` : base(plan);
}

const planHint = (p) =>
  p.priceMonthly > 0 || p.priceYearly > 0
    ? `${inr(p.priceMonthly)} a month · ${p.creditsPerMonth.toLocaleString('en-IN')} credits`
    : `Free · ${p.creditsPerMonth.toLocaleString('en-IN')} credits`;

/** Options for a Select: what is sold first, then the rest. from: the plans to offer, when not all of them. */
export function planOptions(plans, from = plans) {
  const option = (p) => ({ value: p.code, label: planLabel(plans, p), hint: planHint(p) });
  const sold = from.filter((p) => p.isActive !== false).map(option), rest = from.filter((p) => p.isActive === false).map(option);
  return rest.length ? [{ group: 'On sale', options: sold }, { group: 'Off sale (old or private)', options: rest }] : sold;
}
