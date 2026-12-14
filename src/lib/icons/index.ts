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
export {
	Activity,
	AlarmClock,
	AlertCircle,
	AlertTriangle,
	ArrowDown,
	ArrowLeftRight,
	ArrowLeft,
	ArrowRight,
	ArrowUp,
	Ban,
	Bell,
	Boxes,
	Building2,
	Calendar,
	Check,
	CheckCircle2,
	Circle,
	CircleCheck,
	ChevronDown,
	ChevronLeft,
	ChevronRight,
	ChevronUp,
	ChevronsUpDown,
	ClipboardCheck,
	ClipboardList,
	CloudOff,
	Coins,
	Command,
	Copy,
	Download,
	Edit,
	Eye,
	EyeOff,
	FileSpreadsheet,
	FileText,
	Filter,
	History,
	House,
	IndianRupee,
	KeyRound,
	Landmark,
	Layers,
	type LucideIcon,
	Clock,
	Mail,
	MapPin,
	Navigation,
	Receipt,
	Send,
	Smartphone,
	Inbox,
	Info,
	LayoutDashboard,
	ListTodo,
	Loader2,
	Lock,
	LogIn,
	LogOut,
	Menu,
	Minus,
	MoreHorizontal,
	MoreVertical,
	OctagonX,
	Package,
	PackageCheck,
	Palette,
	Percent,
	Pause,
	MessageCircle,
	Phone,
	PhoneCall,
	Play,
	Plus,
	RefreshCw,
	Repeat,
	RotateCcw,
	ScrollText,
	Search,
	Settings,
	Shield,
	ShieldCheck,
	ShoppingBag,
	ShoppingCart,
	Tag,
	Trash2,
	TrendingUp,
	TriangleAlert,
	Truck,
	Unlock,
	Upload,
	UploadCloud,
	User,
	UserCheck,
	UserCog,
	UserMinus,
	UserPlus,
	Users,
	UsersRound,
	X,
	XCircle
} from '@lucide/svelte';
