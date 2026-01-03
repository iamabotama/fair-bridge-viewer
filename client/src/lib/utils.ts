import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import type { EnhancedTransaction, TransferDisplay } from "@/types/transfer";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

// Copy to clipboard
export async function copyToClipboard(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch (err) {
    return false;
  }
}

// Format SOL amount
export function formatSolAmount(amount: number): string {
  return formatNumber(amount);
}

// Format token amount
export function formatTokenAmount(amount: number): string {
  return formatNumber(amount);
}

// Format timestamp (alias for formatRelativeTime)
export function formatTimestamp(timestamp: number): string {
  return formatRelativeTime(timestamp);
}

// Format large numbers with commas
export function formatNumber(num: number): string {
  if (num >= 1000000) {
    return (num / 1000000).toFixed(2) + 'M';
  } else if (num >= 1000) {
    return (num / 1000).toFixed(2) + 'K';
  }
  return num.toLocaleString('en-US', { maximumFractionDigits: 9 });
}

// Format timestamp to relative time
export function formatRelativeTime(timestamp: number): string {
  const now = Date.now() / 1000;
  const diff = now - timestamp;
  
  if (diff < 60) return 'Just now';
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  if (diff < 604800) return `${Math.floor(diff / 86400)}d ago`;
  
  const date = new Date(timestamp * 1000);
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

// Format full timestamp
export function formatFullTimestamp(timestamp: number): string {
  const date = new Date(timestamp * 1000);
  return date.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit'
  });
}

// Get Solscan URLs
export function getSolscanUrl(signature: string): string {
  return `https://solscan.io/tx/${signature}`;
}

export function getSolscanAddressUrl(address: string): string {
  return `https://solscan.io/account/${address}`;
}

// Shorten address for display
export function shortenAddress(address: string, chars = 4): string {
  if (!address) return '';
  return `${address.slice(0, chars)}...${address.slice(-chars)}`;
}

// Fetch transactions with pagination
export async function fetchTransactions(
  walletAddress: string,
  apiKey: string,
  beforeSignature?: string
): Promise<EnhancedTransaction[]> {
  const url = `https://api-mainnet.helius-rpc.com/v0/addresses/${walletAddress}/transactions?api-key=${apiKey}`;
  const params = new URLSearchParams();
  
  if (beforeSignature) {
    params.append('before', beforeSignature);
  }
  
  const response = await fetch(`${url}&${params.toString()}`);
  if (!response.ok) {
    throw new Error(`API request failed: ${response.statusText}`);
  }
  
  return response.json();
}

// Fetch ALL transactions with pagination
export async function fetchAllTransfers(
  walletAddress: string,
  apiKey: string,
  onProgress?: (count: number) => void
): Promise<TransferDisplay[]> {
  const allTransactions = await fetchAllTransactions(walletAddress, apiKey, onProgress);
  
  // Filter to only TRANSFER type transactions and parse them
  const allTransfers: TransferDisplay[] = [];
  
  for (const tx of allTransactions) {
    const transfers = parseTransfersFromTransaction(tx, walletAddress);
    allTransfers.push(...transfers);
  }
  
  return allTransfers;
}

export async function fetchAllTransactions(
  walletAddress: string,
  apiKey: string,
  onProgress?: (count: number) => void
): Promise<EnhancedTransaction[]> {
  const allTransactions: EnhancedTransaction[] = [];
  let beforeSignature: string | undefined = undefined;
  let hasMore = true;
  
  while (hasMore) {
    const batch = await fetchTransactions(walletAddress, apiKey, beforeSignature);
    
    if (batch.length === 0) {
      hasMore = false;
      break;
    }
    
    allTransactions.push(...batch);
    
    // Report progress
    if (onProgress) {
      onProgress(allTransactions.length);
    }
    
    // Get the last signature for pagination
    beforeSignature = batch[batch.length - 1].signature;
    
    // If we got less than a full page, we're done
    if (batch.length < 100) {
      hasMore = false;
    }
  }
  
  return allTransactions;
}

/**
 * NEW APPROACH: Filter transactions by type="TRANSFER" instead of parsing individual fields
 * This matches how Solscan determines what qualifies as a "transfer"
 */
export function parseTransfersFromTransaction(
  tx: EnhancedTransaction,
  walletAddress: string
): TransferDisplay[] {
  const transfers: TransferDisplay[] = [];
  
  // Only process transactions with type="TRANSFER"
  if (tx.type !== 'TRANSFER') {
    return transfers;
  }
  
  const transferKeys = new Set<string>();
  
  // Helper function to create a consistent deduplication key
  const createTransferKey = (type: 'SOL' | 'TOKEN', from: string, to: string, amount: number, token?: string) => {
    const [addr1, addr2] = [from, to].sort();
    const amountStr = amount.toFixed(9);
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
  
  // 3. If no explicit transfers found, check accountData as fallback
  if (transfers.length === 0 && tx.accountData && tx.accountData.length > 0) {
    const walletAccountData = tx.accountData.find(acc => acc.account === walletAddress);
    
    if (walletAccountData) {
      // Check for native SOL balance changes
      if (walletAccountData.nativeBalanceChange !== 0) {
        const isIncoming = walletAccountData.nativeBalanceChange > 0;
        
        // Try to find the counterparty from accountData
        let counterparty = tx.feePayer;
        if (tx.accountData.length > 1) {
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
      
      // Check for token balance changes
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
