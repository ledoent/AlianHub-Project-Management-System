# Progress: Phone menus

## Checklist

- [x] Menus stay on the screen and above the tab bar: New project, task menu, Filter, Export, AI pages, send button
- [x] Left menu closes on a choice, on leaving, with a ✕ and with a swipe
- [x] One swipe helper (`useSwipeClose.js`) for the left menu, More sheet, settings menu, project tree and Properties sheet
- [x] A tap beside an open menu only closes it (`menuDismissTap.js`)
- [x] Close buttons react over 44 points (`.ah-hit`), settings rows are 44 high
- [x] New task steps aside when the page changes and keeps its text
- [x] "Share…" in a task's menu
- [x] Unit tests, and a browser test that fails on the build before

## Last step

All done on a local branch. Not pushed.

## Blockers

None.

## Log

### 2027-01-02

- The menus that ran under the tab bar or off the screen had four different causes, so each is fixed where it was: a grid column that grew with its content, a menu placed against the window instead of the tab bar, pop-ups pinned to the right edge of a button on the left, and the AI composer's hiding rule losing to `tokens.css`.
- The tap beside a menu is handled in one place. About 35 menus each close themselves, and the page under them got the same tap. The module takes a touch beside an open menu away from the page and hands the menu a plain click on the body. A mouse is left alone, and so is a list of suggestions under a text field.
- A swipe starts only after 4 px in its own direction. It leaves text fields and a sheet that is scrolled down to the browser. A row that can be dragged does not stop it: on a phone a drag starts with a long press.
- "Share…" shows only where the browser can share and the pointer is a finger.
