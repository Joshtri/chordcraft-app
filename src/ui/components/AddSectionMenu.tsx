import { Menu } from '@base-ui/react/menu';
import { ListPlus } from 'lucide-react';
import { SECTION_TYPES, type SectionType } from '../../core/section';
import { SECTION_LIST_KEY } from './editor/sectionHint';
import { buttonClass, cn, menuGroupLabelClass, menuItemClass, menuPopupClass, positionerClass } from './ui/recipes';
import { Kbd, Tip } from './ui/Tip';

interface Props {
  onPick: (type: SectionType) => void;
}

/** Every section type with a one-line explanation, for when you don't know the name. */
export function AddSectionMenu({ onPick }: Props) {
  return (
    <Menu.Root>
      <Tip
        label={
          <>
            While typing, press <Kbd tone="inverse">{SECTION_LIST_KEY}</Kbd> on an empty line
          </>
        }
      >
        <Menu.Trigger className={buttonClass({ size: 'sm', icon: 'start' })}>
          <ListPlus size={15} aria-hidden /> Add section
        </Menu.Trigger>
      </Tip>
      <Menu.Portal>
        <Menu.Positioner className={positionerClass} sideOffset={6} align="start">
          <Menu.Popup className={cn(menuPopupClass, 'w-80')}>
            <Menu.Group>
              <Menu.GroupLabel className={menuGroupLabelClass}>Inserted at the cursor</Menu.GroupLabel>
              {SECTION_TYPES.map((type) => (
                <Menu.Item key={type.name} className={cn(menuItemClass, 'items-start')} onClick={() => onPick(type)}>
                  <span className="flex flex-col gap-px">
                    <span className="font-semibold text-section">
                      {type.name}
                      {type.aliases.length > 0 && (
                        <span className="font-normal text-fg-muted"> · {type.aliases.slice(0, 2).join(', ')}</span>
                      )}
                    </span>
                    <span className="text-xs text-fg-muted">{type.description}</span>
                  </span>
                </Menu.Item>
              ))}
            </Menu.Group>
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  );
}
