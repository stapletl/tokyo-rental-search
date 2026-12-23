import { useEffect, useState } from "react";
import { useWords } from "~/features/search/SearchContext.tsx";
import { PinIcon } from "~/ui/icons.tsx";
import { isTouch } from "~/ui/motion.ts";

/** Where the map is only a preview, this button follows the list once the preview has scrolled away. */
export function MapButton({ onOpen }: { onOpen(): void }) {
  const { map: words } = useWords();
  const [shown, setShown] = useState(false);
  const [away, setAway] = useState(false);
  useEffect(() => {
    const map = document.getElementById("map");
    const footer = document.getElementById("how");
    if (!isTouch() || !map || !footer) return;
    let last = scrollY;
    const onScroll = () => {
      if (Math.abs(scrollY - last) < 8) return;
      setAway(scrollY > last);
      last = scrollY;
    };
    const pastMap = new IntersectionObserver(([e]) => setShown(!e.isIntersecting && e.boundingClientRect.top <= 0));
    const atFooter = new IntersectionObserver(([e]) => e.isIntersecting && setShown(false));
    addEventListener("scroll", onScroll, { passive: true });
    pastMap.observe(map);
    atFooter.observe(footer);
    return () => {
      removeEventListener("scroll", onScroll);
      pastMap.disconnect();
      atFooter.disconnect();
    };
  }, []);
  return (
    <button type="button" id="float" className={away ? "away" : undefined} hidden={!shown} onClick={onOpen}>
      <PinIcon />
      {words.button}
    </button>
  );
}
