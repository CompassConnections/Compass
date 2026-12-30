# FAQ – Compass

Compass est un annuaire gratuit et ouvert où chaque membre écrit une page sur qui il est, pour trouver un partenaire de
vie et des amis proches.

## Les bases

### Pourquoi la plateforme s’appelle Compass ?

Parce qu’une boussole donne une direction. La plateforme t’oriente vers les personnes qui partagent tes valeurs et
ce que tu attends de la vie : d’abord un partenaire de vie, mais aussi d’autres relations durables, comme des amis
proches ou des collaborateurs.

### Pour qui est Compass ?

Pour les personnes qui veulent une relation durable et sont prêtes à s’y investir : qui écrivent ce qui compte pour
elles et ce qu’elles attendent d’un partenaire, qui lisent un profil avant d’écrire à la personne, et qui préfèrent
une vraie conversation à vingt premiers messages. Nous comptons beaucoup de véganes, de personnes covid-conscientes,
de personnes qui travaillent dans le secteur associatif et d’altruistes efficaces.

### En quoi Compass est-il différent des autres applications de rencontre ?

- Un profil fait une page et dit ce qui doit correspondre et là où son auteur accepte volontiers la différence. Un
  premier message doit être un paragraphe sur ce que la personne a écrit. La première conversation porte donc le plus
  souvent sur la question de savoir si vos vies iraient ensemble.
- Tu cherches par mots-clés, ce qui permet de trouver des personnes qui partagent un intérêt de niche (« minimalisme
  », « Système 1 / Système 2 », « cinéma indépendant »).
- L’annuaire est ouvert : tu vois tous les profils, tu les filtres et tu cherches librement. Aucun algorithme
  ne décide de qui t’est montré.
- Tu peux enregistrer une recherche et être prévenu quand une nouvelle personne y correspond, sans avoir à faire
  défiler sans fin.
- Les valeurs et les idées passent en premier. Les photos restent secondaires.
- Un premier message n’est jamais un texte copié-collé, et il faut un profil rédigé avant de pouvoir en envoyer un.
- Les inscriptions via VPN ou depuis des réseaux utilisés par d’anciens abuseurs sont retenues pour vérification
  humaine avant de pouvoir écrire à qui que ce soit. Quand les photos d’un compte paraissent suspectes, un modérateur le suspend jusqu’à ce qu’un selfie en direct montre que la personne derrière le compte est bien celle de sa photo principale. Comme tout le monde voit le profil de tout le monde, les arnaques
  sont vite signalées. Des membres nous disent que c’est l’une des rares plateformes où ils n’ont croisé ni arnaque ni
  bot.
- Pas de publicité, pas d’abonnement, rien à débloquer. Le code et nos finances sont publics, et ce sont des bénévoles
  qui font tourner Compass.

### Compass est-il destiné à la rencontre ou à l’amitié ?

Compass est d’abord conçu pour les personnes qui cherchent un partenaire sur le long terme, et il convient aussi à
d’autres relations durables. Sur ton profil, tu indiques si tu cherches une relation amoureuse, amicale ou
collaborative, et tu peux filtrer les autres profils de la même façon.

### Comment le score de compatibilité est-il calculé ?

Le **score de compatibilité** estime la probabilité que deux personnes soient heureuses ensemble sur le long terme. Il
repose sur deux types d’informations :

- **Les questions de compatibilité.** Pour chaque question, tu donnes ta réponse, les réponses que tu
  accepterais chez les autres et l’importance que tu y accordes. Les correspondances sont évaluées selon
  l’alignement des réponses et des réponses acceptées, dans les deux sens, pondéré par l’importance. Voir cette
  [vidéo](https://www.youtube.com/watch?v=m9PiPlRuy6E) pour les calculs.
- **Vos profils.** Tranche d’âge, distance, désir d’enfants, style et statut relationnels, langues, religion,
  politique, alimentation, substances, personnalité, ainsi que les centres d’intérêt, causes et domaines de travail
  partagés ajoutent chacun une ligne pondérée. Quelques incompatibilités structurelles (genre recherché, type de
  lien, monogamie, réponses opposées sur les enfants) sont des critères éliminatoires qui suppriment le score.

Les lignes se combinent en une moyenne géométrique pondérée : une mauvaise ligne sur un sujet important fait baisser
le score au lieu d’être noyée dans la moyenne. Chaque score est accompagné d’une fourchette probable, et sur tout
profil tu peux ouvrir le **détail** pour voir chaque ligne. [Comment le score est calculé](/compatibility-score)
explique chaque règle et chaque poids.

L’[implémentation complète](https://github.com/CompassConnections/Compass/blob/main/common/src/profiles/compatibility-factors.ts) est **open source** et ouverte à la révision, aux retours et aux améliorations de la communauté.

### Comment rester en sécurité sur Compass ?

Reste sur Compass tant que tu ne fais pas confiance à la personne, passe un appel vidéo avant de vous rencontrer, et n’envoie jamais d’argent à quelqu’un que tu n’as pas rencontré en personne. Le [guide de sécurité](/safety) détaille chacun de ces points, explique comment vérifier qu’un profil est réel et que faire si quelque chose s’est mal passé. Pour signaler ou bloquer quelqu’un, consulte [la page d’aide](/help#safety-report).

## Financement et gouvernance

### Compass est-il vraiment gratuit ?

Oui. Il n’y a ni publicité, ni abonnement, ni formule payante, et le code est open source. Compass est financé par des
[dons](/donate) et par les personnes qui y consacrent du temps : code, design, retours, ou simplement
bouche-à-oreille. Toutes les recettes et dépenses sont publiées sur la [page des finances](/financials).

### Comment fonctionne la gouvernance ?

Compass est géré selon une [constitution](/constitution) publique. L’équipe prend les décisions, et les membres peuvent
opposer leur veto à chacune d’elles : chaque membre a une voix, et aucune voix ne s’acquiert par un don ou du bénévolat.
Introduire de la publicité, des fonctions payantes ou une monétisation des données exigerait un vote de la communauté.
Les membres font aussi des [propositions](/vote) et votent dessus, ce qui aide l’équipe à décider quoi développer.
Compass restera toujours un projet appartenant à sa communauté, à l’abri de toute mainmise d’une entreprise.

### Qui a créé Compass ?

Compass a été lancé par [Martin Braquet](https://www.martinbraquet.com), ingénieur et chercheur belge, aujourd’hui
installé au Royaume-Uni. Il a travaillé aux États-Unis, puis passé six mois en Inde et en Indonésie, chez des amis
d’abord rencontrés en ligne. Ce séjour lui a donné un attachement profond pour les habitants des pays en
développement, et il consacre aujourd’hui une partie de son travail au développement international. Il lui a aussi
montré ce que permet Internet : sa vie a changé de cap, et il a noué des relations avec des personnes qu’il n’aurait
jamais rencontrées autrement.

La recherche en psychologie des relations montre que les valeurs partagées sont au cœur de la satisfaction dans une
relation. Les plateformes grand public, avec leurs swipes, leurs bios courtes et leurs photos mises en avant, ne sont
pas faites pour les révéler. Compass a été créé pour combler cet écart entre ce dont les gens ont besoin et ce que
proposent les applications de rencontre : un annuaire ouvert de personnes aux intentions claires.

Compass est l’un des projets à but non lucratif, au service du bien commun, que Martin a lancés. Il a un
[profil](/Martin) sur Compass, comme tout le monde.

### Quelle est la vision à long terme ?

Que Compass devienne ce que Linux est au logiciel, Wikipédia au savoir et Firefox à la navigation : une infrastructure
publique et open source que chacun peut utiliser, améliorer et à laquelle on peut se fier. Nous pensons que les
relations humaines méritent le même traitement : gratuit, transparent, détenu par la communauté et à l’abri de toute
mainmise d’une entreprise.

Pour l’instant, la priorité est de recueillir des retours, de faire grandir la communauté et de réunir les dons qui
font fonctionner la plateforme.

## Confidentialité et technique

### Mes données sont-elles sécurisées ?

- Tes données ne sont jamais vendues, et il n’y a aucune publicité à cibler.
- Tu choisis qui peut voir ton profil : les membres uniquement, ou tout le monde sur le web.
- Les messages sont chiffrés dans la base de données en AES-256. Ils ne sont pas encore chiffrés de bout en bout ;
  cela pourra venir dans une version ultérieure.
- Les données sont hébergées chez Supabase et Firebase, et l'API tourne sur Google Cloud. La notification d'un
  nouveau message sur ton téléphone fait passer son texte par Google, et par Apple sur un iPhone : la
  politique de confidentialité détaille [ce qui arrive chez Google](/privacy#ce-qui-arrive-chez-google).
- Tu peux à tout moment télécharger ce que Compass détient sur toi, ou supprimer ton compte, depuis tes
  [paramètres](/settings).

La [politique de confidentialité](/privacy) donne le détail.

### Compass gagne-t-il de l’argent avec mes données ?

Non. Tes données ne sont ni vendues ni partagées pour la publicité de qui que ce soit, il n’y a aucune publicité,
et aucun modèle n’est entraîné sur ce que tu écris.

Tes données servent à faire fonctionner la plateforme : montrer ton profil aux personnes à qui tu as choisi de
le montrer, et nous indiquer quoi améliorer ensuite. Les entreprises qui hébergent le service reçoivent ce que
ce travail exige, et la politique de confidentialité
[les nomme une à une](/privacy#les-tiers-dont-nous-dependons). La [page des statistiques](/stats) publie des
totaux qui n’identifient personne.

Nous savons qu’un profil contient ici des choses très sensibles : convictions, opinions politiques, orientation,
santé, ce que tu attends de ta vie. Nous faisons de notre mieux pour les protéger, et nous disons où sont les
limites, sous [Mes données sont-elles sécurisées ?](/faq#mes-donnees-sont-elles-securisees) et dans la section
[stockage et sécurité](/privacy#stockage-et-securite) de la politique de confidentialité. Et comme Compass est un
annuaire ouvert, que des milliers de membres pourraient consulter à l’avenir, nous te conseillons de ne mettre sur ton
profil que des informations générales, et de garder les plus sensibles pour tes échanges en privé.

### Où Compass utilise-t-il l’IA ?

À deux endroits : pour écrire le code, et dans quelques fonctions.

- **Écrire le code.** Compass est construit avec des assistants de programmation par IA. C’est de l’ingénierie
  assistée par IA, pas du « vibe coding », où l’on accepte ce qu’un modèle écrit sans le lire. Ici, un ingénieur
  décide quoi construire, relit et teste chaque changement, et en répond. Le
  [code est public](https://github.com/CompassConnections/Compass), chacun peut donc vérifier.
- **Les fonctions que tu choisis d’utiliser.** L’assistant de profil remplit le formulaire à partir d’un texte,
  d’un lien ou de ta voix, et la zone de question des pages d’aide répond à partir de nos pages publiques. Les
  deux sont facultatifs : chaque champ peut être saisi à la main, et le formulaire de contact arrive chez une
  personne.
- **Une vérification que tu ne peux pas désactiver.** Le premier message de chaque conversation est d’abord
  vérifié par des règles fixes de notre code : sa longueur, les répétitions ne comptant qu’une fois, pas de
  lien, et pas la copie d’un message déjà envoyé à quelqu’un d’autre. Un message qui les passe est ensuite lu
  par un modèle, pour une seule chose : les abus évidents (contenu sexuellement explicite, propos haineux,
  harcèlement, menaces, arnaques). Le modèle ne juge ni l’effort ni la qualité d’écriture. Seul le texte est
  envoyé, sans aucun des deux profils, sans nom et sans rien sur l’expéditeur. Chaque refus dit exactement
  pourquoi.
- **Un détail.** Quand tu ajoutes un centre d’intérêt, une cause ou un métier qui ressemble à un autre déjà
  existant, le nom que tu as saisi est envoyé, sans rien sur toi, pour vérifier que ce n’est pas un doublon.

Aujourd’hui, ces fonctions tournent sur l’API Gemini de Google, et la dictée sur OpenAI. Nous prévoyons
d’héberger les modèles nous-mêmes dès que possible, pour que ce que tu écris ne parte plus chez une entreprise
d’IA. Il n’y a pas encore de date. Le score de compatibilité n’utilise aucune IA : c’est un calcul sur tes
réponses. La politique de confidentialité indique
[ce qui est envoyé dans chaque cas](/privacy#fonctions-d-ia-et-ce-que-nous-leur-envoyons).

### Sur quelles plateformes Compass fonctionne-t-il ?

Compass fonctionne dans n’importe quel navigateur sur [compassmeet.com](https://www.compassmeet.com/), et sous forme
d’application native sur les deux plateformes mobiles :
[Android](https://play.google.com/store/apps/details?id=com.compassconnections.app) (Android 7.0 et plus) et
[iPhone](https://apps.apple.com/app/compass-social-connections/id6804429364) (iOS 16.4 et plus). C’est le même compte et
les mêmes données partout. [La page de téléchargement](/download) redirige ton téléphone vers la bonne boutique.

Sur un téléphone Android sans Google Play, installe plutôt [l’APK](https://github.com/CompassConnections/Compass/releases/latest/download/compass.apk) publié sur GitHub. Les
notifications push et la connexion avec Google nécessitent les services Google Play ; la connexion par e-mail fonctionne
sans eux.

Les applications sont le moyen le plus simple de recevoir des notifications push lorsqu’une personne t’écrit :
installe-les, connecte-toi et accepte l’autorisation des notifications.

Si tu préfères ne rien installer, le site est entièrement responsive et peut être ajouté à ton écran d’accueil en
tant qu’application web progressive (PWA). Sur iPhone, cela ne fonctionne que depuis Safari (et non Chrome) : appuie sur
l’icône de partage, choisis « Ajouter à l’écran d’accueil », puis ouvre Compass depuis cette icône. iOS ne distribue
les notifications push qu’aux PWA Safari ajoutées de cette façon.

### Qu’est-ce que l’open source ?

Open source signifie que le code est public : chacun peut le lire, proposer des améliorations ou contribuer. Cela
garde Compass transparent et permet à la communauté de le façonner.

Les contributions de toute taille sont bienvenues, de la correction d’un petit bug à l’ajout d’une fonctionnalité,
l’amélioration du design ou l’écriture de tests. Le code et les instructions se trouvent dans le [dépôt
GitHub](https://github.com/CompassConnections/Compass).

### Compass dispose-t-il d’une API ?

Oui. Compass propose une API publique pour les développeurs qui veulent créer des outils, des intégrations ou des
visualisations autour de la plateforme, documentée avec Swagger/OpenAPI sur
[api.compassmeet.com](https://api.compassmeet.com).

Les points d’accès publics et non sensibles sont ouverts, ceux qui agissent pour un utilisateur demandent une
authentification, les requêtes sont limitées en fréquence, et l’API est versionnée pour que les intégrations
existantes continuent de fonctionner. Les développeurs peuvent proposer de nouveaux points d’accès ou des
améliorations.

## Communauté et actualités

### Comment puis-je aider ?

- Fais passer le mot. C’est de loin le plus utile : parle-en à tes proches, publie sur Compass, ou partage le [QR
  code](/referrals).
- Donne ton avis via le [formulaire de suggestions](https://forms.gle/tKnXUMAbEreMK6FC6).
- Rejoins la discussion sur [Discord](https://discord.gg/8Vd7jzqjun).
- Fais des [propositions](/vote) et vote.
- Contribue au code sur [GitHub](https://github.com/CompassConnections/Compass).
- [Fais un don](/donate) pour couvrir l’infrastructure.

### Où suivre ce qui se passe ?

Les nouvelles versions et fonctionnalités sont sur la [page des nouveautés](/news). La [page des statistiques](/stats)
affiche les chiffres en direct depuis le lancement en octobre 2025 : membres, messages, réponses aux questions de
compatibilité, propositions et votes. La couverture presse, le kit média et les éléments de marque sont sur la [page
presse](/press), et Compass est présent sur plusieurs [réseaux sociaux](/contact#elsewhere). Pour joindre l’équipe, utilise le
[formulaire de contact](/contact).
