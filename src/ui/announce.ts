// Says things aloud through a screen reader, wherever the person is at the moment.
let region: HTMLParagraphElement | undefined;
let said: string | null = null;
let timer: ReturnType<typeof setTimeout> | undefined;

function liveRegion() {
  if (!region) {
    region = document.createElement("p");
    region.id = "live";
    region.className = "sr";
    region.setAttribute("role", "status");
  }
  return region;
}

/** The first message is what the page says anyway when it opens, so it is only remembered. */
export function announce(text: string) {
  if (said === null || text === said) {
    said = text;
    return;
  }
  said = text;
  clearTimeout(timer);
  timer = setTimeout(() => {
    // A region outside an open dialog or the full-screen map would not be heard.
    const place = [...document.querySelectorAll("dialog[open]")].at(-1) ?? document.querySelector("#map.full") ?? document.body;
    const live = liveRegion();
    if (live.parentNode !== place) place.appendChild(live);
    live.textContent = "";
    setTimeout(() => {
      live.textContent = text;
    }, 60);
  }, 500);
}
