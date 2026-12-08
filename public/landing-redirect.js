// Runs before the landing page renders (a plain script: the page's CSP
// allows no inline code).
//
// At "/", a device in Portuguese goes to "/pt/", unless it chose English
// (same "xkymd.lang" key as the app). "/pt/" never redirects by language,
// so a shared "/pt/" link stays in Portuguese. Someone signed in stays on
// the landing page too: "Open app" takes them in.
;(function () {
  try {
    if (location.pathname !== '/') return
    var lang = localStorage.getItem('xkymd.lang')
    if (lang === 'pt-PT' || (!lang && /^pt/i.test(navigator.language || ''))) {
      location.replace('/pt/' + location.hash)
    }
  } catch (e) {
    // no storage: stay on this page
  }
})()
