# 13. Macros, symboles et cartouches

## Macros

Une **macro** est un morceau de schéma à réutiliser : un démarrage moteur, un circuit d'arrêt d'urgence, un
départ avec variateur.

### Créer une macro

1. Sélectionnez le circuit dans le schéma (sélection par fenêtre).
2. Clic droit ▸ **Créer une macro à partir de la sélection…** (ou depuis l'onglet *Macros* de la
   bibliothèque).
3. Saisissez le nom, la catégorie et la description.

### Insérer une macro

1. Dans l'onglet **Macros** de la bibliothèque cliquez sur la macro.
2. Cliquez dans la page : le point cliqué est le coin supérieur gauche du circuit.

À l'insertion **les repères, numéros de fil, bornes, canaux API et câbles sont renumérotés** ; la bobine et
les contacts copiés ensemble restent liés. Les macros sont dans la bibliothèque personnelle, disponibles dans
tous les projets, et s'échangent sous forme de fichiers `.ecmacro` (*Fichier ▸ Importer ▸ Macros…* et le
bouton d'export dans l'onglet *Macros*).

## Éditeur de composants

L'éditeur dessine un composant à partir de zéro ou modifie un composant existant : symboles de base,
symboles personnels, composants importés de QElectroTech ou d'EPLAN, y compris les boîtes noires des
articles EDZ.

![L'éditeur de composants](../img/en/editor-simboli.png)

*Le disjoncteur-moteur 3P ouvert dans l'éditeur : à gauche les objets à ajouter, au centre le dessin avec
les points de connexion, à droite les propriétés.*

- Dans le schéma : clic droit sur le composant ▸ **Modifier le composant…**. Dans la bibliothèque :
  **Nouveau symbole…**, ou clic droit sur un symbole.
- Choisissez un objet dans le panneau de gauche et cliquez (ou faites glisser) dans le dessin :

| Groupe | Objets |
|---|---|
| *Graphisme* | ligne, polyligne (clic sur chaque sommet, double-clic ou Entrée pour terminer), rectangle, cercle, ellipse, arc, texte fixe |
| *Points de connexion* | connexion, entrée, sortie, borne : sur la grille de 4 mm, avec désignation (`13`, `A1`) et direction du fil |
| *Textes du composant* | repère, description, caractéristiques techniques, fabricant, type, référence de commande, article, fonction (=), emplacement (+), notes |

- Les **textes du composant** affichent dans le schéma les données de l'appareil (propriétés, article,
  fonction et emplacement). La description et les caractéristiques techniques placées ici ne se répètent
  pas sous le repère.
- *Sélectionner et déplacer* : clic pour sélectionner, glisser pour déplacer, **Suppr** pour supprimer. Les
  dimensions et les angles se corrigent dans le panneau de droite.
- À droite aussi le nom, la catégorie, la **lettre** CEI 81346, le **rôle** (appareil, bobine avec renvois
  croisés, contact NO/NF/inverseur, borne) et la description.
- La molette fait le zoom.

### Enregistrer

| Commande | Effet |
|---|---|
| **Enregistrer** | même nom : le symbole change dans la bibliothèque personnelle et dans **tous les composants du schéma** qui l'utilisent |
| **Enregistrer sous…** | nouveau nom : un symbole de plus dans la bibliothèque personnelle ; le schéma ne change pas |

Les symboles de base ne sont pas écrasés : *Enregistrer* crée une copie personnelle de même nom, qui les
remplace dans les composants du projet et aussi dans la bibliothèque, dans la même case : en le reprenant
dans la bibliothèque, on obtient la version modifiée. *Revenir au symbole de base* (dans l'éditeur) remet
l'original dans la bibliothèque. La boîte noire modifiée d'un article EPLAN reste le symbole de cet
article. Utilisé dans un projet, le symbole est copié dans le fichier `.ecad`.

## Retrouver les symboles dans une grande bibliothèque

- **Recherche** : en plus du nom, du dossier et de la fonction, elle cherche dans la description, le
  numéro IEC 60617, les *Mots-clés*, le fabricant et la série, et dans les **articles liés**. En tapant
  `3RT2015` ou `Siemens` on trouve le symbole utilisé par ces articles.
- **Filtres** : *Fonction* et *Fabricant* (indiqué sur le symbole ou, à défaut, celui des articles liés)
  fonctionnent avec la recherche. La racine **Par fabricant** de l'arbre regroupe les symboles par
  fabricant et série.
- **Ordre** : *Par dossiers* (par défaut), *Utilisés récemment*, *Les plus utilisés dans le projet*,
  *Modifiés récemment*, *Jamais utilisés dans le projet*.
- **Dans l'éditeur de symbole** : *Mots-clés* (séparés par des virgules), *Fabricant* et *Série*, à
  n'utiliser que pour les symboles d'un fabricant (par exemple la face avant d'une carte PLC). Les codes
  des fabricants vont sur les articles : le cadre **Articles liés** liste ceux qui utilisent le symbole
  et *Lier des articles existants…* ouvre la liste des articles de la bibliothèque, avec
  recherche, pour en choisir un ou plusieurs ; *Nouvel article lié…* en crée un avec code, fabricant et
  description ; la ✕ à côté d'un article le délie.
- **Contrôler la bibliothèque…** (menu de la *Bibliothèque personnelle* ou fenêtre de la communauté) :
  liste les symboles sans fonction, sans points de connexion, sans description ou en double. *Attribuer
  les fonctions proposées* les complète en une fois, *Unifier les doublons…* les regroupe, *Édition*
  ouvre l'éditeur.

## Bibliothèque de la communauté

La bibliothèque [OpenWiring-library](https://github.com/elconfa/OpenWiring-library) rassemble des
**symboles**, des **cartouches** et des **articles** partagés par les utilisateurs, sous licence
**CC BY 4.0**, dans des dossiers séparés (`symbols/`, `titleblocks/`, `parts/`). La galerie se trouve sur
[elconfa.com/OpenWiring-library](https://elconfa.com/OpenWiring-library/).

Elle s'ouvre avec *Bibliothèque de la communauté…* dans la bibliothèque de symboles, dans la vue
*Articles* ou avec *Communauté…* à côté des cartouches dans les propriétés de la page. En haut on choisit
*Télécharger* ou *Partager* et le type : *Symboles*, *Cartouches*, *Articles*.

**Télécharger.** Les éléments nouveaux et ceux mis à jour par rapport aux vôtres sont listés, avec aperçu,
auteur, recherche et filtre par fabricant. *Installer* :
- les **symboles** vont dans le dossier **Communauté** de la bibliothèque personnelle ; si vous avez
  modifié un symbole installé et qu'une nouvelle version sort, elle s'installe comme copie ;
- les **cartouches** s'ajoutent aux cartouches personnels ;
- les **articles** s'ajoutent à la bibliothèque d'articles et apportent leur symbole lié. Un code que
  vous avez déjà n'est pas écrasé.

Aucun compte GitHub n'est nécessaire. Les éléments sont fournis tels quels : vérifiez-les avant de les
utiliser, et les données des articles sur la documentation du fabricant.

**Partager.** *Partager dans la communauté…* (dans la bibliothèque) ou *Partager…* (dans l'éditeur de
symbole) liste, pour chaque type, les éléments créés ou modifiés par vous qui ne sont pas encore dans la
bibliothèque ; le choix reste en changeant de type et tout s'envoie ensemble. Saisissez le nom de
l'auteur, cochez la **déclaration** et choisissez comment envoyer :

- **Depuis le navigateur** : l'application copie le texte dans le presse-papiers et ouvre le formulaire
  *New submission* sur GitHub. Collez, cochez la déclaration et envoyez. Il suffit d'un compte GitHub dans
  le navigateur.
- **Avec le compte GitHub relié** : *Relier le compte GitHub…* affiche un code à saisir sur la page de
  GitHub ; après l'autorisation, l'application crée elle-même la pull request. La clé d'accès est
  chiffrée par le système ; *Délier* la supprime.

Chaque envoi est contrôlé automatiquement (format, licence, doublons) et n'entre dans la bibliothèque
qu'après l'approbation du responsable.

**Modifications ultérieures.** Un élément envoyé reste lié à sa copie dans la bibliothèque : tant qu'il n'est
pas approuvé il apparaît comme *envoyé, en attente d'approbation* ; si vous le modifiez ensuite, il apparaît
comme *modifié* et s'envoie comme **mise à jour** du même élément, pas comme un nouveau. Il en va de même
pour les éléments installés depuis la communauté et modifiés par vous ; si l'auteur est quelqu'un d'autre,
votre version entre comme nouvel élément.

**Ce qui peut être partagé.**
- **Symboles** dessinés par vous. Ceux importés d'EPLAN ou des catalogues de fabricants (EDZ, EPLAN Data
  Portal, DXF), de QElectroTech ou de schémas PDF ne peuvent pas être envoyés : l'application les affiche
  en gris avec le motif ; dans les propriétés du symbole leur provenance est en lecture seule. Pour les
  autres symboles, *Référence / provenance* est un champ libre pour le document d'où vous avez tiré les
  données (par exemple le manuel et la page) : il accompagne le symbole dans la bibliothèque. Un DXF que vous avez dessiné vous-même (par exemple dans AutoCAD) peut être
  partagé si vous choisissez *mon propre dessin DXF (pas d'un fabricant)* à l'import ; le choix se modifie
  aussi dans *Provenance* des propriétés du symbole.
- **Cartouches** dessinés par vous, sans logo, noms de sociétés ni données des clients : l'application
  affiche les textes fixes à vérifier. Les cartouches inclus dans le programme ne s'envoient pas.
- **Articles** écrits par vous : on envoie code, fabricant, type, description, dimensions, usage des
  bornes et symbole lié, **jamais** de prix, fournisseurs, photos, fiches techniques ou attributs des
  catalogues. Les articles importés d'EDZ, XML, tarifs ou Excel ne peuvent pas être envoyés. Un article
  lié à un symbole personnel apporte le symbole, s'il peut être partagé.

**Celui qui envoie en est responsable** : il déclare avoir dessiné ou écrit les éléments ou avoir le
droit de les partager. Le responsable de la bibliothèque ne vérifie pas les droits et retire aussitôt un
élément sur signalement fondé (formulaire *Report an item* du dépôt).

## Composants de QElectroTech

*Fichier ▸ Importer ▸ Symboles QElectroTech…* (ou *Importer des composants…* dans la bibliothèque) lit les
composants de [QElectroTech](https://qelectrotech.org) : fichiers `.elmt`, projets `.qet` avec leurs
éléments, ou archives `.zip` ou `.7z` de dossiers entiers, comme la collection officielle téléchargée depuis
GitHub.

- Le graphisme est converti (lignes, rectangles, cercles, ellipses, arcs, polygones, textes) avec les bornes
  et leur nom.
- Le type devient le rôle : bobine avec renvois croisés, contact NO/NF avec numérotation automatique, borne,
  renvoi.
- La lettre du repère vient du type et du nom : disjoncteurs et sectionneurs **Q**, fusibles et relais
  thermiques **F**, bobines **K**.
- L'échelle est 10 px = 4 mm ; les bornes hors grille sont ramenées sur la grille par un court raccord, ainsi
  les fils s'y accrochent.
- Les composants restent dans la bibliothèque personnelle ; quand vous en insérez un, il est copié dans le
  projet.

> **Attention** : sur GitHub téléchargez le vrai fichier avec *Raw* ou *Download raw file*. En enregistrant
> la page web on obtient un fichier HTML qui ne contient pas le composant.

La collection de QElectroTech est © The QElectroTech team, licence CC-BY 3.0 : l'utilisation dans les
schémas est libre ; OpenWiring n'inclut pas leurs symboles, c'est vous qui les importez.

## Cartouches inclus

En plus de *Standard*, *Avec tableau des révisions* et *Compact*, le logiciel inclut six cartouches complets,
conçus pour différents types de travaux :

| Cartouche | Pour |
|---|---|
| *ISO 7200 (normatif)* | le cartouche des dessins techniques selon l'ISO 7200 |
| *Industriel détaillé* | schémas industriels, avec tableau des révisions et cases pour date, dessinateur, vérification |
| *Machine (EN 60204-1)* | équipement électrique des machines |
| *Installation civile (DM 37/08)* | installations électriques civiles, avec les données requises pour la déclaration de conformité |
| *Tableau électrique (EN 61439)* | tableaux basse tension |
| *Automatisme avec signatures* | installations d'automatisme, avec les cases de signatures |

On les choisit dans les propriétés du projet (*Cartouche ▸ Modèle*) ou dans celles d'une page. Les champs
particuliers de chaque modèle (par exemple `{campo:Matricola}`) apparaissent dans les *Propriétés du projet*,
prêts à remplir. Pour chaque cartouche inclus on peut choisir *Personnaliser…* et partir de ce dessin.

## Cartouches personnalisés

On peut aussi dessiner le cartouche de sa propre société.

![L'éditeur de cartouches](../img/en/editor-cartiglio.png)

*Le cartouche standard ouvert dans l'éditeur, avec la liste des marqueurs à droite.*

1. *Projet ▸ Cartouche : personnaliser ou dessiner…*, ou *Personnaliser…* / *Nouveau…* dans les propriétés
   du projet.
2. Dessinez avec des lignes, rectangles, cercles, textes et la **zone du logo**. La zone du cartouche fait
   390 × 35 mm.
3. Dans les textes utilisez les **marqueurs** : un clic sur un marqueur de la liste l'ajoute au texte
   sélectionné.
4. *Aperçu avec les données* montre le cartouche rempli avec les données du projet.
5. **Enregistrer et utiliser dans le projet**.

### Marqueurs

| Marqueur | Valeur |
|---|---|
| `{ditta}`, `{indirizzo}` | société et adresse |
| `{progetto}`, `{descrizione}`, `{cliente}`, `{autore}`, `{data}`, `{disegno}`, `{revisione}` | données du projet |
| `{pagina}`, `{titolo}` | numéro et titre de la page |
| `{n}`, `{totale}` | position de la page et nombre de pages (`{n}/{totale}`) |
| `{luogo}`, `{luogo_nome}` | emplacement de la page |
| `{campo1}`, `{campo:Commessa}` | champs supplémentaires |
| `{prop:Ditta.Commessa}` | propriété définie par l'utilisateur du projet ou de la page ([chapitre 4](04-progetto-e-pagine.md#propriétés-définies-par-lutilisateur)) |
| `{rev1.indice}`, `{rev1.descrizione}`… | dernières révisions |

Une valeur de secours s'écrit après une barre : `{cliente|—}`. Elle peut contenir à son tour un marqueur :
`{campo:Macchina|{progetto}}` écrit le champ *Macchina* et, s'il est vide, le nom du projet. Un texte dont tous les marqueurs sont vides
n'est pas imprimé.

### Importer un cartouche depuis un DXF

**Importer DXF…** dans l'éditeur amène dans le modèle un cartouche dessiné dans AutoCAD ou un autre CAO :
lignes, polylignes, cercles, arcs, textes et blocs. Les attributs deviennent des marqueurs (PROGETTO →
`{progetto}`, DATA → `{data}`, FOGLIO → `{pagina}`…). S'il est plus grand que la zone du cartouche, il est
réduit à l'échelle.

Les cartouches enregistrés restent dans la bibliothèque personnelle pour tous les projets et sont copiés dans
le fichier du projet. Chaque page peut utiliser un cartouche différent ; le cartouche vaut à l'écran, dans le
PDF et dans le DXF.
