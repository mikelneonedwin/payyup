# Payyup

Payyup is a local-first personal finance progressive web app for planning how incoming pay covers bills, debts, savings targets, and wish list items. Everything is stored locally in the browser using `localStorage`, with no backend or account required, and the interface supports both light and dark modes.

## Overview

The app is organized around three views. The dashboard's Checkout shows income, paid items and savings already taken out, funds currently in hand, pending totals, and what will remain when planned items are paid. Paid bills and acquired wish list items appear together in a dedicated Paid category, which can be folded and unfolded like the other allocation groups. Wishlist items without a local-currency estimate remain visible in their own currency and are excluded from local-currency totals. You can include or exclude individual bills, one-off expenses, and debts from the current plan, or mark debts as deferred so they stay tracked without affecting their active monthly math until you bring them back.

The wish list tracks items you want to buy, supporting both fixed prices and estimated price ranges, including foreign-currency items with manual local-currency estimate ranges. New standalone wishes start excluded from the allocation plan, while wishes added to an existing group inherit that group's inclusion setting. Like bills, wish list items can be toggled in or out of the active allocation plan so you can see how they affect what remains. Settings let you configure the period label, currency, currency symbol, income, and savings target mode (percentage of income or fixed amount), or reset back to the seeded example data.

## Tech Stack

Payyup is built with React, TypeScript, Vite, Tailwind CSS, and TanStack Router, and uses `vite-plugin-pwa` for offline caching and installability.

## Running Locally

Install dependencies and start the development server with Bun:

```bash
bun install
bun run dev
```

`bun install` also installs Lefthook Git hooks. Commits run the type check and lint, and pushes run the production build so build errors are caught before they reach Vercel.

To create a production build and preview the PWA locally:

```bash
bun run build
bun run preview
```
