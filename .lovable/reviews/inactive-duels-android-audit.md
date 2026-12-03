# Audit — inactivité 1V1 et GPS Android

## Constats vérifiés

- `resolve_duel` attribue déjà tout le coffre lorsqu’un seul participant termine au seuil minimum. Une participation absente ne compte pas comme une réussite. Sans réussite, chacun récupère sa mise.
- `expire_duels` appelle `finalize_duel_auto` pour les duels dont les 72 h sont écoulées. Le règlement verrouille le duel et ne s’exécute qu’une fois.
- Aucun ordonnanceur n’est installé dans cette base : `pg_cron` est disponible, mais non installé. L’appel d’expiration repéré dans l’application part de `DuelsPanel.load`, lors de l’ouverture ou de la consultation des duels.
- Cet appel partait avant l’envoi de la file locale des courses 1V1. Il pouvait donc régler le duel avant d’avoir envoyé la course sauvegardée sur ce téléphone.
- `recover_duel_attempt` récupère uniquement une activité déjà arrivée au serveur avec un lien explicite vers le duel. Le serveur ne peut pas lire les données d’un téléphone déconnecté.
- `finalize_duel_activity` peut enregistrer une tentative tardive après un règlement ; le duel déjà terminé n’est alors pas recalculé. Un simple changement de texte ne résout pas ce problème.

## Correction limitée appliquée

Avant chaque demande locale d’expiration, la file 1V1 du compte connecté est synchronisée. Si une course attend encore une confirmation avec le bon identifiant d’activité, la demande d’expiration n’est pas envoyée depuis ce téléphone. Cela ne remplace pas la protection serveur pour les courses de l’adversaire encore hors ligne.

## Décision nécessaire pour le règlement automatique

Le délai de participation reste de 72 h. Une période de réception supplémentaire, limitée et réservée aux tentatives démarrées avant cette échéance, est nécessaire pour traiter les courses hors ligne sans bloquer éternellement les règlements. Sa durée doit être choisie avant d’automatiser les versements. Aucun démarrage supplémentaire ne doit être autorisé après les 72 h.

L’automatisation devra récupérer les activités déjà reçues, attendre les tentatives ouvertes dans cette période de réception, puis régler atomiquement les duels. Il est impossible de garantir la prise en compte d’une course qui n’arrive jamais au serveur, tout en garantissant une clôture définitive à délai fini.

## GPS Android — document joint

Le projet fourni est une application React dans le navigateur : aucun projet Android, configuration Capacitor ou service natif de localisation n’a été trouvé lors de l’audit initial. Le suivi repose sur `navigator.geolocation.watchPosition`, un verrouillage d’écran facultatif et des tentatives de relance JavaScript. Android peut suspendre ces mécanismes lorsque l’écran s’éteint ; le chronomètre mural continue au retour, mais les positions manquantes n’existent pas.

La course sauvegarde une trace, des points locaux et une file d’envoi hors ligne. La reprise ne doit pas inventer de kilomètres entre deux positions espacées. Un service Android au premier plan avec notification persistante nécessite une vraie version Android et des autorisations natives ; il ne peut pas être ajouté comme simple correctif de navigateur.

## Limites et étapes en attente

Tests réellement exécutés : 21 tests automatisés réussis (7 de synchronisation, 6 de présentation 1V1 et 8 GPS). Quatre scénarios SQL ont également réussi avec des participations absentes : un gagnant de chaque côté, une course sous le seuil et aucune course des deux côtés. Ils vérifient l’attente jusqu’à l’échéance, le coffre intégral de 10 FP, les remboursements de 5 FP et l’absence de double versement ou notification. Toutes les écritures de ces scénarios ont été annulées. Les appels serveur ont été testés directement, pas par une échéance réelle d’un ordonnanceur installé.

- Choix du délai de réception des courses 1V1 hors ligne.
- Choix d’une vraie application Android ou du maintien de la version navigateur.
- Aucun APK ni téléphone Android physique disponible pour les tests demandés (écran éteint, verrouillage, autre application, coupure Internet).
- Aucun versement historique modifié, aucune course reconstruite sans preuve GPS.