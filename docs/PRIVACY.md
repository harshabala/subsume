# Privacy Policy for Subsume

**Effective date:** December 22, 2026 · **Last updated:** December 22, 2026

Subsume is a Chrome extension by **Harsha Balakrishnan**. It keeps a private journal of films, series and books. This page says what it stores, what it sends, and to whom.

## In short

- **There is no Subsume server.** Nobody but you holds your journal, including the developer.
- **Your journal is on your device.** If you connect Google Drive, a copy is also kept there, in a folder only Subsume can open.
- **Subsume does not record which pages you visit.** Titles on a page are recognised inside your browser, and nothing is looked up until you press the button.
- **No ads, no analytics, no tracking, and nothing is sold.**
- **An AI sees your journal only if you add your own key.** It sees what you wrote only if you also turn that on.

## What is stored on your device

- **Your journal:** the titles you add, whether you have seen them, your scores, what worked and what did not, whether you would go back, and your words.
- **Facts about those titles:** credits, posters, public scores and descriptions from the services below.
- **Your settings**, including sites where Subsume should stay away, and suggestions you dismissed.
- **Keys you paste in**, if any: TMDb, OMDb, and Anthropic, OpenAI or Google Gemini. Versions before 0.4 could also store a Google Books key and it is still used if you added one.
- **If you connect Google Drive:** a short-lived sign-in token, the email address of the account, and when it last synced.
- **A diagnostic log** of up to 500 short messages, to help when something goes wrong. Subsume removes recognisable keys, tokens and email addresses first, as well as it can, and never sends the log anywhere.

### What is encrypted

Keys and the Google sign-in token are encrypted with AES-GCM. The key that unlocks them is kept in the same browser profile, so this stops a casual look and not someone who can use your unlocked browser or malicious code inside the extension. Everything else, including your journal, is stored unencrypted. Lock your computer.

## On the web pages you visit

Subsume runs on http and https pages so that you can add a title from any of them. When you rest on something, it checks, inside your browser, whether that is the title of a film, series or book, and whether you already have it. To know a title by its name alone, it uses a list of well-known titles that comes with the extension, so nobody is asked. If it is a title, a small button appears.

- Nothing leaves your device until you press the button. Then only the **title, and the year, kind, author or ISBN if the page shows them,** are sent to look it up.
- The address of the page is not saved with the title and is not sent.
- Selecting text and choosing "Add to Subsume" from the right-click menu sends only the text you selected.
- The page cannot see your journal or your keys.

You can turn this off, or keep it off certain sites, in **Settings, Adding from web pages**.

When you open Subsume from the toolbar, it reads the title of the tab you are on, to offer to add it. The same rule applies: nothing is sent until you press.

## What is sent, and to whom

| Service | When | What it receives |
| :--- | :--- | :--- |
| **Wikipedia and Wikidata** | You search, add or open a title, or look at New | The words you searched, or the titles' public identifiers. For New, the identifiers of up to eight films or series and eight books you scored 8 or more, to find other work by the same people. Not your scores |
| **TVmaze** | You search or add a series | The words you searched |
| **Open Library** | You search, add or open a book, or a book on your shelf has no reading links yet | The words you searched, the title and author, the ISBN, or the book's public identifier |
| **Somewhere to watch or read** (such as Netflix, JustWatch, WorldCat or Amazon) | You press its link | What any link sends: the page asked for, which can include the title. Nothing before you press it |
| **Trakt** | You look at New | Nothing about you. It returns what is popular |
| **TMDb** (only with your key) | You search, add or open a title | Your key, and the words or identifier |
| **OMDb** (only with your key) | You add or open a title | Your key, and the title or identifier |
| **Google Books** (only with a key you added earlier) | You add or open a book | Your key, and the title, author or ISBN |
| **Anthropic, OpenAI or Google Gemini** (only the one you choose, only with your key) | You look at New | Your key, and up to 150 titles from your journal with your score, what worked, what did not and whether you would go back, plus titles you dismissed. **Your own words are left out unless you turn on "Let it read what you wrote"** |
| **Google Drive** (only if you connect it) | After a change, when the browser starts, and every few hours | A copy of your journal. Never your keys |
| **Image hosts** of TMDb, Wikimedia, TVmaze and Open Library | A poster is shown | The address of the picture |

As with any website, each service can also see your IP address. Each has its own privacy policy, and Subsume does not control what they do.

This product uses the TMDb API but is not endorsed or certified by TMDb. Subsume is not affiliated with the Wikimedia Foundation, TVmaze, Trakt, the Internet Archive or Open Library.

## Google Drive

Connecting is your choice. Once connected, Subsume saves your journal to a hidden app folder in your own Drive, by itself, after you change something, and brings in changes from your other computers. It can only see that folder, not your other files.

The copy is not encrypted by Subsume. It is protected by your Google account.

You can **Disconnect Google Drive** at any time in Settings. Subsume then asks Google to cancel its access and deletes the sign-in token and email address from your device. The copy in Drive stays until you delete it: in Google Drive on the web, open Settings, then Manage apps, and delete Subsume's hidden app data.

Subsume's use of information received from Google APIs follows the [Google API Services User Data Policy](https://developers.google.com/terms/api-services-user-data-policy), including the Limited Use requirements.

## Your choices

- **Take a copy** of everything, as a file, in Settings. Keys are never in it.
- **Bring in** a Subsume backup or a Goodreads export. The file is read on your device.
- **Remove** any title, or any key, whenever you like.
- **Uninstall** to delete everything Subsume stored in the browser. A copy in Drive stays until you delete it.

Files saved from older versions may contain fields the app no longer shows, such as moods. They are kept so nothing you wrote is lost.

## Permissions

- **Storage:** keep your journal and settings on this device.
- **Alarms:** sync to Google Drive a little after a change and every few hours.
- **Identity:** sign in to Google, if you connect Drive.
- **Context menus:** "Add to Subsume" when you right-click selected text.
- **Active tab:** read the title of the current tab when you open Subsume from the toolbar.
- **Access to web pages:** notice the title you are resting on.
- **Access to the services above:** look titles up.

## Children

Subsume is not directed at children under 13 and does not knowingly collect information from them.

## Changes

When what Subsume does with data changes, this page changes first, and the date at the top with it.

## Contact

**Harsha Balakrishnan**, [harshabalakrishnan@proton.me](mailto:harshabalakrishnan@proton.me)
