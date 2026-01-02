import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

import type { EnhancedTransaction, TransferDisplay } from "@/types/transfer";

// Truncate blockchain addresses/signatures to first 4 and last 4 characters
export function truncateHash(hash: string, startChars = 4, endChars = 4): string {
  if (!hash || hash.length <= startChars + endChars) return hash;
  return `${hash.slice(0, startChars)}...${hash.slice(-endChars)}`;
}

// Format lamports to SOL (1 SOL = 1,000,000,000 lamports)
export function lamportsToSol(lamports: number): string {
  return (lamports / 1_000_000_000).toFixed(4);
}

// Format timestamp to readable date
export function formatTimestamp(timestamp: number): string {
  const date = new Date(timestamp * 1000);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMs / 3600000);
  const diffDays = Math.floor(diffMs / 86400000);

  if (diffMins < 1) return "Just now";
  if (diffMins < 60) return `${diffMins}m ago`;
  if (diffHours < 24) return `${diffHours}h ago`;
  if (diffDays < 7) return `${diffDays}d ago`;
  
  return date.toLocaleDateString('en-US', { 
    month: 'short', 
    day: 'numeric',
    year: date.getFullYear() !== now.getFullYear() ? 'numeric' : undefined
  });
}

// Format full date and time
export function formatFullDate(timestamp: number): string {
  const date = new Date(timestamp * 1000);
  return date.toLocaleString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit'
  });
}

// Convert enhanced transactions to transfer display format
export function parseTransfersFromTransaction(
  tx: EnhancedTransaction,
  walletAddress: string
): TransferDisplay[] {
  const transfers: TransferDisplay[] = [];
  
  // Parse native SOL transfers
  if (tx.nativeTransfers && tx.nativeTransfers.length > 0) {
    tx.nativeTransfers.forEach(transfer => {
      const isIncoming = transfer.toUserAccount === walletAddress;
      const isOutgoing = transfer.fromUserAccount === walletAddress;
      
      if (isIncoming || isOutgoing) {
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
    });
  }
  
  // Parse token transfers
  if (tx.tokenTransfers && tx.tokenTransfers.length > 0) {
    tx.tokenTransfers.forEach(transfer => {
      const isIncoming = transfer.toUserAccount === walletAddress;
      const isOutgoing = transfer.fromUserAccount === walletAddress;
      
      if (isIncoming || isOutgoing) {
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
    });
  }
  
  return transfers;
}

// Fetch transfers from Helius API
export async function fetchTransfers(
  walletAddress: string,
  apiKey: string,
  beforeSignature?: string
): Promise<EnhancedTransaction[]> {
  const baseUrl = 'https://api-mainnet.helius-rpc.com';
  let url = `${baseUrl}/v0/addresses/${walletAddress}/transactions?api-key=${apiKey}`;
  
  if (beforeSignature) {
    url += `&before-signature=${beforeSignature}`;
  }
  
  const response = await fetch(url);
  
  if (!response.ok) {
    throw new Error(`Failed to fetch transfers: ${response.statusText}`);
  }
  
  const data = await response.json();
  return data;
}

// Copy text to clipboard
export async function copyToClipboard(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch (err) {
    console.error('Failed to copy:', err);
    return false;
  }
}
