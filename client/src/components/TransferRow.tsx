/**
 * TransferRow Component
 * Displays a single transfer in the table
 * Neo-brutalist design with bold borders and high contrast
 */

import { formatDistanceToNow } from "date-fns";
import type { Transfer } from "@/types/transfer";

interface TransferRowProps {
  transfer: Transfer;
  onClick: () => void;
}

export default function TransferRow({ transfer, onClick }: TransferRowProps) {
  const isIncoming = transfer.direction === 'IN';
  const directionColor = isIncoming ? 'text-cyan-600' : 'text-pink-600';
  const directionBg = isIncoming ? 'bg-cyan-50' : 'bg-pink-50';

  const formatAddress = (address: string) => {
    if (!address) return 'N/A';
    return `${address.slice(0, 4)}...${address.slice(-4)}`;
  };

  const formatAmount = (amount: number) => {
    if (amount === 0) return '0';
    if (amount < 0.000001) return amount.toExponential(2);
    if (amount < 1) return amount.toFixed(6);
    if (amount < 1000) return amount.toFixed(2);
    return amount.toLocaleString(undefined, { maximumFractionDigits: 2 });
  };

  const timeAgo = formatDistanceToNow(new Date(transfer.timestamp), {
    addSuffix: true,
  });

  return (
    <div
      onClick={onClick}
      className={`grid grid-cols-12 gap-4 p-4 cursor-pointer hover:bg-gray-50 transition-colors ${directionBg} border-l-[4px] ${isIncoming ? 'border-cyan-500' : 'border-pink-500'}`}
    >
      {/* Time */}
      <div className="col-span-2 font-mono text-xs">
        {timeAgo}
      </div>

      {/* Type */}
      <div className="col-span-1">
        <span className={`inline-block px-2 py-1 text-[10px] font-bold uppercase border-[2px] border-black ${transfer.type === 'SOL' ? 'bg-purple-200' : 'bg-green-200'}`}>
          {transfer.type}
        </span>
      </div>

      {/* From */}
      <div className="col-span-3 font-mono text-xs truncate" title={transfer.from}>
        {formatAddress(transfer.from)}
      </div>

      {/* To */}
      <div className="col-span-3 font-mono text-xs truncate" title={transfer.to}>
        {formatAddress(transfer.to)}
      </div>

      {/* Amount */}
      <div className={`col-span-2 font-mono text-sm font-bold ${directionColor}`}>
        {isIncoming ? '+' : '-'}{formatAmount(transfer.amount)}
      </div>

      {/* Token */}
      <div className="col-span-1 font-mono text-xs font-bold truncate" title={transfer.token}>
        {transfer.token}
      </div>
    </div>
  );
}
