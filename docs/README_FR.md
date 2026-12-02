<div align="center">
  <img src="../assets/logo.svg" width="72" height="72" alt="Agy Powertools Logo" />
  <h1>Agy Powertools</h1>
  <p><strong>Plugin d'amélioration natif pour Antigravity 2.0</strong></p>
  <p>Interface multilingue, statistiques de contexte et d'utilisation, mise en page compacte, branchement et édition de conversations, multi-compte, proxy sans TUN, prise en charge SSH et WSL2</p>
  <!-- plugin-badges:start -->
  <p>
    <a href="https://github.com/WhiteBr1ck/agy-powertools/releases"><img src="https://img.shields.io/github/v/release/WhiteBr1ck/agy-powertools?label=Release&color=2563eb" height="20" alt="Release" /></a>
    <a href="https://github.com/WhiteBr1ck/agy-powertools/actions/workflows/ci.yml"><img src="https://img.shields.io/github/actions/workflow/status/WhiteBr1ck/agy-powertools/ci.yml?label=CI" height="20" alt="CI" /></a>
    <a href="../LICENSE"><img src="https://img.shields.io/github/license/WhiteBr1ck/agy-powertools?label=License&color=16a34a" height="20" alt="MIT License" /></a>
    <img src="https://img.shields.io/badge/Antigravity-2.35.0-0f172a" height="20" alt="Antigravity 2.35.0" />
    <img src="https://img.shields.io/badge/Node.js-%3E%3D22.13-339933" height="20" alt="Node.js >= 22.13" />
    <img src="https://img.shields.io/badge/Platform-Windows%20%7C%20macOS%20%7C%20Linux%20%7C%20WSL2-475569" height="20" alt="Platform" />
  </p>
  <!-- plugin-badges:end -->
  <p><a href="../README.md">简体中文</a> | <a href="README_ZH_TW.md">繁體中文</a> | <a href="../README_EN.md">English</a> | <strong>Français</strong> | <a href="README_JA.md">日本語</a> | <a href="README_KO.md">한국어</a> | <a href="README_DE.md">Deutsch</a> | <a href="README_ES.md">Español</a> | <a href="README_RU.md">Русский</a> | <a href="README_VI.md">Tiếng Việt</a> | <a href="README_PT_BR.md">Português (BR)</a> | <a href="README_TR.md">Türkçe</a></p>
  <p>
    <a href="#captures-décran">Captures d'écran</a> |
    <a href="#fonctionnalités">Fonctionnalités</a> |
    <a href="#installation">Installation</a> |
    <a href="#configuration">Configuration</a> |
    <a href="#historique-des-versions">Historique des versions</a>
  </p>
</div>

<p align="center">
  <img src="./images/hero-workspace.png" alt="Espace de travail Agy Powertools" width="100%" />
</p>

> Se raccorde à Antigravity 2.0 via l'interface locale de débogage et lit les fichiers de session SQLite et JSONL locaux en lecture seule. Ne modifie pas les fichiers d'installation du client et n'ouvre aucune page web externe.

---

## Captures d'écran

<table>
  <tr>
    <th width="50%">Fenêtre de contexte et vitesse</th>
    <th width="50%">Progression des tâches et quota dans Aperçu</th>
  </tr>
  <tr>
    <td>
      <img src="./images/card-composer.png" alt="Fenêtre de contexte et statistiques de vitesse" width="100%" />
      <p>Consultez l'occupation du contexte, la réutilisation du cache et la vitesse de génération près du sélecteur de modèle, avec un halo de quota optionnel autour de la zone de saisie.</p>
    </td>
    <td>
      <img src="./images/card-overview-panel.png" alt="Progression des tâches et quota dans Aperçu" width="100%" />
      <p>Suivez les étapes d'exécution en direct, la durée par étape et les quotas restants dans le panneau Aperçu à droite ; cliquez sur un en-tête de section pour la replier.</p>
    </td>
  </tr>
  <tr>
    <th>Aperçu de l'utilisation (Clair)</th>
    <th>Aperçu de l'utilisation (Sombre)</th>
  </tr>
  <tr>
    <td>
      <img src="./images/card-dashboard-light.png" alt="Aperçu de l'utilisation en thème clair" width="100%" />
      <p>S'affiche par défaut sur le cycle hebdomadaire en cours : nombre de requêtes, tokens, taux de cache, coût estimé, carte d'activité sur 53 semaines et santé des modèles.</p>
    </td>
    <td>
      <img src="./images/card-dashboard-dark.png" alt="Aperçu de l'utilisation en thème sombre" width="100%" />
      <p>Suit le thème clair ou sombre du client et compare la part des tokens, la part des coûts, le taux de cache et la vitesse par modèle.</p>
    </td>
  </tr>
  <tr>
    <th>Requêtes et anomalies de cache</th>
    <th>Multi-compte et quotas (désactivé par défaut)</th>
  </tr>
  <tr>
    <td>
      <img src="./images/card-requests.png" alt="Journal des requêtes et anomalies de cache" width="100%" />
      <p>Filtrez les requêtes par compte, modèle, conversation et statut, et signalez les chutes de cache à court intervalle tout en excluant les démarrages à froid et les compactages.</p>
    </td>
    <td>
      <img src="./images/card-accounts.png" alt="Changement multi-compte et gestion des quotas" width="100%" />
      <p>Enregistrez et permutez plusieurs comptes Google localement via le trousseau natif du système, avec vue unifiée des quotas 5 heures et hebdomadaires.</p>
    </td>
  </tr>
  <tr>
    <th>Langue et paramètres d'affichage</th>
    <th>Proxy applicatif sans TUN (désactivé par défaut)</th>
  </tr>
  <tr>
    <td>
      <img src="./images/card-settings.png" alt="Paramètres de langue et d'affichage" width="100%" />
      <p>Choisissez parmi neuf langues d'interface et réglez la mise en page compacte, la teinte des bulles utilisateur et la fenêtre du halo de quota.</p>
    </td>
    <td>
      <img src="./images/card-proxy.png" alt="Paramètres du proxy applicatif sans TUN" width="100%" />
      <p>Acheminez uniquement Antigravity via HTTP ou SOCKS5 avec test de connectivité intégré, option Forcer HTTP/1.1 et vérification des mises à jour dans l'application.</p>
    </td>
  </tr>
</table>

---

## Fonctionnalités

- **Interface multilingue** : traduit les panneaux Powertools, les menus courants d'Antigravity, les boîtes de dialogue de permissions, les paramètres et les volets Swarm, tout en laissant intacts le texte des conversations et les blocs de code.
- **Télémétrie du contexte et de la vitesse** : ajoute près de la zone de saisie un anneau d'occupation du contexte (réutilisation du cache, nombre de compactages et barres planificateur/exécuteur d'Orchestrator) et un compteur de vitesse (`tok/s`, TTFT, temps modèle vs outils et coût estimé de session), incluant les statistiques des sous-agents.
- **Tableau de bord local d'utilisation et de requêtes** : ajoute une page `Powertools` dans la barre latérale combinant l'utilisation du client de bureau et de `agy` CLI, avec aperçu (carte d'activité 53 semaines, anneaux tokens/coût, tableau par modèle), journal des requêtes, détection des anomalies de cache à court intervalle, copie d'erreur en un clic, estimation des quotas et actualisation des tarifs API officiels.
- **Mise en page compacte et mises à jour d'étape** : conserve la taille de police du client tout en resserrant l'interligne et l'espacement des blocs ; affiche de brefs points d'avancement pendant les séquences d'outils et les replie dans l'en-tête de durée une fois le tour terminé.
- **Branchement de conversation et édition sur place** : créez une branche de conversation depuis n'importe quelle réponse ou depuis le menu de conversation en conservant tout l'historique (y compris pour les conversations ayant utilisé des sous-agents), ou modifiez directement un message envoyé avec la zone de saisie native d'Antigravity.
- **Changement multi-compte (désactivé par défaut)** : s'appuie sur le Gestionnaire d'informations d'identification Windows, le Trousseau macOS ou Linux Secret Service pour isoler plusieurs comptes Google sans jetons en clair ; vérifiez les quotas 5 heures/hebdomadaires et basculez depuis la barre latérale, avec bascule automatique optionnelle à l'épuisement.
- **Proxy applicatif sans TUN (désactivé par défaut)** : injecte les options et variables d'environnement proxy uniquement pour Antigravity au redémarrage, avec test HTTP CONNECT / SOCKS5, invitation au démarrage à froid et option `GODEBUG=http2client=0` pour limiter les coupures `EOF`.
- **Prise en charge SSH distant et WSL2** : lit les métriques de session, de sous-agents et du tableau de bord dans les fenêtres bureau `SSH` via OpenSSH local sans rien installer sur le serveur ; prend en charge Antigravity sous Windows avec backend WSL2 intégré en réseau NAT et Mirrored, stockage hybride des identifiants et délégation du redémarrage.
- **Menu contextuel de fichiers et utilitaires** : faites un clic droit sur les liens de fichiers ou l'arborescence Fichiers pour joindre au chat, ouvrir, afficher dans le dossier, copier le fichier ou copier son chemin (y compris les chemins NAS / SMB locaux sous Windows) ; ajoute des sections repliables Progression des tâches et Quota dans Aperçu, le compteur non lu dans la barre de titre, le halo de quota optionnel et la teinte des bulles utilisateur.

---

## Fonctionnalités inutiles (mais sympas)

<p align="center">
  <img src="./images/card-border-beam.webp" alt="Aperçu du faisceau lumineux autour de la saisie active" width="100%" />
</p>

- **Faisceau lumineux autour de la saisie active (désactivé par défaut)** : inspiré de [border-beam-ios](https://github.com/ismnoiet/border-beam-ios), propulsé par un shader WebGL SDF à rectangle arrondi léger. Fait glisser à vitesse constante une comète lumineuse et une lueur interne douce autour de la zone de saisie pendant le travail de l'agent, puis s'estompe à coût CPU/GPU nul une fois le tour terminé. Effectue une transition fondue avec le halo de quota lorsqu'ils sont tous deux activés, et propose 6 palettes (`Gemini`, `Aurore`, `Coloré`, `Néon`, `Accentuation`, `Quota`) ainsi qu'un bouton **Tester l'aperçu** dans les paramètres.

---

## Installation

> Prérequis : Antigravity installé et lancé au moins une fois. Utilise Node.js local `>= 22.13` ou bascule automatiquement sur le runtime `agy-node` fourni par Antigravity. Aucun `npm install` ni privilège administrateur requis.

### Option 1 : Installer via un agent (recommandé)

Envoyez cette instruction à Antigravity ou à un autre agent de code local :

> Peux-tu installer Agy Powertools depuis https://github.com/WhiteBr1ck/agy-powertools ? Lis d'abord README_EN.md et docs/INSTALL_AGENT.md, puis exécute l'installeur unifié fourni par le projet avec Node.js local ou le runtime intégré d'Antigravity. Conserve tous les autres plugins, paramètres de compte et historiques de conversation intacts, et ne ferme pas de force le client en cours d'exécution. Vérifie la version installée ensuite et rappelle-moi si un redémarrage du client est nécessaire.

Voir le [Guide d'installation par agent](./INSTALL_AGENT.md) pour les détails.

### Option 2 : Ligne de commande

Téléchargez et décompressez la dernière archive ZIP depuis [Releases](https://github.com/WhiteBr1ck/agy-powertools/releases) (ou clonez ce dépôt), puis exécutez :

```powershell
# Windows (PowerShell)
powershell -NoProfile -ExecutionPolicy Bypass -File .\install.ps1
```

```sh
# macOS / Linux / WSL2
sh ./install.sh
```

Une réinstallation conserve vos paramètres enregistrés et ne ferme pas Antigravity de force. Redémarrez Antigravity une fois votre tâche en cours terminée ; **Powertools** apparaît dans la barre latérale gauche. Sous macOS, aucun lanceur `.app` en double n'est créé : l'ouverture de l'application d'origine `Antigravity.app` relance automatiquement une fois le client avec l'option de débogage si nécessaire (avec protection anti-boucle intégrée, et un interrupteur dans Paramètres ou Plugins -> Powertools pour revenir au redémarrage manuel à tout moment).

### Mises à jour et désinstallation

- **Mises à jour dans l'application** : ouvrez **Powertools -> Paramètres -> À propos -> Vérifier les mises à jour** puis cliquez sur **Installer la mise à jour**. Les paquets sont vérifiés par SHA-256 et restaurés automatiquement en cas d'échec au démarrage.
- **Désinstallation** : exécutez `powershell -NoProfile -ExecutionPolicy Bypass -File .\uninstall.ps1` (Windows) ou `sh ./uninstall.sh` (macOS / Linux / WSL2). Ajoutez `--keep-settings` pour conserver vos préférences. L'historique natif des conversations, les comptes et les autres plugins restent intacts.

---

## Configuration

Chaque réglage s'applique en temps réel dans **Powertools -> Paramètres** et s'enregistre automatiquement (**Rétablir les valeurs par défaut** se trouve en bas de page).

<details>
<summary><strong>Afficher tous les paramètres, variables d'environnement et chemins</strong></summary>

### Interface et affichage

| Paramètre | Défaut | Description |
| --- | --- | --- |
| Activer Powertools | Activé | Interrupteur principal ; met en pause toutes les améliorations d'interface tout en conservant les paramètres enregistrés |
| Langue | `简体中文` | Choisir l'une des neuf langues d'interface |
| Police locale et graisse | Défauts du client | Recherchez par nom localisé ou nom de famille et sélectionnez pour appliquer. La graisse peut être définie séparément. Réinitialiser rétablit les deux valeurs par défaut. Le terminal intégré conserve la police du client |
| Mise en page compacte | Activé | Resserre l'interligne (`1.4`), l'espacement des blocs et les lignes d'outils tout en suivant la taille de police du client |
| Teinter les bulles utilisateur | Désactivé | Ajoute une teinte et une bordure aux messages utilisateur (accentuation, 5 préréglages, couleur personnalisée et curseur d'intensité 10 % à 100 %) |
| Toujours afficher le plan de conversation | Activé | Garde visible la barre de navigation des tours dans les conversations à plusieurs tours |
| Garder Aperçu ouvert au changement de chat | Activé | Conserve l'état d'ouverture du panneau Aperçu à droite d'une conversation à l'autre |
| Conversations par projet | `Par défaut (6)` | Contrôle le nombre de chats visibles par projet dans la barre latérale (`Par défaut (6)`, `1-10` ou `Tout afficher`) |
| Déposer des dossiers sur la barre latérale | Activé | Crée ou ouvre un projet en déposant un dossier local sur la barre latérale dans une fenêtre locale |
| Épingler auto les projets déposés | Désactivé | Épingle automatiquement les projets créés ou ouverts par glisser-déposer |
| Faisceau animé dans la barre latérale | Désactivé | Affiche un faisceau lumineux longeant les conversations en cours dans la barre latérale (suit la palette de saisie par défaut ou utilise sa propre palette, masquage optionnel de l'indicateur natif à quatre points et aperçu en direct ; passe en ambre en attente) |
| Groupe « En cours » dans la barre latérale | Désactivé | Épingle une section repliable En cours en haut de la barre latérale affichant les chats actifs, projets, sous-agents actifs et attentes de confirmation ; se masque au repos |
| Badge non lu dans la barre des tâches | Activé | Affiche `(N)` dans le titre de la fenêtre et la barre des tâches lorsqu'un chat en arrière-plan se termine |

### Télémétrie et progression

| Paramètre | Défaut | Description |
| --- | --- | --- |
| Plage par défaut de l'Aperçu | `Quota hebdomadaire en cours` | Choisir le cycle hebdomadaire, Aujourd'hui, 24 h, Hier, Cette semaine, Ce mois-ci, 30 j ou Tout l'historique |
| Anneau de contexte | Activé | Affiche l'anneau d'utilisation du contexte, le détail de réutilisation du cache et les barres par modèle d'Orchestrator |
| Vitesse et statistiques | Activé | Affiche le compteur de vitesse et ouvre la télémétrie de session et le coût estimé |
| Progression des tâches | Activé | Section repliable dans Aperçu avec progression de la liste de tâches, phase en direct et durées par étape |
| Afficher le quota dans Aperçu | Désactivé | Section repliable dans Aperçu affichant les quotas restants 5 heures et hebdomadaires |
| Accès rapide dans la barre de titre | Désactivé | Ajoute un bouton Powertools en haut à droite de la barre de titre pour ouvrir le panneau complet à 6 onglets au-dessus du chat |
| Halo de quota autour de la saisie | Désactivé | Dessine le quota restant dans le sens horaire autour de la carte de saisie (émeraude, ambre ou rouge) |
| Fenêtre du halo de quota | `Auto (plus basse)` | Choisir `Auto (plus basse)`, `Limite hebdomadaire` ou `Limite de 5 heures` lorsque le halo est activé |
| Faisceau animé de saisie active | Désactivé | Anime un faisceau lumineux autour de la zone de saisie pendant le travail (coût nul au repos), avec transition fluide avec le halo de quota, 6 palettes et aperçu en direct |
| Contexte et télémétrie des sous-agents | Activé | Affiche pour chaque sous-agent le modèle, l'utilisation du contexte, les tokens, le taux de cache, la vitesse et le coût |
| Durée des tours / Déplier les outils | Activé | Affiche la durée totale sur les tours terminés et déplie le détail des outils au clic |
| Télémétrie en pied de réponse | Désactivé | Affiche le modèle, le taux de cache, les tokens d'entrée/sortie et le coût estimé en bas des réponses terminées, avec le détail complet au survol |

### Améliorations, comptes, proxy et contexte expérimental

| Paramètre | Défaut | Description |
| --- | --- | --- |
| Mises à jour d'étape | Activé | Signale de brefs points d'avancement pendant les appels d'outils et les replie à la fin |
| Recherche et lecture parallèles | Désactivé | Invite l'agent à regrouper les recherches et lectures de fichiers en un seul tour |
| Recherche plein texte dans le sélecteur | Activé | Étend la recherche native de conversations aux corps de messages, blocs de code et commandes, avec saut direct au tour correspondant |
| Branchement / Édition / Menu fichiers | Activé | Branchement natif de session, édition de message sur place et menu contextuel local/NAS/arborescence Fichiers (avec sous-menu dynamique Ouvrir avec et saut `#L:C`) |
| Reconnaître les commandes SSH collées | Activé | Extrait `user@host:port` lors du collage de `ssh -p PORT user@host` dans Nouveau projet -> SSH Host (ignore les mots de passe ajoutés) |
| Activer le changement multi-compte | Désactivé | Activation volontaire avec avis de risque ; sélecteur latéral, vues liste/cartes, bascule 5H/hebdo et changement automatique |
| Proxy applicatif (sans TUN) | Désactivé | Champs protocole/hôte/port, tests de connectivité, invitation au démarrage à froid et option Forcer HTTP/1.1 |
| Cible de contexte (Expérimental) | `Par défaut` | Choisir `Par défaut`, `256K`, `500K` ou `1M` (`Par défaut` laisse les réglages natifs intacts) |

### Variables d'environnement et chemins

| Nom / Chemin | Description |
| --- | --- |
| `ANTIGRAVITY_USER_DATA_DIR` | Répertoire de données utilisateur Antigravity personnalisé pour les profils isolés |
| `ANTIGRAVITY_CLI_DATA_DIR` | Répertoire de données `agy` CLI personnalisé (`~/.gemini/antigravity-cli` par défaut) |
| `ANTIGRAVITY_CDP_PORT_FILE` | Chemin explicite vers `DevToolsActivePort` (prend aussi en charge `AGY_BROWSER_ACTIVE_PORT_FILE`) |
| `~/.gemini/config/plugins/agy-powertools/` | Fichiers du plugin installés et scripts d'exécution |
| `~/.gemini/antigravity/plugin_data/agy-powertools/` | Paramètres enregistrés, métadonnées de comptes, échantillons de quota et cache tarifaire |

</details>

---

## Historique des versions

### v2.20.0-beta.7

**Améliorations Bêta et durcissement des performances**
- `translate` Durcit le traducteur et la traduction en flux de la réflexion : repli sur délai de lot et restauration des marqueurs mixtes pleine/demi-chasse (PR #266), garde contre les tempêtes de nouvelles tentatives / stabilité DOM de la barre de contrôle / synchronisation LRU lors de la purge du cache (PR #267), affichage du texte original au survol en mode remplacement (PR #268), vidage atomique asynchrone avec anti-rebond / fin de flux `useCache: false` avec promotion sûre / regroupement gratuit multi-paragraphes (PR #269, merci @GavinYeow123), et protection légère des noms de fichiers nus et identifiants de code (#270)
- `beta-ai` Découple la traduction des résumés d'étapes et de commandes (`betaActivityTranslate`) en un interrupteur indépendant fonctionnant en mode manuel et même lorsque la traduction de la réflexion est désactivée (#271)
- `proxy` Durcit le pool de tunnels proxy HTTPS Keep-Alive, la réutilisation de sessions TLS cloisonnée par proxy et la séparation des délais de connexion et de flux (PR #277, merci @Hi-Jiajun)
- `analytics` Ajoute des écritures atomiques asynchrones par blocs pour les caches d'analytique (`db-events-cache.json`, `usage-history-cache.json`) avec nouvelles tentatives de renommage sous Windows et vidage propre à l'arrêt (PR #278, merci @Hi-Jiajun)

**Inclut toutes les améliorations stables de v2.19.8**
- `paste` Prend en charge le collage de texte brut volumineux (1 à 32 Mio) enregistré de manière asynchrone comme référence de fichier local avec purge automatique (14 jours / 256 Mio) dans les 13 langues d'interface (PR #265, merci @LeonMinGod)
- `composer` Corrige le filtrage vitesse/télémétrie et le TTFT inférieur à la seconde en `xxxms`, les barres de cache obsolètes d'avant compactage, l'anneau d'erreur complet en dépassement, l'affichage `<0.1%` sur 1M, `SpeedIcon` logarithmique, l'indentation des tokens de réflexion avec explication en 13 langues et les coordonnées de survol des SVG avec bandes de cadrage (PR #260, #261, #262, merci @GavinYeow123)
- `overview` Corrige les graphiques et filtres d'Aperçu, le débordement de pile au-delà de 100k requêtes, la protection des alias contre la traduction et les secours de modèles/ID ; distingue les états hebdomadaires `expired` et `unstarted`, ajoute le rafraîchissement manuel ciblé WAL/pairs de dossier, aligne `recorded`/`retryErrors`/`avgTps` entre Aperçu et Santé et met en pause l'interrogation du tableau de bord toutes les 15 s lorsqu'il est masqué ou hors onglet (PR #273, #274, #276, #275, merci @GavinYeow123)
- `session` Aligne les totaux de tokens de `telemetry` sur SQLite `requests`, déduplique `errorCount`, inclut les durées hors streaming et de points de contrôle dans `modelTimeMs` et met en cache les lectures tarifs/taux de change par `mtimeMs:size` (#263, merci @GavinYeow123)
- `accounts` Revérifie `stillDepleted()` avant/après la recherche de candidats et avant l'exécution du compte à rebours du changement automatique, avec repli `active` en groupe unique (PR #259, merci @yulong-ge)
- `sidebar` Renforce la reconnaissance DOM/fiber du suivi des questions secondaires `/btw` multi-onglets et l'élagage des fournisseurs partagés (#272, merci @foreverchen9)

### v2.20.0-beta.6

**Correctifs spécifiques Bêta**
- `office` Corrige le classement erroné des fenêtres de bureau locales signalant `sshKind === 'local'` en SSH distant dans l'Aperçu Office, l'Aperçu HTML local et l'Amélioration de prompt, et sonde de nouveau l'hôte après rechargement de la page ; rétablit l'ouverture native des liens, la synchronisation différée et le montage de secours de l'Aperçu Office tout en empêchant les chargements prématurés lors du clic ou du survol d'onglets non Office (PR #251, merci @we1jia)
- `ui` Corrige un espace vertical d'environ 220px au-dessus de la zone d'instructions personnalisées de l'Améliorateur de prompt dans les Paramètres (`.pt-enhance-meta { flex: none }`), et adapte la conservation de l'effort enregistré de Codex ainsi que l'avertissement de modèle non configuré pour le sélecteur à 3 colonnes (PR #255, merci @nyt999sq)

**Inclut toutes les améliorations stables de v2.19.7**
- `accounts` Ajoute un filtre de groupe de quota pour le déclenchement du changement automatique (`autoSwitchQuotaGroup` : `any` / `active` / `gemini` / `claude`) traduit dans les 13 langues de l'interface (#250, merci @Ceasers)
- `quota` Corrige le double comptage lié aux rebonds et fluctuations dans `segDelta` lors de l'estimation du quota et renforce le bornage de `cycleStartMs` (#253, merci @fanchengliu)
- `sidebar` Conserve le suivi persistant des tâches `/btw` en arrière-plan dans le groupe En cours de la barre latérale avec vérifications d'état cadencées et expiration (#252, merci @Ceasers) ; restreint la vérification de tour de Beta AI à la conversation active afin que les sessions en arrière-plan ne verrouillent pas les discussions inactives ou nouvelles (PR #257, merci @nyt999sq)
- `ui` Ajoute une piste d'arrière-plan discrète sur tout le périmètre du halo de quota du champ de saisie et cadence le faisceau d'activité à environ 20fps lorsque la fenêtre est visible mais sans focus (#254, merci @axunhiro-source) ; lance les raccourcis directs Windows avec `windowsHide: false` (#256, merci @sfgawrgarf)
- `subagent` Ajoute des solutions de repli Codex pour `models_cache.json` et l'effort `[desktop]` (TTL dégradé de 15s) ainsi que la synchronisation en direct de `phase` dans l'espace de travail des sous-agents (PR #255, merci @nyt999sq)

### v2.20.0-beta.5

**Performances et améliorations Bêta**
- `office` Élimine les goulots d'étranglement de l'aperçu Office hors ligne : limite l'aperçu et la recherche XLSX aux 256 premières colonnes (évitant l'explosion JSON de 82 Mo sur les feuilles clairsemées `XFD1000`), ajoute un cache borné de 30 s pour les DOCX validés supprimant les lectures disque en O(N^2) et le rehachage SHA-256 entre les segments, décompresse les entrées ZIP XLSX en une seule passe, cesse de réécrire la feuille de styles de 380 lignes à chaque battement de 500 ms et ajoute un anti-rebond de recherche de 175 ms dans les aperçus natif et Sidecar (#245, merci @GavinYeow123)
- `perf` Reprend sélectivement et durcit les optimisations sûres de la PR #239 (merci @Hi-Jiajun) : analyse incrémentale de `transcript.jsonl` par décalage d'octets (garde `fstatSync` contre les lectures courtes + plafond de cache de 16 Mio) et balayage des titres sur le bloc initial de 64 Ko ; percentiles TTFT `p50`/`p90`/`last`, séparation des anomalies de cache par niveau de raisonnement et rafraîchissement de `stateValueSig` pour le TTFT ; deltas CDP incrémentaux `'append'` pour la traduction de la réflexion et traduction gratuite ordonnée à 2 voies ; mise en cache des réglages proxy estampillée `ino`/`bigint` ; cache négatif de `temperature` cloisonné de 30 minutes, `prompt_cache_key` officiel `api.openai.com`, `maxTokens: 1024` de raisonnement pour la prédiction d'intention et désactivation de la réflexion Gemini 2.5 Flash via l'effort de raisonnement unifié `#228`
- Inclut toutes les fonctionnalités stables et corrections de `v2.19.6` (colonne `TTFT moy.` / `Avg TTFT` PR #234, synchronisation multi-appareils et pool de quota partagé facultatif pour groupe familial #237, correctifs Windows `agy-node.cmd` et `conhost.exe` PR #240 / #238, correctifs backend/UI/i18n/autorisation automatique/proxy PR #241/#242/#243, fiabilité MCP des sous-agents et watchdog Codex #244/#247, masquage par le navigateur du panneau de sous-agents ancré #248, plafonds de recherche de transcription/cache LRU BD/espace de travail #245 et durcissement sécurité CDP/SSH/redirections/lanceur #246)

### v2.20.0-beta.4

**Nouveautés (Préversion Bêta)**
- `subagent` Fait évoluer le sélecteur `Modèle d'exécution` des sous-agents vers un sélecteur à trois colonnes fournisseur / modèle / niveau de réflexion, prenant en charge la configuration du niveau de réflexion des modèles de fournisseurs personnalisés sur les quatre protocoles (OpenAI / Responses / Anthropic / Gemini) en lisant d'abord les métadonnées de capacité de l'API puis en filtrant les niveaux disponibles par famille de modèle en cas d'absence (#228, merci @huangjinbo)
- `browser` Ajoute dans Améliorations des conversations et de la saisie l'option désactivée par défaut `Aperçu HTML local dans le navigateur intégré (Beta)`, accessible à côté de la barre d'adresse du navigateur intégré, dans le menu contextuel des fichiers `.html` et en validant un chemin local dans la barre d'adresse, afin d'afficher localement un fichier HTML et les ressources du même dossier via une route loopback protégée par un jeton aléatoire de 128 bits (#233, merci @meruchan0623)
- `stats` Ajoute au graphique du compteur de vitesse une courbe de taux de succès du cache par requête (0%–100%) ainsi que deux valeurs de légende en bas ; les noms de modèles longs ne masquent plus les numéros d'ordre et le graphique repasse automatiquement à une courbe unique en l'absence de données de cache (PR #230, merci @qimengdunjia)
- `translate` Ajoute une option partagée `Langue cible` (par défaut `Suivre la langue de l'interface`) pour la traduction de la réflexion et la traduction automatique des titres des nouvelles conversations, avec choix d'une langue cible distincte et isolation indépendante du cache (PR #221, merci @Aegisir)
- `motion` Ajoute sous macOS dans Lueur et animations une option de plafond `Fréquence d'images des animations` (par défaut `Suivre l'écran`, choix 15 / 24 / 30 / 45 / 60 FPS) qui cadence uniformément les animations d'état et la sphère 3D de progression afin de réduire l'utilisation GPU sur les écrans à fréquence élevée (PR #226, merci @F1yingWhite)

**Améliorations et compatibilité**
- `chat` Intègre les améliorations de la PR #219 : le repli automatique des blocs de réflexion de la conversation principale et des cartes MCP utilise désormais un gestionnaire React `onClick` sans propagation et met en pause l'analyse tant qu'un panneau flottant visible est ouvert ; ajoute la sous-option `Moment du repli` sous le repli automatique MCP (par défaut `Replier une fois terminé`, option `Replier immédiatement`, tout en préservant les cartes en attente de confirmation, en erreur ou dépliées manuellement ; merci @soaringmz)
- `compat` Ignore uniformément les nœuds `[data-agy-ext-root]` dans les MutationObserver et analyseurs DOM principaux (`native-ui` / `native-beta-ai` / `native-i18n`, ainsi que `[translate="no"]` dans i18n) pour assurer la cohabitation sûre des extensions compagnes de la communauté (merci @holoiallo)
- Inclut tous les changements stables de `v2.19.5` (thaï et 16 devises mondiales PR #232, synchronisation prudente des quotas en arrière-plan #231 et unification de la typographie et des graisses dans les paramètres #225)

### v2.20.0-beta.3

**Nouveautés (Préversion Bêta)**
- `composer` Insère des références natives de fichier lors du collage de fichiers locaux de plus de 20 Mo depuis le gestionnaire de fichiers du système, en prenant en charge le collage mixte de plusieurs fichiers et en préservant le brouillon cible lors des changements de conversation, tout en excluant les zones de commentaire de diff et en affichant les erreurs de déconnexion (adapté et durci à partir de la PR #211, merci @MayIHaveK)
- `chat` Ajoute deux options désactivées par défaut dans Améliorations des conversations : `Déplier automatiquement les blocs de réflexion` (garde ouverts les blocs de réflexion de la conversation principale pendant et après la génération tout en respectant le repli manuel) et `Replier automatiquement les cartes d'outils MCP terminées` (replie les cartes natives d'outils MCP achevées sans toucher aux cartes en cours, en attente d'approbation, en erreur ou dépliées manuellement ; #218, merci @soaringmz)
- `sidebar` Ajoute dans Barre latérale et mise en page l'option désactivée par défaut `Afficher la date de création dans les titres de la barre latérale`, affichant un préfixe de date `MM-DD` discret en chiffres tabulaires de même taille, masquant les noms de projet en double sur les lignes groupées ou dotées d'un sous-titre natif et n'ajoutant un nom de projet tronqué que sur les lignes non groupées sans sous-titre natif, sans modifier les titres enregistrés (adapté et affiné à partir de la PR #216, merci @xiaojinlucky)

**Corrections**
- Inclut tous les correctifs de `v2.19.4` (bascule sur la vérification du moteur de rendu actif lors d'un délai dépassé de `/health` sous Windows avec revérification du PID après sonde PR #213, correctifs d'installation et diagnostics du coffre d'identifiants sous PowerShell `ConstrainedLanguage` #210, et maintien de l'animation de la sphère 3D de progression avec réduction des animations du système #215)

### v2.20.0-beta.2

**Nouveautés (Préversion Bêta)**
- `analytics` Attribue les sources bureau (`App`) et `agy` CLI (`CLI`) sur l'ensemble des événements d'utilisation locaux, en cache, SSH et synchronisés ; affiche automatiquement les filtres de source et les badges de ligne dès que des entrées CLI existent, et ajoute l'option `Fusionner l'utilisation d'Antigravity CLI` sous Télémétrie et progression (activée par défaut, avec recalcul des points de contrôle de quota au basculement ; #208, merci @zxc1518343069)
- `accounts` Ajoute un repli manuel par code d'autorisation OAuth dans la fenêtre Ajouter un compte via le mode code d'autorisation natif d'`authService`, prenant en charge le collage direct du code ou de l'URL de rappel et restaurant l'état d'authentification actif en cas d'annulation (#195, merci @xinjiajuan)
- `beta-ai` Ajoute dans Avancé (Bêta) l'option Amélioration de prompt dans la zone de saisie (`Alt+Shift+E`, désactivée par défaut) s'appuyant sur les fournisseurs personnalisés existants avec restauration du brouillon en un clic, durcie par le masquage des secrets avant troncature sur tous les champs, une option indépendante désactivée par défaut pour l'historique récent, des contrôles `.env*` insensibles à la casse et de liens symboliques bornés, ainsi qu'une gestion SSH fail-closed (adapté et durci à partir de la PR #196, merci @nyt999sq)
- `office-preview` Ajoute dans Améliorations des conversations l'option Aperçu Office (Bêta) (désactivée par défaut) pour la consultation hors ligne des fichiers `.xlsx`, `.csv`, `.tsv` et `.docx` dans les onglets de fichiers natifs et Sidecar (recherche dans les feuilles, pagination, plan, zoom et insertion d'extraits), durcie par un assainissement hors écran inerte par liste blanche avant montage DOM, des limites doubles sur les en-têtes ZIP et les octets réellement décompressés, et la vérification côté hôte de la racine d'espace de travail (adapté et durci à partir de la PR #164, merci @we1jia)

**Corrections**
- Inclut tous les correctifs de `v2.19.3` (`sync --disable` et sérialisation des instantanés #180, suivi de quota des modèles sans tarif #182, et `waitMs: 0`/`async: true` ainsi que la protection en cas de `cwd` omis pour les sous-agents #183)

### v2.19.5

**Nouveautés**
- `i18n` Ajoute le thaï (`ไทย`, 13e langue d'interface), couvrant les menus natifs, la page des paramètres, les comptes à rebours et la détection d'omission de la traduction de la réflexion (PR #232, merci @EEMEEMMEEx)
- `pricing` Étend l'affichage des taux de change en temps réel à 16 devises mondiales (`USD`, `CNY`, `HKD`, `TWD`, `EUR`, `GBP`, `JPY`, `KRW`, `THB`, `SGD`, `CAD`, `AUD`, `BRL`, `TRY`, `VND`, `RUB`), avec formatage automatique sans décimales pour `JPY`/`KRW`/`VND` et compatibilité descendante avec les anciens caches `fx-rate.json` (étendu à partir de PR #232, merci @EEMEEMMEEx)

**Corrections**
- `quota` Resserre la politique de synchronisation des quotas en arrière-plan : le sondage périodique, la synchronisation en fin de tour et l'ouverture normale d'Aperçu lisent désormais uniquement le cache local du `language_server` client sans déclencher automatiquement `forceRefresh: true` en arrière-plan ; arrête le sondage en arrière-plan lorsque les affichages de quota et le changement automatique de compte sont désactivés et que le panneau est fermé ; ajoute un délai de refroidissement de 30 secondes pour l'actualisation manuelle et de 5 minutes pour la vérification du changement automatique en cas d'épuisement (#231, merci @xCube007)
- `ui` Unifie la hiérarchie de taille de police, de graisse et d'interligne entre les lignes principales des paramètres, les titres de sous-tiroirs, les libellés de curseurs et les descriptions, afin d'éviter que les libellés secondaires n'apparaissent plus gras que les lignes parentes ou tassés sur macOS et d'autres plateformes (#225, merci @inkcoalw-arch)

### v2.19.4

**Corrections**
- `updates` Corrige les retours arrière erronés lors des mises à jour intégrées sous Windows lorsque le contrôle `/health` du sidecar candidat expire : bascule sur la vérification de la version du moteur de rendu actif, de l'empreinte du bundle et de son bon fonctionnement via CDP sur loopback, tout en confirmant avant et après la vérification que le même PID et la même identité du sidecar candidat restent actifs (adapté de PR #213 avec revérification du PID après sonde, merci @xiaojinlucky)
- `windows` Corrige l'échec de `install.ps1` / `uninstall.ps1` en mode PowerShell `ConstrainedLanguage` en utilisant `$env:APPDATA` et `node --version`, et ajoute dans `credential-vault` des diagnostics expurgés ainsi que des messages d'interface exploitables lorsque `Add-Type` est bloqué par la politique ConstrainedLanguage (#210, merci @Ceasers)
- `progress` Maintient l'animation de la sphère 3D de progression des tâches lorsqu'elle est activée, même si la réduction des animations du système est active (conformément à #174), tout en conservant la pause automatique lors de la perte de focus ou du masquage de la fenêtre (#215, merci @Myoontyee)

### v2.19.3

**Corrections**
- `sync` Corrige l'exécution immédiate d'une synchronisation par `scripts/sync.mjs` lorsque `set-dir --disable` ou `add-ssh --disable` est passé ; sérialise les exports d'instantanés locaux dans le coordinateur de synchronisation et revérifie l'indicateur d'activation ainsi que la version de configuration avant publication (#180, merci @csszyft)
- `quota` Cesse d'exclure les requêtes de modèles sans tarif des compteurs de tokens, des compteurs de requêtes et des points de contrôle afin que les nouveaux modèles ne déclenchent pas de fausse détection d'écart distant ; maintient les estimations en tokens actives tout en suspendant l'extrapolation en USD jusqu'à disponibilité des tarifs (#182, merci @csszyft)
- `subagent` Prend en charge `waitMs: 0` et `async: true` dans `external_worker_run` pour un lancement immédiat non bloquant et le suivi d'état en exécution MCP série, et empêche un `cwd` omis de se replier sur le répertoire d'installation du plugin (#183, merci @GavinYeow123)

### v2.19.2

**Nouveautés**
- `updates` Ajoute dans **Paramètres -> À propos** les deux canaux de mise à jour « Stable » et « Bêta » avec comparaison des préversions SemVer 2.0, isolation du cache par canal, retour vers « Stable » sans rétrogradation et badges Beta compacts
- `progress` Ajoute le sous-interrupteur « Afficher la sphère d'état 3D » (`progressOrb`) sous « Progression des tâches » afin de désactiver le canevas de la sphère 3D et d'arrêter proprement sa boucle d'animation sans décalage de mise en page (#205, merci @lkw0831)

**Corrections**
- `updates` Bascule automatiquement sur le proxy système de l'OS (Windows/macOS/Linux) lorsque le proxy sans TUN de Powertools et les proxys d'environnement ne sont pas définis, avec repli automatique en connexion directe lorsque le proxy système est injoignable (#203, merci @notsoabstract)
- `sidebar` Corrige les cartes d'aperçu de réponse au survol dans la barre latérale qui restaient bloquées ouvertes lors d'une sortie en moins de 150ms ou vers des éléments hors ligne, avec ajout de gardes de limites au déplacement du pointeur et nettoyage des cartes orphelines (#207, merci @Hibioru421)
- `sidebar` Corrige l'option « Masquer l'indicateur natif à quatre points » qui ne masquait pas l'indicateur du groupe de suivi ni ceux des lignes actives de sous-tâches et sous-agents (#202, merci @foreverchen9)
- `host` Ajoute l'empreinte de contenu `bundleHash` à l'injection en direct afin que les réinstallations par écrasement d'une même version rechargent immédiatement l'interface à chaud sans redémarrage

### v2.19.1

**Nouveautés**
- `custom-css` Ajoute un éditeur de CSS personnalisé (`custom.css`) optionnel (désactivé par défaut), persistant et rechargé à chaud, accompagné d'un assistant de prompts IA (#184 / PR #187, merci `@csszyft`)
- `subagent` Ajoute un bouton flottant « Citer » sur la sélection avec des puces de citation dans la zone de suivi, des groupes d'outils repliables natifs, un cache LRU de détails de 24 entrées et un bouton pour effacer les tâches terminées (PR #185, merci `@csszyft`)
- `subagent` Ajoute le streaming SSE Direct-API sur les 4 protocoles avec délais d'expiration/relances par heartbeat ainsi que la compaction automatique du contexte avec catalogue des fenêtres de contexte par modèle (PR #185, merci `@csszyft`)
- `turn-meta` Affiche le coût des tours manuels autonomes `/compact` aligné à droite sous la bulle utilisateur et filtre les générations vides, en échec ou 429 pour éviter de fausser les estimations de compaction (PR #190, merci `@csszyft`)
- `updates` Localise les notes de version dans **Paramètres -> À propos** pour les 12 langues depuis `docs/README_<LANG>.md` avec repli bilingue et chargement différé non bloquant (PR #198, merci `@nhattuan612`)

**Corrections**
- `update` Découple la validation de paquet inter-versions (`crossVersion`), affiche les erreurs de mise à jour au lieu de rester bloqué sur « Téléchargement... », ajoute `update-worker.log` avec échec rapide en cas de worker mort, et ajoute un bouton de fermeture à la bannière de téléchargement (#177, #193, #197 / PR #191, merci `@jakero`)
- `subagent` Restreint strictement l'aperçu droit et le volet ancré des sous-agents Powertools à la conversation active (masquage automatique lors du passage à une session vide, restauration par conversation et bascule intégrée « Actuelle / Tout »), renforce l'attribution concurrente à la session parente, corrige le rognage des coins des bulles utilisateur ainsi que le débordement horizontal flex, et remplace les icônes de « Citer » et « Recherche web » par des SVG intégrés
- `subagent` Corrige la détection du shim npm global `codex.exe` sous Windows avec indication ACL Store MSIX (#176 / PR #186, merci `@GavinYeow123`), supprime les plafonds `maxTokens` codés en dur avec protection contre le raisonnement vide (PR #178, merci `@csszyft`), préserve `thoughtSignature` de Gemini et `functionCall.id` natif avec marquage explicite `syntheticId` (#181 / PR #194, merci `@BigApple12138`), et autorise les points de terminaison `http://` directs pour les fournisseurs IA personnalisés (#201)
- `ssh` & `translate` Restaure l'export manquant `reconnectSshWindow` dans `lib/native-client.js` (#170 / PR #171, merci `@qimengdunjia`), `useCache`/`kind: 'title'` dans `lib/translator.mjs` ainsi que la synchronisation des paramètres Sidecar (PR #175, merci `@everlst`)
- `accounts` Renforce la sécurité du redémarrage sous Windows (vérifications Junction/point d'analyse, validation des reçus, mutex `runSwitchExclusive`, distinction du code Win32 `1168`) et préserve les brouillons non envoyés de la zone de saisie lors des redémarrages de changement de compte sans VBScript (#188 / PR #189, merci `@csszyft`)
- `ui` & `i18n` Supprime les en-têtes de section dupliqués dans les paramètres Beta (« Traduction » / « Assistance et agents »), corrige le rognage lié à flex-shrink dans les paramètres QuickPopover, corrige le chevauchement des colonnes d'horodatage et de modèle dans le tableau « Requêtes » sur toutes les langues (PR #199, merci `@jakero`), et complète les traductions manquantes de l'interface native pour les 12 langues (PR #192, merci `@Assistest`)

### v2.19.0

**Nouveautés**
- `overview` Ajoute dans Aperçu un anneau d'utilisation par projet/espace de travail et une carte thermique d'activité à 28 créneaux avec bascule entre Tokens, Requêtes et Coût (PR #167, merci `@hankexu`)
- `ssh` Prend en charge dans les fenêtres Linux SSH la sauvegarde chiffrée multi-compte distante, la bascule avec reconnexion et l'attribution de consommation par fenêtre de requête (#170 / PR #171, merci `@qimengdunjia`)
- `sidebar` Ajoute au groupe épinglé « En cours » la conservation facultative des discussions non lues, le redimensionnement par glisser-déposer ou clavier et l'aperçu des réponses au survol (#165 / PR #172, merci `@FlowerOfFire`, `@openai0229`)
- `translate` Ajoute dans Avancé la traduction automatique facultative des titres des nouvelles conversations via renommage local natif, sans écraser les titres existants ni modifiés manuellement (PR #175, merci `@everlst`)
- `auto-allow` Ajoute dans Stats et chat l'autorisation automatique facultative des demandes de permission (désactivée par défaut), avec portée configurable et restriction au mode Turbo (PR #166, merci `@shusfun`)
- `windows` Ajoute dans les paramètres du proxy sans TUN un raccourci de lancement direct en une étape sur le Bureau Windows pour injecter le proxy et le port de débogage dès le démarrage à froid sans relance (#168, merci `@wuyi-levard`)
- `ui` Affine les mises en page en fenêtre étroite, les transitions horizontales du contenu d'onglet, l'animation unifiée de fermeture des popovers et les barres de filtres épinglées (PR #162, merci `@ChouChiu`)

**Corrections**
- `subagent` Aligne le volet ancré des sous-agents sur le style natif avec un en-tête minimaliste et une colonne centrée de 680px, et supprime l'onglet redondant « Sous-agents » de la barre supérieure
- `subagent` Corrige la télémétrie de fenêtre de contexte des sous-agents en lisant en direct `last_token_usage` et `model_context_window` du rollout Codex et en additionnant les tokens de cache séparés d'Anthropic
- `subagent` Empêche les sous-agents externes longs d'échouer à la limite MCP de 3 minutes grâce à l'exécution découplée en arrière-plan, la reprise `waitOnly` et un chien de garde d'inactivité
- `quota` Corrige les estimations de quota trop basses sur les comptes nouvellement connectés déjà consommés en conservant les marqueurs d'écart distant au-delà de 16 points de contrôle, en assouplissant la détection du premier échantillon et en privilégiant les segments incrémentaux locaux vérifiés
- `accounts` Empêche les lignes du popover de comptes de la barre latérale de s'écraser et de se chevaucher lorsqu'il y a plus de 3 comptes enregistrés (#173, merci `@onekuta`)
- `tooltip` Garantit la fermeture des infobulles au survol du pied de tour dès que le curseur quitte la cible ou la fenêtre (#169, merci `@Hibioru421`)
- `motion` Maintient les animations de faisceau activées explicitement dans la zone de saisie et la barre latérale même lorsque la réduction des animations système est activée (#174, merci `@YttriumWillow`)
- `windows` Corrige automatiquement `sidecar.json` vers un `node.exe` local en chemin ASCII lorsque les noms d'utilisateur non ASCII cassent `agy-node.cmd` d'Antigravity (#138, merci `@xyjddd`)

**Performance**
- `motion` Met en pause le faisceau lumineux de la zone de saisie et le rendu de la sphère de progression 3D lorsque la fenêtre est masquée ou inactive (PR #162)
- `sidebar` Restreint l'observation DOM de l'aperçu au survol au lieu d'observer tout le sous-arbre `document.body`

### v2.18.0
- **Sous-agents (Powertools) (Beta, désactivé par défaut)** : délègue les tâches locales de lecture/écriture, de test et de revue de dépôt via MCP officiel (`agy-powertools_external`) et un Skill progressif vers OpenAI Codex local (détection automatique de la CLI `codex` autonome et des binaires intégrés `Codex Desktop` sur Windows Store / macOS, découverte dynamique des modèles avec casse exacte et niveau de raisonnement par modèle) ou vers des fournisseurs personnalisés à quatre protocoles, sans aucun surcoût de hook `PreInvocation`.
- **Volet latéral ancré natif, onglets et espace de travail plein écran** : ajoute dans Aperçu une section compacte de `32px` `Sous-agents (Powertools)` avec anneaux de contexte et pastilles de modèle exactes ; un clic ouvre un volet ancré intégré à la barre d'onglets native du panneau auxiliaire ou s'étend en espace de travail plein écran réutilisant le Markdown natif, les blocs repliables et les bulles utilisateur pour la réflexion, les appels d'outils, les diffs de fichiers `+X -Y`, les popovers de contexte/vitesse, les messages de suivi et la copie des commandes de reprise Codex en terminal.
- **Outils d'espace de travail Direct-API enrichis et recherche web native par fournisseur** : les sous-agents Direct-API prennent en charge la lecture numérotée par ligne, la recherche glob/grep, le calcul de diff ligne par ligne via LCS, l'exécution parallèle des outils en lecture seule, la persistance atomique de session à chaque étape et la recherche web native sur OpenAI, OpenAI Responses, Anthropic et Gemini avec mise en cache de repli automatique.

### v2.17.3
- **Conversion automatique du texte collé long en pièce jointe `.txt` native (closes #135)** : ajoute l'option désactivée par défaut **Joindre automatiquement le texte collé long** avec seuil configurable (`1,000` / `2,000` / `4,000` / `8,000` caractères) dans **Stats et chat -> Améliorations des conversations** ; les longs textes bruts collés dans le champ principal ou de sous-agent sont convertis en pièces jointes natives `pasted-N.txt` stockées uniquement dans le répertoire privé `.user_uploaded/` propre à chaque conversation d'Antigravity (zéro pollution de l'espace de travail ni de Git), avec repli automatique vers le collage natif au-delà de 1 Mo, à partir de 5 pièces jointes, pour les images/fichiers ou dans les fenêtres SSH restreintes, ainsi qu'une récupération complète du texte en cas d'erreur.
- **Synchronisation optionnelle de l'utilisation multi-appareils et répartition par appareil dans l'Aperçu (intégrant et durcissant la PR #140, merci `@oxibys`)** : ajoute **Synchronisation multi-appareils** (désactivée par défaut) dans **Système** pour agréger les statistiques de requêtes et de coûts entre plusieurs appareils via dossier partagé ou SSH (sans jamais synchroniser le contenu des discussions), avec un anneau **Répartition par appareil** et des filtres par appareil dans l'Aperçu, des badges d'appareil par requête et l'outil CLI [scripts/sync.mjs](../scripts/sync.mjs) ; durci avec zéro E/S et zéro scan SSH lorsqu'il est désactivé, `sync.status` asynchrone non bloquant contre les blocages SMB/NAS, validation par liste blanche et contrôle de chemins des JSON distants, compatibilité `retryErrors` et compaction `CHECKPOINT`, écritures atomiques via [atomic-fs.mjs](../lib/atomic-fs.mjs) et parité sur les 12 langues.
- **Détection automatique asynchrone du proxy local en un clic (réécriture épurée inspirée de la PR #155, merci `@x1han`)** : ajoute le module léger purement asynchrone [proxy-detect.mjs](../lib/proxy-detect.mjs), déclenché uniquement sur clic de **Détection auto** dans **Comptes et proxy -> Proxy réseau**, qui sonde le proxy système de l'OS (chemin complet `reg.exe` sous Windows, `scutil` sous macOS, mode manuel `gsettings` sous Linux, hôte WSL2), les variables d'environnement et 6 ports proxy courants sûrs (en excluant les serveurs de dev `:8080`/`:8888`) avec vérification réelle TLS+HTTPS afin d'éviter les faux positifs ; efface systématiquement `authDraft` lors du basculement vers un candidat visant un autre `host:port` pour empêcher toute fuite d'identifiants entre proxys, avec prise en charge complète des 12 langues.

### v2.17.2
- **Correction du plantage du processus compagnon dû à un rejet non géré dans la prédiction d'intention et compatibilité avec les modèles de raisonnement (closes #152)** : corrige le rejet non géré dérivé de `.finally()` dans [intent-predictor.mjs](../lib/intent-predictor.mjs) qui faisait planter le processus compagnon sous Node 24 lors d'une annulation ou d'une erreur HTTP ; augmente `maxTokens` de `70` à `256`, évite la mise en cache des prédictions vides et supprime les blocs `<think>`/`<thought>` ; rend `temperature` facultatif dans [ai-provider.mjs](../lib/ai-provider.mjs) avec une nouvelle tentative automatique sans `temperature` en cas de rejet HTTP 400 ; place le déclencheur manuel de traduction de la réflexion en haut des longs blocs de réflexion afin d'éviter tout défilement.
- **Refonte du panneau Progression des tâches avec analyse en direct de `update_steps` natif (closes #139)** : analyse `update_steps` depuis `PLANNER_RESPONSE` dans [progress.mjs](../lib/progress.mjs) (prise en charge des chaînes JSON et tableaux, des 5 statuts d'étape, de la coexistence horodatée avec `task.md` et du report des tâches inachevées d'un tour à l'autre) ; [native-panels.js](../lib/native-panels.js) conserve l'orbe 3D de particules épuré sans anneau externe, ajoute une barre de progression en pilule de 20 points et des icônes monochromes natives (remplaçant le spinner figé par `pause` sur les étapes inachevées en pause), et replie les traces d'outils récentes dans le bouton `Outils N >` en bas dès qu'une liste d'étapes est présente.
- **Suivi et tarification des requêtes de compaction de contexte `CHECKPOINT` (intégrant et durcissant la PR #161, merci `@csszyft`)** : inclut les véritables compactions de contexte (`kind: 'compaction'`) dans les totaux d'utilisation, le coût estimé et le suivi des quotas à travers [database.mjs](../lib/database.mjs), [analytics.mjs](../lib/analytics.mjs), [dashboard.mjs](../lib/dashboard.mjs) et [session-parser.mjs](../lib/session-parser.mjs), avec résolution vérifiée des énumérations de modèles, repli déterministe sur la génération précédente, protection de la vitesse de décodage `avgTps`, alignement coût/tokens par tour, badges `.pt-compaction-tag` et infobulles détaillées dans les 12 langues.
- **Écritures atomiques, durcissement de la sécurité et fiabilité de la mise à jour, du proxy et de macOS** :
  - **Écritures atomiques avec fichier temporaire unique (closes #144)** : introduit le module partagé [atomic-fs.mjs](../lib/atomic-fs.mjs) (`${filePath}.${pid}.${uuid}.tmp`, création exclusive `wx`, nouvelles tentatives de renommage sous Windows et nettoyage dans `finally`) sur l'ensemble des 10 points d'écriture de paramètres et de cache pour éliminer les conditions de concurrence `ENOENT` entre plusieurs processus compagnons.
  - **Authentification fail-closed de l'interface locale du processus compagnon (closes #146)** : durcit [sidecar-ui.mjs](../lib/sidecar-ui.mjs) pour rejeter `/api/*` avec `401` dès que `token` est absent ou vide à l'aide d'une comparaison en temps constant `crypto.timingSafeEqual`.
  - **Repli vers GitHub Web Releases en cas de limitation de débit sur proxy partagé (closes #151, intégrant la PR #153, merci `@BlankXP`)** : bascule automatiquement des limites HTTP 403/429 de l'API GitHub vers le canal GitHub Web Releases strictement validé (vérification de l'origine, des redirections et limite de 4 Ko pour `.sha256` avec prise en charge du proxy), conserve les notes de version en cache pour la même version et localise l'erreur `RATE_LIMITED` partout.
  - **Correction du blocage du coupe-circuit de redémarrage automatique du proxy (closes #141)** : préserve `lastProxyAutoRelaunchAt` lorsque le port de débogage devient prêt, ajoute un délai d'expiration automatique de 30 minutes, réinitialise le compteur lors d'une modification du proxy ou d'un redémarrage manuel et affiche l'alerte du coupe-circuit dans les Paramètres.
  - **Correction de la détection erronée du bundle macOS Electron Helper (closes #157, intégrant et complétant la PR #158, merci `@xiaozixiaobei`)** : filtre les bundles `Antigravity Helper.app` et `Contents/Frameworks` à la fois dans `resolveMacSourceApp` et `resolveAntigravityExecutable`.
- **Finitions de l'interface et localisation en 12 langues** :
  - **Ajout de la localisation en turc (`tr`), portant la prise en charge à 12 langues (intégrant et complétant la PR #142, merci `@brhnshn`)** : atteint 100 % de parité sur les 9 packs de langue externes, ajoute la détection de traduction turque, reconstruit [lib/calendar-vendor.js](../lib/calendar-vendor.js) avec `tr`, ajoute [docs/README_TR.md](README_TR.md) et met à jour les barres de langue des 12 fichiers README.
  - **Traduction optionnelle en ligne des étapes et résumés de commandes et rechargement à chaud i18n (intégrant la PR #143, closes #145, intégrant la PR #156 ; merci `@Hi-Jiajun`, `@oxibys`)** : ajoute le sous-interrupteur optionnel `betaActivityTranslate` (désactivé par défaut) avec transport par lots, coût nul au repos et limite de concurrence, complète les traductions en 12 langues pour les sous-agents, Swarm et les invitations de mise à niveau de forfait, recharge automatiquement `custom-i18n.json` toutes les 4 s et localise les libellés de secours codés en dur en chinois pour les sessions ramifiées.
  - **Micro-interactions des popovers et corrections d'état** : reprend de manière sélective deux micro-interactions de `PR #149` (merci `@zhangr930103`) — une courbe miniature de débit des 14 dernières requêtes avec réticule au survol dans les statistiques de session, ainsi qu'un surlignage bidirectionnel segment/légende au survol et une barre bicolore de répartition du cache d'entrée par étape dans les détails du contexte ; modernise les barres du popover **Quota du compte** en barres droites arrondies de 6 px plus nettes ; mémorise automatiquement les plages temporelles non personnalisées choisies dans l'Aperçu (closes #160) ; propage les **Side Questions** actives et les sous-agents en cours d'exécution dans le faisceau animé de la barre latérale même après l'arrêt du tour principal (closes #150).

### v2.17.1
- **Indicateur de quota dans la saisie à double anneau concentrique unifié pour afficher simultanément les limites 5 heures et hebdomadaire (closes #136, intégrant l'idée de la PR #137, merci `@CryingCamel`)** : ajoute `5 h + Hebdo` dans **Paramètres -> Stats et chat -> Fenêtre de quota**, réunissant les deux limites dans un seul bouton doté d'un SVG à double anneau concentrique `17x17` de style Apple (anneau externe = limite 5 h, anneau interne = limite hebdomadaire ; coloration sémantique indépendante des anneaux et des valeurs `94% / 77%`, ouverture d'un popover unique **Quota du compte** ; bascule proprement en anneau simple pour les modèles à pool unique et respecte les modes **Gris discret**, **Icône seule** et réactif étroit).
- **Préservation du bouton de dépliage des sous-agents imbriqués dans les lignes compactes d'Aperçu et ajout d'infobulles de titre complet au survol (closes #132, d'après la PR #134, merci `@PIGzyj233`)** : conserve la mise en page compacte sur une ligne (`32px`) des sous-agents dans Aperçu, monte un bouton proxy de dépliage sûr pour React sur les lignes parentes imbriquées (avec repli `expand_more` et suivi en direct du nombre d'enfants) et attache aux titres des sous-agents les infobulles Powertools adaptées au thème pour révéler le nom complet non tronqué vers la gauche au survol.
- **Curseurs de vitesse continus pour le Faisceau animé de saisie active et le Faisceau animé dans la barre latérale (closes #127)** : ajoute dans **Animation et barre latérale** des curseurs continus `0.25x - 2.0x` pour les deux faisceaux (par défaut `1.0x`, pas de `0.05x`, portables via l'export/import des paramètres) avec ajustement fluide en direct sans réinitialiser la phase WebGL et aperçu synchronisé dans les Paramètres.
- **Correction de la boucle infinie de nouvelles tentatives de mise à jour intégrée lorsqu'une version plus récente remplace le cache de 12 h (closes #124)** : renvoie des métadonnées structurées `VERSION_CHANGED` depuis `update.install` côté backend et actualise immédiatement `update-check.json` ; **À propos**, la bannière flottante de rappel et le panneau auxiliaire se synchronisent automatiquement sur la dernière version et proposent un bouton **Vérifier à nouveau** en cas d'échec d'installation.
- **Correction du lanceur direct macOS sans effet et de la déconnexion provoquée par le redémarrage automatique au démarrage à froid (closes #126, closes #128, intégrant la PR #129, merci `@statertly-pixel`)** :
  - Filtre les binaires Electron Helper (`Antigravity Helper`) hors de `RECORDED_NODE` / `nodePath` et répare automatiquement lors de la mise à niveau les bundles `.app` défectueux déjà générés (#126 / PR #129) ;
  - Ajoute un délai de grâce de stabilisation au démarrage à froid (`missingPortPolls >= 2`) avant le redémarrage automatique macOS, ferme d'abord proprement le processus principal puis attend la fin complète de toute l'arborescence `.app/Contents/` (dont les Helpers `Contents/Frameworks/` et `language_server`) avant de relancer en instance unique, retire `-n` de `/usr/bin/open` et nettoie les variables résiduelles dans `cleanGuiEnv`.
- **Cache incrémental persistant sur disque des événements BD et accélération des RPC de tableau de bord et de quota (intégrant et durcissant la PR #122, merci `@lnb-git`)** : persiste les entrées incrémentales indexées par empreinte `.db/-wal` dans `plugin_data/agy-powertools/db-events-cache.json`, évitant les réanalyses complètes inutiles de SQLite lors des appels `dashboard` et `quota.observe` ; durci avec validation par expression régulière du nom de fichier de cache, validation et normalisation du schéma des événements désérialisés ainsi qu'écriture disque immédiate lors d'un `force: true` explicite.
- **Ajout de la localisation en portugais brésilien (`pt-BR`), portant la prise en charge à 11 langues (intégrant et complétant la PR #123, merci `@weesrnp`)** : aligne `pt-BR` à 100 % sur les 724 entrées `uiEntries` de `v2.17.1`, branche la traduction et la détection de saut en portugais dans [lib/translator.mjs](../lib/translator.mjs), reconstruit [lib/calendar-vendor.js](../lib/calendar-vendor.js) avec `ptBR`, ajoute [docs/README_PT_BR.md](README_PT_BR.md) et insère `Português (BR)` dans les barres de langue des 11 fichiers README.

### v2.17.0
- **Nouvel onglet de paramètres « Avancé » (6e catégorie ; toutes les fonctions IA expérimentales sont désactivées par défaut avec chargement différé de zéro octet)** :
  - **Traduction de la réflexion (Beta)** : intègre par défaut **Google Traduction** (Google Translate) sans connexion (bascule à trois niveaux `translateHtml` + `gtx` + Microsoft Edge via le canal proxy du plugin, prêt à l'emploi sans configuration) ainsi que la traduction en streaming via un modèle IA personnalisé. Strictement limité aux blocs repliables de réflexion tout en protégeant blocs de code, code en ligne, URL et identifiants par masquage de marqueurs ; prend en charge « Traduction uniquement » ou « Bilingue », le chargement différé automatique dans la zone visible ou « Clic manuel », le basculement instantané « Original / Traduit » aligné à gauche par bloc, la mise en cache complète du bloc après streaming pour une réouverture instantanée sans rechargement et la purge automatique du cache local `0600` de 7 jours à la désactivation.
  - **Prédiction d'intention dans la zone de saisie (Beta)** : génère des suggestions de suite à la demande lorsqu'une réponse se termine et que la zone de saisie principale est vide, et sur les discussions inactives de l'historique uniquement lors d'un clic explicite ou d'un focus clavier `Tab` sur le champ vide (aucun appel API lors du parcours de la barre latérale). Après un délai de grâce de `160ms`, fait défiler en ligne des messages de chargement animés en 10 langues avant d'afficher un texte fantôme gris discret avec l'indice `Tab` (appuyer sur `Tab` insère sans envoyer ; effacer le texte restaure immédiatement la suggestion en mémoire du tour ; saisir, coller, composer via IME ou appuyer sur `Esc` annule aussitôt et interrompt la requête en cours, sans écriture sur disque).
  - **« Fournisseurs personnalisés » multiprotocole et « Sélection du modèle » unifiée** : met à niveau [proxy.mjs](../lib/proxy.mjs) pour le streaming POST, JSON et SSE ; gère plusieurs fournisseurs nommés dans un fichier local `0600` dédié `ai-providers.json` (isolé de l'export/import des paramètres). La boîte de dialogue « Ajouter un fournisseur » / « Modifier le fournisseur » réutilise le sélecteur segmenté de Tarifs pour les protocoles **Compatible OpenAI**, **OpenAI Responses**, **Compatible Anthropic** et **Compatible Gemini**, avec bouton œil pour afficher/masquer la clé API, récupération des modèles en un clic avec sélection multiple filtrable et test de connectivité ; dessous, assigne de façon unifiée le **Modèle par défaut**, le **Modèle de traduction de la réflexion** et le **Modèle de prédiction d'intention**.
- **Indicateurs discrets dans la saisie et popover de quota à barres ondulées MD3 Expressive (closes #115, closes #116)** :
  - **Stats et chat** ajoute **Style des indicateurs de saisie** (`Sémantique` / `Gris discret`) et **Icône seule** (masque les chiffres en ligne pour un pied minimaliste façon Codex sur la saisie principale et les sous-agents), ainsi que la teinte **Monochrome** pour le **Halo de quota autour de la saisie**.
  - Ajoute l'**Indicateur de quota dans la saisie** optionnel (désactivé par défaut) avec sélecteur indépendant **Fenêtre de quota** (`Auto (plus basse)` / `Limite de 5 heures` / `Limite hebdomadaire`) suivant le pool du modèle actif ; un clic ouvre le nouveau popover compact **Quota du compte** de `268px` doté de barres de progression ondulées **Material 3 Expressive** (piste active sinusoïdale, espace de 4px, piste inactive droite et point final) et d'une hiérarchie typographique claire par groupe.
- **Épingler le panneau Aperçu dans les fenêtres étroites (closes #114)** : ajoute **Épingler Aperçu dans les fenêtres étroites** (désactivé par défaut) dans la catégorie renommée **Animation et barre latérale**, accompagné d'un bouton punaise monochrome dans l'en-tête d'Aperçu (contour non épinglé, plein une fois épinglé), maintenant le panneau droit ancré en fenêtre étroite tout en respectant le repli manuel.
- **Harmonisation des Paramètres et de l'Accès rapide** :
  - **Accès rapide dans la barre de titre** et la page de gestion mémorisent durablement le dernier onglet et la dernière catégorie de Paramètres consultés après fermeture, réouverture ou changement de conversation ;
  - Le deuxième onglet des Paramètres est renommé **Animation et barre latérale**, et les groupes de boutons disparates (moteur, affichage et déclenchement de traduction, style des indicateurs, teinte du halo, style du faisceau latéral) sont unifiés en listes déroulantes homogènes ;
  - Localisation complète dans les 10 langues d'interface pour tous les nouveaux contrôles et les 10 messages de chargement, accompagnée d'une couverture complète de tests automatisés.

### v2.16.14
- **Correction de la régression lors du changement de compte sous Windows signalant `process-list-unavailable` et ignorant la restauration des identifiants (closes #120)** : réécriture de `listWindowsCredentialWriters()` dans [relaunch-worker.mjs](../scripts/relaunch-worker.mjs) afin d'éviter les dépassements de délai de l'analyse non bornée `tasklist /FI USERNAME` en exécutant d'abord un `tasklist /FO CSV /NH` rapide sans filtre, en ignorant `PID 0` (`System Idle Process`) non concerné, puis en restreignant la requête par paire `IMAGENAME + USERNAME` correspondante avec prise en charge des messages localisés sans résultat uniquement lorsque des processus d'écriture sont présents.
- **Correction des échecs de redémarrage proxy en mode WSL2 et des boucles de désynchronisation `not-applied` (closes #113)** : copie systématique de `relaunch-worker.mjs` vers `%TEMP%` sous Windows avec répertoire de travail `cwd` assorti (évitant les blocages 9P UNC au-delà du délai ACK de 6 s), transmission et validation par liste blanche de `--wsl-distro=<distro>`, et propagation ou nettoyage automatique des variables proxy, `AGY_POWERTOOLS_PROXY_SPEC` et `GODEBUG` via des entrées `WSLENV` `/u` unidirectionnelles dans [relaunch-worker.mjs](../scripts/relaunch-worker.mjs) pour les tâches WSL2.
- **Priorité aux environnements d'exécution Node 22.5+ compatibles `node:sqlite` sur les hôtes SSH distants (intégrant la PR #117, merci `@dubhe`)** : mise à jour de [ssh-remote.mjs](../lib/ssh-remote.mjs) pour sonder `nvm`, `fnm`, `mise`, `asdf`, `volta` et `~/.antigravity-hub-server/bin/agy-node` afin de sélectionner la version la plus récente de Node compatible `node:sqlite`, avec filtrage ancré des segments de version et compatibilité sécurisée avec `set -e`.

### v2.16.13
- **Conversion en CNY via des taux de change en direct silencieux et automatiques (repli codé en dur à `6.7`, zéro interface de taux)** : ajout de `createExchangeRateStore` dans [pricing.mjs](../lib/pricing.mjs) récupérant en arrière-plan des taux publics gratuits USD vers CNY via `createProxyFetcher()` (`open.er-api.com` avec repli sur `api.frankfurter.app`, cache local de 24 h et repli silencieux à `6.7` hors ligne), et suppression du champ de taux manuel et de la note tarifaire dans Paramètres et Tarifs.
- **Correction de l'absence de la télémétrie en pied de réponse et du bouton de branchement `...` sous Antigravity 2.35.2 (closes #111)** : introduction de l'assistant dédié `findResponseActionRow()` qui remonte les ancêtres d'un tour au-delà de `[data-turn-content]` / `worked-for-collapsible`, retire les conteneurs d'infobulle à bouton unique et s'appuie en cascade sur les attributs, ligatures d'icônes, infobulles liées et métadonnées React fiber tout en rétablissant le cache `responseDoneCache`.
- **Préservation de la largeur du panneau d'accès rapide grâce à l'espace disponible à gauche sur les fenêtres étroites (closes #110, intégrant la PR #109, merci `@qimengdunjia`)** : remplacement de la réduction fixe `64vw` de `.pt-qp-pop` par la largeur dynamique mesurée `--pt-qp-max-w` afin de conserver la disposition large sur deux colonnes sur les fenêtres `960px–1468px`, avec nettoyage des attributs lors de la fermeture, de la désactivation ou du démontage.
- **Ajout de la localisation vietnamienne (`vi`) et de `docs/README_VI.md` (intégrant la PR #112, merci `@nhattuan612`)** : extension à 10 langues d'interface avec alignement complet des 623 entrées `uiEntries`, harmonisation de l'expression régulière `Worked for` / `Đã xử lý` et ajout du lien `Tiếng Việt` dans les 10 fichiers README.

### v2.16.12
- **Interface des Paramètres repensée par catégories avec recherche en direct inter-catégories** : réorganisation des Paramètres en 5 catégories segmentées en haut (« Général », « Faisceaux et barre latérale », « Stats et chat », « Comptes et proxy », « Système ») accompagnées d'un champ de recherche en direct multi-catégories ; intégration de 4 options subordonnées (masquer l'indicateur à quatre points, fenêtre du halo de quota, clic sur la durée pour déplier les outils, épinglage automatique des projets déposés) dans les tiroirs parents, suppression de 3 lignes d'affichage en double tout en conservant la persistance, regroupement d'Exporter / Importer / Réinitialiser sur une seule ligne, allègement des descriptions et maintien permanent de la carte « À propos » en bas.
- **Ajout des styles « Impulsion interne » et « Halo externe » pour le faisceau actif de la barre latérale** : bordure animée ultra-fine de 1 px avec 3 halos lumineux dérivant et respirant à des périodes premières entre elles, dégradé de teinte continu pour les palettes multicolores, lueur externe compacte sans rognage, cadre d'aperçu à taille fixe sans décalage, localisation complète en neuf langues et réglage du contraste clair/sombre, tout en conservant « Balayage inférieur » par défaut.
- **Lancement direct hybride en une étape sous macOS (closes #87, closes #101, intégrant la PR #105, merci `@puyialeng233-spec`)** : ajout du lanceur partagé à configuration en direct [launch-macos.mjs](../scripts/launch-macos.mjs) et des commandes réservées à macOS dans les Paramètres (« Créer l'icône de lancement », « Afficher dans le Finder », « Supprimer l'icône », « Copier la commande »), gérant à la demande un bundle léger `LSUIElement` `~/Applications/Antigravity (Powertools).app` avec synchronisation automatique de l'icône `.icns` et rafraîchissement/nettoyage `lsregister -f/-u`.
- **Unité de tokens, affichage léger en CNY et formatage des durées à l'heure** :
  - Ajout de **Unité de tokens** (format international `K / M / B` avec passage en `B` au-delà d'un milliard, ou chinois simplifié `万 / 亿` et chinois traditionnel `萬 / 億`) dans Aperçu, Requêtes, Fenêtre de contexte, Statistiques de session, Sous-agents et Pied de réponse ;
  - Ajout de **Devise d'affichage** (`USD $` / `CNY ¥`) sans aucune dépendance réseau externe, avec taux de référence intégré `7.2` et possibilité de taux personnalisé dans toutes les vues de coût et Tarifs ;
  - Passage automatique des durées `>= 1 h` en heures / minutes / secondes (`21h 53m 18s` / `21小时53分18秒`) dans les statistiques de session et des sous-agents, et au format `h:mm:ss` dans les horloges de Progression des tâches.
- **Finitions d'interface et corrections d'interaction** : correction de l'ouverture automatique intempestive de l'infobulle du premier sous-agent lors du clic sur l'anneau de contexte (désormais conditionnée au focus clavier `:focus-visible`) et restriction stricte du survol au nom du sous-agent ; suppression des infobulles redondantes sur l'orbe et le titre de Progression des tâches ; suppression de la ligne inutilisée « Fenêtre de cache » dans les statistiques de session ; remplacement du texte cassé `stop` sur les boutons « Arrêter l'aperçu » par une icône SVG nette intégrée.
- **Fiabilité du backend et durcissement de sécurité (intégrant sélectivement PR #102, PR #103, PR #105, PR #106, merci `@puyialeng233-spec`)** :
  - Définition explicite de `NODE_USE_ENV_PROXY: "0"` dans `sidecar.json` et les workers de mise à jour afin d'isoler les variables proxy héritées de l'hôte ;
  - Prise en charge de `language_server_windows_*.exe` et `agy.exe` dans le relanceur Windows avec validation `tasklist` en mode fail-closed, préservation de `ANTIGRAVITY_USER_DATA_DIR` personnalisé, vérification fail-closed des adresses e-mail d'identifiants avec passage au parseur `.NET JavaScriptSerializer`, et ajout de garde-fous stricts d'attribution de quota multi-compte et de verrous contre les bascules concurrentes ;
  - Ajout de la phase `submitting`, d'un `requestId` monotone et de `lastUpdateActionAt` dans `sidecar-ui.mjs` pour éliminer les conditions de concurrence lors du sondage de mise à jour ;
  - Ancrage des chemins racines via `realpathSync.native` sur tout le cycle de mise à jour (protection `TOCTOU`) et vérification systématique `assertOwnedPath` sur tous les chemins de nettoyage et de déverrouillage dans [lifecycle.mjs](../lib/lifecycle.mjs) et [update-manager.mjs](../lib/update-manager.mjs).

<details>
<summary>Voir les versions antérieures (v2.16.4 - v2.16.11)</summary>

### v2.16.11
- **Correction du plantage du sidecar sous proxy SOCKS5 et renforcement de la fiabilité du redémarrage proxy (#93, #64)** : suppression de `NODE_USE_ENV_PROXY` (qui fait planter Node `fetch` avec SOCKS5/SOCKS5H), migration de [pricing.mjs](../lib/pricing.mjs) vers `createProxyFetcher()`, allongement du délai ACK de redémarrage Windows à 6 s avec réinitialisation de `lastRelaunchAt` en cas d'échec, redémarrage automatique lors de modifications externes de la configuration proxy, exécution non bloquante de `configureLaunchers()` et préservation du délai de blocage de 24 h lors des vérifications du port de débogage toutes les 4 s.
- **Correction de la corruption croisée d'identifiants multi-compte et du décodage du préfixe trousseau macOS (#97, #95)** : ajout de l'extraction et des garde-fous de collision `refreshHash`, arrêt ciblé des processus `language_server.exe` de l'utilisateur courant avant la restauration dynamique post-arrêt et le nettoyage de `credential-user-scope` (sans jamais laisser l'IDE fermé en cas de processus élevé ou d'erreur transitoire), ajout de la vérification `fromLsAddress` avec retour d'auto-réparation `switchMismatch`, et dépaquetage unifié du préfixe macOS `go-keyring-base64:` côté JS et Win32 C#.
- **Prise en charge des jonctions NTFS `.gemini` sous Windows et correction de la bannière d'installation bloquée dans le panneau auxiliaire (#96, #100)** : [lifecycle.mjs](../lib/lifecycle.mjs) autorise les liens symboliques/jonctions à la racine `.gemini` dans `assertOwnedPath` tout en rejetant strictement les liens internes, ajoute un repli de copie inter-volumes `EXDEV`, affiche les détails d'erreur `update.install` dans « À propos » et réinitialise la bannière d'installation du panneau auxiliaire lorsque l'état passe de `installing` à `idle`.
- **Correction des graisses de police personnalisées inégales et de la dérive de `font-variation-settings` sur `body`** : introduction d'une échelle monotone `--agy-fw-*` dans [native-ui.js](../lib/native-ui.js) surchargeant les variables Tailwind `--font-weight-*` de l'hôte avec `font-variation-settings: normal` sur `body`, et rattachement des styles du panneau et du moniteur latéral à `--agy-fw-*` (aucun changement lorsque la graisse personnalisée est désactivée).
- **Correction du plantage par corruption mémoire sous Node 24 Windows lors de l'analyse des raccourcis binaires `.lnk`** : remplacement de `utf16le.toLowerCase()` dans [launcher.mjs](../lib/launcher.mjs) par une analyse d'octets bruts sans allocation (`containsFoldedBytes`) couvrant l'ASCII ainsi que les décalages UTF-16LE pairs et impairs.
- **Relèvement de la limite d'entrée de `custom-i18n.json` et intégration de trois PR communautaires (#94, PR #98, PR #86, PR #83, merci `@mutezebra`, `@Nazumeki`, `@Hi-Jiajun`)** :
  - Relèvement de la limite par entrée de `custom-i18n.json` de 400 à 2000 caractères (#94).
  - Prise en charge de la navigation `:line[:col]` en fin d'URL `file://` dans les fenêtres locales et SSH distantes, en gérant les chemins contenant `#`, les noms de fichiers POSIX littéraux `:chiffre` et les indices `:0` invalides (PR #98).
  - Adoption d'une mise en page Paramètres affleurante à 12 px sans séparateurs redondants, d'un faisceau latéral symétrique à 6 couleurs avec halo ajusté en mode clair et synchronisation en direct de la teinte `quota` (PR #86).
  - Intégration sélective de 400 chaînes d'interface statiques en neuf langues avec protection des titres `controlOnlyLabels`, corrections de la table en chinois traditionnel et infobulles thématiques sensibles au contexte dans Aperçu (PR #83).

### v2.16.10
- **Correction du contournement du tunnel proxy HTTPS lors de la vérification des mises à jour (PR #92, #90, merci `@qimengdunjia`)** : utilise un `https.Agent` dédié pour le socket TLS tunnellisé au lieu de `agent: false`, conserve l'annulation `AbortSignal` en cours de téléchargement et aligne les délais RPC de mise à jour sur 18 s.
- **Correction du scintillement de l'IME Windows pendant les longues séquences d'outils (#89)** : limite `composerRingSig` aux champs visibles des boutons tout en gardant les fenêtres contextuelles ouvertes à jour en temps réel.
- **Importation et exportation des paramètres personnels (#88)** : exporte/importe uniquement les préférences portables en JSON en supprimant les identifiants proxy et sans jamais inclure les comptes ou secrets, avec gestion non bloquante des polices absentes entre OS.

### v2.16.9
- **Remplacement du relanceur Windows PowerShell/`.lnk` par un worker Node.js statique afin d'éliminer les faux positifs d'antivirus/EDR d'entreprise** : utilise les fichiers statiques vérifiés `scripts/relaunch-worker.mjs` et `scripts/relaunch-antigravity.cmd` sans PowerShell, ni création dynamique de `.lnk`/`.ps1`, ni drapeaux masqués ou auto-suppression, avec pré-filtrage `.lnk` en Node pur, vérification ACK réelle et bascule propre vers le redémarrage manuel en cas de blocage.
- **Correction des pics de vitesse (`peakTps`) gonflés par les rafales mises en tampon** : reclasse les fins de flux tamponnées extrêmes (`< 1500 ms`, `< 6 %` de la durée, `>= 500` tokens) en débit global (y compris sur les archives existantes) et calcule `robustPeakTps` sur les flux soutenus (`>= 3 s`, `>= 100` tokens) avec filtrage des valeurs aberrantes de Tukey tout en préservant les modèles Flash réellement rapides.

### v2.16.8
- **Conversion des fichiers volumineux (> 20 Mo) déposés dans le compositeur en références natives (#46)** : conserve la limite native de 20 Mo pour les fichiers ordinaires et insère les fichiers locaux dépassant 20 Mo sous forme de références natives sans lire leur contenu, tout en préservant les pièces jointes normales lors des dépôts mixtes et en isolant la barre latérale ainsi que les fenêtres SSH distantes.
- **Restriction des traductions du menu d'affichage de la barre latérale aux contextes de menu (intégrant la PR #82, merci `@statertly-pixel`)** : limite `Project`, `Sort Conversations`, `Sort Projects`, `Auto Pin`, `Archived Only`, `Subtitles` et `Decorations` aux menus dans les neuf langues afin de préserver les titres de conversations ou de projets homonymes.

### v2.16.7
- **Localisation native en neuf langues (intégrant la PR #80 en français, merci `@oxibys`)** : ajout du français, du japonais, du coréen, de l'allemand, de l'espagnol et du russe via des packs modulaires chargés à la demande (`lib/locales/` et RPC `i18n.pack`), avec guides README complets dans les neuf langues.
- **Traduction complète du menu Options d'affichage de la barre latérale (#79)** : traduction de `Sort Conversations`, `Sort Projects`, `Auto Pin`, `Archived Only`, `Subtitles`, `Decorations` et `Project` dans les menus sans affecter les noms de projets ni le code.
- **Correction définitive de la fenêtre Windows Terminal résiduelle après redémarrage sous Windows 11 (#61, merci `@poneisme`)** : lancement d'`Antigravity.exe` via un relais CUI sans fenêtre (`-LaunchOnly`) appelant `Start-Process` afin de couper entièrement l'héritage ConPTY sans déclencher d'alerte antivirus.

### v2.16.6
- **Correction des lignes de conversation non cliquables dans la barre latérale lorsque le faisceau actif est activé** : suppression de la règle `position: relative` sur les éléments enfants qui réduisait le lien `position: absolute; inset: 0` d'Antigravity, rétablissant le clic sur toute la ligne et les boutons au survol.
- **Affinage de la couche du faisceau inférieur et fondu sur les bords** : élévation de la couche `pointer-events: none` au-dessus de la barre d'actions au survol (`z-index: 20`) pour supprimer la coupure rectangulaire derrière les icônes, et ajout de masques de fondu gauche/droite (`.agy-sb-fade`).

### v2.16.5
- **Correction de la précision des quotas hebdomadaires et des statistiques d'utilisation (#63)** :
  - `lib/quota.mjs` : empêche les analyses remises à zéro ou en régression d'écraser des points de contrôle valides et conserve la progression mesurée.
  - `lib/dashboard.mjs` : associe chaque requête aux bornes hebdomadaires de son propre groupe de quota (Gemini / Claude / Argon) au lieu de partager un horodatage de début unique.
  - `lib/analytics.mjs` : conserve une archive d'utilisation atomique par profil (rétention 90 jours, jusqu'à 20 000 requêtes) afin que les totaux hebdomadaires ne chutent pas lors de la purge d'anciens fichiers `.db`.
- **Épuration de l'interface et traductions des paramètres** :
  - Suppression des infobulles redondantes au survol sur l'anneau de contexte, l'anneau de sous-agent et le déclencheur de vitesse (tout en conservant `aria-label`).
  - Simplification de la carte Coût dans Aperçu et de l'en-tête Coût dans Statistiques par modèle : conservation uniquement du coût total et du coût moyen par requête.
  - Ajout de 5 traductions manquantes des paramètres Antigravity 2.35.2 (`Search shortcuts...`, `Settings for conversations outside of projects`, `Hide breakdown`, `Notification settings`, `Automatic check for updates`).
- **PR communautaires et améliorations** :
  - **Sélecteur de police locale et de graisse (PR #78, merci `@awei84`)** : sélecteurs natifs sur une seule ligne avec lecture des tables OpenType `name`, recherche bilingue et filtrage des graisses réellement disponibles, en excluant les polices d'icônes et les terminaux xterm.
  - **Faisceau inférieur de la barre latérale et groupe « En cours » épinglé (PR #76, merci `@whitzard0421`)** : tous deux désactivés par défaut ; faisceau 100 % CSS en bordure inférieure (sans WebGL, respecte `prefers-reduced-motion`).
  - **Glisser-déposer de dossiers sur la barre latérale pour créer un projet (PR #73, merci `@niuanhua-ydy`)** : validation de répertoire/lien symbolique et isolation des fenêtres SSH distantes.
  - **Télémétrie en pied de réponse (PR #65, merci `@wwwsideexiecom-boop`)** : désactivée par défaut ; affiche modèle, taux de cache, tokens entrée/sortie et coût estimé par tour en ligne et au survol.

### v2.16.4
- **Correction de l'héritage de session console lors du redémarrage Windows (#61)** : lancement d'`Antigravity.exe` via `ProcessStartInfo` (`UseShellExecute = $false`, `CreateNoWindow = $true`).
- **Correction des écritures OAuth macOS volumineuses sans exposition dans `argv` (#75)** : bascule vers `/usr/bin/osascript -l JavaScript` sur `stdin` via `Security.framework` lorsque `/usr/bin/security -i` approche la limite de 4096 octets.
- **Réduction du coût d'analyse et de transfert lors de l'interrogation de longues conversations (#62)** : mise en cache des instantanés côté sidecar avec réponse `{ unchanged: true, stateRev }` et progression locale des chronomètres dans le moteur de rendu.
- **Correction du délai de relance macOS au démarrage à froid et de la concurrence (#64)**, **correction des raccourcis d'édition sur place et récupération de brouillon (#70)**, **suppression du flash du plan de secours (#74)** et **surcharges de localisation `custom-i18n.json`, commandes slash 2.35 et détection de la langue système (#68, #69)**.
- **PR communautaires** : récupération SSH distante au démarrage précoce (PR #67, `@qimengdunjia`), fusion de la télémétrie Antigravity CLI et groupe de quota Argon (PR #71, `@zhangyu-ch`), et en-tête/barre de filtres fixes de la page de gestion (PR #72, `@niuanhua-ydy`).

</details>

Voir l'historique complet dans [README_EN.md](../README_EN.md#changelog).

---

## Licence et liens

- **Licence** : [MIT License](../LICENSE) (calendrier de plage de dates personnalisé adapté de HextaUI avec `react-day-picker` et `date-fns` ; voir [lib/vendor/NOTICE.txt](../lib/vendor/NOTICE.txt))
- **Problèmes** : [GitHub Issues](https://github.com/WhiteBr1ck/agy-powertools/issues) (merci d'indiquer le système d'exploitation, la version d'Antigravity et la version du plugin)
- **Communauté** : [LINUX DO](https://linux.do/)
