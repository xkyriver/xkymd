// What's new, newest first: only what people notice, in short sentences and
// both languages. Fixes and internal changes stay in CHANGELOG.md, and a patch
// version has no entry here.

import type { Lang } from './i18n/index.svelte'
import { higher } from './version'

export interface News {
  version: string
  /** DD/MM/YYYY */
  date: string
  items: Record<Lang, string>[]
}

export const NEWS: News[] = [
  {
    version: '0.11.0',
    date: '01/01/2027',
    items: [
      { en: 'Signing out is at the end of the account menu, always in view.', 'pt-PT': 'Terminar a sessão está no fim do menu da conta, sempre à vista.' },
      {
        en: 'About, in the account menu: what XkyMD is and who makes it. Privacy, terms and source code are there too.',
        'pt-PT': 'Sobre, no menu da conta: o que é o XkyMD e quem o faz. A privacidade, os termos e o código-fonte também lá estão.',
      },
    ],
  },
  {
    version: '0.10.0',
    date: '31/12/2026',
    items: [
      {
        en: 'The account menu is easier to read: settings are grouped by subject, and each one shows how it is set.',
        'pt-PT': 'O menu da conta lê-se melhor: as opções estão agrupadas por assunto e cada uma mostra como está.',
      },
      { en: 'Signing out asks you first.', 'pt-PT': 'Terminar a sessão pede-te confirmação.' },
    ],
  },
  {
    version: '0.9.0',
    date: '31/12/2026',
    items: [
      {
        en: 'When something takes a while to load, XkyMD keeps you company with phrases that change.',
        'pt-PT': 'Quando algo demora a carregar, o XkyMD faz-te companhia com frases que vão mudando.',
      },
    ],
  },
  {
    version: '0.8.0',
    date: '31/12/2026',
    items: [
      {
        en: 'This list of what’s new. You can open it from the account menu, and XkyMD tells you once when there is something new.',
        'pt-PT': 'Esta lista de novidades. Podes abri-la no menu da conta, e o XkyMD avisa-te uma vez quando houver algo novo.',
      },
    ],
  },
  {
    version: '0.7.0',
    date: '31/12/2026',
    items: [
      {
        en: 'Report a problem by email. You see everything it has before you send it.',
        'pt-PT': 'Reportar um problema por email. Vês tudo o que leva antes de o enviares.',
      },
      { en: 'Privacy policy and terms of use.', 'pt-PT': 'Política de privacidade e termos de utilização.' },
    ],
  },
  {
    version: '0.6.0',
    date: '27/12/2026',
    items: [
      {
        en: 'Search inside your notes in this browser, even offline. Turn it on in the account menu.',
        'pt-PT': 'Pesquisa dentro das tuas notas neste browser, mesmo sem internet. Liga-a no menu da conta.',
      },
    ],
  },
  {
    version: '0.5.0',
    date: '27/12/2026',
    items: [
      { en: 'Notes found by a search open where the text is, highlighted.', 'pt-PT': 'As notas encontradas numa pesquisa abrem onde está o texto, realçado.' },
      { en: 'You can click tags, and the folders above a note.', 'pt-PT': 'Podes clicar nas tags e nas pastas por cima de uma nota.' },
      { en: 'Choose a light or dark theme.', 'pt-PT': 'Escolhe o tema claro ou escuro.' },
    ],
  },
  {
    version: '0.4.0',
    date: '27/12/2026',
    items: [
      { en: 'On phones, a Contents button opens the outline of the note.', 'pt-PT': 'No telemóvel, o botão Índice abre o índice da nota.' },
      { en: 'On phones, properties take one line until you open them.', 'pt-PT': 'No telemóvel, as propriedades ocupam uma linha até as abrires.' },
    ],
  },
  {
    version: '0.3.0',
    date: '27/12/2026',
    items: [
      { en: 'Going back returns to where you were in the note.', 'pt-PT': 'Voltar atrás leva-te ao sítio da nota onde estavas.' },
      { en: 'Code blocks have a button to copy them.', 'pt-PT': 'Os blocos de código têm um botão para os copiar.' },
    ],
  },
  {
    version: '0.2.0',
    date: '27/12/2026',
    items: [
      { en: 'Keep the notes you open to read them offline. Turn it on in the account menu.', 'pt-PT': 'Guarda as notas que abres para as leres sem internet. Liga a opção no menu da conta.' },
      { en: 'Notes embedded in other notes show in place.', 'pt-PT': 'As notas embutidas noutras aparecem no próprio sítio.' },
    ],
  },
]

/** The last version whose news were seen in this browser. */
const SEEN_KEY = 'xkymd.newsSeen'

/** Whether the app was used here before. The landing page only keeps the language. */
function usedBefore(): boolean {
  return Object.keys(localStorage).some((key) => key.startsWith('xkymd.') && key !== 'xkymd.lang' && key !== SEEN_KEY)
}

/**
 * What came out after the last version whose news were seen in this browser.
 * Someone new has nothing to see; someone who used the app before it kept
 * that version sees the news of the one running, never the whole list.
 */
export function unseenNews(news = NEWS, running = __APP_VERSION__): News[] {
  try {
    const seen = localStorage.getItem(SEEN_KEY) ?? ''
    if (/^\d+\.\d+\.\d+$/.test(seen)) return news.filter((n) => higher(n.version, seen))
    const current = usedBefore() ? news.filter((n) => n.version === running) : []
    // From here on this browser has a version to count from.
    if (!current.length) markNewsSeen(running)
    return current
  } catch {
    // no storage: it would show every time
    return []
  }
}

export function markNewsSeen(running = __APP_VERSION__): void {
  try {
    localStorage.setItem(SEEN_KEY, running)
  } catch {
    // the notice shows again
  }
}
