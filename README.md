# Inspector

## MangaUp read-only inspector

A GitHub Actions workflow can fetch a public MangaUp reader page and inspect its referenced `app-*.js` bundle for reader/API-related code fragments.

### Run from iPhone
1. Open the **Actions** tab.
2. Select **Inspect MangaUp reader bundle**.
3. Tap **Run workflow**.
4. Enter a public reader URL such as `https://mangaup.ir/manhwa/144/reader/3525`.
5. Start the run. When it finishes, download the **mangaup-inspection** artifact from the run summary.

The inspector does not sign in, bypass access controls, fetch chapter images, or modify PG Manhwa. If the page requires a logged-in session or blocks automated requests, the report will state that limitation.
