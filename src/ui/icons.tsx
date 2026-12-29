import type { ReactNode, SVGProps } from "react";

type IconProps = Omit<SVGProps<SVGSVGElement>, "children"> & { size?: number };

function icon(children: ReactNode, defaults: SVGProps<SVGSVGElement> = {}) {
  // biome-ignore lint/correctness/noComponentHookFactories: only called while this file loads, so each icon is made once
  return function Icon({ size, ...props }: IconProps) {
    return (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={2.2}
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        {...(size ? { width: size, height: size } : {})}
        {...defaults}
        {...props}
      >
        {children}
      </svg>
    );
  };
}

const crossPath = <path d="M6 6l12 12M18 6L6 18" />;
export const CloseIcon = icon(crossPath);
/** Heavier, for the small cross on a chip. */
export const RemoveIcon = icon(<path d="M5 5l14 14M19 5L5 19" />, { strokeWidth: 3.2 });
export const SearchIcon = icon(
  <>
    <circle cx="11" cy="11" r="7.5" />
    <path d="M17 17l4 4" />
  </>,
  { strokeWidth: 2 },
);
export const FiltersIcon = icon(
  <>
    <path d="M4 7h9M19 7h1M4 17h1M11 17h9" />
    <circle cx="16" cy="7" r="2.5" />
    <circle cx="8" cy="17" r="2.5" />
  </>,
);
export const GearIcon = icon(
  <>
    <path d="M10.1 5.2L10.4 2.5L13.6 2.5L13.9 5.2L15.5 5.8L17.5 4.2L19.8 6.5L18.2 8.5L18.8 10.1L21.5 10.4L21.5 13.6L18.8 13.9L18.2 15.5L19.8 17.5L17.5 19.8L15.5 18.2L13.9 18.8L13.6 21.5L10.4 21.5L10.1 18.8L8.5 18.2L6.5 19.8L4.2 17.5L5.8 15.5L5.2 13.9L2.5 13.6L2.5 10.4L5.2 10.1L5.8 8.5L4.2 6.5L6.5 4.2L8.5 5.8z" />
    <circle cx="12" cy="12" r="2.8" />
  </>,
  { strokeWidth: 2 },
);
export const SortIcon = icon(<path d="M8 5v14M4.5 15.5L8 19l3.5-3.5M16 19V5M12.5 8.5L16 5l3.5 3.5" />);
export const ChevronIcon = icon(<path d="M6 9l6 6 6-6" />, { strokeWidth: 2.6 });
export const PreviousIcon = icon(<path d="M15 5l-7 7 7 7" />, { strokeWidth: 2.4 });
export const NextIcon = icon(<path d="M9 5l7 7-7 7" />, { strokeWidth: 2.4 });
export const PinIcon = icon(
  <>
    <path d="M12 21s7-6.3 7-11.5A7 7 0 0 0 5 9.5C5 14.7 12 21 12 21z" />
    <circle cx="12" cy="9.5" r="2.5" />
  </>,
  { strokeWidth: 2, width: 20, height: 20 },
);
export const CubeIcon = icon(<path d="M12 3l8 4.5v9L12 21l-8-4.5v-9zM4 7.5l8 4.5 8-4.5M12 12v9" />, { strokeWidth: 2 });
export const PersonIcon = icon(<path d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4.5 20.5c.7-4 3.5-6 7.5-6s6.8 2 7.5 6" />, { strokeWidth: 2 });
/** A speech bubble that turns into a ring while the model is working. */
export const ReplyIcon = icon(
  <>
    <path className="talk" d="M5 5h14a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-6l-4.5 3.5V17H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z" />
    <path className="ring" d="M12 3a9 9 0 1 1-9 9" />
  </>,
  { strokeWidth: 2 },
);

// The map's own buttons take their colours and line widths from the style sheet.
const plain = (children: ReactNode) => () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    {children}
  </svg>
);
export const MapCrossIcon = plain(crossPath);
export const ExpandIcon = plain(<path d="M14 4h6v6M20 4l-7 7M10 20H4v-6M4 20l7-7" />);
export const PlusIcon = plain(<path d="M12 5v14M5 12h14" />);
export const MinusIcon = plain(<path d="M5 12h14" />);
export const PencilIcon = plain(<path d="M4 20l1-4L16.5 4.5l3 3L8 19zM14 7l3 3" />);
export const FitIcon = plain(
  <>
    <path d="M3.5 8.5V3.5h5M20.5 8.5V3.5h-5M3.5 15.5v5h5M20.5 15.5v5h-5" />
    <g fill="currentColor" stroke="none">
      <circle cx="9" cy="10" r="1.7" />
      <circle cx="15.2" cy="9.2" r="1.7" />
      <circle cx="12.5" cy="15" r="1.7" />
    </g>
  </>,
);
