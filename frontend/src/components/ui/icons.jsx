import { forwardRef } from "react";

function icon(paths, extras = []) {
	return forwardRef(function Icon(
		{ size = 24, strokeWidth = 2, absoluteStrokeWidth, ...props },
		ref,
	) {
		return (
			<svg
				ref={ref}
				width={size}
				height={size}
				viewBox="0 0 24 24"
				fill="none"
				stroke="currentColor"
				strokeWidth={
					absoluteStrokeWidth
						? (Number(strokeWidth) * 24) / Number(size)
						: strokeWidth
				}
				strokeLinecap="round"
				strokeLinejoin="round"
				aria-hidden="true"
				{...props}
			>
				{paths.map((d, index) => (
					<path key={index} d={d} />
				))}
				{extras.map(([Tag, attributes], index) => (
					<Tag key={`shape-${index}`} {...attributes} />
				))}
			</svg>
		);
	});
}
const circle = (cx, cy, r) => ["circle", { cx, cy, r }];
const rect = (x, y, width, height, rx = 2) => [
	"rect",
	{ x, y, width, height, rx },
];

export const Plus = icon(["M12 5v14M5 12h14"]);
export const ArrowLeft = icon(["M20 12H4m6-6-6 6 6 6"]);
export const ArrowRight = icon(["M4 12h16m-6-6 6 6-6 6"]);
export const X = icon(["m6 6 12 12M18 6 6 18"]);
export const Check = icon(["m5 12 4 4L19 6"]);
export const ChevronDown = icon(["m6 9 6 6 6-6"]);
export const ChevronUp = icon(["m6 15 6-6 6 6"]);
export const ChevronLeft = icon(["m15 6-6 6 6 6"]);
export const ChevronRight = icon(["m9 6 6 6-6 6"]);
export const ChevronsUp = icon(["m6 17 6-6 6 6m-12-7 6-6 6 6"]);
export const ArrowDown = icon(["M12 4v16m-6-6 6 6 6-6"]);
export const ArrowUp = icon(["M12 20V4m-6 6 6-6 6 6"]);
export const ArrowUpDown = icon(["M8 20V4m-4 4 4-4 4 4m4-4v16m-4-4 4 4 4-4"]);
export const Equal = icon(["M5 9h14M5 15h14"]);
export const Menu = icon(["M4 6h16M4 12h16M4 18h16"]);
export const MoreHorizontal = icon(
	[],
	[circle(5, 12, 1), circle(12, 12, 1), circle(19, 12, 1)],
);
export const Search = icon(["m16 16 5 5"], [circle(10.5, 10.5, 6.5)]);
export const Eye = icon(
	["M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Z"],
	[circle(12, 12, 3)],
);
export const EyeOff = icon([
	"m3 3 18 18M10 5h2c6 0 10 7 10 7a21 21 0 0 1-3 4M6 6a24 24 0 0 0-4 6s4 7 10 7a12 12 0 0 0 5-1m-8-9a4 4 0 0 0 5 5",
]);
export const AlertTriangle = icon(["m12 3 10 18H2L12 3Zm0 6v5m0 3v.1"]);
export const AlertOctagon = icon([
	"m8 2-6 6v8l6 6h8l6-6V8l-6-6H8Zm4 5v7m0 3v.1",
]);
export const Ban = icon(["m5 5 14 14"], [circle(12, 12, 10)]);
export const Bell = icon(["M5 16v-6a7 7 0 0 1 14 0v6l2 2H3l2-2Zm5 5h4"]);
export const Bookmark = icon(["M5 3h14v19l-7-5-7 5V3Z"]);
export const Home = icon(["m3 11 9-8 9 8M5 10v11h14V10m-10 11v-7h6v7"]);
export const UserRound = icon(
	["M4 21v-2a8 8 0 0 1 16 0v2"],
	[circle(12, 7, 4)],
);
export const Users = icon(
	["M2 21v-2a7 7 0 0 1 14 0v2m1-9a6 6 0 0 1 5 7v2M16 3a4 4 0 0 1 0 8"],
	[circle(9, 7, 4)],
);
export const UsersRound = icon(
	["M2 21v-2a7 7 0 0 1 14 0v2m1-9a6 6 0 0 1 5 7v2M16 3a4 4 0 0 1 0 8"],
	[circle(9, 7, 4)],
);
export const UserPlus = icon(
	["M2 21v-2a7 7 0 0 1 14 0v2m4-13v8m-4-4h8"],
	[circle(9, 7, 4)],
);
export const Mail = icon(["m3 5 9 7 9-7"], [rect(2, 4, 20, 16)]);
export const Phone = icon([
	"M4 3h4l2 5-3 2a14 14 0 0 0 7 7l2-3 5 2v4c0 2-3 2-5 1A21 21 0 0 1 3 8c-1-2-1-5 1-5Z",
]);
export const LogOut = icon(["M9 3H3v18h6m-1-9h13m-5-5 5 5-5 5"]);
export const LockKeyhole = icon(
	["M7 10V7a5 5 0 0 1 10 0v3m-5 5v3"],
	[rect(4, 10, 16, 12)],
);
export const KeyRound = icon(
	["m10 14 10-10 2 2-3 3 2 2-3 3-2-2-3 3"],
	[circle(7, 17, 5)],
);
export const ShieldCheck = icon([
	"M12 2 3 6v6c0 6 9 10 9 10s9-4 9-10V6l-9-4Zm-5 10 3 3 7-7",
]);
export const Settings = icon(
	[
		"m9 2-1 3-3 1-3 3 2 3-2 3 3 3 3 1 1 3h6l1-3 3-1 3-3-2-3 2-3-3-3-3-1-1-3H9Z",
	],
	[circle(12, 12, 4)],
);
export const CalendarDays = icon(
	["M7 2v5m10-5v5M3 10h18M7 14h1m4 0h1m4 0h1M7 18h1m4 0h1"],
	[rect(3, 5, 18, 17)],
);
export const CalendarRange = icon(
	["M7 2v5m10-5v5M3 10h18M7 15h10m-10 4h5"],
	[rect(3, 5, 18, 17)],
);
export const Clock = icon(["M12 6v6l4 2"], [circle(12, 12, 10)]);
export const Timer = icon(
	["M9 2h6m-3 0v3m6 2 2-2m-8 4v5"],
	[circle(12, 14, 8)],
);
export const History = icon(["M3 10a9 9 0 1 1 1 8M3 4v6h6m3-4v6l4 2"]);
export const RefreshCw = icon([
	"M20 9a9 9 0 0 0-15-4L2 8m0-5v5h5m-3 7a9 9 0 0 0 15 4l3-3m0 5v-5h-5",
]);
export const RotateCcw = icon(["M3 10a9 9 0 1 1 1 8M3 4v6h6"]);
export const Loader2 = icon(["M12 2a10 10 0 1 1-10 10"]);
export const Play = icon(["m6 3 15 9-15 9V3Z"]);
export const PlayCircle = icon(["m10 8 6 4-6 4V8Z"], [circle(12, 12, 10)]);
export const Square = icon([], [rect(4, 4, 16, 16)]);
export const CheckSquare = icon(["m8 12 3 3 8-9M20 13v7H4V4h10"]);
export const Copy = icon(["M8 8V3h13v13h-5"], [rect(3, 8, 13, 13)]);
export const Download = icon(["M12 2v13m-5-5 5 5 5-5M3 16v5h18v-5"]);
export const ExternalLink = icon(["M14 3h7v7m0-7L10 14m0-10H3v17h17v-7"]);
export const Save = icon(["M3 3h14l4 4v14H3V3Zm4 0v6h9V3M7 21v-8h10v8"]);
export const Trash2 = icon([
	"M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7",
]);
export const Pencil = icon(["m3 16 13-13 5 5L8 21H3v-5Zm10-10 5 5"]);
export const Paperclip = icon([
	"m8 12 7-7a4 4 0 0 1 6 6L10 22a6 6 0 0 1-8-8L13 3m-8 14 10-10",
]);
export const FileText = icon(["M14 2H4v20h16V8l-6-6Zm0 0v6h6M8 12h8m-8 4h8"]);
export const FileCode2 = icon([
	"M14 2H4v20h16V8l-6-6Zm0 0v6h6m-10 4-3 3 3 3m4-6 3 3-3 3",
]);
export const Folder = icon(["M2 6V3h7l3 3h10v15H2V6Z"]);
export const FolderKanban = icon(["M2 6V3h7l3 3h10v15H2V6Zm5 4v7m5-7v4m5-4v6"]);
export const FolderUp = icon(["M2 6V3h7l3 3h10v15H2V6Zm10 12v-8m-4 4 4-4 4 4"]);
export const Building2 = icon([
	"M4 22V2h12v20M16 8h5v14H2M8 6h1m3 0h1M8 10h1m3 0h1M8 14h1m3 0h1m-4 8v-4h4v4",
]);
export const Database = icon(
	["M3 6v12c0 5 18 5 18 0V6M3 12c0 5 18 5 18 0"],
	[["ellipse", { cx: 12, cy: 6, rx: 9, ry: 4 }]],
);
export const Server = icon(
	["M6 7h1m-1 10h1"],
	[rect(2, 2, 20, 9), rect(2, 13, 20, 9)],
);
export const Cpu = icon(
	["M8 1v3m8-3v3M8 20v3m8-3v3M1 8h3m-3 8h3m16-8h3m-3 8h3"],
	[rect(4, 4, 16, 16), rect(8, 8, 8, 8, 0)],
);
export const Monitor = icon(["M12 17v5m-5 0h10"], [rect(2, 2, 20, 15)]);
export const SquareTerminal = icon(
	["m6 7 4 4-4 4m7 1h5"],
	[rect(2, 3, 20, 18)],
);
export const Code2 = icon(["m7 6-5 6 5 6m10-12 5 6-5 6M14 3l-4 18"]);
export const Keyboard = icon(
	["M6 8h1m4 0h1m4 0h1M6 12h1m4 0h1m4 0h1M7 16h10"],
	[rect(2, 4, 20, 16)],
);
export const LayoutDashboard = icon(
	[],
	[
		rect(3, 3, 7, 11),
		rect(14, 3, 7, 7),
		rect(3, 18, 7, 3),
		rect(14, 14, 7, 7),
	],
);
export const PanelsTopLeft = icon(["M3 8h18M9 8v13"], [rect(3, 3, 18, 18)]);
export const Columns3 = icon(["M9 3v18m6-18v18"], [rect(3, 3, 18, 18)]);
export const Rows3 = icon(["M3 9h18M3 15h18"], [rect(3, 3, 18, 18)]);
export const Table2 = icon(["M3 9h18M3 15h18M9 3v18"], [rect(3, 3, 18, 18)]);
export const KanbanSquare = icon(
	["M7 7v10m5-10v6m5-6v8"],
	[rect(3, 3, 18, 18)],
);
export const ListChecks = icon([
	"m3 6 2 2 3-4m3 2h10M3 13l2 2 3-4m3 2h10M3 20h5m3 0h10",
]);
export const ListTodo = icon(
	["M9 6h12M9 12h12M9 18h12"],
	[rect(2, 4, 4, 4, 0), rect(2, 10, 4, 4, 0), rect(2, 16, 4, 4, 0)],
);
export const ListFilter = icon(["M3 5h18M6 12h12m-9 7h6"]);
export const ClipboardList = icon(
	["M8 4H4v18h16V4h-4M8 11h8m-8 5h8"],
	[rect(8, 2, 8, 4)],
);
export const ClipboardCheck = icon(
	["M8 4H4v18h16V4h-4m-9 10 3 3 6-6"],
	[rect(8, 2, 8, 4)],
);
export const Layers = icon([
	"m12 2 10 6-10 6L2 8l10-6ZM2 12l10 6 10-6M2 16l10 6 10-6",
]);
export const GitBranch = icon(
	["M6 6v12m12-12c0 7-12 6-12 12"],
	[circle(6, 3, 2), circle(6, 21, 2), circle(18, 3, 2)],
);
export const Network = icon(
	["M12 8v5M5 16v-3h14v3"],
	[rect(9, 2, 6, 6), rect(2, 16, 6, 6), rect(16, 16, 6, 6)],
);
export const Workflow = icon(
	["M8 5h11v11M5 8v11h11"],
	[rect(2, 2, 6, 6), rect(16, 16, 6, 6)],
);
export const Link2 = icon([
	"m9 15 6-6m-4-4 2-2a5 5 0 0 1 8 8l-3 3m-5 5-2 2a5 5 0 0 1-8-8l3-3",
]);
export const Globe = icon(
	["M2 12h20M12 2c-7 6-7 14 0 20 7-6 7-14 0-20Z"],
	[circle(12, 12, 10)],
);
export const MessageSquare = icon(["M3 3h18v14H9l-6 5V3Z"]);
export const MessageSquareText = icon(["M3 3h18v14H9l-6 5V3Zm4 5h10M7 12h7"]);
export const Bug = icon(
	[
		"M8 7 6 3m10 4 2-4M4 8l3 2m10 0 3-2M3 14h4m10 0h4M4 20l4-3m8 0 4 3M12 9v12",
	],
	[rect(7, 6, 10, 15, 5)],
);
export const FlaskConical = icon([
	"M9 2h6m-5 0v7L3 20c-1 2 19 2 18 0L14 9V2M7 14h10",
]);
export const Rocket = icon(
	["M9 15C9 6 17 2 22 2c0 5-4 13-13 13Zm0-6H4l-3 6h8m6 0v5l-6 3v-8m-4 3-3 4"],
	[circle(16, 8, 2)],
);
export const Gauge = icon(
	["M3 19a10 10 0 1 1 18 0H3Zm9-5 5-7M6 10l1 1m5-6v2m6 5h1"],
	[circle(12, 15, 1)],
);
export const HeartPulse = icon([
	"M20 13 12 22 4 13C-4 3 8-1 12 6c4-7 16-3 8 7ZM2 12h5l3-5 4 10 3-5h5",
]);
export const Target = icon(
	[],
	[circle(12, 12, 10), circle(12, 12, 6), circle(12, 12, 2)],
);
export const Radio = icon(
	[
		"M5 5a10 10 0 0 0 0 14m14-14a10 10 0 0 1 0 14M8 8a6 6 0 0 0 0 8m8-8a6 6 0 0 1 0 8",
	],
	[circle(12, 12, 2)],
);
export const WifiOff = icon([
	"m2 2 20 20M2 8a16 16 0 0 1 3-2m5-1a16 16 0 0 1 12 3M5 12a11 11 0 0 1 4-2m5 0a11 11 0 0 1 5 2M8 16a6 6 0 0 1 8 0m-4 4h.1",
]);
export const Zap = icon(["m14 2-12 12h9l-1 8 12-12h-9l1-8Z"]);
export const PlugZap = icon([
	"M6 2v6m6-6v6M3 8h12v3a6 6 0 0 1-12 0V8Zm6 9v5m11-17-4 7h6l-4 7",
]);
export const CloudCog = icon(
	[
		"M8 17H5a4 4 0 0 1 0-8 7 7 0 0 1 13-2 5 5 0 0 1 4 7M16 13v2m0 6v2m-5-5h2m6 0h2m-9-4 2 2m4 4 2 2m-8 0 2-2m4-4 2-2",
	],
	[circle(16, 18, 3)],
);
export const Camera = icon(["M3 6h4l2-3h6l2 3h4v15H3V6Z"], [circle(12, 13, 4)]);
export const Maximize2 = icon(["M14 3h7v7M3 14v7h7M21 3l-7 7M3 21l7-7"]);
export const Minimize2 = icon(["M21 3l-7 7m0-7v7h7M3 21l7-7m-7 0h7v7"]);
export const Expand = icon(["M8 3H3v5m13-5h5v5M3 16v5h5m8 0h5v-5"]);
export const Shrink = icon(["M3 8h5V3m8 0v5h5M8 21v-5H3m18 0h-5v5"]);