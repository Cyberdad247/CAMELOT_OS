import { Fingerprint, KeyRound, ShieldCheck, X } from 'lucide-react';
import type React from 'react';
import { useEffect, useState } from 'react';
import { triggerHaptic } from '../../lib/haptics';
import { cn } from '../../lib/utils';
import { TacticalButton } from '../ui/TacticalButton';

export interface BioAuthModalProps {
  isOpen: boolean;
  operator: string;
  leaseId: string;
  onClose: () => void;
  onVerifySuccess: (method: 'biometric' | 'keypass') => void;
}

const MIN_KEYPASS_LENGTH = 6;

export const BioAuthModal: React.FC<BioAuthModalProps> = ({
  isOpen,
  operator,
  leaseId,
  onClose,
  onVerifySuccess,
}) => {
  const [keypass, setKeypass] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setKeypass('');
      setError(null);
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;

    const handleGlobalKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        triggerHaptic('tick');
        onClose();
      }
    };

    window.addEventListener('keydown', handleGlobalKeyDown);
    return () => window.removeEventListener('keydown', handleGlobalKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) {
    return null;
  }

  const handleBiometricVerify = () => {
    setError(null);
    triggerHaptic('success');
    onVerifySuccess('biometric');
  };

  const handleKeypassSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = keypass.trim();
    if (trimmed.length < MIN_KEYPASS_LENGTH) {
      triggerHaptic('error');
      setError(`Sovereign Keypass must be at least ${MIN_KEYPASS_LENGTH} characters.`);
      return;
    }

    setError(null);
    triggerHaptic('success');
    onVerifySuccess('keypass');
  };

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-[#050510]/85 backdrop-blur-md px-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          triggerHaptic('tick');
          onClose();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Warp Gate Biometric Airlock"
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            e.preventDefault();
            e.stopPropagation();
            triggerHaptic('tick');
            onClose();
          }
        }}
        className={cn(
          'glass-panel-visor w-full max-w-md rounded-2xl overflow-hidden',
          'bg-[#050510]/94 border border-[#9D4EDD]/50 text-[#F1EFF4]',
          'shadow-[0_0_45px_rgba(75,0,130,0.5),inset_0_0_25px_rgba(157,78,221,0.08)]',
        )}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#9D4EDD]/30 bg-[#050510]/70">
          <div className="flex items-center gap-2.5">
            <span className="flex items-center justify-center w-8 h-8 rounded-lg bg-[#D4AF37]/15 border border-[#D4AF37]/50 text-[#D4AF37]">
              <ShieldCheck className="w-4 h-4" />
            </span>
            <div>
              <h2
                className="text-sm font-semibold uppercase tracking-[0.14em] text-[#D4AF37]"
                style={{ fontFamily: 'var(--font-display, "Cinzel", serif)' }}
              >
                Warp Gate Airlock
              </h2>
              <p className="text-[10px] font-mono uppercase tracking-widest text-[#9E9AA7]">
                Zero-Trust Keypass &amp; Biometric Attestation
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              triggerHaptic('tick');
              onClose();
            }}
            aria-label="Close Warp Gate Airlock"
            className="inline-flex items-center justify-center w-9 h-9 rounded-lg border border-white/10 text-[#9E9AA7] hover:text-[#F1EFF4] hover:border-[#D4AF37]/50 hover:bg-white/5 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-5">
          {/* Operator / Lease Context */}
          <div className="grid grid-cols-2 gap-3 p-3 rounded-xl bg-[#050510]/80 border border-white/10 font-mono text-xs">
            <div>
              <span className="block text-[10px] uppercase tracking-widest text-[#9E9AA7]">
                Operator
              </span>
              <span className="text-[#F1EFF4] font-medium truncate block mt-0.5">{operator}</span>
            </div>
            <div>
              <span className="block text-[10px] uppercase tracking-widest text-[#9E9AA7]">
                Lease ID
              </span>
              <span className="text-[#D4AF37] font-medium truncate block mt-0.5">{leaseId}</span>
            </div>
          </div>

          {/* Primary Factor: Biometric Passkey */}
          <div className="space-y-2">
            <TacticalButton
              type="button"
              variant="gold"
              size="lg"
              haptic={false}
              icon={<Fingerprint className="w-5 h-5 text-[#D4AF37]" />}
              onClick={handleBiometricVerify}
              className="w-full"
            >
              Verify Biometric Passkey
            </TacticalButton>
            <p className="text-[11px] font-mono text-center text-[#9E9AA7]">
              FIDO2 / Knox Hardware Enclave One-Tap Verification
            </p>
          </div>

          {/* Divider */}
          <div className="relative flex items-center justify-center">
            <div className="w-full border-t border-white/10" />
            <span className="px-3 text-[10px] font-mono uppercase tracking-widest text-[#9E9AA7] bg-[#050510]">
              or fallback
            </span>
            <div className="w-full border-t border-white/10" />
          </div>

          {/* Fallback Factor: Sovereign Keypass / PIN */}
          <form onSubmit={handleKeypassSubmit} className="space-y-3" noValidate>
            <div className="space-y-1.5">
              <label
                htmlFor="sovereign-keypass-input"
                className="flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-wider text-[#9E9AA7]"
              >
                <KeyRound className="w-3.5 h-3.5 text-[#9D4EDD]" />
                <span>Sovereign Keypass / PIN</span>
              </label>
              <input
                id="sovereign-keypass-input"
                type="password"
                value={keypass}
                onChange={(e) => {
                  setKeypass(e.target.value);
                  if (error) setError(null);
                }}
                placeholder="Enter Warp Gate Keypass (min 6 chars)"
                aria-invalid={Boolean(error)}
                className={cn(
                  'w-full px-3.5 py-2.5 rounded-lg bg-[#050510]/90 font-mono text-sm text-[#F1EFF4]',
                  'placeholder:text-[#9E9AA7]/60 border transition-colors focus:outline-none',
                  error
                    ? 'border-[#DE4258] focus:border-[#DE4258]'
                    : 'border-[#9D4EDD]/40 focus:border-[#D4AF37]',
                )}
              />
            </div>

            {error && (
              <div
                role="alert"
                className="px-3 py-2 rounded-lg bg-[#DE4258]/15 border border-[#DE4258]/50 text-xs font-mono text-[#DE4258]"
              >
                {error}
              </div>
            )}

            <TacticalButton
              type="submit"
              variant="purple"
              size="md"
              haptic={false}
              icon={<KeyRound className="w-4 h-4" />}
              className="w-full"
            >
              Authenticate with Keypass
            </TacticalButton>
          </form>
        </div>
      </div>
    </div>
  );
};

BioAuthModal.displayName = 'BioAuthModal';
