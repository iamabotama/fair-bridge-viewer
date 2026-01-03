import { Connection, PublicKey, ParsedTransactionWithMeta, ConfirmedSignatureInfo } from '@solana/web3.js';

export interface Transfer {
  signature: string;
  timestamp: number;
  type: 'SOL' | 'TOKEN';
  from: string;
  to: string;
  amount: number;
  token: string; // Symbol or mint address
  mint?: string;
  direction: 'IN' | 'OUT';
  usdValue?: number;
}

const RPC_ENDPOINT = 'https://api.mainnet-beta.solana.com';

// Rate limiting helper
let lastRequestTime = 0;
const MIN_REQUEST_INTERVAL = 200; // ms between requests

async function rateLimitedRequest<T>(fn: () => Promise<T>): Promise<T> {
  const now = Date.now();
  const timeSinceLastRequest = now - lastRequestTime;
  
  if (timeSinceLastRequest < MIN_REQUEST_INTERVAL) {
    await new Promise(resolve => setTimeout(resolve, MIN_REQUEST_INTERVAL - timeSinceLastRequest));
  }
  
  lastRequestTime = Date.now();
  return fn();
}

// Retry helper with exponential backoff
async function retryWithBackoff<T>(
  fn: () => Promise<T>,
  maxRetries: number = 3,
  baseDelay: number = 1000
): Promise<T> {
  for (let i = 0; i < maxRetries; i++) {
    try {
      return await fn();
    } catch (error: any) {
      if (i === maxRetries - 1) throw error;
      
      // If it's a rate limit error (403 or 429), wait longer
      if (error.message?.includes('403') || error.message?.includes('429')) {
        const delay = baseDelay * Math.pow(2, i);
        console.log(`Rate limited, retrying in ${delay}ms...`);
        await new Promise(resolve => setTimeout(resolve, delay));
      } else {
        throw error; // Don't retry non-rate-limit errors
      }
    }
  }
  throw new Error('Max retries exceeded');
}

// Known token symbols
const KNOWN_TOKENS: Record<string, string> = {
  '7KjN8sTXf3aDG6FtfRgkhfRNdPRNfXSQVZSvSKvrgkh': 'GOR',
  'BuzKZJsKzxcZLNLBZKWBZCmcqBcqfLsLMPJTNGdLZqQN': 'GORBHOUSE',
  'GTYRKAD5xGECBLGHcvVZvCaRdGPfNfLYqWnwjPPfPtFj': 'GLB',
};

async function getTokenSymbol(mint: string): Promise<string> {
  return KNOWN_TOKENS[mint] || `${mint.slice(0, 8)}...`;
}

/**
 * Fetch all token accounts (ATAs) owned by a wallet
 */
async function fetchTokenAccounts(walletAddress: string): Promise<string[]> {
  const connection = new Connection(RPC_ENDPOINT);
  const walletPubkey = new PublicKey(walletAddress);
  
  const TOKEN_PROGRAM_ID = new PublicKey('TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA');
  
  const accounts = await retryWithBackoff(() =>
    rateLimitedRequest(() =>
      connection.getTokenAccountsByOwner(walletPubkey, {
        programId: TOKEN_PROGRAM_ID,
      })
    )
  );
  
  return accounts.value.map((account: any) => account.pubkey.toString());
}

/**
 * Fetch signatures for a given address (wallet or token account)
 */
async function fetchSignatures(
  address: string,
  limit: number = 1000
): Promise<ConfirmedSignatureInfo[]> {
  const connection = new Connection(RPC_ENDPOINT);
  const pubkey = new PublicKey(address);
  
  const signatures = await retryWithBackoff(() =>
    rateLimitedRequest(() =>
      connection.getSignaturesForAddress(pubkey, { limit })
    )
  );
  return signatures;
}

/**
 * Parse a transaction to extract transfer information
 */
async function parseTransaction(
  signature: string,
  walletAddress: string
): Promise<Transfer[]> {
  const connection = new Connection(RPC_ENDPOINT);
  const transfers: Transfer[] = [];
  
  try {
    const tx = await retryWithBackoff(() =>
      rateLimitedRequest(() =>
        connection.getParsedTransaction(signature, {
          maxSupportedTransactionVersion: 0,
        })
      )
    );
    
    if (!tx || !tx.meta) return transfers;
    
    const timestamp = tx.blockTime ? tx.blockTime * 1000 : Date.now();
    
    // Parse token transfers from parsed instructions
    const instructions = tx.transaction.message.instructions;
    
    for (const instruction of instructions) {
      if ('parsed' in instruction && instruction.program === 'spl-token') {
        const parsed = instruction.parsed;
        
        if (parsed.type === 'transfer' || parsed.type === 'transferChecked') {
          const info = parsed.info;
          const source = info.source;
          const destination = info.destination;
          const amount = parseFloat(info.amount || info.tokenAmount?.uiAmountString || '0');
          const mint = info.mint;
          
          // Get the owner of source and destination accounts
          const sourceOwner = info.authority;
          const destOwner = await getTokenAccountOwner(connection, destination);
          
          // Determine direction based on wallet involvement
          let direction: 'IN' | 'OUT' | null = null;
          let from = sourceOwner;
          let to = destOwner;
          
          if (destOwner === walletAddress) {
            direction = 'IN';
          } else if (sourceOwner === walletAddress) {
            direction = 'OUT';
          }
          
          if (direction && amount > 0.0000001) {
            const symbol = await getTokenSymbol(mint);
            
            transfers.push({
              signature,
              timestamp,
              type: 'TOKEN',
              from,
              to,
              amount,
              token: symbol,
              mint,
              direction,
            });
          }
        }
      }
    }
    
    // Parse SOL transfers from account balance changes
    const preBalances = tx.meta.preBalances;
    const postBalances = tx.meta.postBalances;
    const accountKeys = tx.transaction.message.accountKeys;
    
    const walletIndex = accountKeys.findIndex(
      (key: any) => key.pubkey.toString() === walletAddress
    );
    
    if (walletIndex !== -1) {
      const preBalance = preBalances[walletIndex];
      const postBalance = postBalances[walletIndex];
      const delta = (postBalance - preBalance) / 1e9; // Convert lamports to SOL
      
      // Filter out rent refunds (0.002005 SOL) and very small changes
      if (Math.abs(delta) > 0.003 && Math.abs(delta - 0.002005) > 0.0001) {
        const direction = delta > 0 ? 'IN' : 'OUT';
        
        // Find counterparty
        let counterparty = 'Unknown';
        for (let i = 0; i < accountKeys.length; i++) {
          if (i === walletIndex) continue;
          const otherDelta = (postBalances[i] - preBalances[i]) / 1e9;
          // Look for opposite change
          if (Math.abs(otherDelta + delta) < 0.001) {
            counterparty = accountKeys[i].pubkey.toString();
            break;
          }
        }
        
        transfers.push({
          signature,
          timestamp,
          type: 'SOL',
          from: direction === 'OUT' ? walletAddress : counterparty,
          to: direction === 'IN' ? walletAddress : counterparty,
          amount: Math.abs(delta),
          token: 'SOL',
          direction,
        });
      }
    }
  } catch (error) {
    console.error(`Error parsing transaction ${signature}:`, error);
  }
  
  return transfers;
}

/**
 * Get the owner of a token account
 */
async function getTokenAccountOwner(
  connection: Connection,
  tokenAccount: string
): Promise<string> {
  try {
    const accountInfo = await connection.getParsedAccountInfo(new PublicKey(tokenAccount));
    if (accountInfo.value && 'parsed' in accountInfo.value.data) {
      return accountInfo.value.data.parsed.info.owner;
    }
  } catch (error) {
    console.error(`Error getting token account owner for ${tokenAccount}:`, error);
  }
  return 'Unknown';
}

/**
 * Main function to fetch all transfers for a wallet
 */
export async function fetchAllTransfers(
  walletAddress: string,
  onProgress?: (current: number, total: number, message: string) => void
): Promise<Transfer[]> {
  const allTransfers: Transfer[] = [];
  const processedSignatures = new Set<string>();
  
  try {
    // Step 1: Fetch all token accounts owned by the wallet
    onProgress?.(0, 100, 'Fetching token accounts...');
    const tokenAccounts = await fetchTokenAccounts(walletAddress);
    console.log(`Found ${tokenAccounts.length} token accounts`);
    
    // Step 2: Fetch signatures for the wallet address itself (for SOL transfers and signing txs)
    onProgress?.(10, 100, 'Fetching wallet signatures...');
    const walletSignatures = await fetchSignatures(walletAddress);
    console.log(`Found ${walletSignatures.length} wallet signatures`);
    
    // Step 3: Fetch signatures for each token account
    let ataSignatureCount = 0;
    for (let i = 0; i < tokenAccounts.length; i++) {
      const ata = tokenAccounts[i];
      onProgress?.(
        10 + (i / tokenAccounts.length) * 30,
        100,
        `Fetching signatures for token account ${i + 1}/${tokenAccounts.length}...`
      );
      
      const ataSignatures = await fetchSignatures(ata, 1000);
      ataSignatureCount += ataSignatures.length;
      
      // Add to wallet signatures (avoiding duplicates)
      for (const sig of ataSignatures) {
        if (!processedSignatures.has(sig.signature)) {
          walletSignatures.push(sig);
          processedSignatures.add(sig.signature);
        }
      }
    }
    
    console.log(`Found ${ataSignatureCount} additional signatures from token accounts`);
    
    // Mark wallet signatures as processed
    for (const sig of walletSignatures) {
      if (!processedSignatures.has(sig.signature)) {
        processedSignatures.add(sig.signature);
      }
    }
    
    const totalSignatures = processedSignatures.size;
    console.log(`Total unique signatures to process: ${totalSignatures}`);
    
    // Step 4: Parse each transaction
    let processed = 0;
    for (const sigInfo of walletSignatures) {
      if (processed % 10 === 0) {
        onProgress?.(
          40 + (processed / totalSignatures) * 60,
          100,
          `Processing transaction ${processed + 1}/${totalSignatures}...`
        );
      }
      
      const transfers = await parseTransaction(sigInfo.signature, walletAddress);
      allTransfers.push(...transfers);
      processed++;
      
      // Rate limiting: small delay every 10 requests
      if (processed % 10 === 0) {
        await new Promise((resolve) => setTimeout(resolve, 100));
      }
    }
    
    onProgress?.(100, 100, `Found ${allTransfers.length} transfers`);
    
    // Sort by timestamp (newest first)
    allTransfers.sort((a, b) => b.timestamp - a.timestamp);
    
    return allTransfers;
  } catch (error) {
    console.error('Error fetching transfers:', error);
    throw error;
  }
}
