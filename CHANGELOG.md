# Changelog

Versions follow `major.minor.patch`: minor for something new, patch for fixes.

## 0.11.1 (2027-01-01)

- **Open in Gmail**, when reporting a problem, asks which Google account to use

## 0.11.0 (2027-01-01)

- **Sign out of Dropbox** is at the end of the account menu, always in view
- **About**, in the account menu: what XkyMD is, its version and date, who makes it, and the links that were at the bottom of every page
- The bottom of the page has only the signature. Before signing in, it opens About
- After an update, the notice opens only the news you have not seen yet, with **See all** for the rest. The account menu still has the whole list
- The notice stays until you open or close it, so news are not missed

## 0.10.0 (2026-12-31)

- The account menu is grouped by subject, with an icon and the current state of each setting, and larger lines to tap
- It says when Dropbox was last checked for changes, or that Dropbox is not answering
- Signing out asks first, and says what this browser forgets
- Errors say what happened and what to do, without technical text
- **Copy report** is a button next to the other two

## 0.9.0 (2026-12-31)

- While notes, folders or a search take a while to load, the app shows phrases that change, so it does not look frozen. They stop as soon as there is an error or no connection
- With less motion asked for by the device, the loading sign turns slowly instead of standing still

## 0.8.0 (2026-12-31)

- **What's new**, in the account menu, lists the versions in English and Portuguese. After an update the app says once that there is something new
- Notices stay in view above the note, wherever it is scrolled to
- In the footer, only the name xkyriver has the color of the app
- The privacy policy says that problem reports are deleted at most 12 months after the problem is solved

## 0.7.0 (2026-12-31)

- **Report a problem**, in the account menu and at the bottom of every page: it prepares an email that you send yourself, and shows the technical details before they go
- Privacy policy and terms of use, in English and Portuguese
- The notice of a new version has a **Not now** button
- Signing out also forgets which folders were open in the list
- Dates are DD/MM/YYYY with a 24-hour clock in both languages
- Animations stop if your device asks for less motion

## 0.6.1 (2026-12-28)

- Opening the app right after a new version was published could leave the page blank, even after reloading. Reloading now works
- The Update button only shows once the new version is ready to load
- Addresses that do not exist show a "Page not found" page

## 0.6.0 (2026-12-27)

- Search inside notes can run in this browser, with excerpts, exact tags and no connection. It is an option in the account menu, needed with Dropbox Basic, which only searches file names
- Notes with many images no longer ask Dropbox for more files at once than it accepts
- Results by name show the first 8, so that those inside notes are not far below

## 0.5.0 (2026-12-27)

- Search looks inside notes too, without a second step, and opens them where the text is, highlighted
- The folders above a note and its tags can be clicked
- Long names take up to two lines in the folder tree
- The outline shows the section being read
- The theme can be light, dark or the same as the device

## 0.4.0 (2026-12-27)

- On phones, the properties of a note take one line until opened
- On phones and small windows, a Contents button opens the outline of the note
- The fold bar is shorter, with the levels in a menu on phones
- Code blocks that fit no longer show a scroll bar

## 0.3.0 (2026-12-27)

- Going back returns to where you were in the note, and so does reloading
- The folder tree scrolls to the open note
- Code blocks have a button to copy them
- Notes that do not start with a title show their name
- Buttons and the folder tree are easier to touch on phones

## 0.2.2 (2026-12-27)

- The account menu closes with a tap outside it, or with Escape
- A button above the folder tree folds every folder
- The home page shows the vaults first, above the recent notes

## 0.2.1 (2026-12-27)

- Turning offline reading on also keeps the images and embedded notes already seen since the app was opened

## 0.2.0 (2026-12-27)

- The account menu shows the version, and an open app offers a button when a newer one is published
- Notes can be kept in the browser to read offline
- Embedded notes show in place
- Images load as they come near the screen; SVG images from Dropbox show
- Text between `%%` marks (Obsidian comments) is hidden
- Vaults on the home page open their folder in the tree
- Folders reported again by Dropbox keep their notes, and search never shows an older answer

## 0.1.0

- First public version
