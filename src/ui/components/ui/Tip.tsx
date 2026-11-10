import { Tooltip } from '@base-ui/react/tooltip';
import type { ComponentProps, ReactElement, ReactNode } from 'react';
import { shortcutLabel, type Shortcut } from '../../shortcuts';
import { cn, positionerClass, tooltipPopupClass } from './recipes';

/** Wrap the app once, so moving between buttons shows the next tooltip at once. */
export function TipProvider({ children }: { children: ReactNode }) {
  return (
    <Tooltip.Provider delay={500} closeDelay={0}>
      {children}
    </Tooltip.Provider>
  );
}

interface Props {
  label: ReactNode;
  shortcut?: Shortcut;
  side?: 'top' | 'bottom' | 'left' | 'right';
  /** The control the tooltip describes. It keeps its own accessible name. */
  children: ReactElement;
}

/** A hover and keyboard-focus tooltip, with the shortcut when there is one. */
export function Tip({ label, shortcut, side = 'bottom', children }: Props) {
  return (
    <Tooltip.Root>
      <Tooltip.Trigger render={children} />
      <Tooltip.Portal>
        <Tooltip.Positioner side={side} sideOffset={6} collisionPadding={8} className={positionerClass}>
          <Tooltip.Popup className={tooltipPopupClass}>
            <span>{label}</span>
            {shortcut && <Kbd tone="inverse">{shortcutLabel(shortcut)}</Kbd>}
          </Tooltip.Popup>
        </Tooltip.Positioner>
      </Tooltip.Portal>
    </Tooltip.Root>
  );
}

/** UI font on purpose: in the mono font "O" and "0" look alike. */
export function Kbd({ tone = 'default', className, ...props }: ComponentProps<'kbd'> & { tone?: 'default' | 'inverse' }) {
  return (
    <kbd
      {...props}
      className={cn(
        'rounded-xs px-[5px] py-[3px] font-sans text-xs leading-none whitespace-nowrap',
        tone === 'default'
          ? 'bg-sunken text-fg-muted shadow-[inset_0_0_0_1px_var(--color-line)]'
          : 'text-chrome shadow-[inset_0_0_0_1px_color-mix(in_oklab,var(--color-chrome)_35%,transparent)]',
        className,
      )}
    />
  );
}
