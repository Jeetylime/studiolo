import { useRef, useState, type ReactNode } from 'react';
import {
  AlignCenterHorizontal,
  AlignCenterVertical,
  AlignEndHorizontal,
  AlignEndVertical,
  AlignStartHorizontal,
  AlignStartVertical,
  ArrowDownToLine,
  ArrowRight,
  ArrowUpToLine,
  BarChart3,
  ChevronDown,
  Circle,
  Eye,
  FilePlus2,
  Group,
  Heading,
  ImagePlus,
  Layers,
  Lock,
  Maximize,
  Minus,
  MoreHorizontal,
  PenLine,
  Plus,
  QrCode,
  Shapes,
  Square,
  Type,
  Ungroup,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { Popover, MenuItem, MenuSeparator } from '../components/ui/Popover';
import { modKey } from '../lib/utils';
import { studio, useStudio, shallowEqual, selectedElements } from './store';
import * as A from './actions';
import { setViewOptions, useViewOptions } from './viewOptions';

/**
 * Insert, Arrange and View menus for the Canvas top bar. On narrow windows the
 * three fold into one "More" menu with the same items under headings.
 */

type Group = 'insert' | 'arrange' | 'view';

function Heading2({ children }: { children: ReactNode }) {
  return <div className="px-2 pt-1.5 pb-0.5 text-2xs font-semibold text-subtle">{children}</div>;
}

function useClose(setOpen: (v: boolean) => void) {
  return (fn: () => void) => () => {
    setOpen(false);
    fn();
  };
}

function InsertItems({ run }: { run: (fn: () => void) => () => void }) {
  return (
    <>
      <MenuItem icon={<Heading size={14} />} onClick={run(() => A.addText('heading'))}>
        Heading
      </MenuItem>
      <MenuItem icon={<Type size={14} />} onClick={run(() => A.addText('body'))}>
        Body text
      </MenuItem>
      <MenuSeparator />
      <MenuItem icon={<Square size={14} />} onClick={run(() => A.addShape('rect'))}>
        Rectangle
      </MenuItem>
      <MenuItem icon={<Circle size={14} />} onClick={run(() => A.addShape('ellipse'))}>
        Ellipse
      </MenuItem>
      <MenuItem icon={<Minus size={14} />} onClick={run(() => A.addLine(false))}>
        Line
      </MenuItem>
      <MenuItem icon={<ArrowRight size={14} />} onClick={run(() => A.addLine(true))}>
        Arrow
      </MenuItem>
      <MenuSeparator />
      <MenuItem icon={<ImagePlus size={14} />} onClick={run(() => A.setPanel('uploads'))}>
        Image…
      </MenuItem>
      <MenuItem icon={<Shapes size={14} />} onClick={run(() => A.setPanel('elements'))}>
        Icons and stickers…
      </MenuItem>
      <MenuItem icon={<BarChart3 size={14} />} onClick={run(() => A.addChart('column'))}>
        Chart
      </MenuItem>
      <MenuItem icon={<QrCode size={14} />} onClick={run(A.addQr)}>
        QR code
      </MenuItem>
      <MenuItem icon={<PenLine size={14} />} onClick={run(() => A.setPanel('draw'))}>
        Draw
      </MenuItem>
      <MenuSeparator />
      <MenuItem icon={<FilePlus2 size={14} />} onClick={run(() => A.addPage())}>
        New page
      </MenuItem>
    </>
  );
}

function ArrangeItems({ run }: { run: (fn: () => void) => () => void }) {
  const { n, canGroup, canUngroup, locked } = useStudio(
    (s) => ({ n: s.selection.length, canGroup: A.canGroup(s), canUngroup: A.canUngroup(s), locked: s.selection.length > 0 && selectedElements(s).every((e) => e.locked) }),
    shallowEqual,
  );
  const none = n === 0;
  return (
    <>
      {none && <div className="px-2 py-1 text-xs text-muted">Select something to arrange it.</div>}
      <MenuItem icon={<AlignStartVertical size={14} />} disabled={none} onClick={run(() => A.align('left'))}>
        Align left
      </MenuItem>
      <MenuItem icon={<AlignCenterVertical size={14} />} disabled={none} onClick={run(() => A.align('hcenter'))}>
        Align center
      </MenuItem>
      <MenuItem icon={<AlignEndVertical size={14} />} disabled={none} onClick={run(() => A.align('right'))}>
        Align right
      </MenuItem>
      <MenuItem icon={<AlignStartHorizontal size={14} />} disabled={none} onClick={run(() => A.align('top'))}>
        Align top
      </MenuItem>
      <MenuItem icon={<AlignCenterHorizontal size={14} />} disabled={none} onClick={run(() => A.align('vcenter'))}>
        Align middle
      </MenuItem>
      <MenuItem icon={<AlignEndHorizontal size={14} />} disabled={none} onClick={run(() => A.align('bottom'))}>
        Align bottom
      </MenuItem>
      <MenuSeparator />
      <MenuItem disabled={n < 3} onClick={run(() => A.distribute('x'))}>
        Distribute horizontally
      </MenuItem>
      <MenuItem disabled={n < 3} onClick={run(() => A.distribute('y'))}>
        Distribute vertically
      </MenuItem>
      <MenuSeparator />
      <MenuItem icon={<ArrowUpToLine size={14} />} disabled={none} onClick={run(() => A.reorder('front'))} shortcut={`⇧${modKey}]`}>
        Bring to front
      </MenuItem>
      <MenuItem icon={<Layers size={14} />} disabled={none} onClick={run(() => A.reorder('forward'))} shortcut={`${modKey}]`}>
        Bring forward
      </MenuItem>
      <MenuItem disabled={none} onClick={run(() => A.reorder('backward'))} shortcut={`${modKey}[`}>
        Send backward
      </MenuItem>
      <MenuItem icon={<ArrowDownToLine size={14} />} disabled={none} onClick={run(() => A.reorder('back'))} shortcut={`⇧${modKey}[`}>
        Send to back
      </MenuItem>
      <MenuSeparator />
      <MenuItem icon={<Group size={14} />} disabled={!canGroup} onClick={run(A.groupSelection)} shortcut={`${modKey}G`}>
        Group
      </MenuItem>
      <MenuItem icon={<Ungroup size={14} />} disabled={!canUngroup} onClick={run(A.ungroupSelection)} shortcut={`⇧${modKey}G`}>
        Ungroup
      </MenuItem>
      <MenuItem icon={<Lock size={14} />} disabled={none} onClick={run(() => A.toggleLock())} shortcut={`${modKey}L`}>
        {locked ? 'Unlock' : 'Lock'}
      </MenuItem>
    </>
  );
}

function ViewItems({ run }: { run: (fn: () => void) => () => void }) {
  const v = useViewOptions();
  const toggle = (k: 'rulers' | 'grid' | 'margins' | 'safeZone') => run(() => setViewOptions({ [k]: !v[k] }));
  return (
    <>
      <MenuItem onClick={run(A.fitView)} shortcut={`${modKey}0`}>
        Zoom to fit
      </MenuItem>
      <MenuItem
        onClick={run(() => {
          const s = studio.get();
          A.zoomAt(1, s.viewport.w / 2, s.viewport.h / 2);
        })}
        shortcut={`${modKey}1`}
      >
        Actual size
      </MenuItem>
      <MenuItem icon={<ZoomIn size={14} />} onClick={run(() => A.zoomStep(1))} shortcut={`${modKey}+`}>
        Zoom in
      </MenuItem>
      <MenuItem icon={<ZoomOut size={14} />} onClick={run(() => A.zoomStep(-1))} shortcut={`${modKey}−`}>
        Zoom out
      </MenuItem>
      <MenuSeparator />
      <MenuItem checked={v.rulers} onClick={toggle('rulers')}>
        Rulers
      </MenuItem>
      <MenuItem checked={v.grid} onClick={toggle('grid')}>
        Grid
      </MenuItem>
      <MenuItem checked={v.margins} onClick={toggle('margins')}>
        Margins
      </MenuItem>
      <MenuItem checked={v.safeZone} onClick={toggle('safeZone')}>
        Safe zones
      </MenuItem>
      <MenuSeparator />
      <MenuItem icon={<Maximize size={14} />} onClick={run(() => studio.set({ fullscreen: true }))}>
        Fullscreen
      </MenuItem>
    </>
  );
}

const ITEMS: Record<Group, typeof InsertItems> = { insert: InsertItems, arrange: ArrangeItems, view: ViewItems };
const META: Record<Group, { label: string; icon: ReactNode }> = {
  insert: { label: 'Insert', icon: <Plus size={14} /> },
  arrange: { label: 'Arrange', icon: <Layers size={14} /> },
  view: { label: 'View', icon: <Eye size={14} /> },
};

const trigger = (open: boolean) =>
  `inline-flex h-[28px] shrink-0 items-center gap-1 rounded-[7px] px-2 text-sm text-fg transition-colors hover:bg-hover ${open ? 'bg-hover' : ''}`;

function TopMenu({ group }: { group: Group }) {
  const anchor = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const run = useClose(setOpen);
  const Items = ITEMS[group];
  const { label, icon } = META[group];
  return (
    <>
      <button ref={anchor} type="button" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((o) => !o)} className={trigger(open)} data-testid={`menu-${group}`}>
        <span className="text-muted">{icon}</span>
        {label}
        <ChevronDown size={12} className={`text-subtle transition-transform duration-150 ${open ? 'rotate-180' : ''}`} />
      </button>
      <Popover open={open} onClose={() => setOpen(false)} anchor={anchor} align="start" width={250} label={label}>
        <div className="max-h-[min(70vh,560px)] overflow-y-auto p-1" role="menu">
          <Items run={run} />
        </div>
      </Popover>
    </>
  );
}

function MoreMenu() {
  const anchor = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const run = useClose(setOpen);
  return (
    <>
      <button ref={anchor} type="button" aria-haspopup="menu" aria-expanded={open} aria-label="Insert, arrange and view" onClick={() => setOpen((o) => !o)} className={`${trigger(open)} w-[28px] justify-center px-0`} data-testid="menu-more">
        <MoreHorizontal size={16} />
      </button>
      <Popover open={open} onClose={() => setOpen(false)} anchor={anchor} align="end" width={250} label="Insert, arrange and view">
        <div className="max-h-[min(75vh,600px)] overflow-y-auto p-1" role="menu">
          <Heading2>Insert</Heading2>
          <InsertItems run={run} />
          <MenuSeparator />
          <Heading2>Arrange</Heading2>
          <ArrangeItems run={run} />
          <MenuSeparator />
          <Heading2>View</Heading2>
          <ViewItems run={run} />
        </div>
      </Popover>
    </>
  );
}

/** The three menus side by side on wide windows, one "More" menu on narrow ones. */
export function TopMenus() {
  return (
    <>
      <div className="flex items-center gap-0.5 max-xl:hidden">
        <TopMenu group="insert" />
        <TopMenu group="arrange" />
        <TopMenu group="view" />
      </div>
      <div className="xl:hidden">
        <MoreMenu />
      </div>
    </>
  );
}
