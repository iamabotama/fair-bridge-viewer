// Types for Helius API Enhanced Transactions response

export interface NativeTransfer {
  fromUserAccount: string;
  toUserAccount: string;
  amount: number; // in lamports
}

export interface TokenTransfer {
  fromUserAccount: string;
  toUserAccount: string;
  fromTokenAccount: string;
  toTokenAccount: string;
  tokenAmount: number;
  mint: string;
}

export interface TokenBalanceChange {
  userAccount: string;
  tokenAccount: string;
  rawTokenAmount: {
    tokenAmount: string;
    decimals: number;
  };
  mint: string;
}

export interface AccountData {
  account: string;
  nativeBalanceChange: number;
  tokenBalanceChanges: TokenBalanceChange[];
}

export interface EnhancedTransaction {
  description: string;
  type: string;
  source: string;
  fee: number;
  feePayer: string;
  signature: string;
  slot: number;
  timestamp: number;
  nativeTransfers: NativeTransfer[] | null;
  tokenTransfers: TokenTransfer[] | null;
  accountData: AccountData[];
  transactionError: any | null;
  instructions: any[];
  events: any;
}

export interface TransferDisplay {
  signature: string;
  timestamp: number;
  type: 'incoming' | 'outgoing';
  transferType: 'SOL' | 'TOKEN';
  from: string;
  to: string;
  amount: number;
  token?: string; // mint address for tokens
  value?: number; // USD value if available
  source: string;
  slot: number;
}

// Simplified transfer type for raw RPC parsing
export interface Transfer {
  signature: string;
  timestamp: number;
  type: 'SOL' | 'TOKEN';
  from: string;
  to: string;
  amount: number;
  token: string;
  mint?: string;
  direction: 'IN' | 'OUT';
  usdValue?: number;
}
