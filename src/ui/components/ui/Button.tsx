import { Button as BaseButton } from '@base-ui/react/button';
import type { ComponentProps, ReactNode } from 'react';
import { ariaShortcut, type Shortcut } from '../../shortcuts';
import { buttonClass, cn, iconButtonClass, type ButtonLook } from './recipes';
import { Tip } from './Tip';

type BaseProps = Omit<ComponentProps<typeof BaseButton>, 'className'> & { className?: string };

export function Button({ variant, size, icon, block, className, ...props }: BaseProps & ButtonLook) {
  return <BaseButton className={cn(buttonClass({ variant, size, icon, block }), className)} {...props} />;
}

interface IconButtonProps extends BaseProps {
  /** Names the action for screen readers. */
  label: string;
  /** Shorter tooltip text, when the label carries extra context. Defaults to the label. */
  tooltip?: ReactNode;
  shortcut?: Shortcut;
  size?: 'md' | 'sm';
  tone?: 'default' | 'danger';
  tooltipSide?: 'top' | 'bottom' | 'left' | 'right';
}

/** An icon-only button with a tooltip. */
export function IconButton({ label, tooltip, shortcut, size, tone, tooltipSide, className, ...props }: IconButtonProps) {
  return (
    <Tip label={tooltip ?? label} shortcut={shortcut} side={tooltipSide}>
      <BaseButton
        aria-label={label}
        aria-keyshortcuts={shortcut ? ariaShortcut(shortcut) : undefined}
        className={cn(iconButtonClass(size, tone), className)}
        {...props}
      />
    </Tip>
  );
}
