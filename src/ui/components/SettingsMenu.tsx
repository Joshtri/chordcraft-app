import { Menu } from '@base-ui/react/menu';
import { Toolbar } from '@base-ui/react/toolbar';
import { ChartColumn, Check, LogOut, MailWarning, Settings2, Trash2 } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { openSitePage } from '../../auth/api';
import { useAuth } from '../../auth/AuthGate';
import { DeleteAccountDialog } from '../../auth/DeleteAccountDialog';
import { useResendVerification } from '../../auth/VerifyEmailBanner';
import type { Settings, ThemeSetting } from '../../storage/db';
import { updateSettings } from '../../storage/settings';
import {
  iconButtonClass,
  menuGroupLabelClass,
  menuItemClass,
  menuPopupClass,
  menuSeparatorClass,
  positionerClass,
} from './ui/recipes';
import { Tip } from './ui/Tip';

const THEMES: { value: ThemeSetting; label: string }[] = [
  { value: 'system', label: 'Match system' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
];

/** Fixed-width slot so labels line up whether or not they are checked. */
function CheckSlot({ children }: { children: ReactNode }) {
  return (
    <span className="grid w-4 place-items-center [&_.lucide]:stroke-2 [&_.lucide]:text-accent-fg">{children}</span>
  );
}

/** The title bar's settings menu. Lives inside the title bar's Toolbar. */
export function SettingsMenu({ settings }: { settings: Settings }) {
  const auth = useAuth();
  const [deleting, setDeleting] = useState(false);
  const verification = useResendVerification();
  const unconfirmed = !auth.user.emailVerified && auth.emailEnabled;
  return (
    <>
      <Menu.Root>
        <Tip label="Settings">
          <Toolbar.Button render={<Menu.Trigger />} aria-label="Settings" className={iconButtonClass()}>
            <Settings2 size={17} aria-hidden />
          </Toolbar.Button>
        </Tip>
        <Menu.Portal>
          <Menu.Positioner className={positionerClass} sideOffset={6} align="end">
            <Menu.Popup className={menuPopupClass}>
              <Menu.Group>
                <Menu.GroupLabel className={menuGroupLabelClass}>Appearance</Menu.GroupLabel>
                <Menu.RadioGroup
                  value={settings.theme}
                  onValueChange={(v) => void updateSettings({ theme: v as ThemeSetting })}
                >
                  {THEMES.map((t) => (
                    <Menu.RadioItem key={t.value} value={t.value} className={menuItemClass} closeOnClick={false}>
                      <CheckSlot>
                        <Menu.RadioItemIndicator className="flex">
                          <Check size={15} />
                        </Menu.RadioItemIndicator>
                      </CheckSlot>
                      <span className="flex-1">{t.label}</span>
                    </Menu.RadioItem>
                  ))}
                </Menu.RadioGroup>
              </Menu.Group>
              <Menu.Separator className={menuSeparatorClass} />
              <Menu.Group>
                <Menu.GroupLabel className={menuGroupLabelClass}>Chord diagrams</Menu.GroupLabel>
                <Menu.CheckboxItem
                  className={menuItemClass}
                  checked={settings.showDiagrams}
                  onCheckedChange={(v) => void updateSettings({ showDiagrams: v })}
                  closeOnClick={false}
                >
                  <CheckSlot>
                    <Menu.CheckboxItemIndicator className="flex">
                      <Check size={15} />
                    </Menu.CheckboxItemIndicator>
                  </CheckSlot>
                  <span className="flex-1">Show chords in this song</span>
                </Menu.CheckboxItem>
                <Menu.CheckboxItem
                  className={menuItemClass}
                  checked={settings.leftHanded}
                  onCheckedChange={(v) => void updateSettings({ leftHanded: v })}
                  closeOnClick={false}
                >
                  <CheckSlot>
                    <Menu.CheckboxItemIndicator className="flex">
                      <Check size={15} />
                    </Menu.CheckboxItemIndicator>
                  </CheckSlot>
                  <span className="flex-1">Left-handed</span>
                </Menu.CheckboxItem>
              </Menu.Group>
              <Menu.Separator className={menuSeparatorClass} />
              <Menu.Group>
                <Menu.GroupLabel className={menuGroupLabelClass}>Account</Menu.GroupLabel>
                <p className="truncate px-2.5 pb-1.5 text-sm text-fg-muted" title={auth.user.email}>
                  {auth.user.email}
                  {auth.offline && ' · offline'}
                  {unconfirmed && ' · not confirmed'}
                </p>
                {unconfirmed && (
                  <Menu.Item
                    className={menuItemClass}
                    onClick={() => void verification.resend()}
                    disabled={auth.offline || verification.busy}
                  >
                    <MailWarning size={15} aria-hidden />
                    <span className="flex-1">Send confirmation email</span>
                  </Menu.Item>
                )}
                {auth.user.isAdmin && (
                  <Menu.Item className={menuItemClass} onClick={() => openSitePage('/admin')}>
                    <ChartColumn size={15} aria-hidden />
                    <span className="flex-1">User stats</span>
                  </Menu.Item>
                )}
                <Menu.Item className={menuItemClass} onClick={() => void auth.logOut()}>
                  <LogOut size={15} aria-hidden />
                  <span className="flex-1">Log out</span>
                </Menu.Item>
                <Menu.Item className={menuItemClass} onClick={() => setDeleting(true)} disabled={auth.offline}>
                  <Trash2 size={15} aria-hidden />
                  <span className="flex-1">Delete account…</span>
                </Menu.Item>
              </Menu.Group>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
      <DeleteAccountDialog open={deleting} onOpenChange={setDeleting} />
    </>
  );
}
