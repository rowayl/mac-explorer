import { useId, type SVGProps } from "react";
import type { FileEntry } from "./types";
import { fileExtension } from "./utils";

type Props = SVGProps<SVGSVGElement> & { size?: number };

function Svg({ size = 24, children, ...rest }: Props) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      {...rest}
    >
      {children}
    </svg>
  );
}

export function FolderIcon({ size = 24, open = false, ...rest }: Props & { open?: boolean }) {
  const id = useId().replace(/:/g, "");
  return (
    <Svg size={size} {...rest}>
      <defs>
        <linearGradient id={`fold-${id}`} x1="8" y1="10" x2="40" y2="42" gradientUnits="userSpaceOnUse">
          <stop stopColor="#FFE380" />
          <stop offset="0.55" stopColor="#FFC436" />
          <stop offset="1" stopColor="#F2A007" />
        </linearGradient>
        <linearGradient id={`foldtop-${id}`} x1="10" y1="8" x2="38" y2="20" gradientUnits="userSpaceOnUse">
          <stop stopColor="#FFDA66" />
          <stop offset="1" stopColor="#FFB900" />
        </linearGradient>
      </defs>
      <path d="M4 12.5c0-1.9 1.5-3.5 3.5-3.5h11.2c1.3 0 2.5.7 3.1 1.8l2.2 4.2H40.5c1.9 0 3.5 1.6 3.5 3.5v4H4v-10Z" fill={`url(#foldtop-${id})`} />
      <path
        d={open
          ? "M5 20h38l-4.8 19.2a3 3 0 0 1-2.9 2.3H7.7a3 3 0 0 1-2.9-2.3L2.5 24a3 3 0 0 1 2.5-4Z"
          : "M4 19h40l-4.6 20.1a3 3 0 0 1-2.9 2.3H7.5a3 3 0 0 1-2.9-2.3L2 23a4 4 0 0 1 2-4Z"}
        fill={`url(#fold-${id})`}
        stroke="#D98B00"
        strokeWidth="0.7"
      />
      <path d="M4 19h40l-1.1 4.8H5L4 19Z" fill="#FFF0B8" opacity="0.55" />
      <path d="M7 45h34" stroke="#B97400" strokeWidth="1.2" opacity="0.25" />
    </Svg>
  );
}

export function ThisPcIcon({ size = 24, ...rest }: Props) {
  const id = useId().replace(/:/g, "");
  return (
    <Svg size={size} {...rest}>
      <defs>
        <linearGradient id={`pc-${id}`} x1="8" y1="8" x2="40" y2="38" gradientUnits="userSpaceOnUse">
          <stop stopColor="#ECF3FA" />
          <stop offset="1" stopColor="#A9C3DC" />
        </linearGradient>
      </defs>
      <rect x="5" y="8" width="38" height="27" rx="3" fill={`url(#pc-${id})`} stroke="#6D8AA6" strokeWidth="1" />
      <rect x="8" y="11" width="32" height="20" rx="1.5" fill="#1B6FB6" />
      <rect x="10" y="13" width="28" height="16" rx="1" fill="#2E9BE8" />
      <path d="M13 27l7-7 4 4 5-6 6 9H13Z" fill="#D8F0FF" opacity="0.85" />
      <path d="M17 35h14l2 6H15l2-6Z" fill="#B8CBDC" />
      <rect x="9" y="40" width="30" height="3" rx="1.5" fill="#8EA6BC" />
    </Svg>
  );
}

export function DriveIcon({ size = 24, ...rest }: Props) {
  const id = useId().replace(/:/g, "");
  return (
    <Svg size={size} {...rest}>
      <defs>
        <linearGradient id={`drv-${id}`} x1="5" y1="12" x2="43" y2="36" gradientUnits="userSpaceOnUse">
          <stop stopColor="#F2F7FB" />
          <stop offset="1" stopColor="#B9CAD9" />
        </linearGradient>
      </defs>
      <rect x="3" y="13" width="42" height="24" rx="3" fill={`url(#drv-${id})`} stroke="#7F96A9" />
      <rect x="3" y="13" width="42" height="8" rx="3" fill="#D9E6F0" />
      <circle cx="38" cy="32" r="2.3" fill="#26A0DA" />
      <circle cx="38" cy="32" r="1" fill="#EAF8FF" />
      <path d="M8 25h22" stroke="#9AAFBF" strokeWidth="1.4" />
    </Svg>
  );
}

export function HomeIcon({ size = 24, ...rest }: Props) {
  return (
    <Svg size={size} {...rest}>
      <path d="M24 5 4 23h7v19h12V29h4v13h12V23h5L24 5Z" fill="#3E8ED0" stroke="#2C6EA8" strokeWidth="1" />
      <path d="M24 9 9 22h5v17h7V26h6v13h7V22h5L24 9Z" fill="#77B7EA" opacity="0.65" />
      <rect x="20" y="32" width="8" height="10" rx="1" fill="#F4C96B" stroke="#C69A35" />
    </Svg>
  );
}

export function DesktopIcon({ size = 24, ...rest }: Props) {
  return (
    <Svg size={size} {...rest}>
      <rect x="5" y="7" width="38" height="27" rx="3" fill="#EAF2FA" stroke="#7893AC" />
      <rect x="8" y="10" width="32" height="21" fill="#1869A8" />
      <path d="M10 29l10-10 6 6 5-6 7 10H10Z" fill="#8DD1F5" />
      <path d="M18 34h12l3 7H15l3-7Z" fill="#AFC4D6" />
      <rect x="10" y="40" width="28" height="3" rx="1.5" fill="#8EA6BC" />
    </Svg>
  );
}

export function DownloadsIcon({ size = 24, ...rest }: Props) {
  return (
    <Svg size={size} {...rest}>
      <rect x="7" y="5" width="34" height="38" rx="4" fill="#E9F1FA" stroke="#7D9AB4" />
      <path d="M24 11v17m0 0-7-7m7 7 7-7" stroke="#1067B8" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M14 35h20" stroke="#1067B8" strokeWidth="4" strokeLinecap="round" />
    </Svg>
  );
}

export function DocumentsIcon({ size = 24, ...rest }: Props) {
  return (
    <Svg size={size} {...rest}>
      <path d="M10 4h20l9 9v31H10V4Z" fill="#FFFFFF" stroke="#B4C4D2" strokeWidth="1" />
      <path d="M30 4v9h9" fill="#DDE9F3" stroke="#B4C4D2" strokeWidth="1" />
      <path d="M16 19h17M16 25h17M16 31h17M16 37h11" stroke="#2B7FD1" strokeWidth="2" strokeLinecap="round" />
    </Svg>
  );
}

export function PicturesIcon({ size = 24, ...rest }: Props) {
  return (
    <Svg size={size} {...rest}>
      <rect x="4" y="7" width="40" height="34" rx="3" fill="#FFFFFF" stroke="#9EB2C4" />
      <rect x="7" y="10" width="34" height="28" fill="#8FD3F4" />
      <circle cx="15" cy="18" r="4" fill="#FFD95E" />
      <path d="M8 36l10-12 7 8 6-7 9 11H8Z" fill="#3D9B57" />
      <path d="M8 38l12-10 8 9 6-6 7 7H8Z" fill="#2C7A45" opacity="0.8" />
    </Svg>
  );
}

export function MusicIcon({ size = 24, ...rest }: Props) {
  return (
    <Svg size={size} {...rest}>
      <rect x="5" y="5" width="38" height="38" rx="6" fill="#F3F0FF" stroke="#B3A4E6" />
      <path d="M30 10v21.5a6.5 6.5 0 1 1-3-5.5V15l-12 3v17a6.5 6.5 0 1 1-3-5.5V15l18-5Z" fill="#7B5ED6" />
    </Svg>
  );
}

export function MoviesIcon({ size = 24, ...rest }: Props) {
  return (
    <Svg size={size} {...rest}>
      <rect x="4" y="9" width="40" height="30" rx="3" fill="#2A3342" />
      <rect x="8" y="13" width="32" height="22" fill="#F0C46A" />
      {[10, 20, 30].map((x) => (
        <g key={x}>
          <rect x={x} y="9" width="4" height="4" fill="#FFFFFF" opacity="0.8" />
          <rect x={x} y="35" width="4" height="4" fill="#FFFFFF" opacity="0.8" />
        </g>
      ))}
      <path d="M21 18l9 6-9 6v-12Z" fill="#FFFFFF" />
    </Svg>
  );
}

export function TrashIcon({ size = 24, ...rest }: Props) {
  return (
    <Svg size={size} {...rest}>
      <path d="M13 13h22l-2 29H15l-2-29Z" fill="#C9D6E0" stroke="#879CAC" />
      <rect x="10" y="9" width="28" height="5" rx="2" fill="#9FB3C3" />
      <path d="M19 6h10" stroke="#7C91A2" strokeWidth="3" strokeLinecap="round" />
      <path d="M20 19v17M24 19v17M28 19v17" stroke="#7A90A2" strokeWidth="1.5" />
    </Svg>
  );
}

export function ZipIcon({ size = 24, ...rest }: Props) {
  return (
    <Svg size={size} {...rest}>
      <path d="M11 4h20l7 7v33H11V4Z" fill="#F6E9B8" stroke="#C6A83C" />
      <path d="M31 4v7h7" fill="#E4CE7C" stroke="#C6A83C" />
      <path d="M20 8v6m4-6v6m-4 6v6m4-6v6m-4 6v6m4-6v6" stroke="#8B6E13" strokeWidth="2" strokeLinecap="round" />
      <path d="M18 14h8M18 26h8M18 38h8" stroke="#8B6E13" strokeWidth="2" />
    </Svg>
  );
}

export function PdfIcon({ size = 24, ...rest }: Props) {
  return (
    <Svg size={size} {...rest}>
      <path d="M10 4h20l9 9v31H10V4Z" fill="#FFFFFF" stroke="#D9B7B7" />
      <path d="M30 4v9h9" fill="#F4D2D2" />
      <rect x="8" y="25" width="32" height="15" rx="3" fill="#D9382C" />
      <text x="24" y="36" textAnchor="middle" fontSize="11" fontWeight="700" fill="#FFFFFF">PDF</text>
    </Svg>
  );
}

export function CodeIcon({ size = 24, color = "#2F74C0", label = "{}", ...rest }: Props & { color?: string; label?: string }) {
  return (
    <Svg size={size} {...rest}>
      <rect x="5" y="5" width="38" height="38" rx="6" fill={color} />
      <text x="24" y="30" textAnchor="middle" fontSize="15" fontWeight="700" fill="#FFFFFF" fontFamily="monospace">{label}</text>
    </Svg>
  );
}

export function TextIcon({ size = 24, ...rest }: Props) {
  return (
    <Svg size={size} {...rest}>
      <path d="M11 4h19l9 9v31H11V4Z" fill="#FFFFFF" stroke="#AFC0CE" />
      <path d="M30 4v9h9" fill="#DEE9F2" />
      <path d="M16 19h17M16 25h17M16 31h17M16 37h12" stroke="#4A6B87" strokeWidth="2" strokeLinecap="round" />
    </Svg>
  );
}

export function ImageIcon({ size = 24, ...rest }: Props) {
  return PicturesIcon({ size, ...rest });
}

export function AudioIcon({ size = 24, ...rest }: Props) {
  return MusicIcon({ size, ...rest });
}

export function VideoIcon({ size = 24, ...rest }: Props) {
  return MoviesIcon({ size, ...rest });
}

export function ExeIcon({ size = 24, ...rest }: Props) {
  return (
    <Svg size={size} {...rest}>
      <rect x="9" y="6" width="30" height="36" rx="5" fill="#2D7FD1" />
      <circle cx="24" cy="20" r="8" fill="#DFF1FF" />
      <path d="M20 20l4-5 4 5-4 5-4-5Z" fill="#2D7FD1" />
      <path d="M14 32h20" stroke="#DFF1FF" strokeWidth="2" strokeLinecap="round" />
      <path d="M17 37h14" stroke="#DFF1FF" strokeWidth="2" strokeLinecap="round" opacity="0.7" />
    </Svg>
  );
}

export function LinkIcon({ size = 24, ...rest }: Props) {
  return (
    <Svg size={size} {...rest}>
      <path d="M11 4h20l9 9v31H11V4Z" fill="#F4F8FC" stroke="#AFC1D1" />
      <path d="M31 4v9h9" fill="#DCE8F3" />
      <path d="M24 17l7 7-7 7M17 31l-4-4 4-4" stroke="#2E86C1" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M20 27h12" stroke="#2E86C1" strokeWidth="3" strokeLinecap="round" />
    </Svg>
  );
}

export function GenericFileIcon({ size = 24, ...rest }: Props) {
  return (
    <Svg size={size} {...rest}>
      <path d="M11 4h20l9 9v31H11V4Z" fill="#F8FAFC" stroke="#AEBECC" />
      <path d="M31 4v9h9" fill="#DDE8F1" />
      <path d="M16 22h16M16 28h16M16 34h10" stroke="#8CA1B3" strokeWidth="2" strokeLinecap="round" />
    </Svg>
  );
}

export function FileIcon({ entry, size = 24, ...rest }: Props & { entry: FileEntry }) {
  const name = entry.name;
  const lower = name.toLowerCase();
  const ext = entry.extension || fileExtension(name);
  if (entry.isDir) {
    if (lower === "desktop") return <DesktopIcon size={size} {...rest} />;
    if (lower === "downloads") return <DownloadsIcon size={size} {...rest} />;
    if (lower === "documents") return <DocumentsIcon size={size} {...rest} />;
    if (lower === "pictures" || lower === "images") return <PicturesIcon size={size} {...rest} />;
    if (lower === "music") return <MusicIcon size={size} {...rest} />;
    if (lower === "movies" || lower === "videos") return <MoviesIcon size={size} {...rest} />;
    return <FolderIcon size={size} {...rest} />;
  }
  if (lower === ".trash" || lower === "trash") return <TrashIcon size={size} {...rest} />;
  switch (ext) {
    case "zip": case "tar": case "gz": case "tgz": case "7z": case "rar":
      return <ZipIcon size={size} {...rest} />;
    case "pdf": return <PdfIcon size={size} {...rest} />;
    case "png": case "jpg": case "jpeg": case "gif": case "bmp": case "webp": case "heic": case "svg": case "ico":
      return <PicturesIcon size={size} {...rest} />;
    case "mp3": case "wav": case "m4a": case "flac": case "aac": case "aiff":
      return <MusicIcon size={size} {...rest} />;
    case "mp4": case "mov": case "avi": case "mkv": case "m4v":
      return <MoviesIcon size={size} {...rest} />;
    case "py": return <CodeIcon size={size} color="#3776AB" label="Py" {...rest} />;
    case "rs": return <CodeIcon size={size} color="#B7412E" label="Rs" {...rest} />;
    case "js": case "jsx": case "mjs": case "cjs": return <CodeIcon size={size} color="#F0DB4F" label="JS" {...rest} />;
    case "ts": case "tsx": return <CodeIcon size={size} color="#3178C6" label="TS" {...rest} />;
    case "html": case "htm": return <CodeIcon size={size} color="#E34F26" label="H" {...rest} />;
    case "css": case "scss": return <CodeIcon size={size} color="#1572B6" label="#" {...rest} />;
    case "json": return <CodeIcon size={size} color="#4B5563" label="{}" {...rest} />;
    case "app": case "exe": case "dmg": case "pkg": return <ExeIcon size={size} {...rest} />;
    case "webloc": case "url": return <LinkIcon size={size} {...rest} />;
    case "md": case "txt": case "log": default: return <TextIcon size={size} {...rest} />;
  }
}

export function QuickIcon({ kind, size = 20, ...rest }: Props & { kind: string }) {
  switch (kind) {
    case "home": return <HomeIcon size={size} {...rest} />;
    case "desktop": return <DesktopIcon size={size} {...rest} />;
    case "downloads": return <DownloadsIcon size={size} {...rest} />;
    case "documents": return <DocumentsIcon size={size} {...rest} />;
    case "pictures": return <PicturesIcon size={size} {...rest} />;
    case "music": return <MusicIcon size={size} {...rest} />;
    case "movies": return <MoviesIcon size={size} {...rest} />;
    case "pc": return <ThisPcIcon size={size} {...rest} />;
    case "drive": return <DriveIcon size={size} {...rest} />;
    case "trash": return <TrashIcon size={size} {...rest} />;
    default: return <FolderIcon size={size} {...rest} />;
  }
}
