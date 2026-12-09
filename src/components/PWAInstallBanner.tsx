import React, { useState } from 'react';
import { Check, Copy, Download, ExternalLink, Share2, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallBannerProps {
  compact?: boolean;
}

export const PWAInstallBanner: React.FC<PWAInstallBannerProps> = ({ compact = false }) => {
  const { isInstallable, isInstalled, isIOS, isInAppBrowser, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);

  if (isInstalled) {
    return null;
  }

  const isDevPreview =
    typeof window !== 'undefined' && window.location.hostname.startsWith('ais-dev-');
  const shareableUrl =
    typeof window === 'undefined'
      ? ''
      : isDevPreview
      ? `${window.location.protocol}//${window.location.hostname.replace(/^ais-dev-/, 'ais-pre-')}${window.location.search}`
      : window.location.href;

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(shareableUrl);
      setCopiedUrl(true);
      setTimeout(() => setCopiedUrl(false), 2400);
    } catch {
      setCopiedUrl(false);
    }
  };

  if (isInAppBrowser) {
    return (
      <div className="rounded-2xl border border-[#F3D2DA] bg-[#FDF2F4] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-2.5 text-xs text-[#1D1718]">
          <ExternalLink className="w-4 h-4 text-[#A82848] shrink-0 mt-0.5" />
          <p className="leading-relaxed">
            To install this app on your phone&apos;s Home Screen, tap <strong className="font-semibold">⋮</strong> or the Share menu and choose <strong className="font-semibold">Open in Chrome</strong> (Android) or <strong className="font-semibold">Open in Safari</strong> (iPhone).
          </p>
        </div>
        <button
          type="button"
          onClick={() => void handleCopyUrl()}
          className="min-h-[40px] px-3.5 py-2 rounded-xl bg-white border border-[#F3D2DA] text-xs font-medium text-[#A82848] hover:bg-[#FAF8F7] transition-colors inline-flex items-center justify-center gap-1.5 shrink-0 cursor-pointer"
        >
          {copiedUrl ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
          <span>{copiedUrl ? 'Link Copied' : 'Copy Link for Chrome/Safari'}</span>
        </button>
      </div>
    );
  }

  return (
    <>
      <div
        className={`rounded-2xl border border-[#EAE2E0] bg-white ${
          compact ? 'p-3.5' : 'p-4'
        } flex flex-col sm:flex-row sm:items-center justify-between gap-3`}
      >
        <div className="flex items-start gap-3">
          <div className="w-9 h-9 rounded-xl bg-[#FDF2F4] text-[#A82848] flex items-center justify-center shrink-0">
            <Smartphone className="w-4 h-4" />
          </div>
          <div className="text-xs">
            <p className="font-semibold text-[#1D1718]">
              Install &ldquo;atii is princess&rdquo; on your phone
            </p>
            <p className="text-[#6F6164] mt-0.5 leading-relaxed">
              Add it to your phone&apos;s Home Screen to chat, play games, and receive live partner GIF alerts like a native app.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {isInstallable ? (
            <button
              type="button"
              onClick={() => void install()}
              className="min-h-[42px] px-4 py-2 rounded-xl bg-[#1D1718] text-white text-xs font-medium hover:bg-black transition-colors inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Install App</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setShowGuide(true)}
              className="min-h-[42px] px-4 py-2 rounded-xl bg-[#1D1718] text-white text-xs font-medium hover:bg-black transition-colors inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              {isIOS ? <Share2 className="w-3.5 h-3.5" /> : <Download className="w-3.5 h-3.5" />}
              <span>{isIOS ? 'Add to iPhone Home Screen' : 'How to Install App'}</span>
            </button>
          )}
        </div>
      </div>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="install-guide-title"
        >
          <div className="bg-white w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl border border-[#EAE2E0] p-6 shadow-xl">
            <div className="flex items-start justify-between gap-4 mb-4">
              <div>
                <p className="text-xs font-medium text-[#A82848] mb-0.5">Install App</p>
                <h3 id="install-guide-title" className="font-editorial text-2xl font-semibold text-[#1D1718]">
                  Add to your Phone Home Screen
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Close install guide"
                className="min-h-[40px] min-w-[40px] rounded-full flex items-center justify-center text-[#6F6164] hover:bg-[#F3EEED] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {isIOS ? (
              <ol className="space-y-3 text-sm text-[#1D1718] mb-5 list-decimal list-inside">
                <li>
                  Open this link in <strong className="font-semibold">Safari</strong>.
                </li>
                <li>
                  Tap the <strong className="font-semibold">Share</strong> button at the bottom of your screen.
                </li>
                <li>
                  Scroll down and tap <strong className="font-semibold">Add to Home Screen</strong>, then tap <strong className="font-semibold">Add</strong>.
                </li>
              </ol>
            ) : (
              <ol className="space-y-3 text-sm text-[#1D1718] mb-5 list-decimal list-inside">
                <li>
                  Open this link in <strong className="font-semibold">Google Chrome</strong> (not inside WhatsApp or Instagram).
                </li>
                <li>
                  Tap the <strong className="font-semibold">⋮</strong> menu in the top-right corner of Chrome.
                </li>
                <li>
                  Tap <strong className="font-semibold">Install app</strong> or <strong className="font-semibold">Add to Home screen</strong>.
                </li>
              </ol>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="w-full min-h-[44px] rounded-xl bg-[#A82848] text-white text-sm font-medium hover:bg-[#8E1F3B] transition-colors cursor-pointer"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </>
  );
};
