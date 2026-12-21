---
name: update-page
description: Draft new text for a council page (wellness, privacy, terms, and others) for a page editor to paste in on the site. Use when someone asks to change what a council page says.
---

# Update a council page

Council page text lives in the database, not in git, and page editors change it on the site.

1. Ask which page and what should change. Read the current text on the live page.
2. Draft the new text in the site's simple Markdown: `## Heading`, `**bold**`, `*italic*`, `- list item`, `[link text](https://...)`. No raw HTML.
3. Keep the council's plain style: short sentences, no em dashes, no personal emails or phone numbers.
4. Give the draft to the page editor. They open the page, choose **Edit this page**, paste, preview and save. You never sign in to the site.
5. For the built-in first-load text in `src/data/`, open a pull request on `build` instead; a person merges it.
