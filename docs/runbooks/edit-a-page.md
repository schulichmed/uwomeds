# Edit a page

Who can edit: page editors and the IT Director. The IT Director gives someone the **Page editor** role on `/admin/people/` (usually the President and the Communications Director). No GitHub account is needed.

## Manual

**Edit a council page.** Sign in, open the page (for example `/wellness/`) and choose **Edit this page**, or go to **Admin, Edit the site**. Change the title or the text. The text uses simple formatting: `## Heading`, `**bold**`, `*italic*`, `- list item`, `[link text](https://...)`. The preview on the right shows how it will look. Choose **Save**. It shows on the site at once.

**Council members and documents.** Open `/council/` or `/documents/` and choose **Edit this list** (or **Edit the site, Lists**). Choose an entry to change it, or use **Add** at the bottom. **Place on the list** sets the order. To upload a document, choose a file (PDF, Word, Excel, PowerPoint, PNG or JPG, up to 20 MB) instead of a link. Uploaded files are public.

**Delete a list entry.** Open it, type `delete` in the box at the bottom and choose **Delete**. This can't be undone.

**Restore an earlier version.** Every save keeps the earlier version. On any edit page, **History** lists the current version and up to 50 earlier ones with who saved them. Open **Preview** to see one, then **Restore**. The restore is itself saved as a new version, so it can be undone the same way.

**Add or remove a menu page.** Only the IT Director: **Edit the site, Add or delete a menu page**. The site menu itself is in `src/components/sections.ts`; a new page also needs a menu link there (a pull request).

## With Claude

Claude can draft text for a page, but the page editor pastes it in and saves it on the site. Claude never signs in to the site for anyone.
