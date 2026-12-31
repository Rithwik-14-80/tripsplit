import { useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowRight, CheckCircle2, Copy, QrCode, RotateCcw, Smartphone } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import type { DebtTransfer, Member } from '../../types';
import { buildUpiUri, validateUpiId } from '../../utils/finance';
import { formatMoney } from '../../utils/format';
import { Avatar } from '../ui/Avatar';
import { useToast } from '../ui/ToastProvider';
import { useMotionSettings } from './MotionContext';
import { TactileButton } from './TactileButton';

interface FlipSettlementPassProps {
  transfer: DebtTransfer;
  fromMember?: Member;
  toMember?: Member;
  currency: string;
  currencyCode: string;
  tripName: string;
  busy?: boolean;
  onMarkPaid: (transfer: DebtTransfer) => Promise<void>;
}

/**
 * Two-sided 3D boarding-pass settlement card.
 * Front: Payer -> Payee, tabular amount, Open UPI App, Flip for QR.
 * Back: Perfectly flat pure-white QR scan face (zero 3D skew once settled) for reliable scanning.
 */
export function FlipSettlementPass({
  transfer,
  fromMember,
  toMember,
  currency,
  currencyCode,
  tripName,
  busy = false,
  onMarkPaid,
}: FlipSettlementPassProps) {
  const { reducedMotion } = useMotionSettings();
  const { showToast } = useToast();
  const [flipped, setFlipped] = useState(false);

  const fromName = fromMember?.displayName || 'Member';
  const toName = toMember?.displayName || 'Member';
  const hasValidUpi = Boolean(toMember?.upiId && validateUpiId(toMember.upiId));

  const upiUri = hasValidUpi
    ? buildUpiUri({
        pa: toMember!.upiId,
        pn: toName,
        am: transfer.amount,
        cu: currencyCode,
        tn: `${tripName} - ${fromName} to ${toName}`,
      })
    : '';

  const handleCopyUpi = async () => {
    if (!toMember?.upiId) return;
    try {
      await navigator.clipboard.writeText(toMember.upiId);
      showToast(`Copied ${toMember.upiId}`);
    } catch {
      showToast('Could not copy UPI ID', { variant: 'error' });
    }
  };

  // Reduced-motion mode swaps faces cleanly with zero 3D rotation
  if (reducedMotion) {
    return (
      <div className="ticket-card overflow-hidden rounded-2xl">
        {!flipped ? (
          <PassFront
            fromMember={fromMember}
            toMember={toMember}
            fromName={fromName}
            toName={toName}
            amount={transfer.amount}
            currency={currency}
            hasValidUpi={hasValidUpi}
            upiUri={upiUri}
            busy={busy}
            onFlip={() => setFlipped(true)}
            onMarkPaid={() => void onMarkPaid(transfer)}
          />
        ) : (
          <PassBack
            toName={toName}
            upiId={toMember?.upiId || ''}
            upiUri={upiUri}
            amount={transfer.amount}
            currency={currency}
            busy={busy}
            onCopy={handleCopyUpi}
            onFlipBack={() => setFlipped(false)}
            onMarkPaid={() => void onMarkPaid(transfer)}
          />
        )}
      </div>
    );
  }

  return (
    <div className="perspective-1200">
      <motion.div
        animate={{ rotateY: flipped ? 180 : 0 }}
        transition={{
          type: 'spring',
          stiffness: 240,
          damping: 26,
          mass: 0.85,
        }}
        className="preserve-3d relative grid w-full"
        style={{ transformOrigin: 'center center' }}
      >
        {/* Front Face */}
        <div
          className="backface-hidden ticket-card col-start-1 row-start-1 overflow-hidden rounded-2xl"
          style={{
            pointerEvents: flipped ? 'none' : 'auto',
          }}
        >
          <PassFront
            fromMember={fromMember}
            toMember={toMember}
            fromName={fromName}
            toName={toName}
            amount={transfer.amount}
            currency={currency}
            hasValidUpi={hasValidUpi}
            upiUri={upiUri}
            busy={busy}
            onFlip={() => setFlipped(true)}
            onMarkPaid={() => void onMarkPaid(transfer)}
          />
        </div>

        {/* Back Face — flat 180deg scan plane so QR is never skewed at rest */}
        <div
          className="backface-hidden rotate-y-180 col-start-1 row-start-1 overflow-hidden rounded-2xl border-[1.5px] border-[#1B1917] bg-[#FFFFFF] shadow-ticket"
          style={{
            pointerEvents: flipped ? 'auto' : 'none',
          }}
        >
          <PassBack
            toName={toName}
            upiId={toMember?.upiId || ''}
            upiUri={upiUri}
            amount={transfer.amount}
            currency={currency}
            busy={busy}
            onCopy={handleCopyUpi}
            onFlipBack={() => setFlipped(false)}
            onMarkPaid={() => void onMarkPaid(transfer)}
          />
        </div>
      </motion.div>
    </div>
  );
}

function PassFront({
  fromMember,
  toMember,
  fromName,
  toName,
  amount,
  currency,
  hasValidUpi,
  upiUri,
  busy,
  onFlip,
  onMarkPaid,
}: {
  fromMember?: Member;
  toMember?: Member;
  fromName: string;
  toName: string;
  amount: number;
  currency: string;
  hasValidUpi: boolean;
  upiUri: string;
  busy: boolean;
  onFlip: () => void;
  onMarkPaid: () => void;
}) {
  return (
    <div className="flex h-full flex-col">
      {/* Top stub bar */}
      <div className="flex items-center justify-between border-b border-[var(--hairline)] bg-[#EAE2D3]/70 px-4 py-1.5 dark:bg-[#262F2B]">
        <span className="font-mono text-[10px] font-semibold tracking-[0.12em] text-[#635B51] uppercase dark:text-[#A69E92]">
          Payment Slip
        </span>
        <span className="font-mono text-[10px] font-semibold tracking-[0.1em] text-[#1B4332] uppercase dark:text-[#4EA882]">
          {hasValidUpi ? 'UPI Ready' : 'Manual'}
        </span>
      </div>

      {/* Main transfer line */}
      <div className="px-4 py-3.5">
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 flex-1 items-center gap-2">
            <Avatar name={fromName} color={fromMember?.avatarColor} size="sm" />
            <div className="min-w-0">
              <p className="truncate font-display text-sm font-bold leading-tight text-[#1B1917] dark:text-[#F3EDE2]">
                {fromName}
              </p>
              <p className="font-mono text-[9px] tracking-[0.06em] text-[#635B51] uppercase dark:text-[#A69E92]">
                Pays
              </p>
            </div>
            <ArrowRight className="h-3.5 w-3.5 shrink-0 text-[#C84B31] dark:text-[#E07A5F]" />
            <Avatar name={toName} color={toMember?.avatarColor} size="sm" />
            <div className="min-w-0">
              <p className="truncate font-display text-sm font-bold leading-tight text-[#1B1917] dark:text-[#F3EDE2]">
                {toName}
              </p>
              <p className="font-mono text-[9px] tracking-[0.06em] text-[#635B51] uppercase dark:text-[#A69E92]">
                Gets
              </p>
            </div>
          </div>
          <div className="shrink-0 pl-2 text-right">
            <p className="font-money text-base font-semibold whitespace-nowrap text-[#1B4332] sm:text-lg dark:text-[#4EA882]">
              {formatMoney(amount, currency, { exact: true })}
            </p>
          </div>
        </div>
      </div>

      {/* Dashed tear-line with side cutouts */}
      <div className="perforated-x px-4 py-3">
        <div className="flex flex-wrap gap-2">
          {hasValidUpi && (
            <>
              <a
                href={upiUri}
                className="btn-tactile inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border-[1.5px] border-[#1B1917] border-b-4 border-b-[#0D241B] bg-[#1B4332] px-3 py-2 text-xs font-semibold text-[#FFFDF8] hover:bg-[#23533E] dark:border-[#080B09] dark:border-b-[#133526] dark:bg-[#2D6A4F]"
              >
                <Smartphone className="h-3.5 w-3.5" />
                Open UPI App
              </a>
              <TactileButton variant="paper" size="sm" onClick={onFlip}>
                <QrCode className="h-3.5 w-3.5" />
                Flip for QR
              </TactileButton>
            </>
          )}
          <TactileButton
            variant={hasValidUpi ? 'brass' : 'pine'}
            size="sm"
            disabled={busy}
            onClick={onMarkPaid}
            className={!hasValidUpi ? 'flex-1' : ''}
          >
            <CheckCircle2 className="h-3.5 w-3.5" />
            {busy ? 'Stamping...' : 'Mark Paid'}
          </TactileButton>
        </div>

        {!hasValidUpi && (
          <p className="mt-2 text-[11px] text-[#635B51] dark:text-[#A69E92]">
            Add {toName}&apos;s UPI ID in the Group tab to pay with UPI or QR.
          </p>
        )}
      </div>
    </div>
  );
}

function PassBack({
  toName,
  upiId,
  upiUri,
  amount,
  currency,
  busy,
  onCopy,
  onFlipBack,
  onMarkPaid,
}: {
  toName: string;
  upiId: string;
  upiUri: string;
  amount: number;
  currency: string;
  busy: boolean;
  onCopy: () => void;
  onFlipBack: () => void;
  onMarkPaid: () => void;
}) {
  return (
    <div className="flex h-full flex-col bg-[#FFFFFF] p-4 text-[#1B1917]">
      <div className="flex items-center justify-between gap-2">
        <div>
          <p className="font-mono text-[10px] font-semibold tracking-[0.14em] text-[#1B4332] uppercase">
            Scan to Pay
          </p>
          <p className="font-display text-base font-bold text-[#1B1917]">{toName}</p>
        </div>
        <button
          type="button"
          onClick={onFlipBack}
          className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[#1B1917]/20 bg-[#F4EFE4] px-2.5 py-1 text-[11px] font-semibold text-[#1B1917] transition hover:bg-[#EAE2D3]"
        >
          <RotateCcw className="h-3 w-3" />
          Back
        </button>
      </div>

      <div className="my-3 flex flex-col items-center gap-2 rounded-xl border border-[#1B1917]/15 bg-[#FFFFFF] p-3">
        <QRCodeSVG
          value={upiUri}
          size={156}
          level="M"
          marginSize={2}
          bgColor="#FFFFFF"
          fgColor="#1B1917"
        />
        <p className="font-money text-lg font-semibold text-[#1B1917]">
          {formatMoney(amount, currency, { exact: true })}
        </p>
        <button
          type="button"
          onClick={onCopy}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#1B1917]/20 bg-[#F4EFE4] px-3 py-1 font-mono text-[11px] font-medium text-[#1B1917] transition hover:bg-[#EAE2D3]"
        >
          {upiId}
          <Copy className="h-3 w-3" />
        </button>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <a
          href={upiUri}
          className="btn-tactile inline-flex items-center justify-center gap-1.5 rounded-xl border-[1.5px] border-[#1B1917] border-b-[3px] bg-[#FFFDF8] px-3 py-2 text-xs font-semibold text-[#1B1917] hover:bg-[#F4EFE4]"
        >
          <Smartphone className="h-3.5 w-3.5" />
          Open UPI
        </a>
        <button
          type="button"
          disabled={busy}
          onClick={onMarkPaid}
          className="btn-tactile inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border-[1.5px] border-[#1B1917] border-b-[3px] border-b-[#123D2D] bg-[#246A4F] px-3 py-2 text-xs font-semibold text-[#FFFDF8] hover:bg-[#1E5B43] disabled:opacity-50"
        >
          <CheckCircle2 className="h-3.5 w-3.5" />
          {busy ? 'Saving...' : 'Mark Paid'}
        </button>
      </div>
    </div>
  );
}
