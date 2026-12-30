# Page tools

A ferry page that agents can use too. Call its tools and watch the page change.

- Tools are registered with `document.modelContext.registerTool()` where the browser has WebMCP. In Chrome 157 that needs the flag `#enable-webmcp-testing`.
- The panel calls the same functions, so the page works in every browser.
- Booking is left to the person. The tools can only search and hold a seat.
- The timetable is made up.

## Input

| Input | What it does |
| --- | --- |
| Mouse | Click a tool, change its input and call it |
| Touch | The same, with a finger |
| Keyboard | Tab to each tool, Ctrl Enter calls it |
| Screen reader | Every answer is announced |
