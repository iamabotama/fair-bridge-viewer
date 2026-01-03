import { Connection, PublicKey } from '@solana/web3.js';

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

// Known token symbols
const KNOWN_TOKENS: Record<string, string> = {
  '7KjN8sTXf3aDG6FtfRgkhfRNdPRNfXSQVZSvSKvrgkh': 'GOR',
  'BuzKZJsKzxcZLNLBZKWBZCmcqBcqfLsLMPJTNGdLZqQN': 'GORBHOUSE',
  'GTYRKAD5xGECBLGHcvVZvCaRdGPfNfLYqWnwjPPfPtFj': 'GLB',
};

function getTokenSymbol(mint: string): string {
  return KNOWN_TOKENS[mint] || `${mint.slice(0, 8)}...`;
}

// Rate limiting
let lastRequestTime = 0;
const MIN_REQUEST_INTERVAL = 300; // ms between requests

async function rateLimitedRequest<T>(fn: () => Promise<T>): Promise<T> {
  const now = Date.now();
  const timeSinceLastRequest = now - lastRequestTime;
  
  if (timeSinceLastRequest < MIN_REQUEST_INTERVAL) {
    await new Promise(resolve => setTimeout(resolve, MIN_REQUEST_INTERVAL - timeSinceLastRequest));
  }
  
  lastRequestTime = Date.now();
  return fn();
}

/**
 * Main function to fetch all transfers for a wallet
 * Simplified approach: only fetch wallet signatures, use parsed transactions
 */
export async function fetchAllTransfers(
  walletAddress: string,
  onProgress?: (current: number, total: number, message: string) => void
): Promise<Transfer[]> {
  const connection = new Connection(RPC_ENDPOINT);
  const allTransfers: Transfer[] = [];
  
  try {
    // Step 1: Fetch signatures for the wallet
    onProgress?.(0, 100, 'Fetching transaction signatures...');
    
    const pubkey = new PublicKey(walletAddress);
    const signatures = await rateLimitedRequest(() =>
      connection.getSignaturesForAddress(pubkey, { limit: 1000 })
    );
    
    console.log(`Found ${signatures.length} signatures`);
    onProgress?.(10, 100, `Found ${signatures.length} signatures`);
    
    // Step 2: Process each transaction
    for (let i = 0; i < signatures.length; i++) {
      const sigInfo = signatures[i];
      
      if (i % 10 === 0) {
        onProgress?.(
          10 + (i / signatures.length) * 85,
          100,
          `Processing transaction ${i + 1}/${signatures.length}... Found ${allTransfers.length} transfers`
        );
      }
      
      try {
        const tx = await rateLimitedRequest(() =>
          connection.getParsedTransaction(sigInfo.signature, {
            maxSupportedTransactionVersion: 0,
          })
        );
        
        if (!tx || !tx.meta) continue;
        
        const timestamp = tx.blockTime ? tx.blockTime * 1000 : Date.now();
        const instructions = tx.transaction.message.instructions;
        
        // Parse token transfers from instructions
        for (const instruction of instructions) {
          if ('parsed' in instruction && instruction.program === 'spl-token') {
            const parsed = instruction.parsed;
            
            if (parsed.type === 'transfer' || parsed.type === 'transferChecked') {
              const info = parsed.info;
              const authority = info.authority;
              const destination = info.destination;
              const amount = parseFloat(info.tokenAmount?.uiAmountString || info.amount || '0');
              const mint = info.mint;
              
              // Get destination owner from inner instructions or account data
              let destOwner = 'Unknown';
              
              // Check if our wallet is the authority (sender) or destination owner (receiver)
              let direction: 'IN' | 'OUT' | null = null;
              
              if (authority === walletAddress) {
                direction = 'OUT';
                destOwner = 'Unknown'; // We'd need to look up the destination account owner
              } else {
                // Check if destination is owned by our wallet
                // We can check this by looking at the account keys
                const accountKeys = tx.transaction.message.accountKeys;
                const destIndex = accountKeys.findIndex((key: any) => 
                  key.pubkey.toString() === destination
                );
                
                if (destIndex !== -1) {
                  // Check postTokenBalances to see if our wallet owns this account
                  const postTokenBalances = tx.meta.postTokenBalances || [];
                  const tokenBalance = postTokenBalances.find((bal: any) => 
                    bal.accountIndex === destIndex
                  );
                  
                  if (tokenBalance && tokenBalance.owner === walletAddress) {
                    direction = 'IN';
                    destOwner = walletAddress;
                  }
                }
              }
              
              if (direction && amount > 0.0000001) {
                const symbol = getTokenSymbol(mint);
                
                allTransfers.push({
                  signature: sigInfo.signature,
                  timestamp,
                  type: 'TOKEN',
                  from: direction === 'OUT' ? walletAddress : authority,
                  to: direction === 'IN' ? walletAddress : destOwner,
                  amount,
                  token: symbol,
                  mint,
                  direction,
                });
              }
            }
          }
        }
        
        // Parse SOL transfers from balance changes
        const preBalances = tx.meta.preBalances;
        const postBalances = tx.meta.postBalances;
        const accountKeys = tx.transaction.message.accountKeys;
        
        const walletIndex = accountKeys.findIndex(
          (key: any) => key.pubkey.toString() === walletAddress
        );
        
        if (walletIndex !== -1) {
          const preBalance = preBalances[walletIndex];
          const postBalance = postBalances[walletIndex];
          const delta = (postBalance - preBalance) / 1e9;
          
          // Filter out rent refunds and very small changes
          if (Math.abs(delta) > 0.003 && Math.abs(delta - 0.002005) > 0.0001) {
            const direction = delta > 0 ? 'IN' : 'OUT';
            
            // Find counterparty
            let counterparty = 'Unknown';
            for (let j = 0; j < accountKeys.length; j++) {
              if (j === walletIndex) continue;
              const otherDelta = (postBalances[j] - preBalances[j]) / 1e9;
              if (Math.abs(otherDelta + delta) < 0.001) {
                counterparty = accountKeys[j].pubkey.toString();
                break;
              }
            }
            
            allTransfers.push({
              signature: sigInfo.signature,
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
        console.error(`Error parsing transaction ${sigInfo.signature}:`, error);
      }
    }
    
    onProgress?.(95, 100, `Sorting ${allTransfers.length} transfers...`);
    
    // Sort by timestamp (newest first)
    allTransfers.sort((a, b) => b.timestamp - a.timestamp);
    
    onProgress?.(100, 100, `Found ${allTransfers.length} transfers`);
    
    return allTransfers;
  } catch (error) {
    console.error('Error fetching transfers:', error);
    throw error;
  }
}
