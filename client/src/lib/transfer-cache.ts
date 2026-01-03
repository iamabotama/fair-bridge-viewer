import type { Transfer } from '@/types/transfer';

const CACHE_KEY_PREFIX = 'solana_transfers_';
const CACHE_METADATA_KEY = 'solana_transfers_metadata';

interface CacheMetadata {
  walletAddress: string;
  lastFetchTime: number;
  lastSignature: string;
  totalTransfers: number;
}

/**
 * Get cached transfers for a wallet
 */
export function getCachedTransfers(walletAddress: string): Transfer[] | null {
  try {
    const cacheKey = CACHE_KEY_PREFIX + walletAddress;
    const cached = localStorage.getItem(cacheKey);
    
    if (!cached) return null;
    
    const transfers = JSON.parse(cached);
    console.log(`Loaded ${transfers.length} cached transfers for ${walletAddress}`);
    return transfers;
  } catch (error) {
    console.error('Error loading cached transfers:', error);
    return null;
  }
}

/**
 * Save transfers to cache
 */
export function cacheTransfers(walletAddress: string, transfers: Transfer[]): void {
  try {
    const cacheKey = CACHE_KEY_PREFIX + walletAddress;
    localStorage.setItem(cacheKey, JSON.stringify(transfers));
    
    // Update metadata
    const metadata: CacheMetadata = {
      walletAddress,
      lastFetchTime: Date.now(),
      lastSignature: transfers[0]?.signature || '',
      totalTransfers: transfers.length,
    };
    
    localStorage.setItem(CACHE_METADATA_KEY + '_' + walletAddress, JSON.stringify(metadata));
    
    console.log(`Cached ${transfers.length} transfers for ${walletAddress}`);
  } catch (error) {
    console.error('Error caching transfers:', error);
  }
}

/**
 * Get cache metadata
 */
export function getCacheMetadata(walletAddress: string): CacheMetadata | null {
  try {
    const metadataKey = CACHE_METADATA_KEY + '_' + walletAddress;
    const cached = localStorage.getItem(metadataKey);
    
    if (!cached) return null;
    
    return JSON.parse(cached);
  } catch (error) {
    console.error('Error loading cache metadata:', error);
    return null;
  }
}

/**
 * Clear cache for a wallet
 */
export function clearCache(walletAddress: string): void {
  try {
    const cacheKey = CACHE_KEY_PREFIX + walletAddress;
    const metadataKey = CACHE_METADATA_KEY + '_' + walletAddress;
    
    localStorage.removeItem(cacheKey);
    localStorage.removeItem(metadataKey);
    
    console.log(`Cleared cache for ${walletAddress}`);
  } catch (error) {
    console.error('Error clearing cache:', error);
  }
}

/**
 * Merge new transfers with cached transfers
 */
export function mergeTransfers(cached: Transfer[], newTransfers: Transfer[]): Transfer[] {
  const signatureSet = new Set(cached.map(t => t.signature));
  
  // Add only new transfers
  const uniqueNew = newTransfers.filter(t => !signatureSet.has(t.signature));
  
  // Combine and sort by timestamp
  const merged = [...cached, ...uniqueNew];
  merged.sort((a, b) => b.timestamp - a.timestamp);
  
  console.log(`Merged ${uniqueNew.length} new transfers with ${cached.length} cached transfers`);
  
  return merged;
}
