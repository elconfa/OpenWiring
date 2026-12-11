# Code signing policy

*Italiano più sotto · [Italian below](#politica-di-firma-del-codice)*

Free code signing provided by [SignPath.io](https://about.signpath.io), certificate by [SignPath Foundation](https://signpath.org).

> **Status:** the application to the SignPath Foundation open-source program is in progress. Until it is
> approved, OpenWiring releases are **not signed**; this page describes the rules that will apply to signed
> releases.

## What is signed
- Only the Windows binaries of OpenWiring **built from the source code of this repository** by the public
  [Release workflow](.github/workflows/release.yml) on GitHub Actions, from a version tag (`vX.Y.Z`).
- Nothing built on a personal computer is signed. Every build log is public in the *Actions* tab.
- Signed files keep the product name **OpenWiring** and the version of the tag in their metadata.
- Every release also carries `SHA256SUMS.txt` and a GitHub build provenance attestation
  (`gh attestation verify <file> -R elconfa/OpenWiring`), see [Verificare il download](README.md#verificare-il-download).

## Team roles
| Role | Members |
|---|---|
| Committers and reviewers | [@elconfa](https://github.com/elconfa) (owner and maintainer) |
| Approvers | [@elconfa](https://github.com/elconfa) |

- **Committers** may change the source code directly. Changes proposed by anyone else (pull requests) are
  **reviewed by a committer** before being merged; CI checks (type check, tests, build) must pass.
- **Approvers** approve **each signing request manually**; no release is signed automatically.
- All team members use **multi-factor authentication** on GitHub and on SignPath.

## Privacy
OpenWiring does not collect or send any personal data or project data to the developers. See the
[privacy policy](PRIVACY.md) for the only network connections the program makes (update check, AI
assistant, community library, all optional or started by the user).

## Reporting
Suspicious signed files or violations of this policy can be reported by opening an
[issue](https://github.com/elconfa/OpenWiring/issues) or to SignPath at support@signpath.io.

---

# Politica di firma del codice

Firma del codice gratuita fornita da [SignPath.io](https://about.signpath.io), certificato di [SignPath Foundation](https://signpath.org).

> **Stato:** la richiesta al programma open source di SignPath Foundation è in corso. Finché non è approvata
> le versioni di OpenWiring **non sono firmate**; questa pagina descrive le regole delle versioni firmate.

- **Cosa si firma:** solo i file Windows di OpenWiring **compilati dal codice di questo repository** dal flusso
  pubblico [Release](.github/workflows/release.yml) di GitHub Actions, a partire da un tag di versione. Niente
  di compilato su un computer personale; i log di ogni compilazione sono pubblici nella scheda *Actions*.
- **Ruoli:** autore, revisore e approvatore è [@elconfa](https://github.com/elconfa). Le modifiche proposte da
  altri (pull request) vengono riviste prima dell'unione; ogni richiesta di firma è approvata a mano.
- **Sicurezza degli account:** verifica in due passaggi su GitHub e su SignPath.
- **Privacy:** vedi l'[informativa sulla privacy](PRIVACY.md).
