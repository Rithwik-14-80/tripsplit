import { CheckCircle2, Copy, ExternalLink, X } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { buildUpiUri } from '../utils/finance';
import { formatMoney } from '../utils/format';
import { useToast } from './ui/ToastProvider';
import { TactileButton } from './ui3d';

export function UpiQrModal({
  open,
  onClose,
  payeeName,
  payeeUpiId,
  payerName,
  amount,
  currency,
  currencyCode = 'INR',
  tripName,
  onMarkPaid,
}: {
  open: boolean;
  onClose: () => void;
  payeeName: string;
  payeeUpiId: string;
  payerName: string;
  amount: number;
  currency: string;
  currencyCode?: string;
  tripName: string;
  onMarkPaid: () => void;
}) {
  const { showToast } = useToast();
  if (!open) return null;

  const upiUri = buildUpiUri({
    pa: payeeUpiId,
    pn: payeeName,
    am: amount,
    cu: currencyCode,
    tn: `${tripName} - ${payerName} to ${payeeName}`,
  });

  const handleCopyUpi = async () => {
    try {
      await navigator.clipboard.writeText(payeeUpiId);
      showToast('Copied UPI ID');
    } catch {
      showToast('Could not copy UPI ID', { variant: 'error' });
    }
  };

  return (
    <div
      className="fixed inset-0 z-[1100] flex items-center justify-center bg-[#1B1917]/60 p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Pay via UPI QR Code"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-sm rounded-3xl border-[1.5px] border-[#1B1917] bg-[#FFFDF8] p-6 text-[#1B1917] shadow-dock"
      >
        <div className="flex items-start justify-between">
          <div>
            <p className="font-mono text-[10px] font-semibold tracking-[0.14em] text-[#1B4332] uppercase">
              UPI Payment Stub
            </p>
            <h3 className="mt-0.5 font-display text-lg font-bold">Pay {payeeName}</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl border border-[#1B1917]/20 text-[#635B51] transition hover:bg-[#EAE2D3]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 flex flex-col items-center rounded-2xl border-[1.5px] border-[#1B1917]/20 bg-[#FFFFFF] p-5">
          <QRCodeSVG
            value={upiUri}
            size={210}
            level="M"
            marginSize={3}
            bgColor="#FFFFFF"
            fgColor="#1B1917"
            className="h-auto w-full max-w-[210px]"
          />
          <p className="font-money mt-3 text-2xl font-semibold text-[#1B1917]">
            {formatMoney(amount, currency, { exact: true })}
          </p>
          <button
            type="button"
            onClick={() => void handleCopyUpi()}
            className="mt-1 inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#1B1917]/20 bg-[#F4EFE4] px-3 py-1 font-mono text-xs font-medium text-[#1B1917] transition hover:bg-[#EAE2D3]"
          >
            <span>{payeeUpiId}</span>
            <Copy className="h-3 w-3" />
          </button>
        </div>

        <p className="mt-3 text-center text-[11px] leading-snug text-[#635B51]">
          Works with GPay, PhonePe, Paytm, and BHIM. Tap <strong>Mark Paid</strong> once completed.
        </p>

        <div className="mt-4 grid grid-cols-2 gap-2.5">
          <a
            href={upiUri}
            className="btn-tactile flex items-center justify-center gap-1.5 rounded-xl border-[1.5px] border-[#1B1917] border-b-[3px] bg-[#FFFDF8] px-3 py-2.5 text-xs font-semibold text-[#1B1917] transition hover:bg-[#F4EFE4]"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            Open App
          </a>
          <TactileButton
            variant="emerald"
            size="sm"
            onClick={() => {
              onMarkPaid();
              onClose();
            }}
          >
            <CheckCircle2 className="h-3.5 w-3.5" />
            Mark Paid
          </TactileButton>
        </div>
      </div>
    </div>
  );
}
