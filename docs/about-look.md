# The look of the About page

The rules behind `/about`, and why. Four AI design critics (colour, type, motion, the whole) settled them in December 2026, after a first sketch looked generic, and then attacked the built page. Read this before you change how the page looks.

## The idea
**The request is the diagram.** One row for each wish: your words, the AI's filter, the check. A forgotten cat is an empty place in a row, and wrong homes on the map. A line with five stops runs above the rows and into the site's own map.

What made the sketch look generic, and must not come back: boxes in boxes, three equal cards in a row, icons for decoration, coloured glows and pulses, a caption for everything, and colours that mean nothing.

## True before pretty
- The numbers and dots are what the engine finds. The filters and the AI's slip are set by hand, and the note under the diagram says so.
- A tick stands only where the real check covers the whole wish. The sentence at the end says what a missing tick means.
- Figures are measured or in `docs/models.md`. Nothing about time or money saved.

## Top
The start page's own: the city, by day in the light theme and by night in the dark one, centred title and lead, and the first card overlapping it by 76 px (64 on a phone), as the search box does there. `/staff` has the same. The tower stands beside the words, not behind them.

## Colour
- **Orange means two things:** the button that plays, as the search button on `/`, and what was forgotten ("my cat", the dashed empty place, "a cat?", "241 don't allow cats"). Links in text have the site's link colour.
- **Chosen is ink:** the request, the stop where the search is now, the current page in the header.
- **Homes are ink dots**, as on `/`. Orange pins mean "best fits" there, so wrong homes are not orange but small and grey. Size tells them apart, also without colour.
- Everything else is `--ink`, `--soft`, `--line`, `--card` and `--bg`, and the grey of the tags on the cards. Rail lines are faint enough that the homes stand out.
- High contrast mode has its own rules at the end of `trace.css`.

## Type and space
- 50/55 title, 25/32 section titles and the count, 17/24 the typed words and the names of the choices, 15/24 the rest, 14/20 places, tags and notes. On a phone 32/36, 21/28 and 15/20. Nothing shows a state by weight or size.
- Gaps are 4, 8, 12, 16, 24, 40 and 64. Corners are 16 for cards, 12 for the button and the count, 99 for pills and tags, 7 for labels on the map.
- Lines between things, not boxes around them. The one box in the card is the count, which floats on the map like the map's own labels.
- The columns of the three choices stand below those of the table. "Who built this" has the same three.
- Below 1,120 px the map goes under the table. Below 760 px each filter goes under its words. The map then has a view of its own (`LOOKS` in `Trace.tsx`), so that the count and the button cover few homes.
- Every row and the count have their final size from the start, so nothing moves its neighbours.

## The two strips of pictures
- "Where the homes come from" and "From rectangles to a 3D home" are one card each, with lines between the pictures. Each picture has a name and a few words, and shows what the words can't.
- The second has the whole home in its first row, from rectangles to bare walls, and its living room in the second, from furniture to the photo. The plan and the bare house both have the balcony at the bottom, so that the rooms can be found again. The furniture and the finished room are taken from the same spot, so that only the surfaces change.
- "Find the best angle" has a dot for each point that the search tried, larger where the view is better, and the camera with what it sees. The photo beside it is what that camera takes.
- It never shows the whole finished plan or the whole furnished home, as the first strip has both.
- Everything is on the same light paper. In the drawings, dashes mean "not here": the size it will have, the place where something stood.

## Motion
- It starts by itself, once, when half of the table can be seen. About 10 seconds for the cat, 6 for the others.
- On a phone the homes wait until the map can be seen. The table is done by then and stays so.
- The line fills up to the next stop in 240 ms, and only then does anything change there. When the AI is asked again, an arrow runs back in 400 ms and stays until it answers.
- What appears fades in within 160 ms, one row after the other. No bouncing, no pulse, no typing, no rolling numbers.
- While it plays, a sentence stands only where the picture can't say it.
- The page as built is the finished picture. That is also what you get without scripts, with reduced motion, or if the scripts come after 2.5 seconds. The stops still open each moment.
