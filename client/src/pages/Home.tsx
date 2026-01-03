import { useState, useEffect } from 'react';
import { RefreshCw } from 'lucide-react';
import { trpc } from '../lib/trpc';
import { formatDistanceToNow } from 'date-fns';

interface Transfer {
  signature: string;
  timestamp: number;
  type: 'SOL' | 'TOKEN';
  from: string;
  to: string;
  amount: number;
  token?: string;
  direction: 'IN' | 'OUT';
}

interface WalletSummary {
  address: string;
  inCount: number;
  outCount: number;
  totalIn: number;
  totalOut: number;
  balance: number;
  transfers: Transfer[];
}

export default function Home() {
  const [walletAddress] = useState('GRBGN55vQpZKdVGTgwykstdj4PrguVk22QZdY3t4qCpx');
  const [transfers, setTransfers] = useState<Transfer[]>([]);
  const [walletSummaries, setWalletSummaries] = useState<WalletSummary[]>([]);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const refreshMutation = trpc.transfers.refresh.useMutation();

  const loadTransfers = async () => {
    setLoading(true);
    try {
      const response = await fetch(`/transfers_cache.json?t=${Date.now()}`);
      const data = await response.json();
      const allTransfers = data.transfers || [];
      setTransfers(allTransfers);
      
      // Group by wallet
      groupTransfersByWallet(allTransfers);
    } catch (error) {
      console.error('Error loading transfers:', error);
    } finally {
      setLoading(false);
    }
  };

  const groupTransfersByWallet = (allTransfers: Transfer[]) => {
    const walletMap = new Map<string, WalletSummary>();

    allTransfers.forEach(transfer => {
      const counterparty = transfer.direction === 'IN' ? transfer.from : transfer.to;
      
      if (!walletMap.has(counterparty)) {
        walletMap.set(counterparty, {
          address: counterparty,
          inCount: 0,
          outCount: 0,
          totalIn: 0,
          totalOut: 0,
          balance: 0,
          transfers: []
        });
      }

      const summary = walletMap.get(counterparty)!;
      summary.transfers.push(transfer);

      if (transfer.direction === 'IN') {
        summary.inCount++;
        summary.totalIn += transfer.amount;
      } else {
        summary.outCount++;
        summary.totalOut += transfer.amount;
      }
      summary.balance = summary.totalIn - summary.totalOut;
    });

    // Sort wallets by total volume
    const sorted = Array.from(walletMap.values()).sort((a, b) => 
      (b.totalIn + b.totalOut) - (a.totalIn + a.totalOut)
    );

    setWalletSummaries(sorted);
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await refreshMutation.mutateAsync({ walletAddress });
      await loadTransfers();
    } catch (error) {
      console.error('Refresh error:', error);
    } finally {
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadTransfers();
    // Auto-refresh on mount
    handleRefresh();
  }, []);

  const truncateAddress = (addr: string) => {
    return `${addr.slice(0, 4)}...${addr.slice(-4)}`;
  };

  return (
    <div className="min-h-screen p-5 relative z-10">
      {/* Header */}
      <div className="panel glow-border mb-5 flex justify-between items-center p-4">
        <div className="flex items-center gap-5">
          <img src="/gb_logo.png" alt="Gorboy Logo" className="w-16 h-16" style={{filter: 'drop-shadow(0 0 10px rgba(0, 255, 159, 0.5))'}} />
          <div>
            <h1 className="text-3xl uppercase tracking-wider glow-text">SOLANA TRANSFER VIEWER</h1>
            <div className="text-xs opacity-60 mt-1 uppercase">ESCROW BRIDGE MONITOR • {walletAddress}</div>
          </div>
        </div>
        <button
          onClick={handleRefresh}
          disabled={refreshing}
          className="panel px-5 py-2 uppercase text-sm pulse glow-text hover:bg-[rgba(0,255,159,0.1)] transition-colors"
        >
          <RefreshCw className={`inline-block w-4 h-4 mr-2 ${refreshing ? 'animate-spin' : ''}`} />
          {refreshing ? 'REFRESHING...' : 'REFRESH'}
        </button>
      </div>

      {/* Top Section: All Transfers */}
      <div className="panel glow-border mb-5 p-4">
        <div className="text-sm uppercase tracking-wider glow-text mb-3 pb-2 border-b border-[rgba(0,255,159,0.3)]">📊 ALL TRANSFERS • CHRONOLOGICAL VIEW</div>
        <div className="overflow-auto overflow-x-auto" style={{maxHeight: '300px'}}>
          <table className="w-full text-xs">
            <thead className="sticky top-0 bg-[rgba(0,20,40,0.95)]">
              <tr className="border-b border-[#00ff9f] opacity-60">
                <th className="p-2 text-left uppercase">Time</th>
                <th className="p-2 text-left uppercase">Type</th>
                <th className="p-2 text-left uppercase">From</th>
                <th className="p-2 text-left uppercase">To</th>
                <th className="p-2 text-right uppercase">Amount</th>
                <th className="p-2 text-left uppercase">Token</th>
              </tr>
            </thead>
            <tbody>
              {transfers.map((transfer, idx) => (
                <tr key={idx} className="border-b border-[rgba(0,255,159,0.1)] hover:bg-[rgba(0,255,159,0.05)]">
                  <td className="p-2 opacity-60">{formatDistanceToNow(transfer.timestamp, { addSuffix: true })}</td>
                  <td className="p-2">
                    <span className="px-2 py-1 bg-[rgba(0,255,159,0.2)] border border-[#00ff9f] rounded text-[10px]">
                      {transfer.type}
                    </span>
                  </td>
                  <td className="p-2 font-mono">{truncateAddress(transfer.from)}</td>
                  <td className="p-2 font-mono">{truncateAddress(transfer.to)}</td>
                  <td className="p-2 text-right glow-text">
                    {transfer.direction === 'IN' ? '+' : '-'}{transfer.amount.toLocaleString()}
                  </td>
                  <td className="p-2 font-mono text-[10px]">{transfer.token || 'SOL'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Bottom Section: Wallet Summaries */}
      <div className="panel glow-border p-4">
        <div className="text-sm uppercase tracking-wider glow-text mb-3 pb-2 border-b border-[rgba(0,255,159,0.3)]">💼 WALLET SUMMARIES • GROUPED BY COUNTERPARTY</div>
        <div className="space-y-4">
          {walletSummaries.map((wallet, idx) => (
            <div key={idx} className="border border-[rgba(0,255,159,0.3)] rounded p-4 bg-[rgba(0,255,159,0.02)]">
              {/* Wallet Header */}
              <div className="flex justify-between items-center mb-3 pb-2 border-b border-[rgba(0,255,159,0.2)]">
                <div className="font-mono text-sm glow-text">{wallet.address}</div>
                <div className="flex gap-4 text-xs">
                  <span className="opacity-60">IN: <span className="text-[#00ff9f]">{wallet.inCount}</span></span>
                  <span className="opacity-60">OUT: <span className="text-[#00ff9f]">{wallet.outCount}</span></span>
                  <span className="opacity-60">TOTAL IN: <span className="text-[#00ff9f] glow-text">{wallet.totalIn.toLocaleString()}</span></span>
                  <span className="opacity-60">TOTAL OUT: <span className="text-[#00ff9f] glow-text">{wallet.totalOut.toLocaleString()}</span></span>
                  <span className="opacity-60">BALANCE: <span className="text-[#00ff9f] glow-text">{wallet.balance.toLocaleString()}</span></span>
                </div>
              </div>

              {/* Wallet Transfers */}
              <div className="overflow-auto overflow-x-auto" style={{maxHeight: '200px'}}>
                <table className="w-full text-xs">
                  <thead className="sticky top-0 bg-[rgba(0,20,40,0.95)]">
                    <tr className="border-b border-[rgba(0,255,159,0.2)] opacity-60">
                      <th className="p-1 text-left uppercase text-[10px]">Time</th>
                      <th className="p-1 text-left uppercase text-[10px]">Type</th>
                      <th className="p-1 text-left uppercase text-[10px]">Direction</th>
                      <th className="p-1 text-right uppercase text-[10px]">Amount</th>
                      <th className="p-1 text-left uppercase text-[10px]">Token</th>
                    </tr>
                  </thead>
                  <tbody>
                    {wallet.transfers
                      .sort((a, b) => b.timestamp - a.timestamp)
                      .map((transfer, tidx) => (
                        <tr key={tidx} className="border-b border-[rgba(0,255,159,0.05)] hover:bg-[rgba(0,255,159,0.03)]">
                          <td className="p-1 opacity-60 text-[10px]">{formatDistanceToNow(transfer.timestamp, { addSuffix: true })}</td>
                          <td className="p-1">
                            <span className="px-1 py-0.5 bg-[rgba(0,255,159,0.1)] border border-[rgba(0,255,159,0.3)] rounded text-[9px]">
                              {transfer.type}
                            </span>
                          </td>
                          <td className="p-1">
                            <span className={`px-1 py-0.5 rounded text-[9px] ${
                              transfer.direction === 'IN' 
                                ? 'bg-[rgba(0,255,159,0.2)] text-[#00ff9f]' 
                                : 'bg-[rgba(255,0,100,0.2)] text-[#ff0064]'
                            }`}>
                              {transfer.direction.toUpperCase()}
                            </span>
                          </td>
                          <td className="p-1 text-right glow-text text-[11px]">
                            {transfer.direction === 'IN' ? '+' : '-'}{transfer.amount.toLocaleString()}
                          </td>
                          <td className="p-1 font-mono text-[9px]">{transfer.token || 'SOL'}</td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Footer */}
      <div className="text-center mt-5 text-xs opacity-60">
        <span className="pulse glow-text">●</span> LIVE MONITORING ACTIVE • AUTO-REFRESH: 30s INTERVAL • GORBAGANA BRIDGE NETWORK v1.0
      </div>
    </div>
  );
}
