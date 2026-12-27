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
  Theme: 'Tema',
  'Same as the device': 'Igual ao dispositivo',
  Light: 'Claro',
  Dark: 'Escuro',
  Language: 'Idioma',
  'Change folder': 'Mudar de pasta',
  'Checking…': 'A verificar…',
  'Check for changes': 'Procurar alterações',
  'Leave demo': 'Sair da demonstração',
  'Sign out': 'Terminar sessão',

  // Sign-in and start
  'Reading your notes from Dropbox…': 'A ler as tuas notas do Dropbox…',
  'Starting…': 'A iniciar…',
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
  'XkyMD {version} is available.': 'O XkyMD {version} já está disponível.',
  'A new version of XkyMD is available.': 'Há uma nova versão do XkyMD.',
  Update: 'Atualizar',

  // Errors
  'Sign in to Dropbox again.': 'Entra de novo no Dropbox.',
  'Could not reach Dropbox. Check your connection.': 'Não foi possível contactar o Dropbox. Verifica a ligação.',
  'That file is no longer in Dropbox.': 'Esse ficheiro já não está no Dropbox.',
  'Dropbox answered {status}: {text}': 'O Dropbox respondeu {status}: {text}',
  'There is no folder {root} in this Dropbox.': 'Não existe a pasta {root} neste Dropbox.',
  'XkyMD only opens files inside {root}.': 'O XkyMD só abre ficheiros dentro de {root}.',
  'Dropbox sign-in was cancelled.': 'O início de sessão no Dropbox foi cancelado.',
  'Sign-in did not match this tab. Try again.': 'O início de sessão não corresponde a este separador. Tenta de novo.',
  'Dropbox refused the sign-in ({status}).': 'O Dropbox recusou o início de sessão ({status}).',
  'Dropbox token refresh failed ({status}).': 'Não foi possível renovar a sessão do Dropbox ({status}).',

  // Demo
  'Demo vault': 'Vault de demonstração',
  'built into XkyMD': 'incluído no XkyMD',
}
