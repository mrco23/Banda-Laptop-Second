const paths = {
  laptop: <><rect x="4" y="4" width="16" height="11" rx="2" /><path d="M2 19h20M9 19h6" /></>,
  search: <><circle cx="11" cy="11" r="7" /><path d="m20 20-4-4" /></>,
  arrow: <><path d="M5 12h14M13 6l6 6-6 6" /></>,
  sparkles: <><path d="m12 3-1.1 3.2L8 7.5l2.9 1.2L12 12l1.1-3.3L16 7.5l-2.9-1.3L12 3Z" /><path d="m5 14-.7 2L2.5 17l1.8.8L5 20l.7-2.2 1.8-.8-1.8-1L5 14ZM19 12l-.6 1.7-1.4.8 1.4.6L19 17l.6-1.9 1.4-.6-1.4-.8L19 12Z" /></>,
  shield: <><path d="M12 3 4.5 6v5.4c0 4.8 3.1 8 7.5 9.6 4.4-1.6 7.5-4.8 7.5-9.6V6L12 3Z" /><path d="m9 12 2 2 4-4" /></>,
  wallet: <><path d="M4 6.5h15a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-11a2 2 0 0 1 2-2h13" /><path d="M16 11h5v4h-5a2 2 0 0 1 0-4Z" /></>,
  cpu: <><rect x="7" y="7" width="10" height="10" rx="2" /><path d="M9 2v3M15 2v3M9 19v3M15 19v3M2 9h3M2 15h3M19 9h3M19 15h3M10 10h4v4h-4z" /></>,
  memory: <><rect x="3" y="7" width="18" height="10" rx="2" /><path d="M7 10v4M11 10v4M15 10v4M19 10v4M7 17v2M17 17v2" /></>,
  storage: <><ellipse cx="12" cy="6" rx="8" ry="3" /><path d="M4 6v6c0 1.7 3.6 3 8 3s8-1.3 8-3V6M4 12v6c0 1.7 3.6 3 8 3s8-1.3 8-3v-6" /></>,
  screen: <><rect x="3" y="4" width="18" height="13" rx="2" /><path d="M8 21h8M12 17v4" /></>,
  bot: <><rect x="4" y="7" width="16" height="13" rx="4" /><path d="M12 3v4M9 12h.01M15 12h.01M9 16h6" /></>,
  send: <><path d="m3 3 18 9-18 9 3-9-3-9Z" /><path d="M6 12h15" /></>,
  whatsapp: <><path d="M20.5 11.7a8.4 8.4 0 0 1-12.4 7.4L3 20.5l1.4-4.9a8.5 8.5 0 1 1 16.1-3.9Z" /><path d="M8.2 7.7c.2-.4.4-.4.7-.4h.4c.2 0 .4.1.5.4l.8 1.8c.1.3 0 .5-.2.7l-.7.8c-.2.2-.1.4 0 .6.7 1.3 1.7 2.3 3 3 .2.1.4.2.6 0l.9-1c.2-.2.4-.3.7-.2l1.8.9c.3.1.4.3.4.6 0 .4-.2 1.4-1 2-.7.6-1.5.8-2.5.5-1.1-.3-2.5-.8-4.2-2.2-2-1.7-3.1-3.9-3.4-5-.3-1 .2-2 .6-2.5Z" /></>,
  x: <><path d="m6 6 12 12M18 6 6 18" /></>,
  sliders: <><path d="M4 6h16M8 12h12M4 18h16" /><circle cx="6" cy="12" r="2" /><circle cx="14" cy="6" r="2" /><circle cx="16" cy="18" r="2" /></>,
  chevron: <path d="m8 10 4 4 4-4" />,
  chevronLeft: <path d="m14 6-6 6 6 6" />,
  chevronRight: <path d="m10 6 6 6-6 6" />,
  chevronsLeft: <><path d="m12 6-6 6 6 6" /><path d="m18 6-6 6 6 6" /></>,
  chevronsRight: <><path d="m6 6 6 6-6 6" /><path d="m12 6 6 6-6 6" /></>,
  package: <><path d="m12 3 9 4.5-9 4.5-9-4.5L12 3Z" /><path d="M3 7.5V17l9 4.5 9-4.5V7.5M12 12v9.5" /></>,
  check: <path d="m5 12 4 4L19 6" />,
  tag: <><path d="M20 13 13 20l-9-9V4h7l9 9Z" /><circle cx="8.5" cy="8.5" r="1.5" /></>,
  plus: <><path d="M12 5v14M5 12h14" /></>,
  edit: <><path d="m14 5 5 5M4 20h4l11-11a2 2 0 0 0-4-4L4 16v4Z" /></>,
  trash: <><path d="M4 7h16M9 7V4h6v3M7 7l1 13h8l1-13M10 11v5M14 11v5" /></>,
  upload: <><path d="M12 16V4M7 9l5-5 5 5" /><path d="M4 15v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3" /></>,
  undo: <><path d="M8 5 4 9l4 4" /><path d="M4 9h10a5.5 5.5 0 0 1 0 11h-4" /></>,
  refresh: <><path d="M20 7v5h-5M4 17v-5h5" /><path d="M6.1 8A7 7 0 0 1 18.5 9M17.9 16A7 7 0 0 1 5.5 15" /></>,
  dashboard: <><rect x="3" y="3" width="7" height="9" rx="1.5" /><rect x="14" y="3" width="7" height="5" rx="1.5" /><rect x="14" y="12" width="7" height="9" rx="1.5" /><rect x="3" y="16" width="7" height="5" rx="1.5" /></>,
  panelClose: <><rect x="3" y="4" width="18" height="16" rx="2" /><path d="M9 4v16M16 10l-2 2 2 2" /></>,
  panelOpen: <><rect x="3" y="4" width="18" height="16" rx="2" /><path d="M9 4v16M14 10l2 2-2 2" /></>,
  power: <><path d="M12 3v8" /><path d="M7.5 6.5a7 7 0 1 0 9 0" /></>,
  menu: <><path d="M4 7h16M4 12h16M4 17h16" /></>,
  expand: <><path d="M15 3h6v6M9 3H3v6M15 21h6v-6M9 21H3v-6" /><path d="m21 3-6 6M3 3l6 6M21 21l-6-6M3 21l6-6" /></>,
  shrink: <><path d="M3 9h6V3M21 9h-6V3M3 15h6v6M21 15h-6v6" /><path d="m3 3 6 6M21 3l-6 6M3 21l6-6M21 21l-6-6" /></>,
  eye: <><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z" /><circle cx="12" cy="12" r="3" /></>,
  eyeOff: <><path d="M3 3l18 18M10.6 5.1A10 10 0 0 1 12 5c6.4 0 10 7 10 7a17 17 0 0 1-3.2 4.1M6.6 6.6C3.9 8.4 2 12 2 12s3.6 7 10 7a9.7 9.7 0 0 0 5.4-1.6M9.9 9.9a3 3 0 0 0 4.2 4.2" /></>,
  settings: <><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1Z" /></>,
  mail: <><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m3 7 9 6 9-6" /></>,
  lock: <><rect x="5" y="10" width="14" height="11" rx="2" /><path d="M8 10V7a4 4 0 0 1 8 0v3M12 14v3" /></>,
}

export default function Icon({ name, size = 20, strokeWidth = 1.8, className }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      {paths[name]}
    </svg>
  )
}
