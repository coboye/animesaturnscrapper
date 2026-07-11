# Grabber - AnimeSaturn Native Messaging

Questo progetto integra uno scraper Node.js con un’estensione Chrome e un host nativo Windows. L’estensione legge l’URL della scheda attiva, lo invia al native messaging host e visualizza:

- lo stato di avanzamento della risoluzione degli episodi
- i log di debug
- il riepilogo dei link finali trovati
- i pulsanti per scaricare la lista link o copiarla negli appunti

## Contenuto del progetto

- `main.js` – script principale che risolve i link da AnimeSaturn e supporta la modalità `--native`
- `chrome-extension/manifest.json` – manifest dell’estensione Chrome
- `chrome-extension/popup.html` – interfaccia dell’estensione
- `chrome-extension/popup.js` – logica dell’estensione e gestione del native messaging
- `native_host.js` – host nativo che riceve il messaggio da Chrome e avvia `npm start -- <url> --native`
- `native_host.cmd` – wrapper Windows per avviare `native_host.js`
- `native-messaging-host.json` – manifest del native messaging host
- `register-native-host.reg` – file `.reg` per registrare il native host in Windows

## Prerequisiti

- Windows
- Chrome o browser Chromium-based
- Node.js installato
- dipendenze installate con `npm install`

## Installazione

Apri PowerShell nella cartella `g:\Workspace\animesaturnscrapper` e esegui:

```powershell
npm install
```

## Caricare l’estensione Chrome

1. Apri Chrome e vai su `chrome://extensions/`
2. Attiva la `Modalità sviluppatore`
3. Clicca su `Carica estensione non pacchettizzata`
4. Seleziona la cartella `g:\Workspace\animesaturnscrapper\chrome-extension`

## Configurare il native messaging host

1. Apri `chrome://extensions/` e copia l’ID dell’estensione caricata
2. Apri `native-messaging-host.json`
3. Sostituisci l’origin hardcoded in `allowed_origins` con l’ID dell’estensione:

```json
"allowed_origins": [
  "chrome-extension://<EXTENSION_ID>/"
]
```

4. Verifica che il percorso in `register-native-host.reg` punti a `G:\Workspace\animesaturnscrapper\native-messaging-host.json`
5. Esegui un doppio clic su `register-native-host.reg`
6. Conferma per importare la chiave nel Registro di sistema

> Nota: il manifest viene registrato sotto `HKCU\Software\Google\Chrome\NativeMessagingHosts\com.animesaturn.grabber`

## Uso dell’estensione

1. Apri una scheda con una pagina AnimeSaturn valida
2. Clicca sull’icona dell’estensione
3. Clicca su `Run grabber`
4. Attendi che la progress bar si aggiorni
5. Usa i pulsanti per scaricare il file DLC o copiare i link negli appunti

## Comportamento della modalità nativa

- `native_host.js` avvia `npm start -- <url> --native`
- `main.js` in `--native` non scrive negli appunti localmente
- l’estensione riceve i messaggi di progressione e i link finali
- il file DLC viene generato nel browser con i link risolti

## Uso da riga di comando

Se vuoi eseguire lo script direttamente da Windows senza l’estensione:

```powershell
npm start -- "<URL>"
```

Per abilitare la modalità nativa manualmente:

```powershell
npm start -- "<URL>" --native
```

## Debug e controllo

- Se l’estensione mostra errore, controlla che `native_host.cmd` punti a `native_host.js`
- Assicurati che Node.js sia nel `PATH`
- Verifica che l’ID dell’estensione in `native-messaging-host.json` sia corretto
- Controlla la console di Chrome per errori dell’estensione e i log del native host

## Note

- L’estensione ora non usa alcun campo `Server`
- `main.js` emette i marker `__PROGRESS__`, `__LOG__` e `__RESULT__` in modalità nativa
- `chrome-extension/popup.js` mostra i log, le progressioni e abilita il download della lista link
- `main.js` non copia negli appunti quando eseguito dalla estensione in modalità nativa; il copy-to-clipboard è gestito dall’interfaccia
- Il file DLC generato è una semplice lista di URL; se JDownloader non lo riconosce, puoi rinominarlo in `.txt` e importarlo come lista di link.

## Documentazione aggiuntiva

- `PROJECT_OVERVIEW.md` offre una panoramica dell’architettura del progetto.
- `copilot-instructions.md` contiene linee guida per future modifiche e per un agente Copilot.
