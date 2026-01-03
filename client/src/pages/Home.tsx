import { useState, useEffect } from "react";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import { Loader2, Search, ChevronDown, ChevronUp } from "lucide-react";
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from 'recharts';
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

interface Transfer {
  signature: string;
  timestamp: number;
  type: "SOL" | "TOKEN";
  direction: "IN" | "OUT";
  from: string;
  to: string;
  amount: number;
  token?: string;
  mint?: string;
}

interface WalletSummary {
  wallet: string;
  transfers: Transfer[];
  inCount: number;
  outCount: number;
  totalIn: number;
  totalOut: number;
  balance: number;
}

const WALLET_ADDRESS = "GRBGN55vQpZKdVGTgwykstdj4PrguVk22QZdY3t4qCpx";

export default function Home() {
  const [transfers, setTransfers] = useState<Transfer[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [expandedWallets, setExpandedWallets] = useState<Set<string>>(new Set());
  const [currentPage, setCurrentPage] = useState(1);
  const WALLETS_PER_PAGE = 20;

  const refreshMutation = trpc.transfers.refresh.useMutation();

  // Load transfers on mount
  useEffect(() => {
    loadTransfers();
  }, []);

  const loadTransfers = async () => {
    try {
      const response = await fetch(`/transfers_cache.json?t=${Date.now()}`);
      if (!response.ok) throw new Error("Failed to load cache");
      const data = await response.json();
      setTransfers(data.transfers || []);
    } catch (err) {
      toast.error("Failed to load transfers");
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await refreshMutation.mutateAsync({ walletAddress: WALLET_ADDRESS });
      await loadTransfers();
      toast.success("Transfers refreshed successfully");
    } catch (err) {
      toast.error("Failed to refresh transfers");
    } finally {
      setRefreshing(false);
    }
  };

  // Calculate wallet summaries
  const walletSummaries: WalletSummary[] = (() => {
    const walletMap = new Map<string, Transfer[]>();
    
    transfers.forEach(transfer => {
      const counterparty = transfer.direction === "IN" ? transfer.from : transfer.to;
      if (!walletMap.has(counterparty)) {
        walletMap.set(counterparty, []);
      }
      walletMap.get(counterparty)!.push(transfer);
    });

    return Array.from(walletMap.entries()).map(([wallet, transfers]) => {
      const inTransfers = transfers.filter(t => t.direction === "IN");
      const outTransfers = transfers.filter(t => t.direction === "OUT");
      const totalIn = inTransfers.reduce((sum, t) => sum + t.amount, 0);
      const totalOut = outTransfers.reduce((sum, t) => sum + t.amount, 0);

      return {
        wallet,
        transfers: transfers.sort((a, b) => b.timestamp - a.timestamp),
        inCount: inTransfers.length,
        outCount: outTransfers.length,
        totalIn,
        totalOut,
        balance: totalIn - totalOut,
      };
    }).sort((a, b) => b.balance - a.balance);
  })();

  // Filter wallets by search query
  const filteredWallets = searchQuery.trim()
    ? walletSummaries.filter(w => w.wallet.toLowerCase().includes(searchQuery.toLowerCase()))
    : walletSummaries;

  // Paginate wallets
  const totalPages = Math.ceil(filteredWallets.length / WALLETS_PER_PAGE);
  const paginatedWallets = filteredWallets.slice(
    (currentPage - 1) * WALLETS_PER_PAGE,
    currentPage * WALLETS_PER_PAGE
  );

  // Calculate global stats
  const totalIn = transfers.filter(t => t.direction === "IN").reduce((sum, t) => sum + t.amount, 0);
  const totalOut = transfers.filter(t => t.direction === "OUT").reduce((sum, t) => sum + t.amount, 0);
  const stats = {
    totalTransfers: transfers.length,
    uniqueWallets: walletSummaries.length,
    totalIn,
    totalOut,
    currentBalance: totalIn - totalOut,
  };

  // Get unique tokens
  const uniqueTokens = Array.from(new Set(transfers.filter(t => t.token).map(t => t.token)));

  const toggleWallet = (wallet: string) => {
    const newExpanded = new Set(expandedWallets);
    if (newExpanded.has(wallet)) {
      newExpanded.delete(wallet);
    } else {
      newExpanded.add(wallet);
    }
    setExpandedWallets(newExpanded);
  };

  const formatNumber = (num: number) => {
    return new Intl.NumberFormat('en-US', { maximumFractionDigits: 3 }).format(num);
  };

  // Calculate daily activity for chart
  const getDailyActivity = () => {
    const dailyMap = new Map<string, { in: number; out: number }>();
    
    transfers.forEach(transfer => {
      const date = new Date(transfer.timestamp);
      const dateKey = `${date.getMonth() + 1}/${date.getDate()}`;
      
      if (!dailyMap.has(dateKey)) {
        dailyMap.set(dateKey, { in: 0, out: 0 });
      }
      
      const day = dailyMap.get(dateKey)!;
      if (transfer.direction === "IN") {
        day.in += transfer.amount;
      } else {
        day.out += transfer.amount;
      }
    });
    
    // Convert to array and sort by date
    const result = Array.from(dailyMap.entries())
      .map(([date, data]) => ({
        date,
        in: Math.round(data.in),
        out: Math.round(data.out),
      }))
      .sort((a, b) => {
        const [aMonth, aDay] = a.date.split('/').map(Number);
        const [bMonth, bDay] = b.date.split('/').map(Number);
        if (aMonth !== bMonth) return aMonth - bMonth;
        return aDay - bDay;
      });
    
    // Return last 30 days
    return result.slice(-30);
  };

  const formatTime = (timestamp: number) => {
    const date = new Date(timestamp);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
    
    if (diffDays === 0) return 'today';
    if (diffDays === 1) return 'yesterday';
    if (diffDays < 7) return `${diffDays} days ago`;
    if (diffDays < 30) return `${Math.floor(diffDays / 7)} weeks ago`;
    return `${Math.floor(diffDays / 30)} months ago`;
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="h-12 w-12 animate-spin glow-text" />
      </div>
    );
  }

  return (
    <div className="min-h-screen p-5 relative z-10">
      {/* Header with Logo and Title */}
      <div className="flex items-center gap-4 mb-5">
        <img 
          src="/gb_logo.png" 
          alt="Gorboy Logo" 
          width="40"
          height="40"
          style={{filter: 'drop-shadow(0 0 8px rgba(0, 255, 159, 0.5))'}} 
        />
        <h1 className="text-4xl uppercase tracking-wider glow-text font-bold">FAIR BRIDGE VIEWER</h1>
        <button
          onClick={handleRefresh}
          disabled={refreshing}
          className="ml-auto px-4 py-2 bg-[rgba(0,255,159,0.1)] border border-[#00ff9f] rounded text-[#00ff9f] hover:bg-[rgba(0,255,159,0.2)] transition-all disabled:opacity-50 flex items-center gap-2"
        >
          <Loader2 className={refreshing ? "h-4 w-4 animate-spin" : "h-4 w-4"} />
          {refreshing ? "REFRESHING..." : "REFRESH"}
        </button>
      </div>

      {/* Stats Dashboard */}
      <div className="grid grid-cols-4 gap-4 mb-5">
        {/* RPC Server Info */}
        <div className="panel glow-border p-4">
          <div className="text-xs uppercase tracking-wider opacity-60 mb-2">RPC Server</div>
          <div className="text-sm glow-text font-mono">Helius API</div>
          <div className="text-xs opacity-40 mt-1">Mainnet-Beta</div>
        </div>

        {/* Total Transfers */}
        <div className="panel glow-border p-4">
          <div className="text-xs uppercase tracking-wider opacity-60 mb-2">Total Transfers</div>
          <div className="text-2xl glow-text font-bold">{stats.totalTransfers}</div>
        </div>

        {/* Unique Wallets */}
        <div className="panel glow-border p-4">
          <div className="text-xs uppercase tracking-wider opacity-60 mb-2">Unique Wallets</div>
          <div className="text-2xl glow-text font-bold">{stats.uniqueWallets}</div>
        </div>

        {/* Bridge Address */}
        <div className="panel glow-border p-4">
          <div className="text-xs uppercase tracking-wider opacity-60 mb-2">Bridge Address</div>
          <div className="text-xs font-mono opacity-80">{WALLET_ADDRESS.slice(0, 8)}...{WALLET_ADDRESS.slice(-8)}</div>
        </div>
      </div>

      {/* Activity Chart */}
      <div className="panel glow-border p-4 mb-5">
        <div className="text-xs uppercase tracking-wider opacity-60 mb-3">Daily Activity • Stacked Area Chart</div>
        <ResponsiveContainer width="100%" height={200}>
          <AreaChart data={getDailyActivity()}>
            <defs>
              <linearGradient id="colorIn" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#00ff9f" stopOpacity={0.8}/>
                <stop offset="95%" stopColor="#00ff9f" stopOpacity={0.1}/>
              </linearGradient>
              <linearGradient id="colorOut" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#ff4444" stopOpacity={0.8}/>
                <stop offset="95%" stopColor="#ff4444" stopOpacity={0.1}/>
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(0,255,159,0.1)" />
            <XAxis 
              dataKey="date" 
              stroke="#00ff9f" 
              style={{ fontSize: '10px', fontFamily: 'Share Tech Mono, monospace' }}
            />
            <YAxis 
              stroke="#00ff9f" 
              style={{ fontSize: '10px', fontFamily: 'Share Tech Mono, monospace' }}
            />
            <Tooltip 
              contentStyle={{
                backgroundColor: 'rgba(0, 20, 40, 0.95)',
                border: '1px solid #00ff9f',
                borderRadius: '4px',
                fontFamily: 'Share Tech Mono, monospace',
                fontSize: '11px'
              }}
            />
            <Legend 
              wrapperStyle={{
                fontFamily: 'Share Tech Mono, monospace',
                fontSize: '11px'
              }}
            />
            <Area 
              type="monotone" 
              dataKey="in" 
              stackId="1" 
              stroke="#00ff9f" 
              fill="url(#colorIn)" 
              name="IN"
            />
            <Area 
              type="monotone" 
              dataKey="out" 
              stackId="1" 
              stroke="#ff4444" 
              fill="url(#colorOut)" 
              name="OUT"
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>

      {/* Second Row Stats */}
      <div className="grid grid-cols-4 gap-4 mb-5">
        {/* Total IN */}
        <div className="panel glow-border p-4">
          <div className="text-xs uppercase tracking-wider opacity-60 mb-2">Total IN</div>
          <div className="text-xl glow-text font-bold text-green-400">+{formatNumber(stats.totalIn)}</div>
        </div>

        {/* Total OUT */}
        <div className="panel glow-border p-4">
          <div className="text-xs uppercase tracking-wider opacity-60 mb-2">Total OUT</div>
          <div className="text-xl glow-text font-bold text-red-400">-{formatNumber(stats.totalOut)}</div>
        </div>

        {/* Current Balance */}
        <div className="panel glow-border p-4">
          <div className="text-xs uppercase tracking-wider opacity-60 mb-2">Current Balance</div>
          <div className="text-xl glow-text font-bold">{formatNumber(stats.currentBalance)}</div>
        </div>

        {/* Tokens in Bridge */}
        <div className="panel glow-border p-4">
          <div className="text-xs uppercase tracking-wider opacity-60 mb-2">Tokens in Bridge</div>
          <div className="overflow-auto" style={{maxHeight: '60px'}}>
            {uniqueTokens.length > 0 ? (
              <div className="space-y-1">
                {uniqueTokens.map((token, idx) => (
                  <div key={idx} className="text-xs font-mono opacity-70">{token}</div>
                ))}
              </div>
            ) : (
              <div className="text-xs opacity-40">No tokens</div>
            )}
          </div>
        </div>
      </div>

      {/* Wallet Search */}
      <div className="panel glow-border p-4 mb-5">
        <div className="flex items-center gap-3">
          <Search className="h-5 w-5 opacity-60" />
          <Input
            placeholder="Search for your wallet address..."
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setCurrentPage(1); // Reset to first page on search
            }}
            className="flex-1 bg-[rgba(0,20,40,0.5)] border-[rgba(0,255,159,0.3)] text-[#00ff9f] placeholder:text-[rgba(0,255,159,0.4)]"
          />
          {searchQuery && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setSearchQuery("");
                setCurrentPage(1);
              }}
              className="border-[#00ff9f] text-[#00ff9f]"
            >
              Clear
            </Button>
          )}
        </div>
        <div className="text-xs opacity-40 mt-2">
          Showing {paginatedWallets.length} of {filteredWallets.length} wallets
        </div>
      </div>

      {/* Wallet Summaries - Collapsible */}
      <div className="panel glow-border p-4">
        <div className="text-sm uppercase tracking-wider glow-text mb-4 pb-2 border-b border-[rgba(0,255,159,0.3)]">
          💼 WALLET SUMMARIES • GROUPED BY COUNTERPARTY
        </div>
        
        <div className="space-y-3">
          {paginatedWallets.map((wallet, idx) => {
            const isExpanded = expandedWallets.has(wallet.wallet);
            
            return (
              <div key={idx} className="border border-[rgba(0,255,159,0.3)] rounded bg-[rgba(0,255,159,0.02)]">
                {/* Wallet Header - Clickable */}
                <div
                  onClick={() => toggleWallet(wallet.wallet)}
                  className="p-4 cursor-pointer hover:bg-[rgba(0,255,159,0.05)] transition-all"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-4 flex-1">
                      <div className="font-mono text-sm glow-text">
                        {wallet.wallet.slice(0, 8)}...{wallet.wallet.slice(-8)}
                      </div>
                      <div className="flex gap-4 text-xs">
                        <span className="text-green-400">IN: {wallet.inCount}</span>
                        <span className="text-red-400">OUT: {wallet.outCount}</span>
                        <span className="opacity-60">|</span>
                        <span className="text-green-400">+{formatNumber(wallet.totalIn)}</span>
                        <span className="text-red-400">-{formatNumber(wallet.totalOut)}</span>
                        <span className="opacity-60">|</span>
                        <span className="glow-text font-bold">BAL: {formatNumber(wallet.balance)}</span>
                      </div>
                    </div>
                    {isExpanded ? (
                      <ChevronUp className="h-5 w-5 opacity-60" />
                    ) : (
                      <ChevronDown className="h-5 w-5 opacity-60" />
                    )}
                  </div>
                </div>

                {/* Wallet Transfers - Expandable */}
                {isExpanded && (
                  <div className="border-t border-[rgba(0,255,159,0.3)] p-4 bg-[rgba(0,20,40,0.3)]">
                    <table className="w-full text-xs">
                      <thead>
                        <tr className="border-b border-[rgba(0,255,159,0.3)] opacity-60">
                          <th className="text-left p-2">Time</th>
                          <th className="text-left p-2">Type</th>
                          <th className="text-left p-2">Direction</th>
                          <th className="text-right p-2">Amount</th>
                          <th className="text-left p-2">Token</th>
                        </tr>
                      </thead>
                      <tbody>
                        {wallet.transfers.map((transfer, tidx) => (
                          <tr key={tidx} className="border-b border-[rgba(0,255,159,0.1)] hover:bg-[rgba(0,255,159,0.05)]">
                            <td className="p-2 opacity-60">{formatTime(transfer.timestamp)}</td>
                            <td className="p-2">
                              <span className="px-2 py-1 rounded text-[10px] bg-[rgba(0,255,159,0.1)] border border-[rgba(0,255,159,0.3)]">
                                {transfer.type}
                              </span>
                            </td>
                            <td className="p-2">
                              <span className={`px-2 py-1 rounded text-[10px] ${
                                transfer.direction === "IN" 
                                  ? "bg-green-500/10 border border-green-500/30 text-green-400" 
                                  : "bg-red-500/10 border border-red-500/30 text-red-400"
                              }`}>
                                {transfer.direction}
                              </span>
                            </td>
                            <td className={`p-2 text-right font-mono ${
                              transfer.direction === "IN" ? "text-green-400" : "text-red-400"
                            }`}>
                              {transfer.direction === "IN" ? "+" : "-"}{formatNumber(transfer.amount)}
                            </td>
                            <td className="p-2 font-mono text-[10px] opacity-60">{transfer.token || 'SOL'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex items-center justify-center gap-2 mt-4 pt-4 border-t border-[rgba(0,255,159,0.3)]">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
              disabled={currentPage === 1}
              className="border-[#00ff9f] text-[#00ff9f]"
            >
              Previous
            </Button>
            <span className="text-sm opacity-60">
              Page {currentPage} of {totalPages}
            </span>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
              disabled={currentPage === totalPages}
              className="border-[#00ff9f] text-[#00ff9f]"
            >
              Next
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
