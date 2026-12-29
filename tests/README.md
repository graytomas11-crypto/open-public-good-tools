# Checking the tools

Run these from the project root. The tools themselves do not require Python, Node or a development server.

```sh
python3 tests/validate_suite.py --published
python3 tests/test_validator.py
node tests/browser_smoke.js
```

The first two commands require Python 3.9+ and Node.js 18+ with no additional modules. The last command also needs an installed Chrome or Chromium. If needed, set `CHROME_BIN` to the executable path and `PYTHON` to your Python 3 executable.

## What each check covers

- **validate_suite.py** parses all HTML, checks language, landmarks, labels, fragment IDs, the hub's direct links, resource dependencies, offline policy, and JavaScript syntax in Node. It checks metadata, footer links, robots rules, sitemap coverage and tagged PDFs and the exact contents of all three EdTech ZIPs when publication files are present. Use `--published` to require these unconditionally. Use `--student /path/to/lesson-student.html` to check a download as well. Only validate your own trusted project files.
- **test_models.js** is run by the validator. It exercises the actual inline calculation and serialization code. The tests include reading statistics, lesson validation, literal text in exports, a numerical cross-check for area, zero growth, ball motion, fractional quantities, cent rounding and CSV quoting.
- **test_phase2.js** also runs as part of validation. It checks lesson imports, student and teacher data separation, multilingual details and dates, CSV parsing, code mapping, hidden groups, blank responses, all six minimum count settings and raw data exclusion.
- **test_validator.py** adds deliberate faults to temporary copies. The original pages are never changed.
- **browser_smoke.js** opens local files in an isolated, temporary Chrome profile. It switches the page offline, checks dynamic labels and small screens, exercises each tool, validates actual downloads and opens an exported student quiz. It checks separate worksheet and answer key downloads, a changed fee, a bilingual export, missing small groups in survey exports and clearing the source table. It also checks the Workshop motor and idler, Maker Space delivery, Free Build city power after battery removal and undo, diesel injector failure and repair, and pump valve faults and matched flow. It removes its own temporary profile and downloads when finished. It opens no ports and uses no installed extensions.

## Checking a deployed release

Run `python3 tests/validate_suite.py --published` locally first. After GitHub Pages finishes deploying the same commit, run `python3 tests/check_live.py`. This separate, opt-in check uses the internet. It compares the public hub, direct HTML links, PDFs, preview images, all three EdTech kits and the reading list, crawler files and public ZIP with the local files, without signing in or uploading anything. The test requires the published version and checkout to match.

## Human review

1. With the device disconnected, open the extracted hub and every tool. Also move a single tool outside the folder and open it. Check that the tool still works without its neighbors.
2. Use only the keyboard. Tab to the skip link, change filters, open Display, change all preferences, close it with Escape and check focus. If Safari on a Mac skips links, try Option+Tab. Check visible focus across every action, including dialogs, quiz feedback and budget errors.
3. Test at 200% and 400% zoom, phone width, with extra spacing, forced colors and a screen reader. Listen for label names, feedback, updated totals and the nonvisual alternatives to graphs.
4. Try a notice with a long word inside a passive phrase. Compare both boxes. Download both draft formats and compare the text, including punctuation and new lines.
5. Write a quiz with both question types. Save and reopen the editable lesson. Test a wrong answer, a retry, a hint and a flashcard in the separate student file. Check that a new session starts without teacher entries or previous scores.
6. In Functions, compare a crossing line's total and signed areas. In Growth, check that a rate of zero makes the lines overlap. In Gravity, pause, step through time, compare the Moon with Earth and check a straight-up toss.
7. Exclude the lamps in the sample budget. The total should change from $550 to $538. Lower the cap to $525.25 and verify the $12.75 warning in the live page, CSV and print preview. Test a negative cost, a blank quantity and a duplicate row. A decimal point alone in a price or rate must block final exports. Entering .5% as the rate should give a total of $501.90.
8. Load the quiz JSON into the worksheet builder. Give a short-answer question a unique solution and a teacher note. Save both copies and search the student file for the note and solution. They should appear only in the key. Test large print and a two-copy ticket on Letter and A4.
9. In the bilingual example, change the optional bag fee on one side. Try to save, check the flagged panel, correct the price and save again. Try a right-to-left version. Confirm reading order, dates, phone numbers and the printout with a fluent reader.
10. In the survey example, expect two groups and 48% for evenings at Central. Look for the withheld branch in the saved HTML and CSV. Neither summary should contain it. A minimum of 10 should withhold both remaining groups. Try a synthetic table with blanks, unknown answers and an excluded identifier column. Check that invalid input and Clear data leave no stale printout.
11. Print both guides and a long budget to check page breaks. Check the reading level and teaching examples with the intended audience.

Automated tests cannot determine full WCAG conformance, educational suitability, readability for a specific person, translation quality, disclosure risk or compliance with a grant agreement.

## Learning library checks

The published validator also compares the library links to the ZIP names in `edtech/checksums.txt`, verifies the linked activity pages, and checks the PDF file headers and endings. The full live check downloads the repository archive and all 30 kits, comparing each ZIP against its SHA-256 digest and testing its contents. Use `--pages-only` for just the site files.

The Studio download is versioned separately. The library links to both languages of Block city, and its routes are checked against the application's inline script. The live check also compares the offline Studio script, style sheet and corresponding printable materials to the published edition.

## Studio 48 and the lesson finder

Run `node tests/test_explore.js` alongside the model checks. It cross-checks the public finder against Studio’s learner and teacher code handlers. Its 1,933 catalog entries expand to 3,033 launch codes when time options are included. The five-step plans can be opened from an activity list without a profile.

The small `edtech/learn/studio/Try-a-week.zip` kit has its own SHA-256 file. Its finder, guides, license and Studio program must match the website. The live check compares the public ZIP and its digest to the checkout. It also compares the quick kit program byte for byte to the full Studio download.

## Particle lab

Run `node tests/test_particles.js` for the reduced-unit physics checks. These compare simulated wall impacts with a separate calculation across the control ranges. They also exercise the camera, investigation and progress models.

## Word lab

Run `node tests/test_word_lab.js` for independent word counts, sampling boundaries, answer and practice checks, and model comparisons on new data. The published validator compares the public pages, print booklets and exact kit members. The live check also verifies the ZIP and checksum. No browser, account, learner record or network connection is needed for the model checks.

## Learning desk

Run `node tests/test_desk.js` to check the available plans, exact activity paths, summary imports, separate learner records, review dates and file rejection using synthetic examples. The site validator also compares all three offline releases to the combined desk kit.
