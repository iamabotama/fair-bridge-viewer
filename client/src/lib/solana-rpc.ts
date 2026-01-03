// Solana RPC utilities for fetching and parsing transfer data

import { Transfer } from '../types/transfer';

const HELIUS_API_KEY = '7cfacd51-a48d-4732-968d-4d34a47a2660';
const RPC_URL = `https://mainnet.helius-rpc.com/?api-key=${HELIUS_API_KEY}`;

interface TokenBalance {
  accountIndex: number;
  mint: string;
  owner: string;
  uiTokenAmount: {
    amount: string;
    decimals: number;
    uiAmount: number;
    uiAmountString: string;
  };
}

interface ParsedTransaction {
  slot: number;
  blockTime: number | null;
  meta: {
    err: any;
    fee: number;
    preBalances: number[];
    postBalances: number[];
    preTokenBalances: TokenBalance[];
    postTokenBalances: TokenBalance[];
    innerInstructions?: any[];
    logMessages?: string[];
  };
  transaction: {
    message: {
      accountKeys: Array<{ pubkey: string; signer: boolean; writable: boolean }>;
      instructions: any[];
    };
    signatures: string[];
  };
}

// Fetch all signatures for an address
export async function fetchAllSignatures(
  walletAddress: string,
  onProgress?: (count: number) => void
): Promise<string[]> {
  const signatures: string[] = [];
  let before: string | undefined;

  while (true) {
    const params: any[] = [walletAddress, { limit: 1000 }];
    if (before) {
      params[1].before = before;
    }

    const response = await fetch(RPC_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 1,
        method: 'getSignaturesForAddress',
        params,
      }),
    });

    const data = await response.json();
    const results = data.result || [];

    if (results.length === 0) break;

    signatures.push(...results.map((r: any) => r.signature));
    onProgress?.(signatures.length);

    if (results.length < 1000) break;
    before = results[results.length - 1].signature;
  }

  return signatures;
}

// Fetch a single transaction
export async function fetchTransaction(signature: string): Promise<ParsedTransaction | null> {
  const response = await fetch(RPC_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      jsonrpc: '2.0',
      id: 1,
      method: 'getTransaction',
      params: [signature, { encoding: 'jsonParsed', maxSupportedTransactionVersion: 0 }],
    }),
  });

  const data = await response.json();
  return data.result;
}

// Parse transfers from a transaction
export function parseTransfers(
  tx: ParsedTransaction,
  signature: string,
  walletAddress: string
): Transfer[] {
  if (!tx || !tx.meta || tx.meta.err) return [];

  const transfers: Transfer[] = [];
  const timestamp = tx.blockTime ? tx.blockTime * 1000 : Date.now();

  // Find wallet's account index
  const walletIndex = tx.transaction.message.accountKeys.findIndex(
    (key) => key.pubkey === walletAddress
  );

  if (walletIndex === -1) return transfers; // Wallet not in this transaction

  // 1. Parse token transfers from preTokenBalances and postTokenBalances
  const preTokenBalances = tx.meta.preTokenBalances || [];
  const postTokenBalances = tx.meta.postTokenBalances || [];

  // Create a map of account index to pre/post balances
  const preTokenMap = new Map<number, TokenBalance>();
  const postTokenMap = new Map<number, TokenBalance>();

  preTokenBalances.forEach((bal) => {
    preTokenMap.set(bal.accountIndex, bal);
  });

  postTokenBalances.forEach((bal) => {
    postTokenMap.set(bal.accountIndex, bal);
  });

  // Find all account indices with token balance changes
  const allIndices = new Set([
    ...preTokenBalances.map((b) => b.accountIndex),
    ...postTokenBalances.map((b) => b.accountIndex),
  ]);

   // Group balance changes by mint to detect transfers
  const mintChanges = new Map<string, Array<{ accountIndex: number; delta: number; owner: string }>>();
  
  type BalanceChange = { accountIndex: number; delta: number; owner: string };

  Array.from(allIndices).forEach((accountIndex) => {
    const preBal = preTokenMap.get(accountIndex);
    const postBal = postTokenMap.get(accountIndex);

    const preAmount = preBal?.uiTokenAmount.uiAmount || 0;
    const postAmount = postBal?.uiTokenAmount.uiAmount || 0;
    const delta = postAmount - preAmount;

    // Skip if no change
    if (Math.abs(delta) < 0.000001) return;

    const mint = postBal?.mint || preBal?.mint;
    const owner = postBal?.owner || preBal?.owner;
    if (!mint || !owner) return;

    if (!mintChanges.has(mint)) {
      mintChanges.set(mint, []);
    }
    mintChanges.get(mint)!.push({ accountIndex, delta, owner });
  });

  // Process each mint's balance changes
  // Since our wallet is in this transaction (walletIndex !== -1), we should check ALL token transfers
  mintChanges.forEach((changes, mint) => {
    // Skip if no meaningful changes
    if (changes.length === 0) return;

    // First, try to find a change where our wallet owns the token account
    let walletChange = changes.find((c) => c.owner === walletAddress);
    
    // If not found, but our wallet is in the transaction, check if there's a transfer
    // This handles escrow/bridge cases where token accounts are owned by programs
    if (!walletChange && changes.length > 0) {
      // Look for any significant balance change in this transaction
      // If there's a positive change, it's likely incoming to our wallet
      const positiveChange = changes.find((c) => c.delta > 0);
      const negativeChange = changes.find((c) => c.delta < 0);
      
      // If there's both positive and negative, it's a transfer
      if (positiveChange && negativeChange) {
        // Assume the positive change is to our wallet (common for escrow receiving)
        walletChange = { 
          accountIndex: positiveChange.accountIndex, 
          delta: positiveChange.delta, 
          owner: walletAddress // Override to our wallet
        };
      }
    }
    
    if (!walletChange) return;

    const delta = walletChange.delta;
    const amount = Math.abs(delta);
    
    // Skip only extremely small dust transfers (less than 0.0000001 tokens)
    if (amount < 0.0000001) return;

    const direction = delta > 0 ? 'IN' : 'OUT';

    // Find counterparty: look for opposite change in same mint
    let counterparty = 'Unknown';
    const oppositeChange = changes.find(
      (c) => c.owner !== walletAddress && Math.sign(c.delta) !== Math.sign(delta)
    );
    if (oppositeChange) {
      counterparty = oppositeChange.owner;
    }

    // Get token symbol from mint
    const tokenSymbol = getTokenSymbol(mint);

    transfers.push({
      signature,
      timestamp,
      type: 'TOKEN',
      from: direction === 'OUT' ? walletAddress : counterparty,
      to: direction === 'IN' ? walletAddress : counterparty,
      amount,
      token: tokenSymbol,
      mint: mint || undefined,
      direction,
    });
  });

  // 2. Parse SOL transfers from native balance changes
  const preBal = tx.meta.preBalances[walletIndex];
  const postBal = tx.meta.postBalances[walletIndex];
  const delta = postBal - preBal + tx.meta.fee; // Add fee back to see actual transfer

  // Only include SOL transfers above threshold (0.002 SOL = 2,000,000 lamports)
  // This filters out most rent refunds while keeping meaningful transfers
  if (Math.abs(delta) > 2000000) {
    const direction = delta > 0 ? 'IN' : 'OUT';
    const amount = Math.abs(delta) / 1e9;
    
    // Skip rent refund transfers (exactly 0.002005 SOL or 2,005,000 lamports)
    // These are common in Solana for account rent exemption refunds
    if (Math.abs(Math.abs(delta) - 2005000) < 100) {
      return transfers;
    }

    // Find counterparty
    let counterparty = 'Unknown';
    for (let i = 0; i < tx.meta.preBalances.length; i++) {
      if (i === walletIndex) {continue;}
      
      const otherDelta = tx.meta.postBalances[i] - tx.meta.preBalances[i];
      
      // If other account has opposite change, it's likely the counterparty
      if ((delta > 0 && otherDelta < 0) || (delta < 0 && otherDelta > 0)) {
        counterparty = tx.transaction.message.accountKeys[i]?.pubkey || 'Unknown';
        break;
      }
    }

    transfers.push({
      signature,
      timestamp,
      type: 'SOL',
      from: direction === 'OUT' ? walletAddress : counterparty,
      to: direction === 'IN' ? walletAddress : counterparty,
      amount,
      token: 'SOL',
      direction,
    });
  }

  return transfers;
}

// Get token symbol from mint address (simplified mapping)
function getTokenSymbol(mint: string): string {
  const knownTokens: Record<string, string> = {
    '71Jvq4Epe2FCJ7JFSF7jLXdNk1Wy4Bhqd9iL6bEFELvg': 'GOR',
    // Add more known mints as discovered
  };

  return knownTokens[mint] || mint.slice(0, 8) + '...';
}

// Fetch and parse all transfers for a wallet
export async function fetchAllTransfers(
  walletAddress: string,
  onProgress?: (sigCount: number, transferCount: number) => void
): Promise<Transfer[]> {
  // Step 1: Fetch all signatures
  const signatures = await fetchAllSignatures(walletAddress, (count) => {
    onProgress?.(count, 0);
  });

  // Step 2: Fetch and parse transactions in batches
  const transfers: Transfer[] = [];
  const batchSize = 10; // Process 10 at a time to respect rate limits

  for (let i = 0; i < signatures.length; i += batchSize) {
    const batch = signatures.slice(i, i + batchSize);
    
    const txPromises = batch.map((sig) => fetchTransaction(sig));
    const transactions = await Promise.all(txPromises);

    for (let j = 0; j < transactions.length; j++) {
      const tx = transactions[j];
      const sig = batch[j];
      
      if (tx) {
        const txTransfers = parseTransfers(tx, sig, walletAddress);
        transfers.push(...txTransfers);
      }
    }

    onProgress?.(signatures.length, transfers.length);

    // Small delay to respect rate limits
    await new Promise((resolve) => setTimeout(resolve, 100));
  }

  // Sort by timestamp (newest first)
  transfers.sort((a, b) => b.timestamp - a.timestamp);

  return transfers;
}
