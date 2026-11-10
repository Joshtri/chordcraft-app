/**
 * Class recipes shared by every control, so a button looks the same whether
 * it is a plain Button, a Menu.Trigger or a Toolbar.Button.
 */

export const cn = (...parts: (string | false | null | undefined)[]) => parts.filter(Boolean).join(' ');

/** Scale to 0.96 on press: never when disabled, only with motion allowed. */
const press = 'transition-[background-color,border-color,color,scale] duration-150 ease-out motion-safe:enabled:active:scale-96';

export type ButtonVariant = 'default' | 'primary' | 'ghost' | 'danger' | 'danger-solid';

const VARIANTS: Record<ButtonVariant, string> = {
  default: 'border-line-strong bg-surface enabled:hover:bg-hover data-popup-open:bg-selected',
  primary: 'border-transparent bg-accent text-on-accent enabled:hover:bg-accent-hover',
  ghost: 'border-transparent bg-transparent enabled:hover:bg-hover data-popup-open:bg-selected',
  danger: 'border-transparent bg-transparent text-danger enabled:hover:bg-danger-soft',
  'danger-solid':
    'border-transparent bg-danger text-on-danger enabled:hover:bg-[color-mix(in_oklab,var(--color-danger)_88%,var(--color-fg))]',
};

export interface ButtonLook {
  variant?: ButtonVariant;
  size?: 'md' | 'sm';
  /** Which side an icon sits on: that side gets 2px less padding so it looks even. */
  icon?: 'start' | 'end';
  block?: boolean;
}

export function buttonClass({ variant = 'default', size = 'md', icon, block }: ButtonLook = {}) {
  return cn(
    'inline-flex items-center justify-center gap-1.5 rounded-md border font-semibold whitespace-nowrap select-none',
    'disabled:cursor-not-allowed disabled:opacity-50 [&_.lucide]:stroke-2',
    press,
    size === 'md' ? 'min-h-8 px-3 text-sm leading-tight' : 'min-h-7 px-2.5 text-xs leading-tight',
    icon === 'start' && (size === 'md' ? 'ps-2.5' : 'ps-2'),
    icon === 'end' && (size === 'md' ? 'pe-2.5' : 'pe-2'),
    block && 'w-full',
    VARIANTS[variant],
  );
}

export function iconButtonClass(size: 'md' | 'sm' = 'md', tone: 'default' | 'danger' = 'default') {
  return cn(
    'inline-grid shrink-0 place-items-center border border-transparent bg-transparent text-fg-muted',
    tone === 'default'
      ? 'enabled:hover:bg-hover enabled:hover:text-fg data-popup-open:bg-selected data-popup-open:text-fg'
      : 'enabled:hover:bg-danger-soft enabled:hover:text-danger',
    'disabled:cursor-not-allowed disabled:opacity-40',
    press,
    size === 'md' ? 'size-8 rounded-md' : 'size-6 rounded-sm',
  );
}

const focusRing = 'outline-none focus:border-focus focus:ring-3 focus:ring-focus/28';

export function inputClass(size: 'md' | 'sm' = 'md') {
  return cn(
    'w-full rounded-md border border-line-strong bg-surface px-2.5 placeholder:text-fg-subtle',
    'transition-[border-color,box-shadow] duration-100 ease-out aria-invalid:border-danger pointer-coarse:text-base',
    size === 'md' ? 'min-h-8 text-md' : 'min-h-7 text-sm',
    focusRing,
  );
}

/** A bordered box that holds an input plus icons, ringed while the input has focus. */
export const inputShellClass = cn(
  'flex min-h-8 items-center gap-2 rounded-md border border-line-strong bg-surface text-fg-muted',
  'focus-within:border-focus focus-within:ring-3 focus-within:ring-focus/28',
);

export const fieldLabelClass = 'block text-xs font-semibold tracking-wider text-fg-muted uppercase';

/* ---------- popups: menus, selects, popovers, tooltips ---------- */

/** Fade, plus a 0.96 scale when motion is allowed. Exit is shorter than enter. */
const popupMotion = cn(
  'origin-(--transform-origin) transition-[opacity,scale] duration-150 ease-out-strong',
  'data-starting-style:opacity-0 data-ending-style:opacity-0 data-ending-style:duration-100',
  'motion-safe:data-starting-style:scale-96 motion-safe:data-ending-style:scale-96',
);

export const positionerClass = 'z-50 outline-none print:hidden';

export const popupClass = cn(
  'overscroll-contain rounded-lg border border-transparent bg-surface shadow-popup outline-none',
  popupMotion,
);

export const menuPopupClass = cn(popupClass, 'max-h-[min(70vh,var(--available-height))] min-w-64 overflow-y-auto p-[5px]');

export const menuItemClass = cn(
  'flex min-h-8 cursor-default items-center gap-2.5 rounded-sm px-2.5 py-1.5 text-sm outline-none select-none',
  'data-highlighted:bg-hover data-disabled:opacity-45 [&>.lucide]:text-fg-muted',
);

export const menuGroupLabelClass = 'px-2.5 pt-2 pb-1 text-xs font-semibold tracking-wider text-fg-muted uppercase';

export const menuSeparatorClass = 'mx-1.5 my-1 h-px bg-line';

export const tooltipPopupClass = cn(
  'flex items-center gap-2 rounded-sm bg-fg px-2 py-1 text-xs text-chrome shadow-popup',
  popupMotion,
  'data-instant:transition-none',
);

/* ---------- grouped buttons ---------- */

/** Two or more related buttons in one rounded track. */
export const segmentedClass = 'inline-flex gap-0.5 rounded-md bg-hover p-0.5';

export const segmentedItemClass = cn(
  'inline-flex min-h-7 min-w-7 items-center justify-center rounded-sm border border-transparent px-2.5',
  'text-sm font-semibold text-fg-muted has-[>.lucide:only-child]:w-[30px] has-[>.lucide:only-child]:px-0',
  'enabled:hover:bg-surface enabled:hover:text-fg data-pressed:bg-surface data-pressed:text-fg data-pressed:shadow-border',
  press,
);

/** A chip in a grid of choices, such as chord roots. */
export const pillClass = cn(
  'min-h-7 rounded-sm border border-line bg-surface px-1 font-mono text-sm',
  'enabled:hover:border-line-strong enabled:hover:bg-hover',
  'data-pressed:border-accent-fg data-pressed:bg-accent-soft data-pressed:font-semibold',
  'data-pressed:enabled:hover:border-accent-fg data-pressed:enabled:hover:bg-accent-soft',
  press,
);

/* ---------- dialogs ---------- */

export const backdropClass = cn(
  'fixed inset-0 z-60 bg-scrim transition-opacity duration-200 ease-out-strong',
  'data-starting-style:opacity-0 data-ending-style:opacity-0',
);

export const dialogClass = cn(
  'fixed top-1/2 left-1/2 z-61 flex max-h-[calc(100dvh-48px)] w-[min(calc(100%-32px),460px)] -translate-1/2 flex-col gap-4',
  'overflow-y-auto overscroll-contain rounded-xl border border-transparent bg-surface p-6 shadow-popup outline-none',
  'transition-[opacity,scale] duration-200 ease-out-strong data-ending-style:duration-150',
  'data-starting-style:opacity-0 data-ending-style:opacity-0',
  'motion-safe:data-starting-style:scale-96 motion-safe:data-ending-style:scale-96',
);

export const dialogTitleClass = 'text-lg font-bold tracking-[-0.01em] text-balance wrap-anywhere';

export const dialogTextClass = 'max-w-[70ch] text-fg-muted text-pretty';

export const dialogActionsClass = 'mt-1 flex flex-wrap justify-end gap-2';
