// European Portuguese, informal "tu". Keys are the English source text.
// i18n.test.ts checks that every t()/plural() string in src/ is here.

export const PT: Record<string, string> = {
  // Top bar and account menu
  Folders: 'Pastas',
  'Fold folders': 'Dobrar pastas',
  'Close folders': 'Fechar pastas',
  Notes: 'Notas',
  'Search notes': 'Procurar notas',
  'Search notes  ( / )': 'Procurar notas  ( / )',
  Account: 'Conta',
  'Opens {root} · read-only': 'Abre {root} · só leitura',
  'the whole Dropbox': 'todo o Dropbox',
  'Open notes folded': 'Abrir notas dobradas',
  'Long notes only': 'Só notas longas',
  Always: 'Sempre',
  Never: 'Nunca',
  Appearance: 'Aparência',
  'Same as the device': 'Igual ao aparelho',
  Light: 'Claro',
  Dark: 'Escuro',
  Language: 'Língua',
  'This device': 'Este aparelho',
  'Data and account': 'Dados e conta',
  Help: 'Ajuda',
  'Dropbox is not answering': 'O Dropbox não responde',
  'Checked at {time}': 'Verificado às {time}',
  'Everything that changed, in English': 'Tudo o que mudou, em inglês',
  'Change folder': 'Mudar de pasta',
  'Checking…': 'A verificar…',
  'Check for changes': 'Procurar alterações',
  'Leave demo': 'Sair da demonstração',
  'Sign out': 'Terminar sessão',
  'Sign out of Dropbox': 'Terminar sessão do Dropbox',
  'Sign out of Dropbox in XkyMD?': 'Terminar a sessão do Dropbox no XkyMD?',
  'This browser forgets the sign-in, the list of your notes and any notes it kept. That cannot be undone, but your notes stay in Dropbox and you can sign in again.':
    'Este browser esquece a sessão, a lista das tuas notas e as notas que tenha guardado. Isto não pode ser desfeito, mas as tuas notas continuam no Dropbox e podes voltar a entrar.',
  'To search in this browser again, the text of your notes has to be downloaded again.':
    'Para voltares a pesquisar neste browser, é preciso descarregar outra vez o texto das tuas notas.',
  'Signing out…': 'A terminar sessão…',

  // Sign-in and start
  'Reading your notes from Dropbox…': 'A ler as tuas notas do Dropbox…',
  'Starting…': 'A iniciar…',

  // Long waits. Written for each language, not translated word for word.
  'Sharpening the pencil…': 'A afiar o lápis…',
  'Looking for the other notebook…': 'À procura do outro caderno…',
  'Reading between the lines…': 'A ler nas entrelinhas…',
  'Untangling the links…': 'A desembaraçar os links…',
  'Lining up the asterisks…': 'A pôr os asteriscos em fila…',
  'Counting the hash signs…': 'A contar os cardinais…',
  'Chasing a runaway footnote…': 'Atrás de uma nota de rodapé em fuga…',
  'Deciphering the handwriting…': 'A decifrar letra de médico…',
  'Wiping off the coffee ring…': 'A limpar a marca do café…',
  'Shaking out the eraser crumbs…': 'A sacudir as migalhas da borracha…',
  'Folding a paper plane…': 'A fazer um avião de papel…',
  'Hunting for the pen cap…': 'À caça da tampa da caneta…',
  'Asking the cat to get off the notebook…': 'A pedir ao gato que saia de cima do caderno…',
  'Wondering where you left that sticky note…': 'A pensar onde deixaste aquele papelinho…',

  'Read your Markdown notes from Dropbox, with Obsidian links, images and callouts.':
    'Lê as tuas notas Markdown do Dropbox, com os links, as imagens e os callouts do Obsidian.',
  'Sign in with Dropbox': 'Entrar com o Dropbox',
  'Read-only: XkyMD cannot change or delete anything. After signing in you choose whether it opens one folder or your whole Dropbox.':
    'Só leitura: o XkyMD não consegue alterar nem apagar nada. Depois de entrares, escolhes se abre uma pasta ou todo o teu Dropbox.',
  'Try the demo vault': 'Experimentar a demonstração',
  'This copy of XkyMD has no Dropbox app key yet.': 'Esta cópia do XkyMD ainda não tem uma App key do Dropbox.',
  'Set the Dropbox app key in .env.local (see the README).': 'Define a App key do Dropbox em .env.local (vê o README).',
  'Try again': 'Tentar de novo',
  'About XkyMD': 'Sobre o XkyMD',
  'Source code': 'Código-fonte',

  // Choosing what the app opens
  'Could not list this folder. Check your connection and try again.':
    'Não foi possível listar esta pasta. Verifica a ligação e tenta de novo.',
  'What may XkyMD open?': 'O que pode o XkyMD abrir?',
  'Signed in as': 'Sessão iniciada como',
  'XkyMD only reads: it cannot change or delete anything. You can change this later in the account menu.':
    'O XkyMD só lê: não consegue alterar nem apagar nada. Podes mudar isto mais tarde no menu da conta.',
  'One folder': 'Uma pasta',
  'Notes outside it stay out of sight, even through links.': 'As notas fora dela ficam escondidas, mesmo através de links.',
  'My whole Dropbox': 'Todo o meu Dropbox',
  'Every Markdown note. A large Dropbox takes a while the first time.':
    'Todas as notas Markdown. Um Dropbox grande demora um pouco da primeira vez.',
  Folder: 'Pasta',
  'Loading folders…': 'A carregar pastas…',
  'No folders inside.': 'Não há pastas aqui.',
  'Open {name}': 'Abrir {name}',
  'Use this folder ({name})': 'Usar esta pasta ({name})',
  'Chosen:': 'Escolhida:',
  'none yet': 'nenhuma ainda',
  Cancel: 'Cancelar',
  'Opening…': 'A abrir…',
  'Open my whole Dropbox': 'Abrir todo o meu Dropbox',
  'Open this folder': 'Abrir esta pasta',

  // Home
  '{n} note': '{n} nota',
  '{n} notes': '{n} notas',
  '{n} Obsidian vault': '{n} vault do Obsidian',
  '{n} Obsidian vaults': '{n} vaults do Obsidian',
  '{notes}.': '{notes}.',
  '{notes} in {vaults}.': '{notes} em {vaults}.',
  Recent: 'Recentes',
  'Pick a note on the left, or search for one by name.': 'Escolhe uma nota à esquerda ou procura-a pelo nome.',
  Vaults: 'Vaults',

  // Search
  Search: 'Pesquisa',
  'Type in the search box to find notes.': 'Escreve na caixa de pesquisa para encontrar notas.',
  'Notes that mention {tag}': 'Notas que mencionam {tag}',
  'Searching inside notes needs Dropbox, which is not answering.': 'Procurar dentro das notas precisa do Dropbox, que não está a responder.',
  '{n} note named like “{q}”.': '{n} nota com um nome como “{q}”.',
  '{n} notes named like “{q}”.': '{n} notas com um nome como “{q}”.',
  'First 50 notes named like “{q}”.': 'As primeiras 50 notas com um nome como “{q}”.',
  'Searching inside notes…': 'A procurar dentro das notas…',
  'Inside notes': 'Dentro das notas',
  'No other notes mention it.': 'Nenhuma outra nota o menciona.',
  '{n} note.': '{n} nota.',
  '{n} notes.': '{n} notas.',
  'Show all {n}': 'Mostrar todas ({n})',
  'Show more': 'Mostrar mais',
  'Dropbox found no other notes. With Dropbox Basic it only searches file names.':
    'O Dropbox não encontrou outras notas. Com o Dropbox Basic, só procura nos nomes dos ficheiros.',
  'XkyMD can download the text of your notes and search it in this browser instead. It is kept here until you sign out or turn this off in the account menu.':
    'O XkyMD pode descarregar o texto das tuas notas e procurar neste browser. Fica guardado aqui até saíres ou desligares esta opção no menu da conta.',
  'Search in this browser': 'Procurar neste browser',
  'Search inside notes in this browser': 'Procurar dentro das notas neste browser',
  'Downloading the text of your notes: {done} of {total}': 'A descarregar o texto das tuas notas: {done} de {total}',
  '{done} of {total} notes ready to search': '{done} de {total} notas prontas para pesquisar',
  'Dropbox search did not answer. Try again in a moment.': 'A pesquisa do Dropbox não respondeu. Tenta de novo daqui a pouco.',

  // Note
  'This note could not be opened.': 'Não foi possível abrir esta nota.',
  'That file could not be opened.': 'Não foi possível abrir esse ficheiro.',
  'Changed {date}': 'Alterada a {date}',
  'Show in the folders': 'Mostrar nas pastas',
  'Open in Dropbox': 'Abrir no Dropbox',
  Folding: 'Dobrar',
  'Fold all': 'Dobrar tudo',
  Fold: 'Dobrar',
  Unfold: 'Desdobrar',
  Level: 'Nível',
  'Fold to a level': 'Dobrar até um nível',
  Contents: 'Índice',
  Properties: 'Propriedades',
  'Level {n}': 'Nível {n}',
  'Unfold all': 'Desdobrar tudo',
  'Opening {title}…': 'A abrir {title}…',
  'On this page': 'Nesta página',
  'Copy code': 'Copiar código',
  Copied: 'Copiado',
  'Could not copy': 'Não foi possível copiar',
  'Show {n} more lines': 'Mostrar mais {n} linhas',
  'Show less': 'Mostrar menos',
  'Not found in Dropbox': 'Não encontrado no Dropbox',

  // Image viewer
  Image: 'Imagem',
  'Zoom in': 'Aumentar',
  'Zoom out': 'Diminuir',
  'Fit to screen': 'Ajustar ao ecrã',
  Fit: 'Ajustar',
  'Close image': 'Fechar imagem',

  // Offline
  'Keep opened notes to read offline': 'Guardar as notas abertas para ler sem internet',
  'Kept in this browser until you sign out or turn this off.': 'Ficam neste browser até saíres ou desligares esta opção.',
  'Offline: showing the notes kept in this browser.': 'Sem ligação: a mostrar as notas guardadas neste browser.',
  'Offline: notes cannot be opened until Dropbox answers.': 'Sem ligação: não é possível abrir notas até o Dropbox responder.',
  'You are offline, and this file is not kept in this browser.': 'Estás sem ligação e este ficheiro não está guardado neste browser.',

  // Version
  'Version {version}': 'Versão {version}',

  // About. The part on xkyriver is the same in every XKYRIVER app.
  About: 'Sobre',
  'XkyMD shows the Markdown notes you keep in Dropbox, in any browser, with Obsidian’s links, images and callouts. It only reads them.':
    'O XkyMD mostra as notas Markdown que tens no Dropbox, em qualquer browser, com os links, as imagens e os callouts do Obsidian. Só as lê.',
  'How it works': 'Como funciona',
  'Published on {date}': 'Publicada a {date}',
  'Made by {name} on xion': 'Feito por {name} em xion',
  'Anime enthusiast': 'Fã de anime',
  '2D & 3D artist': 'Arte 2D e 3D',
  'Systems & DevOps engineer': 'Engenharia de sistemas e DevOps',
  'Jack of all trades': 'Um pouco de tudo',
  'Small, free apps with no tracking. Find them all at {site}.': 'Apps pequenas, grátis e sem rastreio. Estão todas em {site}.',

  'A new version is available.': 'Há uma versão nova.',
  Update: 'Atualizar',
  'Not now': 'Agora não',
  'XkyMD was updated.': 'O XkyMD foi atualizado.',
  'What’s new': 'Novidades',
  'See all': 'Ver todas',

  // Footer and problem report
  'Report a problem': 'Reportar um problema',
  Privacy: 'Privacidade',
  Terms: 'Termos',
  problem: 'problema',
  'The report goes by email, from your own address, so we can answer you.': 'O relatório segue por email, a partir do teu endereço, para te podermos responder.',
  'What happened, and what were you doing?': 'O que aconteceu, e o que estavas a fazer?',
  'Include technical details': 'Incluir detalhes técnicos',
  'They help find the cause. They never have the content or names of your notes, your account or your sign-in.':
    'Ajudam a encontrar a causa. Nunca levam o conteúdo nem os nomes das tuas notas, a tua conta ou a tua sessão.',
  'See exactly what is sent': 'Ver exatamente o que vai',
  'If neither opens, send the report to {address} yourself.': 'Se nenhum abrir, envia tu o relatório para {address}.',
  'Copy report': 'Copiar relatório',
  'Report copied.': 'Relatório copiado.',
  'The report could not be copied. Select the text and copy it yourself.': 'Não foi possível copiar o relatório. Seleciona o texto e copia-o.',
  'The report is long, so it was copied. Paste it into the email, then send it.': 'O relatório é longo, por isso foi copiado. Cola-o no email e envia-o.',
  'Now send the email that opened. Until you do, we receive nothing.': 'Agora envia o email que se abriu. Até o enviares, não recebemos nada.',
  '(Paste the report here.)': '(Cola aqui o relatório.)',
  Close: 'Fechar',
  'Other email app': 'Outra app de email',
  'Open in Gmail': 'Abrir no Gmail',

  // Errors
  'Sign in to Dropbox again.': 'Entra de novo no Dropbox.',
  'Could not reach Dropbox. Check your connection.': 'Não foi possível contactar o Dropbox. Verifica a ligação.',
  'That file is no longer in Dropbox.': 'Esse ficheiro já não está no Dropbox.',
  'Dropbox could not do this. Try again in a moment and, if it keeps happening, report the problem.':
    'O Dropbox não conseguiu fazer isto. Tenta de novo daqui a pouco e, se continuar a acontecer, reporta o problema.',
  'XkyMD could not open your notes. Try again and, if it keeps happening, report the problem.':
    'O XkyMD não conseguiu abrir as tuas notas. Tenta de novo e, se continuar a acontecer, reporta o problema.',
  'There is no folder {root} in this Dropbox.': 'Não existe a pasta {root} neste Dropbox.',
  'XkyMD only opens files inside {root}.': 'O XkyMD só abre ficheiros dentro de {root}.',
  'Dropbox sign-in was cancelled.': 'O início de sessão no Dropbox foi cancelado.',
  'Sign-in did not match this tab. Try again.': 'O início de sessão não corresponde a este separador. Tenta de novo.',
  'Dropbox did not accept the sign-in. Try to sign in again.': 'O Dropbox não aceitou o início de sessão. Tenta entrar outra vez.',

  // Demo
  'Demo vault': 'Vault de demonstração',
  'built into XkyMD': 'incluído no XkyMD',
}
