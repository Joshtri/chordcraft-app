import { Toggle } from '@base-ui/react/toggle';
import { ToggleGroup } from '@base-ui/react/toggle-group';
import type { ReactNode } from 'react';
import { cn, segmentedClass, segmentedItemClass } from './recipes';

interface Props<T extends string> {
  /** Names the group for screen readers. */
  label: string;
  value: T;
  items: { value: T; label: ReactNode }[];
  onValueChange: (value: T) => void;
  className?: string;
}

/** Pick one of a few options. Arrow keys move between them. */
export function Segmented<T extends string>({ label, value, items, onValueChange, className }: Props<T>) {
  return (
    <ToggleGroup
      aria-label={label}
      value={[value]}
      // pressing the chosen option again would clear it; keep one chosen
      onValueChange={(next) => next[0] && onValueChange(next[0] as T)}
      className={cn(segmentedClass, className)}
    >
      {items.map((item) => (
        <Toggle key={item.value} value={item.value} className={segmentedItemClass}>
          {item.label}
        </Toggle>
      ))}
    </ToggleGroup>
  );
}
