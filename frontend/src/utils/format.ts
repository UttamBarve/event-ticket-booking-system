const currencyFormatter = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
});

const dateFormatter = new Intl.DateTimeFormat("en-IN", {
  dateStyle: "medium",
  timeStyle: "short",
});

export function formatCurrency(paise: number): string {
  return currencyFormatter.format(paise / 100);
}

export function formatDateTime(dateTime: string): string {
  return dateFormatter.format(new Date(dateTime));
}
