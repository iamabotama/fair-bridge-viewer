/**
 * Fetch all Solana token transfers for a wallet by querying token accounts from both
 * Token Program and Token-2022 Program, then analyzing balance changes.
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Helius RPC endpoint
const HELIUS_API_KEY = "13ab2a0a-34af-4fab-9e44-f66a6c5566f6";
const RPC_URL = `https://mainnet.helius-rpc.com/?api-key=${HELIUS_API_KEY}`;

// Token Program IDs
const TOKEN_PROGRAM = "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA";
const TOKEN_2022_PROGRAM = "TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb";

interface Transfer {
  signature: string;
  timestamp: number;
  type: string;
  direction: string;
  amount: number;
  token: string;
  mint: string;
  from: string;
  to: string;
}

async function rpcCall(method: string, params: any[]): Promise<any> {
  const response = await fetch(RPC_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: 1,
      method,
      params
    })
  });
  
  const result = await response.json();
  if (result.error) {
    throw new Error(`RPC error: ${JSON.stringify(result.error)}`);
  }
  return result.result;
}

async function getTokenAccounts(walletAddress: string, programId: string) {
  return await rpcCall("getTokenAccountsByOwner", [
    walletAddress,
    { programId },
    { encoding: "jsonParsed" }
  ]);
}

async function getSignatures(address: string, limit = 1000) {
  return await rpcCall("getSignaturesForAddress", [
    address,
    { limit }
  ]);
}

async function getTransaction(signature: string) {
  return await rpcCall("getTransaction", [
    signature,
    {
      encoding: "jsonParsed",
      maxSupportedTransactionVersion: 0
    }
  ]);
}

function parseTransfers(walletAddress: string, transactions: any[]): Transfer[] {
  const transfers: Transfer[] = [];
  
  for (const txData of transactions) {
    if (!txData || !txData.meta) continue;
    
    const meta = txData.meta;
    const signature = txData.transaction.signatures[0];
    const blockTime = (txData.blockTime || 0) * 1000; // Convert to milliseconds
    
    // Get token balance changes
    const preBalances: Record<number, any> = {};
    for (const b of meta.preTokenBalances || []) {
      preBalances[b.accountIndex] = b;
    }
    
    const postBalances: Record<number, any> = {};
    for (const b of meta.postTokenBalances || []) {
      postBalances[b.accountIndex] = b;
    }
    
    // Group by mint
    const mints: Record<string, any[]> = {};
    for (const [idx, post] of Object.entries(postBalances)) {
      const mint = post.mint;
      if (!mints[mint]) {
        mints[mint] = [];
      }
      
      const pre = preBalances[Number(idx)] || {};
      const preAmount = parseFloat(pre.uiTokenAmount?.uiAmountString || "0") || 0;
      const postAmount = parseFloat(post.uiTokenAmount.uiAmountString || "0") || 0;
      const change = postAmount - preAmount;
      
      if (Math.abs(change) > 0.000001) { // Filter dust
        mints[mint].push({
          owner: post.owner,
          change,
          decimals: post.uiTokenAmount.decimals
        });
      }
    }
    
    // Find transfers involving our wallet
    for (const [mint, changes] of Object.entries(mints)) {
      let walletChange: any = null;
      let counterpartyChange: any = null;
      
      // Find wallet's change
      for (const c of changes) {
        if (c.owner === walletAddress) {
          walletChange = c;
          break;
        }
      }
      
      if (!walletChange) continue;
      
      // Find counterparty (opposite change)
      for (const c of changes) {
        if (c.owner !== walletAddress && Math.abs(c.change + walletChange.change) < 0.01) {
          counterpartyChange = c;
          break;
        }
      }
      
      if (walletChange.change !== 0) {
        const transfer: Transfer = {
          signature,
          timestamp: blockTime,
          type: "TOKEN",
          direction: walletChange.change > 0 ? "IN" : "OUT",
          amount: Math.abs(walletChange.change),
          token: mint.substring(0, 8) + "...",
          mint,
          from: counterpartyChange && walletChange.change > 0 ? counterpartyChange.owner : walletAddress,
          to: walletChange.change > 0 ? walletAddress : (counterpartyChange ? counterpartyChange.owner : "Unknown")
        };
        transfers.push(transfer);
      }
    }
  }
  
  return transfers;
}

export async function fetchTransfers(walletAddress: string): Promise<{ success: boolean; count: number; error?: string }> {
  try {
    console.log(`Fetching token accounts for ${walletAddress}...`);
    
    // Get token accounts from both programs
    const allAccounts: any[] = [];
    
    // Token Program
    const result1 = await getTokenAccounts(walletAddress, TOKEN_PROGRAM);
    const accounts1 = result1.value || [];
    console.log(`Found ${accounts1.length} accounts in Token Program`);
    allAccounts.push(...accounts1);
    
    // Token-2022 Program
    const result2 = await getTokenAccounts(walletAddress, TOKEN_2022_PROGRAM);
    const accounts2 = result2.value || [];
    console.log(`Found ${accounts2.length} accounts in Token-2022 Program`);
    allAccounts.push(...accounts2);
    
    console.log(`Total token accounts: ${allAccounts.length}`);
    
    // Get signatures for each token account
    const allSignatures = new Set<string>();
    for (const account of allAccounts) {
      const tokenAccountAddress = account.pubkey;
      const mint = account.account.data.parsed.info.mint;
      console.log(`Fetching signatures for token account ${tokenAccountAddress.substring(0, 8)}... (mint: ${mint.substring(0, 8)}...)`);
      
      const sigs = await getSignatures(tokenAccountAddress, 1000);
      console.log(`  Found ${sigs.length} signatures`);
      for (const s of sigs) {
        allSignatures.add(s.signature);
      }
    }
    
    console.log(`\nTotal unique signatures: ${allSignatures.size}`);
    
    // Fetch transactions
    console.log("Fetching transaction details...");
    const transactions: any[] = [];
    const signaturesArray = Array.from(allSignatures);
    let i = 0;
    for (const sig of signaturesArray) {
      i++;
      if (i % 10 === 0) {
        console.log(`  Progress: ${i}/${allSignatures.size}`);
      }
      try {
        const tx = await getTransaction(sig);
        if (tx) {
          transactions.push(tx);
        }
      } catch (error) {
        console.error(`  Error fetching ${sig}:`, error);
        continue;
      }
    }
    
    console.log(`Successfully fetched ${transactions.length} transactions`);
    
    // Parse transfers
    console.log("Parsing transfers...");
    const transfers = parseTransfers(walletAddress, transactions);
    
    // Sort by timestamp (newest first)
    transfers.sort((a, b) => b.timestamp - a.timestamp);
    
    console.log(`Found ${transfers.length} transfers`);
    
    // Save to cache file
    const cachePath = path.join(__dirname, '..', 'client', 'public', 'transfers_cache.json');
    const cacheData = {
      walletAddress,
      fetchTime: Date.now(),
      transfers
    };
    
    fs.writeFileSync(cachePath, JSON.stringify(cacheData, null, 2));
    console.log(`Saved to ${cachePath}`);
    
    return { success: true, count: transfers.length };
  } catch (error: any) {
    console.error("Error fetching transfers:", error);
    return { success: false, count: 0, error: error.message };
  }
}
