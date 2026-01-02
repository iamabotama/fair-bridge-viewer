/**
 * Home Page - Solana Transfer Viewer
 * Neo-brutalist design: Asymmetric layout with left sidebar (30%) and main content (70%)
 * Bold borders, high contrast, monospace typography for blockchain data
 */

import { useState, useEffect } from "react";
import { Search, Loader2, AlertCircle, Filter } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import TransferRow from "@/components/TransferRow";
import TransferDetail from "@/components/TransferDetail";
import type { TransferDisplay } from "@/types/transfer";
import { fetchAllTransfers, parseTransfersFromTransaction } from "@/lib/utils";

const DEFAULT_WALLET = "GRBGN55vQpZKdVGTgwykstdj4PrguVk22QZdY3t4qCpx";
const API_KEY = "7cfacd51-a48d-4732-968d-4d34a47a2660";

export default function Home() {
  const [walletAddress, setWalletAddress] = useState(DEFAULT_WALLET);
  const [inputValue, setInputValue] = useState(DEFAULT_WALLET);
  const [transfers, setTransfers] = useState<TransferDisplay[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadingProgress, setLoadingProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [selectedTransfer, setSelectedTransfer] = useState<TransferDisplay | null>(null);
  const [filterType, setFilterType] = useState<'all' | 'SOL' | 'TOKEN'>('all');
  const [filterDirection, setFilterDirection] = useState<'all' | 'incoming' | 'outgoing'>('all');

  // Load transfers on mount and when wallet changes
  useEffect(() => {
    loadTransfers();
  }, [walletAddress]);

  const loadTransfers = async () => {
    setLoading(true);
    setError(null);
    setLoadingProgress(0);
    
    try {
      // Fetch ALL transactions with pagination
      const transactions = await fetchAllTransfers(
        walletAddress,
        (count: number) => setLoadingProgress(count)
      );
      
      console.log(`Fetched ${transactions.length} transactions`);
      
      // Debug: Log first transaction to see structure
      if (transactions.length > 0) {
        console.log('Sample transaction:', JSON.stringify(transactions[0], null, 2));
      }
      
      // Parse all transfers from transactions
      const allTransfers: TransferDisplay[] = [];
      transactions.forEach((tx, index) => {
        const txTransfers = parseTransfersFromTransaction(tx, walletAddress);
        
        // Debug: Log transactions with transfers
        if (txTransfers.length > 0 && index < 5) {
          console.log(`Transaction ${index} has ${txTransfers.length} transfers:`, txTransfers);
        }
        
        allTransfers.push(...txTransfers);
      });
      
      console.log(`Parsed ${allTransfers.length} total transfers from ${transactions.length} transactions`);
      
      // Sort by timestamp descending
      allTransfers.sort((a, b) => b.timestamp - a.timestamp);
      
      setTransfers(allTransfers);
      
      if (allTransfers.length === 0) {
        toast.info('No transfers found for this wallet');
      } else {
        toast.success(`Loaded ${allTransfers.length} transfers from ${transactions.length} transactions`);
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to fetch transfers';
      setError(message);
      toast.error(message);
    } finally {
      setLoading(false);
      setLoadingProgress(0);
    }
  };

  const handleSearch = () => {
    if (!inputValue.trim()) {
      toast.error('Please enter a wallet address');
      return;
    }
    setWalletAddress(inputValue.trim());
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      handleSearch();
    }
  };

  // Apply filters
  const filteredTransfers = transfers.filter(transfer => {
    if (filterType !== 'all' && transfer.transferType !== filterType) return false;
    if (filterDirection !== 'all' && transfer.type !== filterDirection) return false;
    return true;
  });

  const stats = {
    total: transfers.length,
    incoming: transfers.filter(t => t.type === 'incoming').length,
    outgoing: transfers.filter(t => t.type === 'outgoing').length,
    sol: transfers.filter(t => t.transferType === 'SOL').length,
    token: transfers.filter(t => t.transferType === 'TOKEN').length,
  };

  return (
    <div className="min-h-screen flex">
      {/* Left Sidebar - 30% */}
      <aside className="w-[30%] brutalist-border border-r-3 p-6 bg-sidebar">
        <div className="sticky top-6 space-y-6">
          {/* Header */}
          <div>
            <h1 className="text-4xl font-bold mb-2">SOLANA</h1>
            <h2 className="text-2xl font-bold text-muted-foreground">TRANSFER VIEWER</h2>
          </div>

          {/* Wallet Input */}
          <div className="space-y-3">
            <label className="text-sm font-semibold uppercase tracking-wide">
              Wallet Address
            </label>
            <div className="flex gap-2">
              <Input
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                onKeyPress={handleKeyPress}
                placeholder="Enter Solana address..."
                className="brutalist-border flex-1 mono text-sm"
              />
              <Button
                onClick={handleSearch}
                disabled={loading}
                className="brutalist-border"
              >
                <Search className="w-4 h-4" />
              </Button>
            </div>
          </div>

          {/* Stats */}
          <div className="brutalist-border p-4 bg-background space-y-3">
            <h3 className="font-bold uppercase tracking-wide flex items-center gap-2">
              <Filter className="w-4 h-4" />
              Statistics
            </h3>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Total Transfers:</span>
                <span className="font-bold mono">{stats.total}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-primary">↑ Incoming:</span>
                <span className="font-bold mono text-primary">{stats.incoming}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-accent">↓ Outgoing:</span>
                <span className="font-bold mono text-accent">{stats.outgoing}</span>
              </div>
              <div className="brutalist-border border-t-3 pt-2 mt-2">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">SOL:</span>
                  <span className="font-bold mono">{stats.sol}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Tokens:</span>
                  <span className="font-bold mono">{stats.token}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Filters */}
          <div className="brutalist-border p-4 bg-background space-y-3">
            <h3 className="font-bold uppercase tracking-wide">Filters</h3>
            
            <div className="space-y-2">
              <label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Type
              </label>
              <div className="flex gap-2">
                <Button
                  variant={filterType === 'all' ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => setFilterType('all')}
                  className="brutalist-border flex-1"
                >
                  All
                </Button>
                <Button
                  variant={filterType === 'SOL' ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => setFilterType('SOL')}
                  className="brutalist-border flex-1"
                >
                  SOL
                </Button>
                <Button
                  variant={filterType === 'TOKEN' ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => setFilterType('TOKEN')}
                  className="brutalist-border flex-1"
                >
                  TOKEN
                </Button>
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Direction
              </label>
              <div className="flex gap-2">
                <Button
                  variant={filterDirection === 'all' ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => setFilterDirection('all')}
                  className="brutalist-border flex-1"
                >
                  All
                </Button>
                <Button
                  variant={filterDirection === 'incoming' ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => setFilterDirection('incoming')}
                  className="brutalist-border flex-1"
                >
                  In
                </Button>
                <Button
                  variant={filterDirection === 'outgoing' ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => setFilterDirection('outgoing')}
                  className="brutalist-border flex-1"
                >
                  Out
                </Button>
              </div>
            </div>
          </div>

          {/* Info */}
          <div className="text-xs text-muted-foreground space-y-1">
            <p>Powered by Helius API</p>
            <p className="mono">v1.0.0</p>
          </div>
        </div>
      </aside>

      {/* Main Content - 70% */}
      <main className="flex-1 p-6">
        {/* Loading State */}
        {loading && (
          <div className="flex items-center justify-center h-64">
            <div className="text-center space-y-4">
              <Loader2 className="w-12 h-12 animate-spin mx-auto" />
              <p className="text-muted-foreground">Loading transfers...</p>
              {loadingProgress > 0 && (
                <p className="text-sm font-mono text-primary">
                  {loadingProgress} transactions fetched
                </p>
              )}
            </div>
          </div>
        )}

        {/* Error State */}
        {error && !loading && (
          <div className="brutalist-border bg-destructive/10 p-6 flex items-start gap-4">
            <AlertCircle className="w-6 h-6 text-destructive flex-shrink-0" />
            <div>
              <h3 className="font-bold text-destructive mb-1">Error Loading Transfers</h3>
              <p className="text-sm text-muted-foreground">{error}</p>
            </div>
          </div>
        )}

        {/* Transfers Table */}
        {!loading && !error && filteredTransfers.length > 0 && (
          <div className="brutalist-border bg-background">
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="brutalist-border border-b-3 bg-muted">
                    <th className="px-4 py-3 text-left text-xs font-bold uppercase tracking-wide">
                      Signature
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-bold uppercase tracking-wide">
                      Time
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-bold uppercase tracking-wide">
                      Action
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-bold uppercase tracking-wide">
                      From
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-bold uppercase tracking-wide">
                      To
                    </th>
                    <th className="px-4 py-3 text-right text-xs font-bold uppercase tracking-wide">
                      Amount
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-bold uppercase tracking-wide">
                      Source
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {filteredTransfers.map((transfer, index) => (
                    <TransferRow
                      key={`${transfer.signature}-${index}`}
                      transfer={transfer}
                      onClick={() => setSelectedTransfer(transfer)}
                    />
                  ))}
                </tbody>
              </table>
            </div>
            <div className="brutalist-border border-t-3 px-4 py-3 text-sm text-muted-foreground">
              Showing {filteredTransfers.length} of {transfers.length} transfers
            </div>
          </div>
        )}

        {/* Empty State */}
        {!loading && !error && filteredTransfers.length === 0 && transfers.length > 0 && (
          <div className="brutalist-border bg-muted p-12 text-center">
            <Filter className="w-12 h-12 mx-auto mb-4 text-muted-foreground" />
            <h3 className="font-bold text-lg mb-2">No Matching Transfers</h3>
            <p className="text-sm text-muted-foreground">
              Try adjusting your filters to see more results
            </p>
          </div>
        )}

        {/* No Data State */}
        {!loading && !error && transfers.length === 0 && (
          <div className="brutalist-border bg-muted p-12 text-center">
            <AlertCircle className="w-12 h-12 mx-auto mb-4 text-muted-foreground" />
            <h3 className="font-bold text-lg mb-2">No Transfers Found</h3>
            <p className="text-sm text-muted-foreground">
              This wallet has no transfer history
            </p>
          </div>
        )}
      </main>

      {/* Transfer Detail Modal */}
      {selectedTransfer && (
        <TransferDetail
          transfer={selectedTransfer}
          onClose={() => setSelectedTransfer(null)}
        />
      )}
    </div>
  );
}
