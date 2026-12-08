import { useEffect, useId, useRef, type JSX, type ReactNode } from 'react';
import { hasContent } from '../hasContent';
import { useFreeday } from '../useFreeday.js';

// A React wrapper over the kit's menu (freeday-menu.js, #148). The enhancer owns the behaviour; this
// renders the markup from `items`, cancels every request except a close for `tab` (the enhancer
// applies that one so focus leaves naturally), reports each through onOpenChange and onSelect, and
// applies the app's answer with FreedayMenu.open/close. `header` and group rows (#149) add markup the
// enhancer already skips, since neither is an item. Needs `import '@cahyo-dimas/freeday'` once at
// app entry.

/** An item the menu can act on: an action (the default), a radio or a checkbox. */
export interface FdyMenuEntry {
  key: string;
  label: string;
  kind?: 'action' | 'radio' | 'checkbox';
  /** Radios and checkboxes: whether it is checked. The app owns it and updates `items` in onSelect. */
  checked?: boolean;
  disabled?: boolean;
  danger?: boolean;
}
/** One row of the menu: an item or a separator. */
export type FdyMenuItem = FdyMenuEntry | { separator: true };
/** Items under a label (#149). The label names the group, and the group's radios form one set. */
export interface FdyMenuGroup {
  group: string;
  items: FdyMenuEntry[];
}
/** What `items` takes: an item, a separator or a group. */
export type FdyMenuRow = FdyMenuItem | FdyMenuGroup;

export interface FdyMenuProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  items: FdyMenuRow[];
  trigger: ReactNode;
  /** Free content at the top of the menu (#149); the menu's aria-describedby points at it. Not a focus stop. */
  header?: ReactNode;
  /** An item was chosen. A radio or an action then asks to close; a checkbox keeps the menu open. */
  onSelect?: (key: string) => void;
  /** aria-label for the trigger; needed when the trigger shows only an icon. */
  triggerLabel?: string;
  triggerClass?: string;
  align?: 'start' | 'end';
  /** The trigger's native disabled (#149). Turning it on while the menu is open closes the menu and reports false. */
  triggerDisabled?: boolean;
  /** What sits inside an item button. Role, aria-checked, tabindex and the check column stay the wrapper's. */
  renderItem?: (item: FdyMenuEntry) => ReactNode;
  id?: string;
}

interface FreedayMenuApi { init(root: HTMLElement): boolean; open(root: HTMLElement): void; close(root: HTMLElement): void }
interface MenuSelectDetail { item: HTMLElement; role: string }

function kit(): FreedayMenuApi {
  const found = (window as unknown as { FreedayMenu?: Partial<FreedayMenuApi> }).FreedayMenu;
  if (found === undefined || typeof found.init !== 'function' || typeof found.open !== 'function' || typeof found.close !== 'function') {
    throw new TypeError("FdyMenu: window.FreedayMenu.init/open/close is missing. Import '@cahyo-dimas/freeday' once at app entry.");
  }
  return found as FreedayMenuApi;
}

function roleOf(entry: FdyMenuEntry): string {
  if (entry.kind === 'radio') return 'menuitemradio';
  if (entry.kind === 'checkbox') return 'menuitemcheckbox';
  return 'menuitem';
}
function checkedOf(entry: FdyMenuEntry): 'true' | 'false' | undefined {
  if (entry.kind !== 'radio' && entry.kind !== 'checkbox') return undefined;
  return entry.checked === true ? 'true' : 'false';
}

/* The keys identify items to the app and to React, so a repeat anywhere, groups included, is a bug in
   `items`. A group holds items only, and its label is what names it to assistive tech. */
function assertValidItems(items: FdyMenuRow[]): void {
  const seen: Set<string> = new Set<string>();
  const claim = (key: string, where: string): void => {
    if (seen.has(key)) throw new Error(`FdyMenu: duplicate item key "${key}"${where}. Every item needs its own key.`);
    seen.add(key);
  };
  items.forEach((row: FdyMenuRow, index: number): void => {
    if ('separator' in row) return;
    if (!('group' in row)) {
      claim(row.key, '');
      return;
    }
    if (row.group.trim() === '') throw new Error(`FdyMenu: the group at row ${index} has an empty label; a group needs a label that names it.`);
    const inner: FdyMenuRow[] = row.items;
    for (const entry of inner) {
      if ('separator' in entry || 'group' in entry) throw new Error(`FdyMenu: group "${row.group}" may hold only items; a separator or a nested group cannot sit inside it.`);
      claim(entry.key, ` in group "${row.group}"`);
    }
  });
}

export function FdyMenu(props: FdyMenuProps): JSX.Element {
  assertValidItems(props.items);
  const root = useRef<HTMLDivElement | null>(null);
  useFreeday(root);
  const menuId: string = 'fdy-menu-' + useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const triggerId: string = `${menuId}-trigger`;
  const headerId: string = `${menuId}-header`;
  const showHeader: boolean = hasContent(props.header);
  /* True while a Tab close is being answered: the enhancer has not hidden the menu yet, and an
     app that flushes its state inside the event would re-apply `false` too early and refocus. */
  const tabClosing = useRef<boolean>(false);
  const latest = useRef<FdyMenuProps>(props);
  latest.current = props;

  /* Custom DOM events: native listeners reading the latest props through a ref. */
  useEffect((): (() => void) | undefined => {
    const el: HTMLDivElement | null = root.current;
    if (el === null) return undefined;
    /* The requests bubble, so a raw menu nested in renderItem reaches this root too: only answer
       events dispatched on the root itself. */
    /* A request for the value the app already holds changes no state, so nothing would re-apply it
       (a menu hidden behind the app's back): apply it directly. */
    const onOpen = (e: Event): void => {
      if (e.target !== el) return;
      e.preventDefault();
      const held: boolean = latest.current.open; // read before onOpenChange: the app may re-render in it
      latest.current.onOpenChange(true);
      if (held) kit().open(el);
    };
    /* Tab is not cancelled: the enhancer hides the menu without moving focus, so the browser's Tab
       leaves from the item. The app's `false` then finds the menu closed and moves nothing. */
    const onClose = (e: Event): void => {
      if (e.target !== el) return;
      if ((e as CustomEvent<{ reason: string }>).detail.reason === 'tab') {
        tabClosing.current = true;
        queueMicrotask((): void => { tabClosing.current = false; });
        latest.current.onOpenChange(false);
        return;
      }
      e.preventDefault();
      const held: boolean = latest.current.open; // read before onOpenChange: the app may re-render in it
      latest.current.onOpenChange(false);
      if (!held) kit().close(el);
    };
    /* Cancelled, so the enhancer flips no aria-checked: the app's `items` decide. A checkbox keeps
       the menu open, so its item gets focus back; anything else asks to close. */
    const onSelect = (e: Event): void => {
      if (e.target !== el) return;
      e.preventDefault();
      const detail: MenuSelectDetail = (e as CustomEvent<MenuSelectDetail>).detail;
      const key: string | undefined = detail.item.dataset.key;
      if (key === undefined) {
        throw new TypeError('FdyMenu: the chosen item has no data-key; renderItem must render inside the item button.');
      }
      if (latest.current.onSelect !== undefined) latest.current.onSelect(key);
      if (detail.role === 'menuitemcheckbox') detail.item.focus();
      else latest.current.onOpenChange(false);
    };
    /* Bind explicitly: inside a data-fdy-ignore subtree (a drawer) initAll skips this root. */
    if (!kit().init(el)) {
      throw new TypeError('FdyMenu: the menu markup was not bound; the root has no trigger or list.');
    }
    el.addEventListener('fdy-menu-open', onOpen);
    el.addEventListener('fdy-menu-close', onClose);
    el.addEventListener('fdy-menu-select', onSelect);
    return (): void => {
      el.removeEventListener('fdy-menu-open', onOpen);
      el.removeEventListener('fdy-menu-close', onClose);
      el.removeEventListener('fdy-menu-select', onSelect);
      kit().close(el);
    };
  }, []);

  useEffect((): void => {
    const el: HTMLDivElement | null = root.current;
    if (el === null) return;
    if (props.open) kit().open(el);
    else if (!tabClosing.current) kit().close(el);
  }, [props.open]);

  /* A disabled trigger cannot take focus back, so a menu left open would be stranded behind it: close
     it and report false. Only the turn counts; a menu mounted or opened behind a trigger that is
     already disabled is the app's call. */
  const wasDisabled = useRef<boolean>(props.triggerDisabled === true);
  useEffect((): void => {
    const disabled: boolean = props.triggerDisabled === true;
    const turned: boolean = disabled && !wasDisabled.current;
    wasDisabled.current = disabled;
    const el: HTMLDivElement | null = root.current;
    if (turned && el !== null && props.open) {
      kit().close(el);
      props.onOpenChange(false);
    }
  }, [props.triggerDisabled]);

  /* One item row, top-level or inside a group, so both render alike. */
  const entryRow = (entry: FdyMenuEntry): JSX.Element => (
    <li key={`item-${entry.key}`} role="none">
      <button type="button" tabIndex={-1} data-key={entry.key}
              className={entry.danger === true ? 'fdy-menu__item fdy-menu__item--danger' : 'fdy-menu__item'}
              role={roleOf(entry)} aria-checked={checkedOf(entry)} disabled={entry.disabled === true}>
        {props.renderItem !== undefined ? props.renderItem(entry) : entry.label}
      </button>
    </li>
  );

  return (
    <div ref={root} id={props.id} className="fdy-menu-wrap" data-fdy-menu="">
      <button id={triggerId} className={props.triggerClass ?? 'fdy-btn fdy-btn--ghost'} type="button" aria-haspopup="menu"
              aria-expanded="false" aria-controls={menuId} aria-label={props.triggerLabel}
              disabled={props.triggerDisabled === true}>{props.trigger}</button>
      <ul id={menuId} className={props.align === 'end' ? 'fdy-menu fdy-menu--end' : 'fdy-menu'} role="menu"
          aria-labelledby={triggerId} aria-describedby={showHeader ? headerId : undefined} hidden>
        {showHeader ? <li id={headerId} role="none" className="fdy-menu__header">{props.header}</li> : null}
        {props.items.map((row: FdyMenuRow, index: number): JSX.Element => {
          if ('separator' in row) return <li key={`sep-${index}`} role="none"><hr className="fdy-menu__sep" /></li>;
          if ('group' in row) {
            const labelId: string = `${menuId}-group-${index}`;
            return (
              <li key={`group-${index}`} role="none">
                <span className="fdy-menu__label" id={labelId}>{row.group}</span>
                <ul role="group" aria-labelledby={labelId}>{row.items.map(entryRow)}</ul>
              </li>
            );
          }
          return entryRow(row);
        })}
      </ul>
    </div>
  );
}
