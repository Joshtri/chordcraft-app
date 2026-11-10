import { Select as BaseSelect } from '@base-ui/react/select';
import { Check, ChevronsUpDown } from 'lucide-react';
import { cn, menuItemClass, popupClass, positionerClass } from './recipes';

export interface SelectItem<T> {
  value: T;
  label: string;
}

interface Props<T> {
  label: string;
  /** Keep the label for screen readers only. */
  hideLabel?: boolean;
  value: T;
  items: SelectItem<T>[];
  onValueChange: (value: T) => void;
  size?: 'md' | 'sm';
  className?: string;
  triggerClassName?: string;
}

/** A dropdown that matches the app's menus instead of the system one. */
export function Select<T extends string | number>({
  label,
  hideLabel,
  value,
  items,
  onValueChange,
  size = 'md',
  className,
  triggerClassName,
}: Props<T>) {
  return (
    <BaseSelect.Root<T> items={items} value={value} onValueChange={(v) => v !== null && onValueChange(v)}>
      <div className={cn('flex items-center gap-2', className)}>
        <BaseSelect.Label className={hideLabel ? 'sr-only' : 'text-sm whitespace-nowrap text-fg-muted'}>{label}</BaseSelect.Label>
        <BaseSelect.Trigger
          className={cn(
            'inline-flex min-w-19 items-center justify-between gap-2 rounded-md border border-line-strong bg-surface ps-2.5 pe-1.5 text-start',
            'transition-[background-color,border-color,box-shadow] duration-100 ease-out enabled:hover:bg-hover',
            'outline-none focus-visible:border-focus focus-visible:ring-3 focus-visible:ring-focus/28 data-popup-open:bg-selected',
            size === 'md' ? 'min-h-8 text-md pointer-coarse:text-base' : 'min-h-7 text-sm',
            triggerClassName,
          )}
        >
          <BaseSelect.Value className="truncate" />
          <BaseSelect.Icon className="flex text-fg-muted">
            <ChevronsUpDown size={14} aria-hidden />
          </BaseSelect.Icon>
        </BaseSelect.Trigger>
      </div>
      <BaseSelect.Portal>
        {/* open straight below the trigger, left edges lined up, instead of over it */}
        <BaseSelect.Positioner
          className={positionerClass}
          alignItemWithTrigger={false}
          side="bottom"
          align="start"
          sideOffset={6}
          collisionPadding={8}
        >
          <BaseSelect.Popup className={cn(popupClass, 'min-w-(--anchor-width)')}>
            <BaseSelect.List className="max-h-(--available-height) overflow-y-auto overscroll-contain p-[5px]">
              {items.map((item) => (
                <BaseSelect.Item key={String(item.value)} value={item.value} className={cn(menuItemClass, 'gap-2 ps-2 pe-3')}>
                  <span className="grid w-4 place-items-center">
                    <BaseSelect.ItemIndicator className="flex text-accent-fg">
                      <Check size={15} strokeWidth={2} aria-hidden />
                    </BaseSelect.ItemIndicator>
                  </span>
                  <BaseSelect.ItemText>{item.label}</BaseSelect.ItemText>
                </BaseSelect.Item>
              ))}
            </BaseSelect.List>
          </BaseSelect.Popup>
        </BaseSelect.Positioner>
      </BaseSelect.Portal>
    </BaseSelect.Root>
  );
}
