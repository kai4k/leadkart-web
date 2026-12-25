/**
 * Icon registry — re-exports from @lucide/svelte under canonical names
 * + an Icon wrapper that consumes the icon-size design tokens.
 *
 * Industry canon: components consume from `#lib/icons` (or `#lib/icons/index.ts`),
 * not directly from `@lucide/svelte`. Keeps the icon library swappable
 * (move to phosphor / heroicons / custom set without ripping every
 * import) + lets us standardise size via the IconSize token.
 *
 * Usage:
 *   import { Icon, ChevronRight } from '#lib/icons/index.ts';
 *   <Icon icon={ChevronRight} size="sm" aria-hidden="true" />
 *
 * A named icon used directly is sized by a class (`class="size-4"`, `size-(--icon-sm)`), never a numeric `size`
 * (owner rule, 2026-12-10: no hardcoded px; `check-no-px` refuses one).
 */

export { default as Icon, type IconSize } from './Icon.svelte';

// Lucide re-exports — add icons here as features need them. Keeps the
// import surface curated; stops random Lucide icons appearing in the
// codebase without an audit.
// One deep import per icon: the package root loads every icon it ships, which every Vitest file then paid for.
export { default as Activity } from '@lucide/svelte/icons/activity';
export { default as AlarmClock } from '@lucide/svelte/icons/alarm-clock';
export { default as AlertCircle } from '@lucide/svelte/icons/alert-circle';
export { default as AlertTriangle } from '@lucide/svelte/icons/alert-triangle';
export { default as ArrowDown } from '@lucide/svelte/icons/arrow-down';
export { default as ArrowUpDown } from '@lucide/svelte/icons/arrow-up-down';
export { default as ArrowLeftRight } from '@lucide/svelte/icons/arrow-left-right';
export { default as ArrowLeft } from '@lucide/svelte/icons/arrow-left';
export { default as ArrowRight } from '@lucide/svelte/icons/arrow-right';
export { default as ArrowUp } from '@lucide/svelte/icons/arrow-up';
export { default as Ban } from '@lucide/svelte/icons/ban';
export { default as Bell } from '@lucide/svelte/icons/bell';
export { default as Bookmark } from '@lucide/svelte/icons/bookmark';
export { default as Boxes } from '@lucide/svelte/icons/boxes';
export { default as Building2 } from '@lucide/svelte/icons/building-2';
export { default as Calendar } from '@lucide/svelte/icons/calendar';
export { default as Check } from '@lucide/svelte/icons/check';
export { default as CheckCircle2 } from '@lucide/svelte/icons/check-circle-2';
export { default as Circle } from '@lucide/svelte/icons/circle';
export { default as CircleCheck } from '@lucide/svelte/icons/circle-check';
export { default as ChevronDown } from '@lucide/svelte/icons/chevron-down';
export { default as ChevronLeft } from '@lucide/svelte/icons/chevron-left';
export { default as ChevronRight } from '@lucide/svelte/icons/chevron-right';
export { default as ChevronUp } from '@lucide/svelte/icons/chevron-up';
export { default as ChevronsUpDown } from '@lucide/svelte/icons/chevrons-up-down';
export { default as ClipboardCheck } from '@lucide/svelte/icons/clipboard-check';
export { default as ClipboardList } from '@lucide/svelte/icons/clipboard-list';
export { default as CloudOff } from '@lucide/svelte/icons/cloud-off';
export { default as Coins } from '@lucide/svelte/icons/coins';
export { default as Command } from '@lucide/svelte/icons/command';
export { default as Copy } from '@lucide/svelte/icons/copy';
export { default as Download } from '@lucide/svelte/icons/download';
export { default as Edit } from '@lucide/svelte/icons/edit';
export { default as Eye } from '@lucide/svelte/icons/eye';
export { default as EyeOff } from '@lucide/svelte/icons/eye-off';
export { default as FileSpreadsheet } from '@lucide/svelte/icons/file-spreadsheet';
export { default as FileText } from '@lucide/svelte/icons/file-text';
export { default as Filter } from '@lucide/svelte/icons/filter';
export { default as Flame } from '@lucide/svelte/icons/flame';
export { default as History } from '@lucide/svelte/icons/history';
export { default as House } from '@lucide/svelte/icons/house';
export { default as IndianRupee } from '@lucide/svelte/icons/indian-rupee';
export { default as KeyRound } from '@lucide/svelte/icons/key-round';
export { default as Landmark } from '@lucide/svelte/icons/landmark';
export { default as Layers } from '@lucide/svelte/icons/layers';
export { default as LifeBuoy } from '@lucide/svelte/icons/life-buoy';
export type { LucideIcon } from '@lucide/svelte';
export { default as Clock } from '@lucide/svelte/icons/clock';
export { default as Mail } from '@lucide/svelte/icons/mail';
export { default as MapPin } from '@lucide/svelte/icons/map-pin';
export { default as Navigation } from '@lucide/svelte/icons/navigation';
export { default as Receipt } from '@lucide/svelte/icons/receipt';
export { default as Send } from '@lucide/svelte/icons/send';
export { default as Smartphone } from '@lucide/svelte/icons/smartphone';
export { default as StickyNote } from '@lucide/svelte/icons/sticky-note';
export { default as Inbox } from '@lucide/svelte/icons/inbox';
export { default as Info } from '@lucide/svelte/icons/info';
export { default as LayoutDashboard } from '@lucide/svelte/icons/layout-dashboard';
export { default as ListTodo } from '@lucide/svelte/icons/list-todo';
export { default as Loader2 } from '@lucide/svelte/icons/loader-2';
export { default as Lock } from '@lucide/svelte/icons/lock';
export { default as LogIn } from '@lucide/svelte/icons/log-in';
export { default as LogOut } from '@lucide/svelte/icons/log-out';
export { default as Menu } from '@lucide/svelte/icons/menu';
export { default as Minus } from '@lucide/svelte/icons/minus';
export { default as MoreHorizontal } from '@lucide/svelte/icons/more-horizontal';
export { default as MoreVertical } from '@lucide/svelte/icons/more-vertical';
export { default as OctagonX } from '@lucide/svelte/icons/octagon-x';
export { default as Package } from '@lucide/svelte/icons/package';
export { default as PackageCheck } from '@lucide/svelte/icons/package-check';
export { default as Palette } from '@lucide/svelte/icons/palette';
export { default as Percent } from '@lucide/svelte/icons/percent';
export { default as Pause } from '@lucide/svelte/icons/pause';
export { default as MessageCircle } from '@lucide/svelte/icons/message-circle';
export { default as Phone } from '@lucide/svelte/icons/phone';
export { default as PhoneCall } from '@lucide/svelte/icons/phone-call';
export { default as Play } from '@lucide/svelte/icons/play';
export { default as Plus } from '@lucide/svelte/icons/plus';
export { default as Printer } from '@lucide/svelte/icons/printer';
export { default as RefreshCw } from '@lucide/svelte/icons/refresh-cw';
export { default as Repeat } from '@lucide/svelte/icons/repeat';
export { default as RotateCcw } from '@lucide/svelte/icons/rotate-ccw';
export { default as ScrollText } from '@lucide/svelte/icons/scroll-text';
export { default as Search } from '@lucide/svelte/icons/search';
export { default as Settings } from '@lucide/svelte/icons/settings';
export { default as Share2 } from '@lucide/svelte/icons/share-2';
export { default as Shield } from '@lucide/svelte/icons/shield';
export { default as ShieldCheck } from '@lucide/svelte/icons/shield-check';
export { default as ShoppingBag } from '@lucide/svelte/icons/shopping-bag';
export { default as ShoppingCart } from '@lucide/svelte/icons/shopping-cart';
export { default as Store } from '@lucide/svelte/icons/store';
export { default as Tag } from '@lucide/svelte/icons/tag';
export { default as Trash2 } from '@lucide/svelte/icons/trash-2';
export { default as TrendingUp } from '@lucide/svelte/icons/trending-up';
export { default as TriangleAlert } from '@lucide/svelte/icons/triangle-alert';
export { default as Truck } from '@lucide/svelte/icons/truck';
export { default as Unlock } from '@lucide/svelte/icons/unlock';
export { default as Upload } from '@lucide/svelte/icons/upload';
export { default as UploadCloud } from '@lucide/svelte/icons/upload-cloud';
export { default as User } from '@lucide/svelte/icons/user';
export { default as UserCheck } from '@lucide/svelte/icons/user-check';
export { default as UserCog } from '@lucide/svelte/icons/user-cog';
export { default as UserMinus } from '@lucide/svelte/icons/user-minus';
export { default as UserPlus } from '@lucide/svelte/icons/user-plus';
export { default as Users } from '@lucide/svelte/icons/users';
export { default as Wallet } from '@lucide/svelte/icons/wallet';
export { default as UsersRound } from '@lucide/svelte/icons/users-round';
export { default as X } from '@lucide/svelte/icons/x';
export { default as XCircle } from '@lucide/svelte/icons/x-circle';
