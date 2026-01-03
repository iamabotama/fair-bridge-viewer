/**
 * TransferDetail Component
 * Modal showing detailed transfer information
 * Neo-brutalist design with bold borders
 */

import { X, Copy, ExternalLink } from "lucide-react";
import { format } from "date-fns";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import type { Transfer } from "@/types/transfer";

interface TransferDetailProps {
  transfer: Transfer;
  onClose: () => void;
}

export default function TransferDetail({ transfer, onClose }: TransferDetailProps) {
  const isIncoming = transfer.direction === 'IN';
  const directionColor = isIncoming ? 'bg-cyan-500' : 'bg-pink-500';

  const copyToClipboard = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast.success(`${label} copied!`);
    } catch (err) {
      toast.error('Failed to copy');
    }
  };

  const formatAmount = (amount: number) => {
    if (amount === 0) return '0';
    if (amount < 0.000001) return amount.toExponential(6);
    if (amount < 1) return amount.toFixed(9);
    return amount.toLocaleString(undefined, { maximumFractionDigits: 9 });
  };

  const fullDate = format(new Date(transfer.timestamp * 1000), 'PPpp');

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50" onClick={onClose}>
      <div
        className="bg-white border-[4px] border-black max-w-2xl w-full max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className={`${directionColor} p-6 border-b-[4px] border-black flex items-center justify-between`}>
          <h2 className="font-black text-2xl uppercase text-white">
            Transfer Details
          </h2>
          <Button
            onClick={onClose}
            variant="ghost"
            size="icon"
            className="text-white hover:bg-white/20"
          >
            <X className="h-6 w-6" />
          </Button>
        </div>

        {/* Content */}
        <div className="p-6 space-y-6">
          {/* Direction Badge */}
          <div className="flex items-center gap-3">
            <span className={`px-4 py-2 font-bold text-lg uppercase border-[3px] border-black ${isIncoming ? 'bg-cyan-200' : 'bg-pink-200'}`}>
              {isIncoming ? '↓ Incoming' : '↑ Outgoing'}
            </span>
            <span className={`px-4 py-2 font-bold text-lg uppercase border-[3px] border-black ${transfer.type === 'SOL' ? 'bg-purple-200' : 'bg-green-200'}`}>
              {transfer.type}
            </span>
          </div>

          {/* Amount */}
          <div className="border-[3px] border-black p-4 bg-gray-50">
            <div className="text-sm font-bold uppercase mb-1">Amount</div>
            <div className={`text-3xl font-black font-mono ${isIncoming ? 'text-cyan-600' : 'text-pink-600'}`}>
              {isIncoming ? '+' : '-'}{formatAmount(transfer.amount)} {transfer.token}
            </div>
          </div>

          {/* Timestamp */}
          <div className="border-[3px] border-black p-4">
            <div className="text-sm font-bold uppercase mb-1">Timestamp</div>
            <div className="font-mono text-sm">{fullDate}</div>
          </div>

          {/* From Address */}
          <div className="border-[3px] border-black p-4">
            <div className="text-sm font-bold uppercase mb-2">From</div>
            <div className="flex items-center gap-2">
              <code className="font-mono text-xs flex-1 break-all bg-gray-100 p-2">
                {transfer.from}
              </code>
              <Button
                size="sm"
                variant="outline"
                onClick={() => copyToClipboard(transfer.from, 'From address')}
                className="border-[2px] border-black"
              >
                <Copy className="h-4 w-4" />
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => window.open(`https://solscan.io/account/${transfer.from}`, '_blank')}
                className="border-[2px] border-black"
              >
                <ExternalLink className="h-4 w-4" />
              </Button>
            </div>
          </div>

          {/* To Address */}
          <div className="border-[3px] border-black p-4">
            <div className="text-sm font-bold uppercase mb-2">To</div>
            <div className="flex items-center gap-2">
              <code className="font-mono text-xs flex-1 break-all bg-gray-100 p-2">
                {transfer.to}
              </code>
              <Button
                size="sm"
                variant="outline"
                onClick={() => copyToClipboard(transfer.to, 'To address')}
                className="border-[2px] border-black"
              >
                <Copy className="h-4 w-4" />
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => window.open(`https://solscan.io/account/${transfer.to}`, '_blank')}
                className="border-[2px] border-black"
              >
                <ExternalLink className="h-4 w-4" />
              </Button>
            </div>
          </div>

          {/* Signature */}
          <div className="border-[3px] border-black p-4">
            <div className="text-sm font-bold uppercase mb-2">Transaction Signature</div>
            <div className="flex items-center gap-2">
              <code className="font-mono text-xs flex-1 break-all bg-gray-100 p-2">
                {transfer.signature}
              </code>
              <Button
                size="sm"
                variant="outline"
                onClick={() => copyToClipboard(transfer.signature, 'Signature')}
                className="border-[2px] border-black"
              >
                <Copy className="h-4 w-4" />
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => window.open(`https://solscan.io/tx/${transfer.signature}`, '_blank')}
                className="border-[2px] border-black"
              >
                <ExternalLink className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="p-6 border-t-[4px] border-black bg-gray-50 flex justify-end">
          <Button
            onClick={onClose}
            className="bg-black text-white border-[3px] border-black hover:bg-gray-800 font-bold uppercase px-8"
          >
            Close
          </Button>
        </div>
      </div>
    </div>
  );
}
