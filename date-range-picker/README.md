# Date range picker

Pick the nights for a cabin stay. Booked nights can’t be crossed, and the price adds up as you go.

- Days are counted in whole numbers in UTC, so daylight saving can't shift a booking.
- You can leave on a booked day, because someone else only arrives that afternoon.
- `Intl` writes every date and price.

The cabin, its bookings and prices are made up.

## Input

| Input | What it does |
| --- | --- |
| Mouse | Click the first day, then the last. Or drag across the days. |
| Touch | Tap two days, or drag sideways |
| Keyboard | Arrow keys move by day and week, Page Up and Page Down by month, Enter picks, Escape clears |
| Screen reader | A date grid. Each day reads its date, price and whether it is booked. |
