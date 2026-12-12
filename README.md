# Portfolio & NAAD Studio

Run `npm ci` and `npm run dev` (Node 22). Open port 4173. The dev command builds once; rerun `npm run build` after source edits. Vercel uses `vercel.json` to serve only `dist/`. Keep the output directory set to `dist`, not the repository root. Never add secret keys to the client.

## One-time activation

1. In the Supabase project configured in `shared.js`, open **Authentication → Users**. Create the owner account with the email in `setup.sql`, a random strong password and **Auto Confirm User** enabled. If the verified account already exists, use it. Disable public sign-ups for this single-user project. Keep the email provider enabled.
2. In **Authentication → URL Configuration**, use `https://muzie-dev.vercel.app` for the Site URL and add `https://muzie-dev.vercel.app/admin` to Redirect URLs. For local testing also allow `http://localhost:4173/admin`. Use only trusted origins. Leave the magic link email template pointing to the Supabase confirmation URL. Configure SMTP if the built-in provider cannot deliver to the owner.
3. In **SQL Editor**, run all of `setup.sql` **once**. It binds authorization to the confirmed user ID, creates draft, publication and history tables, and adds a public `studio` bucket with owner-only management. Use a dedicated project without broader storage policies. If Data API exposure is restricted, enable the `public` schema. No server secret is needed.
4. Deploy the branch on Vercel. Open `/admin` and request a magic link. Open the email link in a normal browser, not an embedded preview. Check a private test draft in Preview before publishing, then check `/blogs` signed out. The portfolio falls back to the bundled version when the database is unavailable.

## Editing

- **New blog post**: title generates a URL such as `/blogs/learning-python`. Set an excerpt and optional cover. Use the toolbar for prose, links, images, tables and code blocks. Enter a unique lowercase URL with hyphens if the title does not generate one. Changing a published URL breaks old links. The latest three posts appear on `/`.
- **Homepage → Edit**: double-click text or drag blocks. Use **Animated content** for generated sections (projects, skills, journey, ticker, toolkit and section rail); duplicate and edit an item to add one. The canvas shows static fallbacks for generated sections. Use Preview for the running page. Keep the original interactive elements and IDs intact for the animations and contact form. Unpublish the homepage to restore the original template.
- **New page**: publish at `/pages/your-slug` and add a link to the homepage with the builder. Pages are not added to navigation automatically.
- **Save draft** and autosave affect only the draft. **Publish** makes a snapshot live. History restores a previous publication into the draft. Unpublish before deleting. Edit in one tab at a time. Uploads (including draft images) have public URLs immediately. Never upload sensitive files. Deleting a file breaks references to it, including in history.

`npm test` checks SQL permissions and revision creation in local PostgreSQL (PGlite) with mock Auth and Storage schemas. It does not connect to Supabase or test email delivery.
