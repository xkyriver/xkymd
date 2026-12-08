// Demo vault: a few notes that use every feature the viewer supports.

export const DEMO_ROOT = '/Demo'

const welcome = `---
type: Guide
tags: [demo, xkymd]
status: draft
collaborators: []
---
# #ref Welcome to XkyMD

This note lives in a small **demo vault**. It links to [[Projects/XkyMD|the project note]],
to a [[Sam Rivera]] person note, and to a [[Missing note]] that does not exist.

## Obsidian features

- Wikilink with a heading: [[XkyMD#Decisions]]
- Markdown link, relative: [daily note](Daily/2026-12-08.md)
- Markdown link with spaces: [Sam](People/Sam%20Rivera.md)
- A ==highlight== and a #tag/nested tag, but not #1.
- External: https://xkyriver.com

> [!note] Callouts work
> They keep their **formatting**.

> [!warning]- Folded callout
> Click the title to open it.

### Tasks

- [x] Sign in with Dropbox
- [ ] Open a note
- [ ] Follow a [[XkyMD|link]]

### Embeds

![[diagram.svg|240]]

![Diagram, Markdown style](MediaFiles/diagram.svg)

![[XkyMD#Decisions]]

## Code

\`\`\`bash
# Show the five biggest notes
find ~/Dropbox/PKM -name '*.md' -printf '%s %p\\n' | sort -rn | head -5
\`\`\`

\`\`\`yaml
root: /PKM
scopes: [files.metadata.read, files.content.read]
\`\`\`

| Host | Role | Status |
| --- | --- | --- |
| web-01 | website | ok |
| db-01 | database, backups | [[Sam Rivera\\|owner]] |

<details><summary>Raw HTML is cleaned</summary>
<p>This paragraph stays.</p>
<script>alert('this never runs')</script>
<img src="x" onerror="alert('nor this')">
</details>

## Headings with the same name

## Headings with the same name
`

const project = `# XkyMD

Read Markdown notes from Dropbox, with Obsidian links.

## Decisions

1. Read-only scopes: the app cannot change anything in Dropbox.
2. No server: the browser talks to Dropbox directly.

Back to [[Welcome]].
`

const person = `---
type: Contact
company: Example Co
---
# Sam Rivera

Met on [[2026-12-08]].
`

const daily = `# #meet daily
# #contact [[Sam Rivera]]

- Talked about [[XkyMD]].
`

const diagram = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 90" width="240" height="90"><rect width="240" height="90" rx="12" fill="#02090b"/><path d="M20 60 C60 20 100 80 140 40 S200 30 220 50" fill="none" stroke="#9d6bff" stroke-width="4" stroke-linecap="round"/><text x="20" y="28" fill="#e7ebf1" font-family="sans-serif" font-size="14">diagram.svg</text></svg>`

// A long note, to show folding: it opens with only its top headings.
const hosts = ['web-01', 'db-01', 'mail-01', 'backup-01']
const runbook = [
  '# Server runbook',
  '',
  'Long notes open folded: unfold only the part you need. Try **Level 2**, or search with Ctrl+F.',
  '',
  ...hosts.flatMap((host) => [
    `# ${host}`,
    '',
    `Notes about **${host}**, linked from [[Welcome]].`,
    '',
    '## Services',
    '',
    ...Array.from({ length: 12 }, (_, i) => `- Service ${i + 1} on ${host}`),
    '',
    '## Maintenance',
    '',
    '### Updates',
    '',
    ...Array.from({ length: 8 }, (_, i) => `${i + 1}. Step ${i + 1} of the ${host} update.`),
    '',
    '### Logs',
    '',
    '```bash',
    ...Array.from({ length: 40 }, (_, i) => `journalctl -u service-${i + 1} --since today  # ${host}`),
    '```',
    '',
  ]),
].join('\n')

export const DEMO_FILES: Record<string, string> = {
  [`${DEMO_ROOT}/Projects/Server runbook.md`]: runbook,
  [`${DEMO_ROOT}/Welcome.md`]: welcome,
  [`${DEMO_ROOT}/Projects/XkyMD.md`]: project,
  [`${DEMO_ROOT}/People/Sam Rivera.md`]: person,
  [`${DEMO_ROOT}/Daily/2026-12-08.md`]: daily,
  [`${DEMO_ROOT}/MediaFiles/diagram.svg`]: diagram,
  [`${DEMO_ROOT}/.obsidian/app.json`]: '{}',
}
