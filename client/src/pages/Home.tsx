/**
 * Home Page - Solana Transfer Viewer
 * Neo-brutalist design: Asymmetric layout with left sidebar (30%) and main content (70%)
 * Bold borders, high contrast, monospace typography for blockchain data
 * 
 * Uses raw Solana RPC to get complete token transfer data (Helius Enhanced API is incomplete)
 */

import { useState, useEffect } from "react";
import { Search, Loader2, AlertCircle, Filter, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import TransferRow from "@/components/TransferRow";
import TransferDetail from "@/components/TransferDetail";
import type { Transfer } from "@/types/transfer";
import { trpc } from "@/lib/trpc";

const DEFAULT_WALLET = "GRBGN55vQpZKdVGTgwykstdj4PrguVk22QZdY3t4qCpx";

export default function Home() {
  const [walletAddress, setWalletAddress] = useState(DEFAULT_WALLET);
  const [inputValue, setInputValue] = useState(DEFAULT_WALLET);
  const [transfers, setTransfers] = useState<Transfer[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadingStatus, setLoadingStatus] = useState({ signatures: 0, transfers: 0 });
  const [error, setError] = useState<string | null>(null);
  const [selectedTransfer, setSelectedTransfer] = useState<Transfer | null>(null);
  const [filterType, setFilterType] = useState<'all' | 'SOL' | 'TOKEN'>('all');
  const [filterDirection, setFilterDirection] = useState<'all' | 'IN' | 'OUT'>('all');

  // Auto-refresh on mount
  useEffect(() => {
    refreshTransfers();
  }, [walletAddress]);

  // Refresh mutation
  const refreshMutation = trpc.transfers.refresh.useMutation({
    onSuccess: (data) => {
      if (data.success) {
        toast.success(`Refreshed! Found ${data.count} transfers`);
        loadTransfers();
      } else {
        toast.error(data.error || "Failed to refresh transfers");
      }
    },
    onError: (error) => {
      toast.error(`Refresh failed: ${error.message}`);
    },
  });

  const refreshTransfers = async () => {
    setLoading(true);
    try {
      await refreshMutation.mutateAsync({ walletAddress });
    } catch (err) {
      console.error("Refresh error:", err);
    } finally {
      setLoading(false);
    }
  };

  const loadTransfers = async () => {
    setLoading(true);
    setError(null);
    setLoadingStatus({ signatures: 0, transfers: 0 });
    
    try {
      // Load from cached JSON file with cache-busting
      const response = await fetch(`/transfers_cache.json?t=${Date.now()}`);
      
      if (!response.ok) {
        throw new Error(`Failed to load cached data: ${response.status} ${response.statusText}`);
      }
      
      const data = await response.json();
      
      // Check if the cache is for the requested wallet
      if (data.walletAddress !== walletAddress) {
        throw new Error(`Cache is for wallet ${data.walletAddress}, but requested ${walletAddress}. Please update the cache.`);
      }
      
      const allTransfers = data.transfers || [];
      
      console.log(`Loaded ${allTransfers.length} transfers from cache`);
      console.log(`Cache last updated: ${new Date(data.fetchTime).toLocaleString()}`);
      
      setTransfers(allTransfers);
      toast.success(`Loaded ${allTransfers.length} transfers from cache`);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : "Failed to load transfers";
      setError(errorMessage);
      toast.error(errorMessage);
      console.error("Error loading transfers:", err);
    } finally {
      setLoading(false);
    }
  };

  const handleSearch = () => {
    if (!inputValue.trim()) {
      toast.error("Please enter a wallet address");
      return;
    }
    setWalletAddress(inputValue.trim());
  };

  // Filter transfers
  const filteredTransfers = transfers.filter(transfer => {
    if (filterType !== 'all' && transfer.type !== filterType) return false;
    if (filterDirection !== 'all' && transfer.direction !== filterDirection) return false;
    return true;
  });

  // Calculate stats
  const stats = {
    total: transfers.length,
    incoming: transfers.filter(t => t.direction === 'IN').length,
    outgoing: transfers.filter(t => t.direction === 'OUT').length,
    sol: transfers.filter(t => t.type === 'SOL').length,
    token: transfers.filter(t => t.type === 'TOKEN').length,
  };

  return (
    <div className="min-h-screen bg-[#f5f5f0] font-sans">
      {/* Main Container */}
      <div className="flex min-h-screen">
        {/* LEFT SIDEBAR - 30% */}
        <aside className="w-[30%] bg-white border-r-[3px] border-black p-8 flex flex-col gap-6">
          {/* Header */}
          <div>
            <h1 className="font-black text-3xl mb-2 uppercase tracking-tight">
              Solana<br />Transfer<br />Viewer
            </h1>
            <p className="text-sm text-gray-600 font-mono">
              Complete transfer data via raw RPC
            </p>
          </div>

          {/* Wallet Input */}
          <div className="border-[3px] border-black p-4 bg-yellow-100">
            <label className="block font-bold text-sm mb-2 uppercase">
              Wallet Address
            </label>
            <Input
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              placeholder="Enter Solana wallet address"
              className="border-[2px] border-black font-mono text-sm mb-3"
              disabled={loading}
            />
            <div className="flex gap-2">
              <Button
                onClick={handleSearch}
                disabled={loading || refreshMutation.isPending}
                className="flex-1 bg-black text-white border-[2px] border-black hover:bg-gray-800 font-bold uppercase"
              >
                {loading || refreshMutation.isPending ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Loading...
                  </>
                ) : (
                  <>
                    <Search className="mr-2 h-4 w-4" />
                    Search
                  </>
                )}
              </Button>
              <Button
                onClick={refreshTransfers}
                disabled={loading || refreshMutation.isPending}
                className="bg-cyan-500 text-white border-[2px] border-black hover:bg-cyan-600 font-bold uppercase px-3"
                title="Refresh transfers"
              >
                <RefreshCw className={`h-4 w-4 ${refreshMutation.isPending ? 'animate-spin' : ''}`} />
              </Button>
            </div>
          </div>

          {/* Loading Status */}
          {loading && (
            <div className="border-[3px] border-black p-4 bg-cyan-100">
              <p className="font-bold text-sm mb-2 uppercase">Loading...</p>
              <p className="font-mono text-xs">
                Signatures: {loadingStatus.signatures}
              </p>
              <p className="font-mono text-xs">
                Transfers: {loadingStatus.transfers}
              </p>
              <p className="text-xs text-gray-600 mt-2">
                This may take 20-30 seconds...
              </p>
            </div>
          )}

          {/* Stats */}
          {!loading && transfers.length > 0 && (
            <div className="border-[3px] border-black p-4 bg-white">
              <h2 className="font-bold text-sm mb-3 uppercase">Statistics</h2>
              <div className="space-y-2 font-mono text-sm">
                <div className="flex justify-between">
                  <span>Total:</span>
                  <span className="font-bold">{stats.total}</span>
                </div>
                <div className="flex justify-between text-cyan-600">
                  <span>Incoming:</span>
                  <span className="font-bold">+{stats.incoming}</span>
                </div>
                <div className="flex justify-between text-pink-600">
                  <span>Outgoing:</span>
                  <span className="font-bold">-{stats.outgoing}</span>
                </div>
                <div className="border-t-[2px] border-black pt-2 mt-2">
                  <div className="flex justify-between">
                    <span>SOL:</span>
                    <span className="font-bold">{stats.sol}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Tokens:</span>
                    <span className="font-bold">{stats.token}</span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Filters */}
          {!loading && transfers.length > 0 && (
            <div className="border-[3px] border-black p-4 bg-white">
              <h2 className="font-bold text-sm mb-3 uppercase flex items-center gap-2">
                <Filter className="h-4 w-4" />
                Filters
              </h2>
              
              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-bold mb-1 uppercase">Type</label>
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      variant={filterType === 'all' ? 'default' : 'outline'}
                      onClick={() => setFilterType('all')}
                      className="flex-1 border-[2px] border-black font-bold text-xs"
                    >
                      All
                    </Button>
                    <Button
                      size="sm"
                      variant={filterType === 'SOL' ? 'default' : 'outline'}
                      onClick={() => setFilterType('SOL')}
                      className="flex-1 border-[2px] border-black font-bold text-xs"
                    >
                      SOL
                    </Button>
                    <Button
                      size="sm"
                      variant={filterType === 'TOKEN' ? 'default' : 'outline'}
                      onClick={() => setFilterType('TOKEN')}
                      className="flex-1 border-[2px] border-black font-bold text-xs"
                    >
                      Token
                    </Button>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold mb-1 uppercase">Direction</label>
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      variant={filterDirection === 'all' ? 'default' : 'outline'}
                      onClick={() => setFilterDirection('all')}
                      className="flex-1 border-[2px] border-black font-bold text-xs"
                    >
                      All
                    </Button>
                    <Button
                      size="sm"
                      variant={filterDirection === 'IN' ? 'default' : 'outline'}
                      onClick={() => setFilterDirection('IN')}
                      className="flex-1 border-[2px] border-black font-bold text-xs bg-cyan-500 hover:bg-cyan-600"
                    >
                      In
                    </Button>
                    <Button
                      size="sm"
                      variant={filterDirection === 'OUT' ? 'default' : 'outline'}
                      onClick={() => setFilterDirection('OUT')}
                      className="flex-1 border-[2px] border-black font-bold text-xs bg-pink-500 hover:bg-pink-600"
                    >
                      Out
                    </Button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </aside>

        {/* MAIN CONTENT - 70% */}
        <main className="flex-1 p-8">
          {/* Error State */}
          {error && (
            <div className="border-[3px] border-black p-6 bg-red-100 mb-6">
              <div className="flex items-center gap-3">
                <AlertCircle className="h-6 w-6 text-red-600" />
                <div>
                  <h3 className="font-bold uppercase">Error</h3>
                  <p className="text-sm font-mono">{error}</p>
                </div>
              </div>
            </div>
          )}

          {/* Loading State */}
          {loading && (
            <div className="border-[3px] border-black p-12 bg-white text-center">
              <Loader2 className="h-12 w-12 animate-spin mx-auto mb-4" />
              <p className="font-bold uppercase">Fetching Transfers...</p>
              <p className="font-mono text-sm text-gray-600 mt-2">
                Processing {loadingStatus.signatures} signatures
              </p>
              <p className="font-mono text-sm text-gray-600">
                Found {loadingStatus.transfers} transfers so far
              </p>
            </div>
          )}

          {/* Empty State */}
          {!loading && !error && transfers.length === 0 && (
            <div className="border-[3px] border-black p-12 bg-white text-center">
              <p className="font-bold uppercase text-gray-600">No transfers found</p>
              <p className="text-sm text-gray-500 mt-2">
                Enter a wallet address and click Search
              </p>
            </div>
          )}

          {/* Transfers Table */}
          {!loading && filteredTransfers.length > 0 && (
            <div className="border-[3px] border-black bg-white">
              {/* Table Header */}
              <div className="grid grid-cols-12 gap-4 p-4 border-b-[3px] border-black bg-gray-100 font-bold text-xs uppercase">
                <div className="col-span-2">Time</div>
                <div className="col-span-1">Type</div>
                <div className="col-span-3">From</div>
                <div className="col-span-3">To</div>
                <div className="col-span-2">Amount</div>
                <div className="col-span-1">Token</div>
              </div>

              {/* Table Rows */}
              <div className="divide-y-[2px] divide-black">
                {filteredTransfers.map((transfer) => (
                  <TransferRow
                    key={transfer.signature}
                    transfer={transfer}
                    onClick={() => setSelectedTransfer(transfer)}
                  />
                ))}
              </div>

              {/* Footer */}
              <div className="p-4 border-t-[3px] border-black bg-gray-50 text-center font-mono text-sm">
                Showing {filteredTransfers.length} of {transfers.length} transfers
              </div>
            </div>
          )}
        </main>
      </div>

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
