import { BookOpen, CloudOff, RefreshCw, Wifi } from 'lucide-react';
import type { SyncStatus } from '../types';

export function SyncStatusPill({ status }: { status: SyncStatus }) {
  if (status === 'demo') {
    return (
      <span
        title="Practice mode — saved right on this phone."
        className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full border border-[#A86D14] bg-[#F7EACD] px-2.5 py-0.5 font-mono text-[10px] font-semibold tracking-[0.04em] text-[#7A4E0B] uppercase dark:border-[#E5A93D]/60 dark:bg-[#382B14] dark:text-[#E5B863]"
      >
        <BookOpen className="h-3 w-3 shrink-0" />
        Demo
      </span>
    );
  }

  if (status === 'offline') {
    return (
      <span
        title="No internet right now. Your changes are safely saved on this phone."
        className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full border border-[#A63232] bg-[#F5DEDE] px-2.5 py-0.5 font-mono text-[10px] font-semibold text-[#872525] dark:border-[#DF6B6B]/60 dark:bg-[#361D1D] dark:text-[#E18E8E]"
      >
        <CloudOff className="h-3 w-3 shrink-0" />
        Offline (saved on phone)
      </span>
    );
  }

  if (status === 'syncing') {
    return (
      <span
        title="Saving your latest changes..."
        className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full border border-[#3A5A6E] bg-[#DFE8ED] px-2.5 py-0.5 font-mono text-[10px] font-semibold text-[#284252] dark:border-[#8FB4CB]/60 dark:bg-[#1F2D36] dark:text-[#8FB4CB]"
      >
        <RefreshCw className="h-3 w-3 shrink-0 animate-spin" />
        Saving...
      </span>
    );
  }

  return (
    <span
      title="Connected and up to date."
      className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full border border-[#1B4332] bg-[#DCE8E1] px-2.5 py-0.5 font-mono text-[10px] font-semibold text-[#1B4332] dark:border-[#4EA882]/60 dark:bg-[#1E3329] dark:text-[#7BC4A3]"
    >
      <Wifi className="h-3 w-3 shrink-0" />
      Online
    </span>
  );
}
