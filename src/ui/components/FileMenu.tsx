import { Menu } from '@base-ui/react/menu';
import { Toolbar } from '@base-ui/react/toolbar';
import { ChevronDown, Copy, FileDown, FileText, FolderOpen, Library, Music, Printer } from 'lucide-react';
import type { ReactNode } from 'react';
import { shortcutLabel, SHORTCUTS, type Shortcut } from '../shortcuts';
import { buttonClass, menuGroupLabelClass, menuItemClass, menuPopupClass, menuSeparatorClass, positionerClass } from './ui/recipes';
import { Kbd } from './ui/Tip';

export type FileAction =
  | 'open'
  | 'export-project'
  | 'export-library'
  | 'export-chordpro'
  | 'export-text'
  | 'print'
  | 'copy-chordpro'
  | 'copy-text';

interface Props {
  hasSong: boolean;
  onAction: (action: FileAction) => void;
}

interface ItemProps {
  action: FileAction;
  icon: ReactNode;
  label: string;
  ext?: string;
  shortcut?: Shortcut;
  needsSong?: boolean;
}

/** The title bar's File menu. Lives inside the title bar's Toolbar. */
export function FileMenu({ hasSong, onAction }: Props) {
  const item = ({ action, icon, label, ext, shortcut, needsSong = true }: ItemProps) => (
    <Menu.Item className={menuItemClass} disabled={needsSong && !hasSong} onClick={() => onAction(action)}>
      {icon}
      <span className="flex-1">
        {label}
        {ext && <span className="font-mono text-xs text-fg-muted"> {ext}</span>}
      </span>
      {shortcut && <Kbd className="ms-4">{shortcutLabel(shortcut)}</Kbd>}
    </Menu.Item>
  );

  return (
    <Menu.Root>
      <Toolbar.Button render={<Menu.Trigger />} className={buttonClass({ variant: 'ghost', icon: 'end' })}>
        File <ChevronDown size={15} aria-hidden />
      </Toolbar.Button>
      <Menu.Portal>
        <Menu.Positioner className={positionerClass} sideOffset={6} align="end">
          <Menu.Popup className={menuPopupClass}>
            {item({ action: 'open', icon: <FolderOpen size={16} aria-hidden />, label: 'Open file…', shortcut: SHORTCUTS.open, needsSong: false })}
            <Menu.Separator className={menuSeparatorClass} />
            <Menu.Group>
              <Menu.GroupLabel className={menuGroupLabelClass}>Save this song as</Menu.GroupLabel>
              {item({ action: 'export-project', icon: <Music size={16} aria-hidden />, label: 'ChordCraft project', ext: '.chordcraft', shortcut: SHORTCUTS.saveProject })}
              {item({ action: 'export-chordpro', icon: <FileDown size={16} aria-hidden />, label: 'ChordPro', ext: '.cho' })}
              {item({ action: 'export-text', icon: <FileText size={16} aria-hidden />, label: 'Plain text', ext: '.txt' })}
              {item({ action: 'print', icon: <Printer size={16} aria-hidden />, label: 'Print or save as PDF…', shortcut: SHORTCUTS.print })}
            </Menu.Group>
            <Menu.Separator className={menuSeparatorClass} />
            <Menu.Group>
              <Menu.GroupLabel className={menuGroupLabelClass}>Copy</Menu.GroupLabel>
              {item({ action: 'copy-chordpro', icon: <Copy size={16} aria-hidden />, label: 'Copy as ChordPro' })}
              {item({ action: 'copy-text', icon: <Copy size={16} aria-hidden />, label: 'Copy chords above lyrics' })}
            </Menu.Group>
            <Menu.Separator className={menuSeparatorClass} />
            {item({ action: 'export-library', icon: <Library size={16} aria-hidden />, label: 'Back up all songs…', ext: '.chordcraft', needsSong: false })}
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  );
}
