const merchants = [
  "Amazon Store",
  "Food Market",
  "Grocery Shop",
  "Medical Store",
  "Online Merchant",
  "Electronics Shop",
];

export function generateTransaction() {
  const amount = Math.floor(Math.random() * 20000) + 100;

  const isUnusual = amount > 15000;

  return {
    id: `UPI-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    amount,
    merchant: merchants[Math.floor(Math.random() * merchants.length)],
    type: Math.random() > 0.5 ? "Payment" : "Transfer",
    status: isUnusual ? "Review" : "Normal",
    timestamp: new Date().toLocaleTimeString(),
  };
}

export function generateTransactions(count = 10) {
  return Array.from(
    { length: count },
    () => generateTransaction()
  );
}