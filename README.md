# Facebook Banner Maker PWA

Web app installabile e offline-first per Chrome OS e macOS.

## Avvio locale

```bash
cd facebook-banner-maker-pwa
./scripts/start_macos.sh
```

Apri `http://127.0.0.1:4174`.

## Installazione macOS

```bash
cd facebook-banner-maker-pwa
./scripts/install_macos.sh
```

Lo script crea `~/Applications/Facebook Banner Maker.app` usando l'icona `.icns` della versione `facebook-banner-maker-python-v0.7`.

Per installare in `/Applications`:

```bash
DEST_DIR=/Applications ./scripts/install_macos.sh
```

## Avvio Chrome OS

Nell'ambiente Linux di Chrome OS:

```bash
cd facebook-banner-maker-pwa
./scripts/start_chromeos.sh
```

Se il browser non si apre automaticamente, apri Chrome su `http://127.0.0.1:4174`.

## Installazione

- Chrome OS/macOS Chrome: usa il pulsante `Installa` nella barra indirizzi o il pulsante in app, quando disponibile.
- macOS Safari: `File > Aggiungi al Dock`.

La PWA renderizza i banner nel browser con Canvas, quindi anteprima ed export PNG funzionano anche senza rete dopo il primo caricamento.
