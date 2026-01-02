/**
 * TransferRow Component
 * Neo-brutalist design: Bold borders, monospace data, directional arrows
 */

import { ArrowDownLeft, ArrowUpRight, Copy } from "lucide-react";
import { toast } from "sonner";
import type { TransferDisplay } from "@/types/transfer";
import { cn, copyToClipboard, formatTimestamp, formatSolAmount, shortenAddress, formatTokenAmount } from "@/lib/utils";

interface TransferRowProps {
  transfer: TransferDisplay;
  onClick: () => void;
}

export default function TransferRow({ transfer, onClick }: TransferRowProps) {
  const isIncoming = transfer.type === 'incoming';
  const displayAmount = transfer.transferType === 'SOL' 
    ? formatSolAmount(transfer.amount) 
    : formatTokenAmount(transfer.amount);
  
  const handleCopy = async (e: React.MouseEvent, text: string, label: string) => {
    e.stopPropagation();
    const success = await copyToClipboard(text);
    if (success) {
      toast.success(`${label} copied to clipboard`);
    } else {
      toast.error('Failed to copy');
    }
  };
  
  return (
    <tr 
      onClick={onClick}
      className="brutalist-border border-b-3 hover:bg-muted/50 cursor-pointer transition-all duration-100 stamp-hover group"
    >
      {/* Signature */}
      <td className="px-4 py-3">
        <div className="flex items-center gap-2">
          <code className="mono text-sm">
            {shortenAddress(transfer.signature, 6)}
          </code>
          <button
            onClick={(e) => handleCopy(e, transfer.signature, 'Signature')}
            className="opacity-0 group-hover:opacity-100 transition-opacity"
          >
            <Copy className="w-3 h-3" />
          </button>
        </div>
      </td>
      
      {/* Time */}
      <td className="px-4 py-3 text-sm text-muted-foreground">
        {formatTimestamp(transfer.timestamp)}
      </td>
      
      {/* Action/Type */}
      <td className="px-4 py-3">
        <div className="flex items-center gap-2">
          {isIncoming ? (
            <ArrowUpRight className="w-5 h-5" style={{ color: 'oklch(0.75 0.15 195)' }} />
          ) : (
            <ArrowDownLeft className="w-5 h-5" style={{ color: 'oklch(0.65 0.25 350)' }} />
          )}
          <span className={cn(
            "font-semibold text-sm uppercase tracking-wide",
            isIncoming ? "text-primary" : "text-accent"
          )}>
            {isIncoming ? 'IN' : 'OUT'}
          </span>
        </div>
      </td>
      
      {/* From */}
      <td className="px-4 py-3">
        <div className="flex items-center gap-2">
          <code className="mono text-sm">
            {shortenAddress(transfer.from)}
          </code>
          <button
            onClick={(e) => handleCopy(e, transfer.from, 'From address')}
            className="opacity-0 group-hover:opacity-100 transition-opacity"
          >
            <Copy className="w-3 h-3" />
          </button>
        </div>
      </td>
      
      {/* To */}
      <td className="px-4 py-3">
        <div className="flex items-center gap-2">
          <code className="mono text-sm">
            {shortenAddress(transfer.to)}
          </code>
          <button
            onClick={(e) => handleCopy(e, transfer.to, 'To address')}
            className="opacity-0 group-hover:opacity-100 transition-opacity"
          >
            <Copy className="w-3 h-3" />
          </button>
        </div>
      </td>
      
      {/* Amount */}
      <td className="px-4 py-3">
        <div className="text-right">
          <div className={cn(
            "font-bold mono text-base",
            isIncoming ? "text-primary" : "text-accent"
          )}>
            {isIncoming ? '+' : '-'} {displayAmount}
          </div>
          <div className="text-xs text-muted-foreground mono">
            {transfer.transferType}
          </div>
        </div>
      </td>
      
      {/* Source */}
      <td className="px-4 py-3 text-sm text-muted-foreground">
        {transfer.source.replace(/_/g, ' ')}
      </td>
    </tr>
  );
}
