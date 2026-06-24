export interface CreditAccountRecord {
  id: string;
  userId: string;
  balance: number;
  totalEarned: number;
  totalSpent: number;
  metadata: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
}

export interface CreditTransactionRecord {
  id: string;
  accountId: string;
  userId: string;
  direction: string;
  amount: number;
  bizModule: string;
  referenceType: string | null;
  referenceId: string | null;
  reason: string;
  metadata: Record<string, unknown>;
  createdAt: string;
}
