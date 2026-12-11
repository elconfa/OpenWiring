# 13. Macro, simboli e cartigli

## Macro

Una **macro** è un pezzo di schema da riusare: un avviamento motore, un circuito di emergenza, una
partenza con inverter.

### Creare una macro

1. Seleziona il circuito nello schema (selezione a riquadro).
2. Tasto destro ▸ **Crea macro dalla selezione…** (oppure dalla scheda *Macro* della libreria).
3. Scrivi nome, categoria e descrizione.

### Inserire una macro

1. Nella scheda **Macro** della libreria clicca sulla macro.
2. Clicca nella pagina: il punto cliccato è l'angolo in alto a sinistra del circuito.

All'inserimento **sigle, numeri filo, morsetti, canali PLC e cavi vengono rinumerati**; bobina e contatti
copiati insieme restano collegati. Le macro stanno nella libreria personale, disponibili in tutti i
progetti, e si scambiano come file `.ecmacro` (*File ▸ Importa ▸ Macro…* e il pulsante di export nella
scheda *Macro*).

## Editor dei componenti

L'editor disegna un componente da zero o modifica uno esistente: simboli di base, simboli personali,
componenti importati da QElectroTech o da EPLAN, anche le scatole nere degli articoli EDZ.

![L'editor dei componenti](../img/it/editor-simboli.png)

*Il salvamotore 3P aperto nell'editor: a sinistra gli oggetti da aggiungere, al centro il disegno con i
punti di connessione, a destra le proprietà.*

- Nello schema: tasto destro sul componente ▸ **Modifica il componente…**. Nella libreria:
  **Nuovo simbolo…**, oppure tasto destro su un simbolo.
- Si sceglie un oggetto nel pannello a sinistra e si clicca (o si trascina) nel disegno:

| Gruppo | Oggetti |
|---|---|
| *Grafica* | linea, polilinea (clic su ogni vertice, doppio clic o Invio per finire), rettangolo, cerchio, ellisse, arco, testo fisso |
| *Punti di connessione* | connessione, ingresso, uscita, morsetto: sulla griglia di 4 mm, con designazione (`13`, `A1`) e direzione del filo |
| *Testi del componente* | sigla, descrizione, dati tecnici, costruttore, tipo, codice ordinazione, articolo, funzione (=), luogo (+), note |

- I **testi del componente** mostrano nello schema i dati del dispositivo (proprietà, articolo, funzione e
  luogo). Descrizione e dati tecnici messi qui non si ripetono sotto la sigla.
- *Seleziona e sposta*: clic per selezionare, trascina per spostare, **Canc** per eliminare. Misure e
  angoli si correggono nel pannello a destra.
- A destra anche nome, categoria, **lettera** IEC 81346, **ruolo** (dispositivo, bobina con riferimenti
  incrociati, contatto NA/NC/in scambio, morsetto) e descrizione.
- La rotella fa lo zoom.

### Salvare

| Comando | Effetto |
|---|---|
| **Salva** | stesso nome: il simbolo cambia nella libreria personale e in **tutti i componenti dello schema** che lo usano |
| **Salva come…** | nome nuovo: un simbolo in più nella libreria personale; lo schema non cambia |

I simboli di base non si sovrascrivono: *Salva* crea una copia personale con lo stesso nome, che li
sostituisce nei componenti del progetto e anche nella libreria, nello stesso riquadro: riprendendolo dalla
libreria si usa la versione modificata. *Torna al simbolo di base* (nell'editor) rimette l'originale nella
libreria. La scatola nera modificata di un articolo EPLAN resta il simbolo
di quell'articolo. Usandolo in un progetto, il simbolo viene copiato nel file `.ecad`.

## Trovare i simboli in una libreria grande

- **Ricerca**: oltre a nome, cartella e funzione cerca nella descrizione, nel numero IEC 60617, nelle
  *Parole chiave*, in produttore e serie, e negli **articoli collegati**. Scrivendo `3RT2015` o `Siemens`
  si trova il simbolo usato da quegli articoli.
- **Filtri**: *Funzione* e *Produttore* (scritto sul simbolo o, se manca, quello degli articoli
  collegati) lavorano insieme alla ricerca. La radice **Per produttore** dell'albero raggruppa i
  simboli per produttore e serie.
- **Ordine**: *Per cartelle* (di serie), *Usati di recente*, *Più usati nel progetto*, *Modificati di
  recente*, *Mai usati nel progetto*.
- **Nell'editor del simbolo**: *Parole chiave* (separate da virgole), *Produttore* e *Serie*, da usare
  solo per i simboli di un produttore (per esempio il frontale di una scheda PLC). I codici dei
  produttori stanno sugli articoli: il riquadro **Articoli collegati** elenca quelli che usano il
  simbolo *Collega articoli esistenti…* apre l'elenco degli articoli della libreria, con
  ricerca, da cui sceglierne uno o più; *Nuovo articolo collegato…* ne crea uno con codice, produttore e
  descrizione; la ✕ accanto a un articolo lo scollega.
- **Controlla la libreria…** (menu della *Libreria personale* o finestra della comunità): elenca i
  simboli senza funzione, senza punti di connessione, senza descrizione o doppi. *Assegna le funzioni
  proposte* le completa in blocco, *Unifica i doppi…* li riunisce, *Modifica* apre l'editor.

## Libreria della comunità

La libreria [OpenWiring-library](https://github.com/elconfa/OpenWiring-library) raccoglie **simboli**,
**cartigli** e **articoli** condivisi dagli utenti, con licenza **CC BY 4.0**, in cartelle separate
(`symbols/`, `titleblocks/`, `parts/`). La galleria è su
[elconfa.com/OpenWiring-library](https://elconfa.com/OpenWiring-library/).

Si apre con *Libreria della comunità…* nella libreria dei simboli, nella vista *Articoli* o con *Comunità…*
accanto ai cartigli nelle proprietà della pagina. In alto si sceglie *Scarica* o *Condividi* e il tipo:
*Simboli*, *Cartigli*, *Articoli*.

**Scaricare.** Sono elencati gli elementi nuovi e quelli aggiornati rispetto ai tuoi, con anteprima,
autore, ricerca e filtro per produttore. *Installa*:
- i **simboli** vanno nella cartella **Comunità** della libreria personale; se hai modificato un simbolo
  installato e ne esce una versione nuova, si installa come copia e la tua resta com'è;
- i **cartigli** si aggiungono ai cartigli personali;
- gli **articoli** si aggiungono alla libreria degli articoli e portano con sé il simbolo collegato. Un
  codice che hai già non viene sovrascritto.

Non serve un account GitHub. Gli elementi sono forniti così come sono: controllali prima di usarli, e i
dati degli articoli sulla documentazione del produttore.

**Condividere.** *Condividi nella comunità…* (nella libreria) o *Condividi…* (nell'editor del simbolo)
elenca, per ogni tipo, gli elementi creati o modificati da te che non sono ancora nella comunità; la scelta
resta passando da un tipo all'altro e si invia tutto insieme. Scrivi il nome dell'autore, spunta la
**dichiarazione** e scegli come inviare:

- **Dal browser**: l'app copia il testo negli appunti e apre il modulo *Nuovo invio* su GitHub. Incolli,
  spunti la dichiarazione e invii. Serve solo un account GitHub nel browser.
- **Con l'account GitHub collegato**: *Collega l'account GitHub…* mostra un codice da scrivere nella
  pagina di GitHub; dopo l'autorizzazione l'app crea da sola la pull request. La chiave di accesso è
  cifrata dal sistema; *Scollega* la cancella.

Ogni invio è controllato in automatico (formato, licenza, doppioni) e entra nella libreria solo dopo
l'approvazione del responsabile.

**Modifiche successive.** Un elemento inviato resta collegato alla sua copia nella libreria: finché non è
approvato compare come *inviato, in attesa di approvazione*; se poi lo modifichi ricompare come
*modificato* e si invia come **aggiornamento** dello stesso elemento, non come uno nuovo. Lo stesso vale
per gli elementi installati dalla comunità e modificati da te; se l'autore è un altro, la tua versione
entra come elemento nuovo.

**Cosa si può condividere.**
- **Simboli** disegnati da te. Quelli importati da EPLAN o dai cataloghi dei produttori (EDZ, EPLAN Data
  Portal, DXF), da QElectroTech o da schemi PDF non si possono inviare: l'app li mostra in grigio con il
  motivo; nelle proprietà del simbolo la loro provenienza è in sola lettura. Per gli altri simboli
  *Riferimento / provenienza* è un campo libero dove scrivere il documento da cui hai preso i dati (per
  esempio il manuale e la pagina): accompagna il simbolo nella libreria. Un DXF disegnato da te (per esempio in AutoCAD) si può condividere se all'import scegli
  *disegno DXF mio (non di un produttore)*; la scelta si cambia anche in *Provenienza* nelle proprietà del
  simbolo.
- **Cartigli** disegnati da te, senza logo né nomi di ditte o dati dei clienti: l'app mostra i testi
  fissi da controllare. I cartigli inclusi nel programma non si inviano.
- **Articoli** scritti da te: si inviano codice, produttore, tipo, descrizione, dimensioni, uso dei
  morsetti e simbolo collegato, **mai** prezzi, fornitori, foto, schede tecniche o attributi dei cataloghi.
  Gli articoli importati da EDZ, XML, listini o Excel non si possono inviare. Un articolo collegato a un
  simbolo personale porta con sé il simbolo, se si può condividere.

**Chi invia ne è responsabile**: dichiara di aver disegnato o scritto gli elementi o di avere il diritto
di condividerli. Il responsabile della libreria non verifica i diritti e toglie subito un elemento se
riceve una segnalazione fondata (modulo *Segnalare un elemento* del repository).

## Componenti di QElectroTech

*File ▸ Importa ▸ Simboli QElectroTech…* (o *Importa componenti…* nella libreria) legge i componenti di
[QElectroTech](https://qelectrotech.org): file `.elmt`, progetti `.qet` con i loro elementi, oppure archivi
`.zip` o `.7z` di intere cartelle, come la collezione ufficiale scaricata da GitHub.

- Viene convertita la grafica (linee, rettangoli, cerchi, ellissi, archi, poligoni, testi) con i morsetti
  e il loro nome.
- Il tipo diventa il ruolo: bobina con riferimenti incrociati, contatto NA/NC con numerazione automatica,
  morsetto, rimando.
- La lettera della sigla viene dal tipo e dal nome: interruttori e sezionatori **Q**, fusibili e relè
  termici **F**, bobine **K**.
- La scala è 10 px = 4 mm; i morsetti fuori griglia vengono portati sulla griglia con un breve raccordo,
  così i fili si agganciano.
- I componenti restano nella libreria personale; quando ne inserisci uno viene copiato nel progetto.

> **Attenzione**: su GitHub scarica il file vero con *Raw* o *Download raw file*. Salvando la pagina web
> si ottiene un file HTML che non contiene il componente.

La collezione di QElectroTech è © The QElectroTech team, licenza CC-BY 3.0: l'uso negli schemi è libero;
OpenWiring non include i loro simboli, li importi tu.

## Cartigli inclusi

Oltre a *Standard*, *Con tabella revisioni* e *Compatto*, il programma include sei cartigli completi, pensati
per diversi tipi di lavoro:

| Cartiglio | Per |
|---|---|
| *ISO 7200 (normativo)* | il cartiglio dei disegni tecnici secondo ISO 7200 |
| *Industriale dettagliato* | schemi industriali, con tabella delle revisioni e riquadri per data, disegnatore, verifica |
| *Macchina (EN 60204-1)* | equipaggiamento elettrico delle macchine |
| *Impianto civile (DM 37/08)* | impianti elettrici civili, con i dati richiesti per la dichiarazione di conformità |
| *Quadro elettrico (EN 61439)* | quadri di bassa tensione |
| *Automazione con firme* | impianti di automazione, con le caselle delle firme |

Si scelgono nelle proprietà del progetto (*Cartiglio ▸ Modello*) o in quelle di una pagina. I campi particolari
di ciascun modello (per esempio `{campo:Matricola}`) compaiono nelle *Proprietà del progetto*, già pronti da
compilare. Per ogni cartiglio incluso si può scegliere *Personalizza…* e partire da quel disegno.

## Cartigli personalizzati

Si può anche disegnare il cartiglio della propria ditta.

![L'editor dei cartigli](../img/it/editor-cartiglio.png)

*Il cartiglio standard aperto nell'editor, con l'elenco dei segnaposto a destra.*

1. *Progetto ▸ Cartiglio: personalizza o disegna…*, oppure *Personalizza…* / *Nuovo…* nelle proprietà
   del progetto.
2. Disegna con linee, rettangoli, cerchi, testi e l'**area del logo**. L'area del cartiglio è 390 × 35 mm.
3. Nei testi usa i **segnaposto**: un clic su un segnaposto dell'elenco lo aggiunge al testo selezionato.
4. *Anteprima con i dati* mostra il cartiglio riempito con i dati del progetto.
5. **Salva e usa nel progetto**.

### Segnaposto

| Segnaposto | Valore |
|---|---|
| `{ditta}`, `{indirizzo}` | ditta e indirizzo |
| `{progetto}`, `{descrizione}`, `{cliente}`, `{autore}`, `{data}`, `{disegno}`, `{revisione}` | dati del progetto |
| `{pagina}`, `{titolo}` | numero e titolo della pagina |
| `{n}`, `{totale}` | posizione della pagina e numero di pagine (`{n}/{totale}`) |
| `{luogo}`, `{luogo_nome}` | luogo della pagina |
| `{campo1}`, `{campo:Commessa}` | campi aggiuntivi |
| `{prop:Ditta.Commessa}` | proprietà definita dall'utente del progetto o della pagina ([capitolo 4](04-progetto-e-pagine.md#proprietà-definite-dallutente)) |
| `{rev1.indice}`, `{rev1.descrizione}`… | ultime revisioni |

Un valore di riserva si scrive dopo una barra: `{cliente|—}`. Il valore di riserva può contenere a sua volta
un segnaposto: `{campo:Macchina|{progetto}}` scrive il campo *Macchina* e, se è vuoto, il nome del progetto. Un testo con tutti i segnaposto vuoti non
viene stampato.

### Importare un cartiglio da DXF

**Importa DXF…** nell'editor porta nel modello un cartiglio disegnato in AutoCAD o in un altro CAD: linee,
polilinee, cerchi, archi, testi e blocchi. Gli attributi diventano segnaposto (PROGETTO → `{progetto}`,
DATA → `{data}`, FOGLIO → `{pagina}`…). Se è più grande dell'area del cartiglio viene ridotto in scala.

I cartigli salvati restano nella libreria personale per tutti i progetti e vengono copiati nel file del
progetto. Ogni pagina può usare un cartiglio diverso; il cartiglio vale a schermo, nel PDF e nel DXF.
