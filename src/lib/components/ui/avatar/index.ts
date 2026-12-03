import Root, { type AvatarSize, type AvatarVariants, avatarVariants } from './avatar.svelte';

// The group (avatar-group.svelte) is imported by its own file: only the catalogue renders it, and every reader of this
// barrel (an identity cell, a person's detail) would load it too.
export { Root, Root as Avatar, type AvatarSize, type AvatarVariants, avatarVariants };
