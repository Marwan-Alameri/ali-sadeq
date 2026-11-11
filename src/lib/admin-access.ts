export function adminAccess(full: boolean, limited: boolean) {
  return { orders: full || limited, dashboard: full || limited, products: full, finance: full, credit: full, users: full };
}

export function orderCode(text: string) {
  return text.match(/\bAS-\d{1,20}\b/i)?.[0]?.toUpperCase() ?? null;
}

export function mayReply(orderPhone: string, sender: string) {
  const digits = (p: string) => { const n = p.replace(/\D/g, ''); return n.length === 9 ? `967${n}` : n; };
  return digits(sender) === '967736520627' || digits(orderPhone) === digits(sender);
}