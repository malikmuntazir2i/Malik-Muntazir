import React, { useState } from 'react';
import { AlertCircle, Check, Copy, Link2, Share2, X } from 'lucide-react';
import type { CoupleSpace } from '../types/couple';
import { PWAInstallBanner } from './PWAInstallBanner';

interface ShareInviteModalProps {
  couple: CoupleSpace;
  isOpen: boolean;
  onClose: () => void;
}

export const ShareInviteModal: React.FC<ShareInviteModalProps> = ({
  couple,
  isOpen,
  onClose,
}) => {
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);

  if (!isOpen) return null;

  const isDevPreview = window.location.hostname.startsWith('ais-dev-');
  const publicOrigin = isDevPreview
    ? `${window.location.protocol}//${window.location.hostname.replace(/^ais-dev-/, 'ais-pre-')}`
    : window.location.origin;

  const inviteUrl = `${publicOrigin}/?invite=${encodeURIComponent(couple.inviteCode)}`;

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2400);
    } catch {
      setCopiedLink(false);
    }
  };

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(couple.inviteCode);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2400);
    } catch {
      setCopiedCode(false);
    }
  };

  const handleNativeShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: 'atii is princess — Join our couple space',
          text: `Open this link in Chrome or Safari to install our app and connect with ${couple.partnerAName} in "${couple.nickname}".`,
          url: inviteUrl,
        });
      } catch {
        // User cancelled share sheet
      }
    } else {
      await handleCopyLink();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="share-invite-title"
    >
      <div className="bg-white w-full sm:max-w-lg rounded-t-3xl sm:rounded-3xl border border-[#EAE2E0] p-6 sm:p-8 shadow-xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-start justify-between gap-4 mb-5">
          <div>
            <p className="text-xs font-medium text-[#A82848] mb-1">Partner Invite Link</p>
            <h2 id="share-invite-title" className="font-editorial text-2xl font-semibold text-[#1D1718]">
              Connect your partner automatically
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close invite modal"
            className="min-h-[44px] min-w-[44px] -mr-2 -mt-2 rounded-full flex items-center justify-center text-[#6F6164] hover:text-[#1D1718] hover:bg-[#F3EEED] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <p className="text-sm text-[#6F6164] leading-relaxed mb-4">
          Send this link to your partner. Ask her to open it in <strong className="font-semibold text-[#1D1718]">Chrome</strong> (Android) or <strong className="font-semibold text-[#1D1718]">Safari</strong> (iPhone) so she can tap <strong className="font-semibold text-[#1D1718]">Install App</strong>, sign in, and connect to <span className="text-[#1D1718] font-medium">{couple.nickname}</span>.
        </p>

        {isDevPreview && (
          <div className="mb-4 rounded-2xl border border-[#F3D2DA] bg-[#FDF2F4] p-3.5 flex items-start gap-2.5 text-xs text-[#1D1718]">
            <AlertCircle className="w-4 h-4 text-[#A82848] shrink-0 mt-0.5" />
            <p className="leading-relaxed">
              This link points to your public shared app URL so your partner never sees the private preview screen. Make sure you click <strong className="font-semibold">Publish</strong> in the top toolbar so the latest update is live for her.
            </p>
          </div>
        )}

        <div className="bg-[#FAF8F7] border border-[#EAE2E0] rounded-2xl p-4 mb-4">
          <div className="flex items-center justify-between gap-3 mb-2">
            <span className="text-xs font-medium text-[#6F6164] flex items-center gap-1.5">
              <Link2 className="w-3.5 h-3.5" />
              <span>Public Partner Invite Link</span>
            </span>
            <span className="text-xs text-[#6F6164]">
              {couple.status === 'connected' ? `Connected with ${couple.partnerBName}` : 'Waiting for partner'}
            </span>
          </div>
          <p className="font-mono text-xs text-[#1D1718] break-all bg-white border border-[#EAE2E0] rounded-xl px-3 py-2.5 mb-3">
            {inviteUrl}
          </p>
          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={() => void handleCopyLink()}
              className="flex-1 min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#A82848] text-white text-sm font-medium hover:bg-[#8E1F3B] transition-colors cursor-pointer whitespace-nowrap"
            >
              {copiedLink ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
              <span>{copiedLink ? 'Link Copied' : 'Copy Invite Link'}</span>
            </button>
            <button
              type="button"
              onClick={() => void handleNativeShare()}
              className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-white border border-[#EAE2E0] text-[#1D1718] text-sm font-medium hover:bg-[#F3EEED] transition-colors cursor-pointer whitespace-nowrap"
            >
              <Share2 className="w-4 h-4" />
              <span>Share</span>
            </button>
          </div>
        </div>

        <div className="flex items-center justify-between gap-4 border border-[#EAE2E0] rounded-2xl px-4 py-3 mb-5">
          <div>
            <p className="text-xs text-[#6F6164]">Backup Invite Code (if opening from installed app)</p>
            <p className="font-mono text-sm font-semibold text-[#1D1718] tracking-wider">
              {couple.inviteCode}
            </p>
          </div>
          <button
            type="button"
            onClick={() => void handleCopyCode()}
            className="min-h-[40px] px-3.5 py-1.5 rounded-lg border border-[#EAE2E0] text-xs font-medium text-[#1D1718] hover:bg-[#F3EEED] transition-colors cursor-pointer whitespace-nowrap"
          >
            {copiedCode ? 'Copied' : 'Copy Code'}
          </button>
        </div>

        <PWAInstallBanner compact />
      </div>
    </div>
  );
};
