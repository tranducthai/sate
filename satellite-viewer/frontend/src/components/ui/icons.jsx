const SVG_PROPS = (size) => ({
  width: size, height: size, viewBox: "0 0 24 24", fill: "none",
  stroke: "currentColor", strokeWidth: "2", strokeLinecap: "round", strokeLinejoin: "round",
});

export function IconSearch({ size = 20 }) {
  return (
    <svg {...SVG_PROPS(size)}>
      <circle cx="11" cy="11" r="7" />
      <line x1="16.5" y1="16.5" x2="22" y2="22" />
    </svg>
  );
}

export function IconLayers({ size = 20 }) {
  return (
    <svg {...SVG_PROPS(size)}>
      <polygon points="12 2 2 7 12 12 22 7 12 2" />
      <polyline points="2 17 12 22 22 17" />
      <polyline points="2 12 12 17 22 12" />
    </svg>
  );
}

export function IconPencil({ size = 20 }) {
  return (
    <svg {...SVG_PROPS(size)}>
      <path d="M12 20h9" />
      <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z" />
    </svg>
  );
}

export function IconPin({ size = 20 }) {
  return (
    <svg {...SVG_PROPS(size)}>
      <path d="M21 10c0 7-9 13-9 13S3 17 3 10a9 9 0 0 1 18 0z" />
      <circle cx="12" cy="10" r="3" />
    </svg>
  );
}

export function IconHome({ size = 20 }) {
  return (
    <svg {...SVG_PROPS(size)}>
      <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
      <polyline points="9 22 9 12 15 12 15 22" />
    </svg>
  );
}

export function IconCamera({ size = 20 }) {
  return (
    <svg {...SVG_PROPS(size)}>
      <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
      <circle cx="12" cy="13" r="4" />
    </svg>
  );
}

export function IconSpinner({ size = 20 }) {
  return (
    <svg {...SVG_PROPS(size)} style={{ animation: "spin 1s linear infinite" }}>
      <path d="M21 12a9 9 0 1 1-6.219-8.56" />
      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </svg>
  );
}

export function IconRuler({ size = 20 }) {
  return (
    <svg {...SVG_PROPS(size)}>
      <path d="M2.5 20.5L20.5 2.5" />
      <path d="M7 16l-2 2" />
      <path d="M11 12l-2 2" />
      <path d="M15 8l-2 2" />
      <path d="M19 4l-2 2" />
    </svg>
  );
}

export function IconClipboard({ size = 20 }) {
  return (
    <svg {...SVG_PROPS(size)}>
      <rect x="5" y="2" width="14" height="20" rx="2" />
      <path d="M9 2v4h6V2" />
      <line x1="9" y1="11" x2="15" y2="11" />
      <line x1="9" y1="15" x2="13" y2="15" />
    </svg>
  );
}

export function IconCompare({ size = 20 }) {
  return (
    <svg {...SVG_PROPS(size)}>
      <path d="M5 8h14M5 8l3-3M5 8l3 3" />
      <path d="M19 16H5M19 16l-3-3M19 16l-3 3" />
    </svg>
  );
}

export function IconBarChart({ size = 20 }) {
  return (
    <svg {...SVG_PROPS(size)}>
      <line x1="18" y1="20" x2="18" y2="10" />
      <line x1="12" y1="20" x2="12" y2="4" />
      <line x1="6" y1="20" x2="6" y2="14" />
      <line x1="2" y1="20" x2="22" y2="20" />
    </svg>
  );
}

export function IconScan({ size = 20 }) {
  return (
    <svg {...SVG_PROPS(size)}>
      <path d="M3 7V5a2 2 0 0 1 2-2h2" />
      <path d="M17 3h2a2 2 0 0 1 2 2v2" />
      <path d="M21 17v2a2 2 0 0 1-2 2h-2" />
      <path d="M7 21H5a2 2 0 0 1-2-2v-2" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}

export function IconFolder({ size = 20 }) {
  return (
    <svg {...SVG_PROPS(size)}>
      <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" />
    </svg>
  );
}

export function IconSave({ size = 20 }) {
  return (
    <svg {...SVG_PROPS(size)}>
      <path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z" />
      <polyline points="17 21 17 13 7 13 7 21" />
      <polyline points="7 3 7 8 15 8" />
    </svg>
  );
}

export function IconDownload({ size = 20 }) {
  return (
    <svg {...SVG_PROPS(size)}>
      <path d="M12 15V3" />
      <path d="M8 11l4 4 4-4" />
      <path d="M3 18v1a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-1" />
    </svg>
  );
}

export function IconTrash({ size = 20 }) {
  return (
    <svg {...SVG_PROPS(size)}>
      <polyline points="3 6 5 6 21 6" />
      <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
      <path d="M9 6V4h6v2" />
    </svg>
  );
}

export function IconEye({ size = 20 }) {
  return (
    <svg {...SVG_PROPS(size)}>
      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}

export function IconEyeOff({ size = 20 }) {
  return (
    <svg {...SVG_PROPS(size)}>
      <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
      <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
      <line x1="1" y1="1" x2="23" y2="23" />
    </svg>
  );
}

export function IconCloud({ size = 20 }) {
  return (
    <svg {...SVG_PROPS(size)}>
      <path d="M18 10h-1.26A8 8 0 1 0 9 20h9a5 5 0 0 0 0-10z" />
    </svg>
  );
}

export function IconSatellite({ size = 20 }) {
  return (
    <svg {...SVG_PROPS(size)}>
      <path d="M4.9 19.1C1 15.2 1 8.8 4.9 4.9" />
      <path d="M7.8 16.2c-2.3-2.3-2.3-6.1 0-8.5" />
      <circle cx="12" cy="12" r="2" />
      <path d="M16.2 7.8c2.3 2.3 2.3 6.1 0 8.5" />
      <path d="M19.1 4.9C23 8.8 23 15.1 19.1 19" />
    </svg>
  );
}

export function IconMapIcon({ size = 20 }) {
  return (
    <svg {...SVG_PROPS(size)}>
      <polygon points="1 6 1 22 8 18 16 22 23 18 23 2 16 6 8 2 1 6" />
      <line x1="8" y1="2" x2="8" y2="18" />
      <line x1="16" y1="6" x2="16" y2="22" />
    </svg>
  );
}

export function IconWarning({ size = 20 }) {
  return (
    <svg {...SVG_PROPS(size)}>
      <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
      <line x1="12" y1="9" x2="12" y2="13" />
      <line x1="12" y1="17" x2="12.01" y2="17" />
    </svg>
  );
}

export function IconSquare({ size = 20 }) {
  return (
    <svg {...SVG_PROPS(size)}>
      <rect x="3" y="3" width="18" height="18" rx="2" />
    </svg>
  );
}

export function IconCircle({ size = 20 }) {
  return (
    <svg {...SVG_PROPS(size)}>
      <circle cx="12" cy="12" r="10" />
    </svg>
  );
}

export function IconArrowUpRight({ size = 20 }) {
  return (
    <svg {...SVG_PROPS(size)}>
      <line x1="7" y1="17" x2="17" y2="7" />
      <polyline points="7 7 17 7 17 17" />
    </svg>
  );
}

export function IconCheck({ size = 20 }) {
  return (
    <svg {...SVG_PROPS(size)}>
      <polyline points="20 6 9 17 4 12" />
    </svg>
  );
}

export function IconX({ size = 20 }) {
  return (
    <svg {...SVG_PROPS(size)}>
      <line x1="18" y1="6" x2="6" y2="18" />
      <line x1="6" y1="6" x2="18" y2="18" />
    </svg>
  );
}
