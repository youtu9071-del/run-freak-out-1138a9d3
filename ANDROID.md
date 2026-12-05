# FREAK-OUT — tester la version Android

## État actuel

Le projet Android et le service de localisation sont ajoutés. Les points GPS sont enregistrés dans une base SQLite privée, même si la page web ne s’exécute plus. À la reprise, ils sont recalculés avec le même moteur GPS que les courses habituelles. Le trajet entre deux positions manquantes n’est pas inventé. Une notification « FREAK-OUT — Course en cours » ouvre l’application.

Ce code n’a pas encore été compilé ni testé sur un téléphone Android dans cet environnement : Java, le SDK Android et un téléphone ne sont pas disponibles. Les tests JavaScript de récupération ne prouvent pas le suivi écran éteint sur téléphone.

## Préparation sur ordinateur

1. Récupérer la dernière version du projet depuis le dépôt GitHub connecté.
2. Installer Android Studio, son SDK Android 35 et Java 21.
3. Depuis le dossier du projet :

```sh
npm install
npm run build
npx cap sync android
npx cap open android
```

Le dossier Android existe déjà : ne pas lancer `cap add android` une deuxième fois. Pour exécuter sur un téléphone branché ou un émulateur : `npx cap run android`. Après chaque modification, récupérer d’abord la nouvelle version du dépôt, refaire la compilation web, puis `npx cap sync`.

La version normale utilise les fichiers intégrés à l’APK et peut redémarrer sans connexion. Pour tester les changements du site en direct, utiliser uniquement en développement `CAPACITOR_LIVE_RELOAD=true npx cap sync android`. Ne pas activer cette option pour l’APK distribué : elle dépend du réseau.

## Autorisations et batterie

- Autoriser la localisation **précise** pendant l’utilisation et les notifications. Le service est lancé au premier plan quand la course démarre ; aucune localisation permanente en dehors des courses n’est demandée.
- Pendant la course, la notification persistante doit rester visible.
- Si le fabricant interrompt le service, choisir « Sans restriction » dans les réglages batterie de l’application. Les restrictions du système, l’arrêt forcé et un redémarrage du téléphone ne permettent pas de promettre un suivi continu.
- Un refus d’autorisation ne doit pas démarrer une course présentée comme suivie.

## Vérifications obligatoires sur téléphone

Tester et consigner modèle, version Android, précision GPS, état de batterie et résultat :

1. Course de 10–20 minutes avec l’écran éteint.
2. Téléphone verrouillé pendant toute la course.
3. Utilisation d’une autre application pendant la course.
4. Coupure d’Internet : points conservés et envoi à la reconnexion.
5. Retour après plusieurs minutes en arrière-plan : récupération de la même course et du même identifiant.
6. Finalisation après la veille : distance complète dans les statistiques/événements, résultat 1V1 plafonné au seuil.
7. Pause puis reprise : aucun kilomètre pendant la pause.
8. Refus puis accord des autorisations, GPS désactivé, stockage saturé et batterie restreinte : pas de distance inventée ni de perte silencieuse.

Comparer sur un trajet connu avec une application de référence ; ne pas ajouter librement des kilomètres lorsque les preuves GPS manquent. Les courses incomplètes peuvent être signalées dans l’assistance existante, avec date et identifiant de course pour vérification, sans crédit automatique.

## Règlements 1V1

Les tentatives doivent commencer dans les 72 h. Une tentative ouverte a 24 h supplémentaires pour être reçue ; un participant n’ayant jamais commencé n’allonge pas le délai. Le serveur vérifie les duels chaque heure (jusqu’à une heure entre l’éligibilité et le règlement), sans ouvrir l’app. Une réception après ce délai conserve la course complète mais ne modifie pas le paiement définitif.

## Guide complémentaire

Lire aussi le [guide Lovable sur les applications mobiles](https://lovable.dev/blog/mobile-app).