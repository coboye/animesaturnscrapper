const puppeteer = require('puppeteer');
const clipboard = require('node-clipboardy');
const fs = require('node:fs');
const DEBUG = true;
const rawArgs = process.argv.slice(2);
const nativeMode = rawArgs.includes('--native');
const args = rawArgs.filter((arg) => arg !== '--native');

function debug(...args) {
  if (!DEBUG) return;
  const message = args.map((arg) => (typeof arg === 'string' ? arg : JSON.stringify(arg))).join(' ');
  if (nativeMode) {
    nativeStdout(`__LOG__${message}`);
  } else {
    console.debug(...args);
  }
}

function delay(ms) { return new Promise((resolve) => setTimeout(resolve, ms)); }
async function retryUntilValue(fn, { retries = 3, delayMs = 500 } = {}) {
  let lastResult;
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      lastResult = await fn(attempt);
      if (lastResult) {
        return lastResult;
      }
    } catch (err) {
      debug('Retry error:', err.message || err);
    }

    if (attempt < retries) {
      await delay(delayMs);
    }
  }
  return lastResult;
}

async function safeGoto(page, href, description) {
  const options = { waitUntil: 'domcontentloaded', timeout: 30000 };
  try {
    logNative(`Loading ${description}`);
    await page.goto(href, options);
    return true;
  } catch (err) {
    debug(`Safe goto failed (${description}):`, err.message || err);
    try {
      await page.goto(href, { waitUntil: 'load', timeout: 30000 });
      return true;
    } catch (fallbackErr) {
      debug(`Fallback goto failed (${description}):`, fallbackErr.message || fallbackErr);
      throw fallbackErr;
    }
  }
}

if (args.length === 0) {
  console.error('Expected at least one argument!');
  process.exit(1);
}

let url = new URL(args[0]);
if (/\.url$/.test(url.href)) {
  const data = fs.readFileSync(url.href, 'utf8');
  url = new URL(data.match(/.*URL=(.*)$/m).pop());
}

function nativeStdout(message) {
  process.stdout.write(`${message}\n`);
}

function logNative(message) {
  if (nativeMode) {
    nativeStdout(`__LOG__${message}`);
  } else {
    console.log(message);
  }
}

function progressNative(current, total) {
  if (nativeMode) {
    nativeStdout(`__PROGRESS__${current}/${total}`);
  }
}

function resultNative(links) {
  if (nativeMode) {
    nativeStdout(`__RESULT__${JSON.stringify({ links })}`);
  }
}

async function episode(browser, href) {
  const pageEpisode = await browser.newPage();
  try {
    await safeGoto(pageEpisode, href, 'episode page');
    await pageEpisode.waitForSelector('a.ept-btn.ept-btn--play', { timeout: 15000 }).catch(() => null);
    const link = await pageEpisode.evaluate(() => {
      const anchor = [...document.querySelectorAll('a.ept-btn.ept-btn--play')]
        .map((a) => a.href)
        .find(Boolean);
      return anchor ? new URL(anchor).toString() : undefined;
    });

    debug('Episode page link found:', link);
    return link ? player(browser, link) : undefined;
  } catch (err) {
    debug('Episode error:', err.message || err);
    throw err;
  } finally {
    await pageEpisode.close();
  }
}

async function player(browser, href) {
  const pagePlayer = await browser.newPage();
  try {
    await safeGoto(pagePlayer, href, 'player page');
    await pagePlayer.waitForSelector('iframe#watch-iframe', { timeout: 15000 }).catch(() => null);
    const iframe = await pagePlayer.evaluate(() => {
      const frame = [...document.querySelectorAll('iframe#watch-iframe')]
        .map((a) => a.src)
        .find(Boolean);
      return frame ? new URL(frame).toString() : undefined;
    });

    debug('Player url found:', iframe);
    return iframe ? video(browser, iframe) : undefined;
  } catch (err) {
    debug('Player error:', err.message || err);
    throw err;
  } finally {
    await pagePlayer.close();
  }
}

async function resolveLinksConcurrently(browser, links, concurrency = 3) {
  const total = links.length;
  const results = new Array(total);
  const queue = links.map((href, index) => ({ href, index }));
  let completed = 0;

  async function worker() {
    while (queue.length > 0) {
      const item = queue.shift();
      if (!item) break;
      try {
        const result = await episode(browser, item.href);
        const resolved = result ? new URL(result).toString() : undefined;
        if (resolved) {
          results[item.index] = resolved;
        }
      } catch (err) {
        debug('Episode worker error:', err.message || err);
      } finally {
        completed += 1;
        progressNative(completed, total);
      }
    }
  }

  const workers = Array.from({ length: Math.min(concurrency, total) }, () => worker());
  await Promise.all(workers);
  return results.filter(Boolean);
}

async function video(browser, href) {
  const pagePlayer = await browser.newPage();
  try {
    await safeGoto(pagePlayer, href, 'video page');
    await pagePlayer.waitForSelector('video, source', { timeout: 15000 }).catch(() => null);
    const source = await pagePlayer.evaluate(() => {
      const found = [...document.querySelectorAll('video')]
        .map((a) => a.src)
        .find(Boolean);
      return found ? new URL(found).toString() : undefined;
    });

    debug('Video source found:', source);
    return source;
  } catch (err) {
    debug('Video error:', err.message || err);
    throw err;
  } finally {
    await pagePlayer.close();
  }
}

process.on('unhandledRejection', (reason) => {
  const message = reason && reason.stack ? reason.stack : String(reason);
  if (nativeMode) {
    process.stderr.write(`UnhandledRejection: ${message}\n`);
  } else {
    console.error('UnhandledRejection:', message);
  }
  process.exit(1);
});

process.on('uncaughtException', (err) => {
  const message = err && err.stack ? err.stack : String(err);
  if (nativeMode) {
    process.stderr.write(`UncaughtException: ${message}\n`);
  } else {
    console.error('UncaughtException:', message);
  }
  process.exit(1);
});

(async () => {
  logNative(`Starting grabber on ${url.href}`);
  const browser = await puppeteer.launch({ headless: 'new' });
  const page = await browser.newPage();

  logNative('Navigating to main URL');
  await safeGoto(page, url, 'main page');

  const links = await page.evaluate(() => {
    const anchors = [...document.querySelectorAll('a.ep-tile')];
    if (!anchors.length) {
      console.debug('[DEBUG] No episode anchors found with selector a.ep-tile');
    }
    return anchors.map((a) => a.href);
  });

  const total = links.length;
  progressNative(0, total);
  logNative(`Found ${total} episode links`);
  logNative('Scraping episodes in parallel');

  const finalLinks = await resolveLinksConcurrently(browser, links, 3);
  if (nativeMode) {
    resultNative(finalLinks);
    logNative(`Resolved ${finalLinks.length} links`);
  } else {
    console.log('=========== ' + finalLinks.length + ' DLC LINKS ===========');
    finalLinks.forEach((link) => console.log(link));
    console.log('====================================');
    console.log('');
    clipboard.writeSync(finalLinks.join('\r\n'));
    console.log('Copied to the clipboard!');
  }

  await browser.close();
})();