import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import type { EnhancedTransaction, TransferDisplay } from "@/types/transfer";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

// Helius API configuration
const HELIUS_API_KEY = "7cfacd51-a48d-4732-968d-4d34a47a2660";
const HELIUS_API_URL = `https://api-mainnet.helius-rpc.com`;

// Fetch transactions for a wallet address with pagination support
export async function fetchTransfers(
  address: string,
  beforeSignature?: string
): Promise<EnhancedTransaction[]> {
  const url = beforeSignature
    ? `${HELIUS_API_URL}/v0/addresses/${address}/transactions?api-key=${HELIUS_API_KEY}&before=${beforeSignature}`
    : `${HELIUS_API_URL}/v0/addresses/${address}/transactions?api-key=${HELIUS_API_KEY}`;

  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Failed to fetch transactions: ${response.statusText}`);
  }

  return response.json();
}

// Fetch ALL transactions by paginating through results
export async function fetchAllTransfers(
  address: string,
  onProgress?: (count: number) => void
): Promise<EnhancedTransaction[]> {
  const allTransactions: EnhancedTransaction[] = [];
  let beforeSignature: string | undefined = undefined;
  let hasMore = true;

  while (hasMore) {
    const batch = await fetchTransfers(address, beforeSignature);
    
    if (batch.length === 0) {
      hasMore = false;
      break;
    }

    allTransactions.push(...batch);
    onProgress?.(allTransactions.length);

    // Use the last signature for pagination
    beforeSignature = batch[batch.length - 1].signature;

    // If we got less than expected, we've reached the end
    if (batch.length < 100) {
      hasMore = false;
    }
  }

  return allTransactions;
}

// Format timestamp to human-readable string
export function formatTimestamp(timestamp: number): string {
  const date = new Date(timestamp * 1000);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMs / 3600000);
  const diffDays = Math.floor(diffMs / 86400000);

  if (diffMins < 60) {
    return `${diffMins}m ago`;
  } else if (diffHours < 24) {
    return `${diffHours}h ago`;
  } else if (diffDays < 7) {
    return `${diffDays}d ago`;
  } else {
    return date.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric'
    });
  }
}

// Format full timestamp for details
export function formatFullTimestamp(timestamp: number): string {
  return new Date(timestamp * 1000).toLocaleString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit'
  });
}

// Convert enhanced transactions to transfer display format
// This function checks ALL possible sources of transfer data:
// 1. Explicit nativeTransfers array
// 2. Explicit tokenTransfers array  
// 3. accountData nativeBalanceChange
// 4. accountData tokenBalanceChanges
export function parseTransfersFromTransaction(
  tx: EnhancedTransaction,
  walletAddress: string
): TransferDisplay[] {
  const transfers: TransferDisplay[] = [];
  const transferKeys = new Set<string>(); // To avoid duplicates
  
  // Helper function to create a consistent deduplication key
  const createTransferKey = (type: 'SOL' | 'TOKEN', from: string, to: string, amount: number, token?: string) => {
    // Sort from/to to ensure same transfer from different sources gets same key
    const [addr1, addr2] = [from, to].sort();
    const amountStr = amount.toFixed(9); // Use fixed precision for amount comparison
    return token 
      ? `${type}-${token}-${addr1}-${addr2}-${amountStr}`
      : `${type}-${addr1}-${addr2}-${amountStr}`;
  };
  
  // 1. Parse explicit native SOL transfers
  if (tx.nativeTransfers && tx.nativeTransfers.length > 0) {
    tx.nativeTransfers.forEach(transfer => {
      const isIncoming = transfer.toUserAccount === walletAddress;
      const isOutgoing = transfer.fromUserAccount === walletAddress;
      
      if (isIncoming || isOutgoing) {
        const key = createTransferKey('SOL', transfer.fromUserAccount, transfer.toUserAccount, transfer.amount);
        if (!transferKeys.has(key)) {
          transferKeys.add(key);
          transfers.push({
            signature: tx.signature,
            timestamp: tx.timestamp,
            type: isIncoming ? 'incoming' : 'outgoing',
            transferType: 'SOL',
            from: transfer.fromUserAccount,
            to: transfer.toUserAccount,
            amount: transfer.amount,
            source: tx.source,
            slot: tx.slot
          });
        }
      }
    });
  }
  
  // 2. Parse explicit token transfers
  if (tx.tokenTransfers && tx.tokenTransfers.length > 0) {
    tx.tokenTransfers.forEach(transfer => {
      const isIncoming = transfer.toUserAccount === walletAddress;
      const isOutgoing = transfer.fromUserAccount === walletAddress;
      
      if (isIncoming || isOutgoing) {
        const key = createTransferKey('TOKEN', transfer.fromUserAccount, transfer.toUserAccount, transfer.tokenAmount, transfer.mint);
        if (!transferKeys.has(key)) {
          transferKeys.add(key);
          transfers.push({
            signature: tx.signature,
            timestamp: tx.timestamp,
            type: isIncoming ? 'incoming' : 'outgoing',
            transferType: 'TOKEN',
            from: transfer.fromUserAccount,
            to: transfer.toUserAccount,
            amount: transfer.tokenAmount,
            token: transfer.mint,
            source: tx.source,
            slot: tx.slot
          });
        }
      }
    });
  }
  
  // 3 & 4. Also check accountData for balance changes (important for v0 transactions)
  if (tx.accountData && tx.accountData.length > 0) {
    const walletAccountData = tx.accountData.find(acc => acc.account === walletAddress);
    
    if (walletAccountData) {
      // 3. Check for native SOL balance changes
      if (walletAccountData.nativeBalanceChange !== 0) {
        const isIncoming = walletAccountData.nativeBalanceChange > 0;
        
        // Try to find the counterparty from accountData
        let counterparty = tx.feePayer;
        if (tx.accountData.length > 1) {
          // Find another account with opposite balance change
          const otherAccount = tx.accountData.find(acc => 
            acc.account !== walletAddress && 
            acc.nativeBalanceChange !== 0 &&
            Math.sign(acc.nativeBalanceChange) !== Math.sign(walletAccountData.nativeBalanceChange)
          );
          if (otherAccount) {
            counterparty = otherAccount.account;
          }
        }
        
        const from = isIncoming ? counterparty : walletAddress;
        const to = isIncoming ? walletAddress : counterparty;
        const amount = Math.abs(walletAccountData.nativeBalanceChange);
        const key = createTransferKey('SOL', from, to, amount);
        
        if (!transferKeys.has(key)) {
          transferKeys.add(key);
          transfers.push({
            signature: tx.signature,
            timestamp: tx.timestamp,
            type: isIncoming ? 'incoming' : 'outgoing',
            transferType: 'SOL',
            from,
            to,
            amount,
            source: tx.source,
            slot: tx.slot
          });
        }
      }
      
      // 4. Check for token balance changes
      if (walletAccountData.tokenBalanceChanges && walletAccountData.tokenBalanceChanges.length > 0) {
        walletAccountData.tokenBalanceChanges.forEach(tokenChange => {
          const rawAmount = parseFloat(tokenChange.rawTokenAmount.tokenAmount);
          const decimals = tokenChange.rawTokenAmount.decimals;
          const amount = rawAmount / Math.pow(10, decimals);
          const isIncoming = rawAmount > 0;
          
          const from = isIncoming ? tokenChange.userAccount : walletAddress;
          const to = isIncoming ? walletAddress : tokenChange.userAccount;
          const key = createTransferKey('TOKEN', from, to, Math.abs(amount), tokenChange.mint);
          
          if (!transferKeys.has(key)) {
            transferKeys.add(key);
            transfers.push({
              signature: tx.signature,
              timestamp: tx.timestamp,
              type: isIncoming ? 'incoming' : 'outgoing',
              transferType: 'TOKEN',
              from,
              to,
              amount: Math.abs(amount),
              token: tokenChange.mint,
              source: tx.source,
              slot: tx.slot
            });
          }
        });
      }
    }
  }
  
  return transfers;
}

// Format SOL amount (lamports to SOL)
export function formatSolAmount(lamports: number): string {
  const sol = lamports / 1e9;
  if (sol < 0.0001 && sol > 0) {
    return sol.toExponential(2);
  }
  return sol.toFixed(4);
}

// Format token amount with proper decimals
export function formatTokenAmount(amount: number): string {
  if (amount >= 1000000) {
    return (amount / 1000000).toFixed(2) + 'M';
  } else if (amount >= 1000) {
    return (amount / 1000).toFixed(2) + 'K';
  } else if (amount < 0.01 && amount > 0) {
    return amount.toExponential(2);
  }
  return amount.toLocaleString('en-US', { maximumFractionDigits: 4 });
}

// Shorten address for display
export function shortenAddress(address: string, chars = 4): string {
  return `${address.slice(0, chars)}...${address.slice(-chars)}`;
}

// Copy to clipboard
export async function copyToClipboard(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch (err) {
    console.error('Failed to copy:', err);
    return false;
  }
}

// Get Solscan URL for transaction
export function getSolscanUrl(signature: string): string {
  return `https://solscan.io/tx/${signature}`;
}

// Get Solscan URL for address
export function getSolscanAddressUrl(address: string): string {
  return `https://solscan.io/account/${address}`;
}
