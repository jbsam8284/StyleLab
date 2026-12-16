# StyleLab

Every writer leaves fingerprints. StyleLab compares writing styles through the habits people do not choose on purpose: the small words (the, of, upon, whilst, but, which), sentence length and punctuation. It shows which known writer a text is closest to in style and how sure that is, whether a newly submitted essay matches a student's earlier work, how two translations of the same book differ, and whether a chapter suits the class it is written for. Every result comes with a plain-language conclusion and charts, on screen and in the report. It runs entirely in the browser: no server, no database, no sign-in. Texts are kept on the device (browser storage) and can be saved to and opened from a file.

"Closest in style" is evidence to weigh, never proof of who wrote a text. StyleLab says how firm each answer is and why.

## What it does

- Texts: up to six known groups (a writer, a translator or a level) and a group of texts to check. Paste texts or open plain text files (.txt, several at once); a file can be one text, split at lines that begin with ###, or split into one text per paragraph. Texts can be renamed, edited, moved between groups and removed.
- Style: words a sentence, letters a word, vocabulary variety, long words, commas, semicolons, shortened words, "I/me/my", linking words (however, moreover), filler words (actually, basically) and likely passive verbs, for each text and group, with the biggest differences in plain words and a chart of sentence lengths.
- Readability: six formulas (Flesch reading ease, Flesch–Kincaid, Gunning fog, SMOG, Coleman–Liau, automated readability index) turned into a school class; choose the class a text is meant for to see whether it suits it; the hardest sentences, the commonest long words, and plainer words to use instead.
- Word habits: the "telling" small words that separate the known groups most, plotted with the chosen text, and the marker words each group uses at least three times as often as the others.
- Authorship: Burrows' Delta or cosine Delta over 30 to 200 function words (or the commonest words of any kind), with sentence and punctuation habits if chosen. For each text: the closest group, the distance to every group, how often the same answer comes out in 200 re-runs on random subsets of words, whether the other measure agrees, whether the text falls within the closest writer's own range, and a label: clear, likely or uncertain. A check on the known texts (each taken out and matched again) shows how well the method separates these writers. "Check against one writer" asks only whether a text fits one person's own writing, for assignment checks.
- Style map: every text placed on two directions found by principal component analysis, with the words that push texts each way and each text's nearest known neighbour.
- Real-life examples: the Federalist Papers (Hamilton or Madison?); an assignment check (does a new essay sound like the student's earlier ones?); two English translations of Homer's Iliad (Butler's prose and Pope's verse); a textbook level check (does a draft chapter suit Class 6?); and a blank study.
- Report as a single web page to download, or print and save as PDF. Tables as CSV files for spreadsheets. Studies, with their texts, saved and opened as JSON files.
- Installs as an app on phones and computers and works offline, the example texts included. Light and dark themes.

## Files

- `index.html` the page
- `js/text.js` words, sentences, syllables and readability (shared with CorpusLab)
- `js/style.js` the stylometry: function-word list, feature choice, Burrows' and cosine Delta, re-runs, own ranges, leave-one-out check, marker and telling words, principal components, habits, plainer-word list (no page code; can be tested on its own with Node)
- `js/charts.js` the charts (plain SVG, no chart library)
- `js/templates.js` the ready-made examples and default settings
- `js/app.js` screens, saving, reports
- `css/app.css`, `css/report.css` styles
- `texts/` the example texts
- `sw.js` offline support; `manifest.webmanifest` and `icons/` for installing

## Where the example texts come from

- The Federalist Papers: ten papers by Alexander Hamilton (Nos. 1, 6, 9, 11, 15, 23, 30, 70, 78, 84), ten by James Madison (Nos. 10, 14, 37, 39, 41, 42, 43, 44, 45, 47) and the twelve disputed papers (Nos. 49–58, 62, 63). Public domain. Text from Project Gutenberg (eBook 18) by way of the GITenberg copy; only the body of each paper is kept (from "To the People of the State of New York" to the signature), with note numbers removed and wrapped lines joined.
- The Iliad: Books I, III, VI and VII in Samuel Butler's prose translation (1898; Project Gutenberg eBook 2199) and Alexander Pope's verse translation (1715–20; eBook 6130), by way of the GITenberg copies. Public domain. Pope's summaries, picture captions and note numbers are removed. Book VII of each is used as an unnamed passage. (A Bhagavad Gita pair was planned, but its texts could not be downloaded for this build, so the Iliad was used instead.)
- Student essays and textbook passages: written for StyleLab as invented samples. The students and books in them are not real.

## Methods

- Words: runs of letters, with apostrophes and hyphens inside a word kept; capitals ignored. Sentences end at . ? or ! followed by a space, or at a blank line; common abbreviations and initials do not end a sentence. Syllables by a rule of thumb for English spelling.
- Features: the N commonest function words in the known texts (from a built-in list of about 200 articles, pronouns, prepositions, conjunctions and auxiliary verbs), or the N commonest words of any kind; rates per word. Habit features, if chosen: words a sentence, letters a word, commas a sentence, and semicolons, colons, dashes, questions, exclamations and shortened words per 1,000 words.
- Burrows' Delta (Burrows 2002): z-scores of each feature against the mean and standard deviation of the known texts; a group's profile is its texts pooled; Delta is the mean absolute difference of z-scores. Cosine Delta (Smith and Aldridge 2011): 1 − cosine of the two z-score vectors.
- Firmness: 200 re-runs, each on a random 70% of the features (fixed seed, so results repeat); the margin to the second-closest group; agreement of the other measure; the group's own range (each of its texts against the rest of the group; a text within 1.2 times the largest is within range); and text length (under 500 words counts against, under 1,500 a little). From these the answer is labelled clear, likely or uncertain.
- Check on the known texts: leave-one-out; each known text is matched against the profiles with it removed.
- Marker words: used by one group at least three times as often as by every other, at least four times in all and in at least half of that group's texts. Telling words: features whose group profiles differ most.
- Style map: principal component analysis of the z-scores (power iteration on the texts' Gram matrix).
- Readability: Flesch (1948), Kincaid and others (1975), Gunning (1952), McLaughlin (1969), Coleman and Liau (1975), Senter and Smith (1967). The grade shown is the mean of the five grade formulas; a US school grade is taken as roughly the same Indian class.
- Background: Mosteller and Wallace (1964), Inference and Disputed Authorship: The Federalist.

StyleLab measures habits; it cannot read minds. Topic, genre, editing and time all change how a person writes, so read "closest in style" as one piece of evidence among others.
