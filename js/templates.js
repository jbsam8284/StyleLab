/* StyleLab ready-made examples. The Federalist Papers and the two Iliad translations are public-domain texts;
   the student essays and the textbook passages are invented samples written for StyleLab. */
(function (root) {
  'use strict';

  var TEMPLATES = [
    {
      id: 'federalist', mark: '§', title: 'The Federalist Papers: Hamilton or Madison?',
      blurb: 'The classic authorship puzzle. Twelve papers were claimed by both men. Whose habits do they share?',
      guide: 'In 1787–88 Alexander Hamilton, James Madison and John Jay wrote 85 essays under the one name “Publius”. Both Hamilton and Madison later claimed twelve of them (Nos. 49–58, 62 and 63). Here are ten papers known to be Hamilton’s, ten known to be Madison’s, and the twelve disputed ones, from Project Gutenberg. In 1964 Mosteller and Wallace, counting small words such as “upon” and “whilst”, gave all twelve to Madison; most historians agree. See whether StyleLab reaches the same answer, and which papers it is least sure about.',
      groups: [
        { name: 'Hamilton (known)', files: [{ file: 'texts/federalist-hamilton.txt', split: 'heading' }] },
        { name: 'Madison (known)', files: [{ file: 'texts/federalist-madison.txt', split: 'heading' }] }],
      Q: { name: 'Disputed papers', files: [{ file: 'texts/federalist-disputed.txt', split: 'heading' }] },
      att: { mode: 'fw', n: 100, habits: false, method: 'delta', focus: '' },
      read: { target: 0 }
    },
    {
      id: 'assignment', mark: '✎', title: 'Assignment check: does the new essay sound like the student?',
      blurb: 'A student’s earlier essays against two newly submitted ones, with two classmates for comparison.',
      guide: 'Anjali’s three earlier essays, two each by classmates Rahul and Meera, and two essays newly handed in under Anjali’s name. All are invented samples. Authorship checks whether each new essay sits within the range of Anjali’s own earlier writing. A poor match is a reason for a friendly conversation about how the essay was written, never proof of copying or of help from AI. Essays this short (300–400 words) give only a rough guide.',
      groups: [
        { name: 'Anjali (earlier essays)', files: [{ file: 'texts/essays-earlier.txt', split: 'heading', prefix: 'Anjali:' }] },
        { name: 'Rahul (earlier essays)', files: [{ file: 'texts/essays-earlier.txt', split: 'heading', prefix: 'Rahul:' }] },
        { name: 'Meera (earlier essays)', files: [{ file: 'texts/essays-earlier.txt', split: 'heading', prefix: 'Meera:' }] }],
      Q: { name: 'New essays handed in by Anjali', files: [{ file: 'texts/essays-new.txt', split: 'heading' }] },
      att: { mode: 'fw', n: 50, habits: true, method: 'delta', focus: 0 },
      read: { target: 0 }
    },
    {
      id: 'translations', mark: '⇌', title: 'Two translations of Homer’s Iliad',
      blurb: 'Samuel Butler’s prose (1898) against Alexander Pope’s verse (1715–20): style, difficulty, and which one an unnamed passage is from.',
      guide: 'Books I, III and VI of the Iliad in two public-domain English translations from Project Gutenberg: Samuel Butler’s plain prose and Alexander Pope’s rhyming couplets. Style and Readability show how differently the two read; Authorship tests whether StyleLab can tell which translation two unnamed passages come from. (Each is Book VII from one of them: A is Pope, B is Butler.) Reading-level formulas were made for prose, so for Pope’s verse treat them as a rough guide.',
      groups: [
        { name: 'Butler (prose, 1898)', files: [{ file: 'texts/iliad-butler.txt', split: 'heading' }] },
        { name: 'Pope (verse, 1715–20)', files: [{ file: 'texts/iliad-pope.txt', split: 'heading' }] }],
      Q: { name: 'Unnamed passages', files: [{ file: 'texts/iliad-unnamed.txt', split: 'heading' }] },
      att: { mode: 'fw', n: 100, habits: true, method: 'delta', focus: '' },
      read: { target: 0 }
    },
    {
      id: 'textbook', mark: 'Aa', title: 'Textbook level: does the chapter suit Class 6?',
      blurb: 'A draft chapter and its rewrite, checked against Class 6 and against passages written for Classes 4, 8 and 11.',
      guide: 'One topic, electricity at home, written at four levels: a Class 4 reader, a Class 8 textbook, a Class 11 textbook, and a draft chapter meant for Class 6 with its rewrite. All are invented samples. Readability gives each passage’s reading level as a school class and lists the hardest sentences and words, with plainer ones; Authorship shows which level each draft is written most like.',
      groups: [
        { name: 'Class 4 reader', files: [{ file: 'texts/textbook-levels.txt', split: 'heading', prefix: 'Class 4' }] },
        { name: 'Class 8 textbook', files: [{ file: 'texts/textbook-levels.txt', split: 'heading', prefix: 'Class 8' }] },
        { name: 'Class 11 textbook', files: [{ file: 'texts/textbook-levels.txt', split: 'heading', prefix: 'Class 11' }] }],
      Q: { name: 'Chapters for Class 6', files: [{ file: 'texts/textbook-levels.txt', split: 'heading', prefix: ['Draft', 'Revised'] }] },
      att: { mode: 'fw', n: 50, habits: true, method: 'delta', focus: '' },
      read: { target: 6 }
    },
    {
      id: 'custom', mark: '+', title: 'Blank study',
      blurb: 'Your own texts: writers you know, and the texts you want to check.',
      guide: '',
      groups: [{ name: 'Writer 1', files: [] }, { name: 'Writer 2', files: [] }],
      Q: { name: 'Texts to check', files: [] },
      att: {}, read: {}
    }
  ];

  var DEFAULTS = {
    opt: { lower: true, numbers: false },
    att: { mode: 'fw', n: 100, habits: true, method: 'delta', focus: '' },
    read: { target: 0, text: '' },
    habit: { q: '' }
  };

  root.SLData = { TEMPLATES: TEMPLATES, DEFAULTS: DEFAULTS };
})(typeof window !== 'undefined' ? window : this);
