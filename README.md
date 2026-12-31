# Wordtopia – versie 0.1.5

Een Engelse woordjes-app in pixelstijl voor op Android (gsm en tablet), gebouwd als Progressive Web App.
Deze versie bevat wereld 1, **Pixel Village**: 50 woorden in 6 hoofdstukken, met vier soorten oefeningen
(Luister & kies, Lees & kies, Prent & woord, Memory), sterren, niveaus, een woordenboek, een eigen avatar,
een ouderhoek en synchronisatie via GitHub.

## 1. De twee repositories aanmaken

1. Ga naar <https://github.com/new>.
2. Maak **`wordtopia`** aan, **Public**. Hier komt de app.
3. Maak **`wordtopia-data`** aan, **Private**, en vink *Add a README file* aan (dan is de repository niet leeg).
   Hier komt alleen het voortgangsbestand `progress.json`; de app maakt dat zelf aan.

## 2. De app online zetten (GitHub Pages)

1. Open `lwbcrbo/wordtopia` → **Add file → Upload files**.
2. Sleep de **inhoud** van deze map erin (dus `index.html`, `sw.js`, `manifest.webmanifest` en de mappen
   `css`, `js`, `fonts`, `icons`, `audio`, `tools`). → **Commit changes**.
3. Ga naar **Settings → Pages**. Kies bij *Source*: **Deploy from a branch**, branch **main**, map **/ (root)** → **Save**.
4. Na een minuutje staat de app op: **https://lwbcrbo.github.io/wordtopia/**

## 3. De sleutel (token) voor de voortgang

1. Ga naar <https://github.com/settings/personal-access-tokens/new> (fine-grained token).
2. Naam: `Wordtopia`. Vervaldatum: bv. 1 jaar.
3. *Repository access*: **Only select repositories** → kies **`wordtopia-data`**.
4. *Permissions → Repository permissions → Contents*: **Read and write**. Verder niets.
5. **Generate token** en kopieer de code (begint met `github_pat_`).

Die sleutel kan enkel `wordtopia-data` lezen en schrijven; aan de rest van je account kan hij niet.

## 4. Installeren op de gsm en de tablet

Op elk toestel:

1. Open **https://lwbcrbo.github.io/wordtopia/** in **Chrome**.
2. Menu (⋮) → **Toevoegen aan startscherm** → **Installeren**. Wordtopia staat nu als app op het startscherm.
3. Open de app, laat je dochter haar figuurtje maken.
4. Tik onderaan op **Ouderhoek**, geef het wachtwoord in, plak het token bij *Synchronisatie met GitHub*
   → **Opslaan en synchroniseren**.

De voortgang wordt na elke oefening op het toestel bewaard. Naar GitHub gaat ze bij het opstarten,
na elke ronde, bij het sluiten van de app en uiterlijk een minuut na een wijziging.
Speelde ze op beide toestellen zonder internet, dan voegt de app alles samen (per woord de beste stand).

## 5. Casten naar de tv

Open de app op gsm of tablet → trek het snelmenu van Android naar beneden → **Scherm casten**
(of *Smart View* op Samsung) → kies de Chromecast of Google TV.

## 6. De stemmen (Piper: Alba en Nathalie)

Zonder opnames gebruikt de app de voorleesstem van het toestel (Engels-Brits en Nederlands-België).
De echte stemmen maak je één keer aan met Piper:

```bash
pip install piper-tts        # en zorg dat node en ffmpeg geïnstalleerd zijn
python3 tools/generate_audio.py
```

- Engelse woorden en zinnen: `en_GB-alba-medium`, op normale snelheid (trager kan met `--word-speed 1.1`).
  Andere stem proberen: `--en-voice en_GB-alan-medium` of `--en-voice en_GB-cori-high`.
- Lumo: `nl_BE-nathalie-medium`.

Het script schrijft `audio/en`, `audio/sentence`, `audio/nl` en `audio/index.json`.
Upload die naar de repository en **verhoog `VERSION` in `sw.js`** (bv. `wordtopia-0.1.1`),
anders blijven de toestellen de oude versie gebruiken.

## Thema's en eindronde

- **Speel een ronde**: gemengde ronde met herhaling en nieuwe woorden (maximaal 16 nieuwe woorden per dag).
- **Tik op een thema**: *Oefen dit thema* geeft een ronde met enkel woorden van dat thema (ook nieuwe, los van het
  daglimiet). *Eindronde* vraagt elk woord van het thema één keer, met alle soorten oefeningen. Bij minstens 80% juist
  is het thema afgewerkt (🏆) en tellen de juiste woorden als gekend.

## Ouderhoek

- **Wachtwoord**: de ouderhoek is beveiligd met een wachtwoord. In de code staat enkel een SHA-256-hash, nooit het
  wachtwoord zelf. Wijzigen kan in de ouderhoek; het nieuwe wachtwoord gaat mee met de synchronisatie (privé-repository).
  Het houdt een kind tegen, maar is geen echte beveiliging: de app draait volledig in de browser.
- **Terugzetten**: voor elke ronde en bij het begin van elk hoofdstuk bewaart de app een momentopname (de laatste 15 rondes,
  alle hoofdstukken). In de ouderhoek kies je een moment en zet je de voortgang terug. Figuurtje, instellingen en speeltijd
  blijven. Ook terugzetten zelf kan je terugdraaien.
- **Helemaal opnieuw beginnen**: wist alles behalve instellingen en token, ook op GitHub en het andere toestel.

## Hoe de app werkt

- **Gekend woord**: op 3 verschillende dagen juist, in minstens 3 soorten oefeningen.
- **Herhaling**: elk woord zit in een doos 1–5. Juist = een doos verder (komt later terug), fout = terug naar doos 1.
  Per dag schuift een woord hoogstens één doos op.
- **Moeilijkheid**: bij een score boven 90% komen er 5 nieuwe woorden per ronde, onder 70% maar 2.
  Zijn er 12 woorden die nog niet goed zitten, dan komen er even geen nieuwe bij.
- **Sterren per ronde**: 1 ster vanaf 60%, 2 vanaf 80%, 3 bij alles juist. Snelheid telt nooit mee.
- **Tijd**: ze speelt zo lang ze wil en kan altijd stoppen (✕). Na het ingestelde maximum (standaard 30 minuten
  per dag) start er geen nieuwe ronde meer. Het woordenboek blijft open.
- **Bewust niet**: geen timers, geen meldingen, geen streaks, geen willekeurige beloningen, geen advertenties.

## Bestanden

| Bestand | Inhoud |
| --- | --- |
| `js/content.js` | woorden, zinnen, hoofdstukken, wat Lumo zegt, niveaus |
| `js/engine.js` | leermotor, herhaling, sterren, samenvoegen bij synchronisatie |
| `js/app.js` | schermen en oefeningen |
| `js/pixel.js` | pixelprenten, Lumo en de avatar |
| `js/audio.js` | opnames afspelen, terugvallen op de voorleesstem, geluidjes |
| `js/sync.js` | synchronisatie met `lwbcrbo/wordtopia-data` |
| `sw.js` | offline werken |
| `tools/generate_audio.py` | opnames maken met Piper |

Lettertypes: Andika en Press Start 2P (SIL Open Font License). Stemmen: Piper (MIT).
