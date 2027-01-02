---
id: 147
title: Phone menus — every menu can be reached and closed on a phone
status: active
priority: high
depends_on: []
created: 2027-01-02
---

# 147 — Phone menus

## Goal

Opening every menu on a phone-sized screen (156 on 34 screens) found three that block the person, several that do not close the way a phone user expects, and close buttons too small for a finger. Every menu should be reachable and closable with one thumb.

## Scope

- New project fits the screen, so "Create project" can be reached.
- A task's "…" menu ends above the tab bar, so Delete deletes instead of opening New task.
- Filter (Projects) and Export (Approvals) open on the screen.
- The left menu closes when a place is chosen, when the page is left, with a ✕ and with a swipe to the left.
- The More sheet, the settings menu, the project tree and a task's Properties sheet close with a swipe, by one shared helper.
- Settings sits next to the name in the More sheet, where it is seen without scrolling.
- The AI pages' menu sits above the bar below it, and the send button stays on the screen.
- On a touch screen, a tap beside an open menu only closes that menu.
- Close buttons react over 44 points and look as before. Settings menu rows are 44 high on a phone.
- New task closes when the page behind it changes, and keeps what was typed.
- "Share…" next to "Copy link" in a task's menu, on touch devices that can share.

## Out of scope

- Pull down to refresh: changes arrive by themselves, and it gets in the way of dragging tasks.
- Larger text everywhere: it changes every screen, so it is a job of its own.
- Any change for a mouse. Desktop looks and works as before.

## Acceptance criteria

- [x] On a 393 px wide screen every item of every menu can be tapped, and nothing is off the screen or under the tab bar.
- [x] A tap beside an open menu closes it and opens nothing.
- [x] The left menu and the More sheet close with a swipe; scrolling inside them still works.
- [x] Desktop at 1280 px is unchanged.
- [x] Unit, conventions, i18n, style and browser tests pass; the new browser test fails on the build before this change.
