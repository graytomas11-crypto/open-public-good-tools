# Open Public Good Tools

Four free browser tools for teaching, writing and small grant budgets. Each tool is a single HTML file with its own styles, JavaScript, illustrations and instructions. There is no sign-up, build step, server, API key, tracking script, external font or subscription.

[Open the tool library](https://graytomas11-crypto.github.io/open-public-good-tools/) · [Download the offline ZIP](https://github.com/graytomas11-crypto/open-public-good-tools/archive/refs/heads/main.zip)

## Start here

1. In the GitHub repository, choose **Code → Download ZIP**. If someone gave you the folder, skip this step.
2. Extract the ZIP. Open [index.html](index.html) with a recent browser such as Chrome, Edge, Firefox or Safari. On a Chromebook, use the Files app to extract the ZIP and open the HTML file in Chrome.
3. Pick a tool. JavaScript must be enabled. Once the folder is on the device, you can disconnect from the internet and reopen it.
4. On the live site, choose **Save this tool** for a single HTML download. Ctrl+S or Cmd+S and “HTML only” also work in browsers that offer this choice. A saved hub by itself needs the other files, so use the ZIP for the collection.
5. Save your work before closing or reloading a page. The downloads go to the location your browser uses for files.

Keep the folders together for the library links. You can also copy any one file from `tools/` to a USB drive or classroom folder. Its calculations, instructions and downloads work on their own. In a web preview that blocks scripts, download the file and open it in a browser instead.

| Open a tool | What to try | Time |
| --- | --- | --- |
| [Plain language editor](tools/plain-language-translator.html) | Compare an English notice with your rewrite. Check an estimated grade, reading time and highlighted phrases. Save TXT or Markdown. | 5–10 min |
| [Quiz & flashcard builder](tools/interactive-lesson-builder.html) | Make questions with hints and explanations. Share one student HTML file that works offline. | 10–15 min |
| [STEM explorer](tools/stem-concept-visualizer.html) | Change a graph, compare growth or track a ball under different gravity settings. Use graphs or data tables. | 10–20 min |
| [Grant budget planner](tools/grant-budget-planner.html) | Check item costs, indirect costs and a grant limit. Download a CSV or print a clean summary. | 10–15 min |

The [teacher and student guide](docs/teacher-guide.html) has a practice activity, lab prompts and an exit ticket. The [community group guide](docs/nonprofit-guide.html) has a before-and-after notice, a budget you can check by hand and review checklists. Use the **Print guide** button for paper or a PDF.

The [distribution kit](PUBLIC_DISTRIBUTION_KIT.md) includes an OER Commons entry, three directory proposals and community posts. Pick a version that fits the audience and check the destination’s rules.

## Access and privacy

- Use the skip link, Tab, Shift+Tab and Enter or Space. Use arrow keys on sliders, radio buttons and tabs. Escape closes a dialog. No task is timed. **Display** changes contrast, text size, spacing and heading style. Browser zoom also works.
- If Tab skips links in Safari on a Mac, try Option+Tab. You can also change how Tab works in Safari’s advanced settings.
- The hub targets [WCAG 2.2 AAA](https://www.w3.org/TR/WCAG22/) readability, contrast, keyboard access and target sizes. Automated checks cannot establish full conformance. Please report barriers with the page, task, browser and assistive technology used. Leave out private data.
- The tools do their work in the page. They make no background requests and keep no user content in web storage. The only saved browser setting is a display preference for the current tab, where supported. A web host can receive the page request. Visiting external links, browser syncing, spelling services, device history, downloads and printer queues are separate from this software.
- Use local files on a trusted device for sensitive work. Remove identifiers first. Keep private exports out of the public repository. A student file includes the questions, explanations and answer key. It is for practice and sends no grades to a teacher. Only open HTML from people you trust.
- These are teaching and planning aids. Readability scores are estimates. Check meaning with a person. Check a grant's own rules, cost base and exclusions. Growth and gravity labs use simplified models.

## How to interpret the results

- **Reading.** The [Flesch–Kincaid formula](https://support.microsoft.com/en-us/word/get-your-document-s-readability-and-level-statistics-in-microsoft-word) uses average sentence length and syllables per word. The estimates here use English spelling rules and a reading pace of 200 words per minute. Try the [CDC plain language checklist](https://www.cdc.gov/health-literacy/php/develop-materials/plain-language.html) as a second check.
- **Practice.** Each multiple-choice or short-answer question counts once per round. Extra spaces and capitalization are ignored for typed answers. A retry starts a separate round containing missed questions. Flashcards are self-assessed.
- **STEM.** The functions lab splits integrals at real roots to calculate total area. The growth lab follows the [periodic compounding formula](https://openstax.org/books/contemporary-mathematics/pages/6-4-compound-interest). The ball model uses rounded [Earth and Moon gravity](https://science.nasa.gov/moon/by-the-numbers/) and [Mars gravity](https://ssd.jpl.nasa.gov/planets/phys_par.html) in meters per second squared. The animation is a paced replay. Use the on-screen time for calculations.
- **Grants.** The planner uses whole cents, thousandths of units and hundredths of a percentage point. It rounds each line once and then rounds the indirect amount once, with half cents rounding up. The base is a subset of direct costs. In the CSV, total only the item rows if you recalculate expenses. Summary and review rows are labeled separately. Formula-like text is prefixed with an apostrophe for spreadsheet import.

## Run or host a copy

Double-click `index.html` to work without a server. For a local web preview, run this in the extracted project folder, then open `http://127.0.0.1:8000/`. Press Ctrl+C to stop.

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

Any static web host can serve these files. Preserve the folder layout and allow the inline styles and scripts. No build output is needed. The empty `.nojekyll` tells GitHub Pages to serve static files directly.

### GitHub Pages

For a copy under your own account, fork the project or create a new public repository from a local Git checkout without an existing remote. Review the files and history for private material before publishing. Use an authenticated [GitHub CLI](https://cli.github.com/) and a repository name available in your account.

```sh
gh repo create open-public-good-tools --public --source=. --remote=origin --push
```

In your repository, open **Settings → Pages**. Under **Build and deployment**, choose **Deploy from a branch**, choose **main** and **/(root)**, then **Save**. The root holds the hub. Publishing only `/docs` would leave out all four tools. Check the deployment in **Actions** and open the URL shown in Pages settings. See [GitHub's branch publishing instructions](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site).

An administrator can instead enable a new site from the repository directory with this [Pages API](https://docs.github.com/en/rest/pages/pages#create-a-github-pages-site) call. The two nested fields form the required source object.

```sh
gh api -X POST 'repos/{owner}/{repo}/pages' -f 'source[branch]=main' -f 'source[path]=/'
gh api 'repos/{owner}/{repo}/pages' --jq '{html_url,status,source}'
```

For a downloaded ZIP without Git history, start a repository first with `git init -b main`, `git add .` and `git commit -m "Import Open Public Good Tools"` in the extracted folder. A fork already has a repository. Skip the create command in that case.

### If you publish a fork

Update the absolute GitHub and Pages URLs in the footer links, ZIP links, metadata, [sitemap](sitemap.xml), [crawler rules](robots.txt), documentation and tests. The social preview in `assets/` is used by link previews. None of the tools load it during use.

The project site is under a path. Crawlers look for [robots.txt at a host’s root](https://developers.google.com/crawling/docs/robots-txt/create-robots-txt), so the file in this project does not set host-wide policy on GitHub Pages. Each public HTML page allows indexing. If you control a domain root, you can serve the file there. Search providers decide when and whether a page is indexed.

## Project layout and contributions

- `index.html` is the tool library. Keep the relative links intact.
- `tools/` contains standalone applications. Edit each HTML file directly. Shared styles and helpers are deliberately inline so each file can travel alone.
- `docs/` contains printable HTML guides. Keep their examples in sync with the tools.
- `tests/` contains developer checks. Python and Node.js are for testing only. People using the tools do not need either.

When editing, keep dependencies offline, label every input, include a text equivalent for graphics, use invented examples and test with keyboard input and a narrow screen. Test exported files separately after disconnecting.

Run the offline checks with the following commands from the project root. The last one uses an installed Chrome or Chromium. See the [test guide](tests/README.md) for requirements, exported quiz checks and manual review steps.

```sh
python3 tests/validate_suite.py
python3 tests/test_validator.py
node tests/browser_smoke.js
```

## Reuse

The software, artwork and guides use the [MIT License](LICENSE). Keep its notice when redistributing the software. The original example questions, sample notice and sample budget data are also available under [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) for reuse in class and community materials. Your own writing, lessons, budgets and personal data are not covered by this dedication.
