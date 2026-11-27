# Payyup

Payyup is a local-first personal finance progressive web app for planning how incoming pay covers bills, debts, savings targets, and wish list items. Everything is stored locally in the browser using `localStorage`, with no backend or account required, and the interface supports both light and dark modes.

## Overview

The app is organized around three views. The dashboard shows your configured income, optional savings target (which can be toggled on or off), planned outgoings, and the remaining balance left after allocations. You can include or exclude individual bills, one-off expenses, and debts from the current plan, or mark debts as deferred so they stay tracked without affecting your active monthly math until you bring them back.

The wish list tracks items you want to buy, supporting both fixed prices and estimated price ranges, including foreign-currency items with manual local-currency estimate ranges. Like bills, wish list items can be toggled in or out of the active allocation plan so you can see how they affect what remains. Settings let you configure the period label, currency, currency symbol, income, and savings target mode (percentage of income or fixed amount), or reset back to the seeded example data.

## Tech Stack

Payyup is built with React, TypeScript, Vite, Tailwind CSS, and TanStack Router, and uses `vite-plugin-pwa` for offline caching and installability.

## Running Locally

Install dependencies and start the development server with Bun:

```bash
bun install
bun run dev
```

To create a production build and preview the PWA locally:

```bash
bun run build
bun run preview
```
