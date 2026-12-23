import { type CSSProperties, type ReactNode, useLayoutEffect, useRef } from "react";
import { wordsIn } from "~/i18n/index.ts";
import { useLocale } from "~/i18n/useLocale.ts";
import { useCloseOnBack } from "./backButton.ts";
import { CloseIcon } from "./icons.tsx";

interface Props {
  id: string;
  title: string;
  open: boolean;
  onClose(): void;
  style?: CSSProperties;
  children: ReactNode;
}

/** A window over the page. Its contents exist only while it is open. */
export function Dialog({ id, title, open, onClose, style, children }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const { page } = wordsIn(useLocale());
  useCloseOnBack(open, onClose);
  useLayoutEffect(() => {
    const dialog = ref.current;
    if (open && !dialog?.open) dialog?.showModal();
    if (!open && dialog?.open) dialog.close();
  }, [open]);
  return (
    // biome-ignore lint/a11y/useKeyWithClickEvents: a press beside the window closes it; the keyboard has Escape
    <dialog id={id} ref={ref} aria-labelledby={`${id}-title`} style={style} onClose={onClose} onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="dhead">
        <h2 id={`${id}-title`}>{title}</h2>
        <button type="button" className="close" id={`${id}-close`} data-close="" aria-label={page.close} onClick={onClose}>
          <CloseIcon size={20} />
        </button>
      </div>
      {open && children}
    </dialog>
  );
}
