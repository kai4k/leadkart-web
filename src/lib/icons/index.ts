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
 * Or, when the lucide component supports `size` directly + you want
 * inline arbitrary size, import the named icon directly + pass the
 * `iconSize('md')` helper.
 */

export { default as Icon, iconSize, type IconSize } from './Icon.svelte';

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
