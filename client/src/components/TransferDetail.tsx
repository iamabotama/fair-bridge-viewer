/**
 * TransferDetail Component
 * Modal overlay showing full transaction details
 * Neo-brutalist design: Overlapping card with chunky borders
 */

import { X, ExternalLink, Copy } from "lucide-react";
import { toast } from "sonner";
import type { TransferDisplay } from "@/types/transfer";
import { cn, copyToClipboard, formatFullTimestamp, formatSolAmount, formatTokenAmount, getSolscanUrl, getSolscanAddressUrl } from "@/lib/utils";
import { Button } from "@/components/ui/button";

interface TransferDetailProps {
  transfer: TransferDisplay | null;
  onClose: () => void;
}

export default function TransferDetail({ transfer, onClose }: TransferDetailProps) {
  if (!transfer) return null;
  
  const isIncoming = transfer.type === 'incoming';
  const displayAmount = transfer.transferType === 'SOL' 
    ? formatSolAmount(transfer.amount) 
    : formatTokenAmount(transfer.amount);
  
  const handleCopy = async (text: string, label: string) => {
    const success = await copyToClipboard(text);
    if (success) {
      toast.success(`${label} copied to clipboard`);
    } else {
      toast.error('Failed to copy');
    }
  };
  
  const openInExplorer = (signature: string) => {
    window.open(`https://solscan.io/tx/${signature}`, '_blank');
  };
  
  return (
    <div 
      className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4"
      onClick={onClose}
    >
      <div 
        className="bg-background brutalist-border max-w-2xl w-full max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="brutalist-border border-b-3 p-6 flex items-center justify-between">
          <h2 className="text-2xl font-bold">Transfer Details</h2>
          <button
            onClick={onClose}
            className="p-2 hover:bg-muted transition-colors"
          >
            <X className="w-6 h-6" />
          </button>
        </div>
        
        {/* Content */}
        <div className="p-6 space-y-6">
          {/* Transfer Type Badge */}
          <div className="flex items-center gap-3">
            <div className={cn(
              "brutalist-border px-4 py-2 font-bold uppercase tracking-wide",
              isIncoming ? "bg-primary text-primary-foreground" : "bg-accent text-accent-foreground"
            )}>
              {isIncoming ? 'Incoming' : 'Outgoing'} Transfer
            </div>
            <div className="brutalist-border px-4 py-2 font-bold mono">
              {transfer.transferType}
            </div>
          </div>
          
          {/* Amount */}
          <div>
            <label className="text-sm text-muted-foreground uppercase tracking-wide font-semibold">Amount</label>
            <div className={cn(
              "text-4xl font-bold mono mt-2",
              isIncoming ? "text-primary" : "text-accent"
            )}>
              {isIncoming ? '+' : '-'} {displayAmount} {transfer.transferType}
            </div>
          </div>
          
          {/* Signature */}
          <div>
            <label className="text-sm text-muted-foreground uppercase tracking-wide font-semibold">Transaction Signature</label>
            <div className="flex items-center gap-2 mt-2">
              <code className="mono text-sm break-all flex-1 bg-muted p-3 brutalist-border">
                {transfer.signature}
              </code>
              <Button
                variant="outline"
                size="icon"
                onClick={() => handleCopy(transfer.signature, 'Signature')}
                className="brutalist-border"
              >
                <Copy className="w-4 h-4" />
              </Button>
              <Button
                variant="outline"
                size="icon"
                onClick={() => openInExplorer(transfer.signature)}
                className="brutalist-border"
              >
                <ExternalLink className="w-4 h-4" />
              </Button>
            </div>
          </div>
          
          {/* From Address */}
          <div>
            <label className="text-sm text-muted-foreground uppercase tracking-wide font-semibold">From</label>
            <div className="flex items-center gap-2 mt-2">
              <code className="mono text-sm break-all flex-1 bg-muted p-3 brutalist-border">
                {transfer.from}
              </code>
              <Button
                variant="outline"
                size="icon"
                onClick={() => handleCopy(transfer.from, 'From address')}
                className="brutalist-border"
              >
                <Copy className="w-4 h-4" />
              </Button>
            </div>
          </div>
          
          {/* To Address */}
          <div>
            <label className="text-sm text-muted-foreground uppercase tracking-wide font-semibold">To</label>
            <div className="flex items-center gap-2 mt-2">
              <code className="mono text-sm break-all flex-1 bg-muted p-3 brutalist-border">
                {transfer.to}
              </code>
              <Button
                variant="outline"
                size="icon"
                onClick={() => handleCopy(transfer.to, 'To address')}
                className="brutalist-border"
              >
                <Copy className="w-4 h-4" />
              </Button>
            </div>
          </div>
          
          {/* Token Mint (if token transfer) */}
          {transfer.token && (
            <div>
              <label className="text-sm text-muted-foreground uppercase tracking-wide font-semibold">Token Mint</label>
              <div className="flex items-center gap-2 mt-2">
                <code className="mono text-sm break-all flex-1 bg-muted p-3 brutalist-border">
                  {transfer.token}
                </code>
                <Button
                  variant="outline"
                  size="icon"
                  onClick={() => handleCopy(transfer.token!, 'Token mint')}
                  className="brutalist-border"
                >
                  <Copy className="w-4 h-4" />
                </Button>
              </div>
            </div>
          )}
          
          {/* Metadata Grid */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-sm text-muted-foreground uppercase tracking-wide font-semibold">Timestamp</label>
              <div className="mono text-sm mt-2">{formatFullTimestamp(transfer.timestamp)}</div>
            </div>
            
            <div>
              <label className="text-sm text-muted-foreground uppercase tracking-wide font-semibold">Slot</label>
              <div className="mono text-sm mt-2">{transfer.slot.toLocaleString()}</div>
            </div>
            
            <div className="col-span-2">
              <label className="text-sm text-muted-foreground uppercase tracking-wide font-semibold">Source</label>
              <div className="text-sm mt-2">{transfer.source.replace(/_/g, ' ')}</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
