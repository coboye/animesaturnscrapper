const consoleEl = document.getElementById('console');
const progressContainer = document.getElementById('progress-container');
const progressBar = document.getElementById('progress-bar');
const progressText = document.getElementById('progress-text');
const runButton = document.getElementById('run-button');
const toggleLogButton = document.getElementById('toggle-log-button');
const downloadLinksButton = document.getElementById('download-links-button');
const copyLinksButton = document.getElementById('copy-links-button');
const summaryCard = document.getElementById('summary-card');
const summaryText = document.getElementById('summary-text');
const spinner = document.getElementById('spinner');

let nativePort;
let finalLinks = [];
let logVisible = false;
let totalEpisodes = 0;
const locale = (navigator.languages && navigator.languages[0] || navigator.language || '').toLowerCase().startsWith('it') ? 'it' : 'en';
const strings = {
  en: {
    title: 'Grabber',
    currentUrl: 'Current URL',
    runGrabber: 'Run grabber',
    showLog: 'Show log',
    hideLog: 'Hide log',
    finalLinks: 'Final links',
    downloadLinks: 'Download link list',
    copyLinks: 'Copy links to clipboard',
    episodeProgress: (current, total) => `Episode ${current} of ${total}`,
    startingProgress: 'Starting...',
    noLinksDlc: 'No links available to create DLC.',
    dlcCreated: 'DLC file created successfully.',
    noFinalLinks: 'No final links found.',
    summaryTitle: 'Summary',
    summaryText: (found, total) => `${found} links resolved out of ${total} episodes.`,
    noUrl: 'No URL available. Aborting.',
    startingSession: 'Starting native host session...',
    targetUrl: (url) => `Target URL: ${url}`,
    nativeDisconnected: 'Native port disconnected.',
    malformedMessage: 'Received malformed native message.',
    missingActiveTab: 'Unable to get the active tab.',
  },
  it: {
    title: 'Grabber',
    currentUrl: 'URL corrente',
    runGrabber: 'Avvia grabber',
    showLog: 'Mostra log',
    hideLog: 'Nascondi log',
    finalLinks: 'Link finali',
    downloadLinks: 'Scarica lista link',
    copyLinks: 'Copia link negli appunti',
    episodeProgress: (current, total) => `Episodio ${current} di ${total}`,
    startingProgress: 'Avvio...',
    noLinksDlc: 'Nessun link disponibile per creare il DLC.',
    dlcCreated: 'File DLC creato con successo.',
    noFinalLinks: 'Nessun link finale trovato.',
    summaryTitle: 'Riepilogo',
    summaryText: (found, total) => `${found} link risolti su ${total} episodi.`,
    noUrl: 'Nessuna URL disponibile. Interrotto.',
    startingSession: 'Avvio della sessione native host...',
    targetUrl: (url) => `URL obiettivo: ${url}`,
    nativeDisconnected: 'Porta nativa disconnessa.',
    malformedMessage: 'Ricevuto messaggio nativo malformato.',
    missingActiveTab: 'Impossibile ottenere la scheda attiva.',
  },
};

function t(key, ...args) {
  const value = strings[locale][key] || strings.en[key];
  return typeof value === 'function' ? value(...args) : value;
}

function appendLog(message, type = 'info') {
  const line = document.createElement('div');
  line.className = `log-line ${type}`;
  line.textContent = message;
  consoleEl.appendChild(line);
  consoleEl.scrollTop = consoleEl.scrollHeight;
}

function setLoading(isLoading) {
  runButton.disabled = isLoading;
  progressContainer.style.display = isLoading ? 'block' : 'none';
  progressText.style.display = isLoading ? 'block' : 'none';
  spinner.style.display = isLoading ? 'block' : 'none';
}

function updateProgress(current, total) {
  const percent = total > 0 ? Math.round((current / total) * 100) : 0;
  progressBar.style.width = `${percent}%`;
  progressText.textContent = current > 0 ? t('episodeProgress', current, total) : t('startingProgress');
}

function createLinksFile(links) {
  if (!links.length) {
    appendLog(t('noLinksDlc'), 'error');
    return;
  }

  const content = links.join('\r\n');
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = 'animesaturn-links.txt';
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
  appendLog(t('dlcCreated'), 'success');
}

function copyLinksToClipboard(links) {
  if (!links.length) {
    appendLog(t('noLinksDlc'), 'error');
    return;
  }
  navigator.clipboard.writeText(links.join('\r\n')).then(() => {
    appendLog(t('copyLinks') + ' OK.', 'success');
  }).catch((err) => {
    appendLog(`Clipboard error: ${err.message}`, 'error');
  });
}

function updateUiStrings() {
  document.title = t('title');
  const header = document.querySelector('.header-text');
  if (header) {
    header.textContent = t('title');
  }
  const label = document.querySelector('label');
  if (label) {
    const input = label.querySelector('input');
    label.firstChild.textContent = `${t('currentUrl')}\n`;
    if (input) {
      label.appendChild(input);
    }
  }
  runButton.textContent = t('runGrabber');
  toggleLogButton.textContent = t('showLog');
  const summaryTitle = document.querySelector('#summary-card h2');
  if (summaryTitle) {
    summaryTitle.textContent = t('summaryTitle');
  }
  downloadLinksButton.textContent = t('downloadLinks');
  copyLinksButton.textContent = t('copyLinks');
}

function showFinalLinks(links) {
  finalLinks = links || [];
  summaryCard.style.display = 'block';
  summaryText.textContent = t('summaryText', finalLinks.length, totalEpisodes);
  downloadLinksButton.disabled = finalLinks.length === 0;
  copyLinksButton.disabled = finalLinks.length === 0;
}

function connectNative() {
  if (nativePort) {
    nativePort.disconnect();
  }

  nativePort = chrome.runtime.connectNative('com.animesaturn.grabber');

  nativePort.onMessage.addListener((message) => {
    if (!message || typeof message !== 'object') {
      appendLog(t('malformedMessage'), 'error');
      return;
    }

    if (message.type === 'progress') {
      totalEpisodes = message.total || totalEpisodes;
      updateProgress(message.current || 0, totalEpisodes);
      return;
    }

    if (message.type === 'result') {
      appendLog(t('startingSession'), 'success');
      showFinalLinks(Array.isArray(message.links) ? message.links : []);
      setLoading(false);
      return;
    }

    if (message.type === 'log') {
      appendLog(message.message, 'info');
      return;
    }

    if (message.type === 'error') {
      appendLog(`Errore: ${message.error}`, 'error');
      setLoading(false);
      return;
    }

    if (message.type === 'done') {
      if (!message.success) {
        appendLog(`Native host terminato con codice ${message.code}`, 'error');
      } else if (!finalLinks.length) {
        appendLog(t('noFinalLinks'), 'error');
      }
      setLoading(false);
      return;
    }
  });

  nativePort.onDisconnect.addListener(() => {
    if (chrome.runtime.lastError) {
      appendLog(`${t('nativeDisconnected')}: ${chrome.runtime.lastError.message}`, 'error');
    } else {
      appendLog(t('nativeDisconnected'), 'system');
    }
    setLoading(false);
  });
}

function setCurrentUrl(url) {
  const field = document.getElementById('url');
  field.value = url || '';
  appendLog(`${t('currentUrl')}: ${field.value}`, 'system');
}

function queryActiveTab(callback) {
  chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
    if (tabs && tabs[0]) {
      callback(tabs[0]);
      return;
    }
    chrome.tabs.query({ active: true, lastFocusedWindow: true }, (fallbackTabs) => {
      callback(fallbackTabs && fallbackTabs[0] ? fallbackTabs[0] : null);
    });
  });
}

function loadTabUrl() {
  queryActiveTab((tab) => {
    if (!tab) {
      appendLog(t('missingActiveTab'), 'error');
      return;
    }
    setCurrentUrl(tab.url || '');
  });
}

function refreshTabUrl() {
  return new Promise((resolve) => {
    queryActiveTab((tab) => {
      if (!tab) {
        resolve('');
        return;
      }
      const url = tab.url || '';
      setCurrentUrl(url);
      resolve(url);
    });
  });
}

document.addEventListener('DOMContentLoaded', () => {
  updateUiStrings();
  copyLinksButton.disabled = true;
  copyLinksButton.addEventListener('click', () => copyLinksToClipboard(finalLinks));
  loadTabUrl();
  window.addEventListener('focus', loadTabUrl);
});

document.getElementById('grab-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  const url = document.getElementById('url').value.trim();

  consoleEl.innerHTML = '';
  summaryCard.style.display = 'none';
  downloadLinksButton.disabled = true;
  copyLinksButton.disabled = true;
  finalLinks = [];
  totalEpisodes = 0;
  progressBar.style.width = '0%';
  progressText.textContent = '';
  summaryText.textContent = '';
  setLoading(true);

  const currentUrl = await refreshTabUrl();
  if (currentUrl) {
    document.getElementById('url').value = currentUrl;
  }

  const finalUrl = document.getElementById('url').value.trim();
  if (!finalUrl) {
    appendLog(t('noUrl'), 'error');
    setLoading(false);
    return;
  }

  connectNative();
  consoleEl.style.display = logVisible ? 'block' : 'none';
  appendLog(t('startingSession'), 'system');
  appendLog(t('targetUrl', finalUrl), 'info');
  nativePort.postMessage({ url: finalUrl });
});

document.getElementById('toggle-log-button').addEventListener('click', () => {
  logVisible = !logVisible;
  consoleEl.style.display = logVisible ? 'block' : 'none';
  document.getElementById('toggle-log-button').textContent = logVisible ? t('hideLog') : t('showLog');
});

downloadLinksButton.addEventListener('click', () => {
  createLinksFile(finalLinks);
});
