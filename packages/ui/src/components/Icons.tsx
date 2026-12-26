import type { ReactNode, SVGProps } from 'react';

/**
 * Icons on a 16 x 16 grid, 1.5 px line, butt caps, mitre joins, one colour (`currentColor`),
 * no fill. The error octagon is solid, as a stop sign (richtlijn.md section 4).
 */
type IconProps = Omit<SVGProps<SVGSVGElement>, 'children'>;

function Svg({ children, ...props }: IconProps & { children?: ReactNode }) {
  return (
    <svg
      viewBox="0 0 16 16"
      width="16"
      height="16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="butt"
      strokeLinejoin="miter"
      aria-hidden="true"
      focusable="false"
      className="qe-icon"
      {...props}
    >
      {children}
    </svg>
  );
}

/** An icon that points the way of the text or draws its lines: mirrored from right to left. */
function Mirrored({ className, ...props }: IconProps & { children: ReactNode }) {
  return <Svg {...props} className={`${className ?? 'qe-icon'} qe-icon-forward`} />;
}

export const IconSave = (p: IconProps) => (
  <Svg {...p}>
    <path d="M2.75 2.75h8.5l2 2v8.5h-10.5z" />
    <path d="M5 2.75v3.5h5v-3.5M5 13.25v-4h6v4" />
  </Svg>
);
export const IconDownload = (p: IconProps) => (
  <Svg {...p}>
    <path d="M8 2v8M4.5 6.75 8 10.25l3.5-3.5M2.75 13.25h10.5" />
  </Svg>
);
export const IconUndo = (p: IconProps) => (
  <Mirrored {...p}>
    <path d="M5.5 3 2.75 5.75 5.5 8.5M3 5.75h6.25a3.5 3.5 0 0 1 0 7H6" />
  </Mirrored>
);
export const IconRedo = (p: IconProps) => (
  <Mirrored {...p}>
    <path d="m10.5 3 2.75 2.75L10.5 8.5M13 5.75H6.75a3.5 3.5 0 0 0 0 7H10" />
  </Mirrored>
);
export const IconBold = (p: IconProps) => (
  <Svg {...p}>
    <path d="M4.5 2.75h4a2.25 2.25 0 0 1 0 4.5h-4zM4.5 7.25h4.5a2.375 2.375 0 0 1 0 4.75h-4.5z" />
  </Svg>
);
export const IconItalic = (p: IconProps) => (
  <Svg {...p}>
    <path d="M6.5 3h5M4.5 13h5M9.75 3 6.25 13" />
  </Svg>
);
export const IconUnderline = (p: IconProps) => (
  <Svg {...p}>
    <path d="M4.5 2.5v5a3.5 3.5 0 0 0 7 0v-5M3 14h10" />
  </Svg>
);
export const IconList = (p: IconProps) => (
  <Mirrored {...p}>
    <path d="M6 4h7.5M6 8h7.5M6 12h7.5M2.5 4h1.5M2.5 8h1.5M2.5 12h1.5" />
  </Mirrored>
);
export const IconPicture = (p: IconProps) => (
  <Svg {...p}>
    <path d="M2.75 3.75h10.5v8.5H2.75zM2.75 11l3-3 2.5 2.5 2-2 3 3" />
  </Svg>
);
export const IconTable = (p: IconProps) => (
  <Svg {...p}>
    <path d="M2.75 3.25h10.5v9.5H2.75zM2.75 6.75h10.5M2.75 9.75h10.5M6.25 3.25v9.5" />
  </Svg>
);
export const IconEquation = (p: IconProps) => (
  <Svg {...p}>
    <path d="M2 8.5h2l2 4 3.5-9.5H14" />
  </Svg>
);
export const IconChevronDown = (p: IconProps) => (
  <Svg {...p}>
    <path d="m4 6 4 4 4-4" />
  </Svg>
);
export const IconChevronRight = (p: IconProps) => (
  <Mirrored {...p}>
    <path d="m6 4 4 4-4 4" />
  </Mirrored>
);
export const IconClose = (p: IconProps) => (
  <Svg {...p}>
    <path d="m4 4 8 8M12 4l-8 8" />
  </Svg>
);
export const IconPlus = (p: IconProps) => (
  <Svg {...p}>
    <path d="M8 3v10M3 8h10" />
  </Svg>
);
export const IconCheck = (p: IconProps) => (
  <Svg {...p}>
    <path d="m3 8.5 3.25 3.25L13 4.5" />
  </Svg>
);
export const IconSearch = (p: IconProps) => (
  <Svg {...p}>
    <path d="M10 10l3.5 3.5M6.75 11.25a4.5 4.5 0 1 1 0-9 4.5 4.5 0 0 1 0 9z" />
  </Svg>
);
export const IconFolder = (p: IconProps) => (
  <Svg {...p}>
    <path d="M2.75 4.25h4l1.25 1.5h5.25v6.5H2.75z" />
  </Svg>
);
export const IconDocument = (p: IconProps) => (
  <Svg {...p}>
    <path d="M4 2.75h5l3 3v7.5H4zM9 2.75v3h3" />
  </Svg>
);
/** Start tiles: one picture per kind of new work, so the six tiles can be told apart at a glance. */
export const IconChoice = (p: IconProps) => (
  <Mirrored {...p}>
    <path d="M2.75 3.5h3v3h-3zM2.75 9.5h3v3h-3zM8 5h5.25M8 11h5.25" />
  </Mirrored>
);
export const IconShortAnswer = (p: IconProps) => (
  <Mirrored {...p}>
    <path d="M2.75 4.25h10.5M2.75 8h5M2.75 12.25h10.5" />
  </Mirrored>
);
export const IconTest = (p: IconProps) => (
  <Svg {...p}>
    <path d="M4 2.75h8v10.5H4zM6 6l1 1 2-2M6 10l1 1 2-2M10.5 6h.01M10.5 10h.01" />
  </Svg>
);
export const IconSharedText = (p: IconProps) => (
  <Svg {...p}>
    <path d="M2.75 2.75h6.5v5.5h-6.5zM11 5.25h2.25v8H6.5V11M4.5 5.5h2.75M4.5 7h1.5" />
  </Svg>
);
export const IconPackage = (p: IconProps) => (
  <Svg {...p}>
    <path d="M2.75 5.25 8 2.75l5.25 2.5v6.5L8 13.25l-5.25-2.5zM2.75 5.25 8 7.75l5.25-2.5M8 7.75v5.5" />
  </Svg>
);
/** Severity: solid octagon (error), triangle (warning), circle (note). Always shown with a word. */
export const IconError = (p: IconProps) => (
  <Svg {...p} fill="currentColor" stroke="none">
    <path d="M5.2 1.5h5.6l3.7 3.7v5.6l-3.7 3.7H5.2l-3.7-3.7V5.2z" />
  </Svg>
);
export const IconWarning = (p: IconProps) => (
  <Svg {...p}>
    <path d="M8 2.5 14 13H2zM8 6.5v3M8 11.25v.01" />
  </Svg>
);
export const IconNote = (p: IconProps) => (
  <Svg {...p}>
    <path d="M8 2.25a5.75 5.75 0 1 1 0 11.5 5.75 5.75 0 0 1 0-11.5zM8 7.25v3.5M8 5.25v.01" />
  </Svg>
);
