/**
 * #lib/components/ui/index.ts — single import path for cross-feature primitives.
 * Phase B rebuild on bits-ui + Svelte Bits (per CLAUDE.md doctrine).
 *
 * The shell and nearly every app read this barrel, and a Svelte component module is never tree-shaken, so every
 * primitive here loads in the chunks all apps share. A primitive only one app renders, or only the catalogue (Slider,
 * Accordion, AvatarGroup, Breadcrumb), is imported by its own file instead
 * (tests/unit/contract/component-barrels-one-reader.test.ts).
 */
export { Alert, type AlertVariant, type AlertVariants, alertVariants } from './alert';
export { Avatar, type AvatarSize, type AvatarVariants, avatarVariants } from './avatar';
export {
	Badge,
	type BadgeSize,
	type BadgeVariant,
	type BadgeVariants,
	badgeVariants
} from './badge';
export {
	Button,
	type ButtonProps,
	type ButtonVariant,
	type ButtonSize,
	type ButtonVariants,
	buttonVariants
} from './button';
export * as Card from './card';
export { default as ConfirmDialog } from './ConfirmDialog.svelte';
export type { ConfirmDialogVariant } from './ConfirmDialog.svelte';
export { Label } from './label';
export { Skeleton, type SkeletonShape, type SkeletonVariants, skeletonVariants } from './skeleton';
export { Spinner } from './spinner';
export { Separator } from './separator';
export { ScrollArea } from './scroll-area';
export { default as CopyButton } from './CopyButton.svelte';
export { default as AuthCard } from './AuthCard.svelte';
export * as Dialog from './dialog';
export * as Drawer from './drawer';
export * as Sheet from './sheet';
export * as AlertDialog from './alert-dialog';
export * as Command from './command';
export * as Dropdown from './dropdown-menu';
export * as DropdownMenu from './dropdown-menu';
export { default as DescriptionList } from './DescriptionList.svelte';
export type { DescriptionItem } from './DescriptionList.svelte';
export { default as EmptyState } from './EmptyState.svelte';
export * as Kanban from './kanban';
export type { KanbanColumnDescriptor, KanbanColumnAccent, KanbanMove } from './kanban';
export { default as BrandMark } from './BrandMark.svelte';
export { default as AppPebble } from './AppPebble.svelte';
export type { AppPebbleSize } from './AppPebble.svelte';
export { default as BrandIcon } from './BrandIcon.svelte';
export { default as BrandWordmark } from './BrandWordmark.svelte';
export { default as StatCard } from './StatCard.svelte';
export type { StatCardAccent } from './StatCard.svelte';
export { default as StatusPill, inferStatusVariant } from './StatusPill.svelte';
export type { StatusPillOption } from './StatusPill.svelte';
export * as Stepper from './stepper';
export type { StepperState } from './stepper';
export * as Timeline from './timeline';
export type { TimelineItemAccent } from './timeline';
export * as Tooltip from './tooltip';
export { Toaster, toast } from './sonner';
export * as Tabs from './tabs';
export type { TabsListVariant } from './tabs';
export * as Popover from './popover';
export { Progress } from './progress';
export type { ProgressVariants } from './progress';
