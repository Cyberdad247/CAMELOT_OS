import React, { useCallback, useEffect, useId, useState } from 'react';
import { cn } from '../../lib/utils';

export type TooltipPlacement = 'top' | 'bottom' | 'left' | 'right';

export interface TooltipVisorProps {
  content: React.ReactNode;
  children: React.ReactElement<React.HTMLAttributes<HTMLElement> & Record<string, unknown>>;
  placement?: TooltipPlacement;
  className?: string;
}

const placementClasses: Record<TooltipPlacement, string> = {
  top: 'bottom-full left-1/2 -translate-x-1/2 mb-2',
  bottom: 'top-full left-1/2 -translate-x-1/2 mt-2',
  left: 'right-full top-1/2 -translate-y-1/2 mr-2',
  right: 'left-full top-1/2 -translate-y-1/2 ml-2',
};

export const TooltipVisor: React.FC<TooltipVisorProps> = ({
  content,
  children,
  placement = 'top',
  className,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const tooltipId = useId();

  const open = useCallback(() => setIsOpen(true), []);
  const close = useCallback(() => setIsOpen(false), []);

  useEffect(() => {
    if (!isOpen) return;

    const handleGlobalKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsOpen(false);
      }
    };

    document.addEventListener('keydown', handleGlobalKeyDown);
    return () => {
      document.removeEventListener('keydown', handleGlobalKeyDown);
    };
  }, [isOpen]);

  const childProps = children.props;

  const mergedDescribedBy = isOpen
    ? [childProps['aria-describedby'], tooltipId].filter(Boolean).join(' ')
    : childProps['aria-describedby'];

  const trigger = React.cloneElement(children, {
    'aria-describedby': mergedDescribedBy,
    onMouseEnter: (e: React.MouseEvent<HTMLElement>) => {
      childProps.onMouseEnter?.(e);
      open();
    },
    onMouseLeave: (e: React.MouseEvent<HTMLElement>) => {
      childProps.onMouseLeave?.(e);
      close();
    },
    onFocus: (e: React.FocusEvent<HTMLElement>) => {
      childProps.onFocus?.(e);
      open();
    },
    onBlur: (e: React.FocusEvent<HTMLElement>) => {
      childProps.onBlur?.(e);
      close();
    },
    onKeyDown: (e: React.KeyboardEvent<HTMLElement>) => {
      childProps.onKeyDown?.(e);
      if (e.key === 'Escape') {
        close();
      }
    },
  });

  return (
    <span className="relative inline-flex items-center">
      {trigger}
      {isOpen && (
        <span
          id={tooltipId}
          role="tooltip"
          className={cn(
            'glass-panel-visor pointer-events-none absolute z-50 w-max max-w-xs px-2.5 py-1.5 rounded-md',
            'bg-[#050510]/95 border border-[#9D4EDD]/50 text-[#F1EFF4]',
            'font-mono text-xs leading-snug tracking-wide shadow-[0_0_20px_rgba(157,78,221,0.28)]',
            placementClasses[placement],
            className,
          )}
        >
          {/* Luxora Gold Corner Ticks */}
          <span className="absolute top-0 left-0 w-1.5 h-1.5 border-t border-l border-[#D4AF37] pointer-events-none rounded-tl-[2px]" />
          <span className="absolute top-0 right-0 w-1.5 h-1.5 border-t border-r border-[#D4AF37] pointer-events-none rounded-tr-[2px]" />
          <span className="absolute bottom-0 left-0 w-1.5 h-1.5 border-b border-l border-[#D4AF37] pointer-events-none rounded-bl-[2px]" />
          <span className="absolute bottom-0 right-0 w-1.5 h-1.5 border-b border-r border-[#D4AF37] pointer-events-none rounded-br-[2px]" />
          {content}
        </span>
      )}
    </span>
  );
};

TooltipVisor.displayName = 'TooltipVisor';
