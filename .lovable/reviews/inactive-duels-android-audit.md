# Audit — inactivité 1V1 et GPS Android

## Constats vérifiés

- `resolve_duel` attribue déjà tout le coffre lorsqu’un seul participant termine au seuil minimum. Une participation absente ne compte pas comme une réussite. Sans réussite, chacun récupère sa mise.
- `expire_duels` appelle `finalize_duel_auto` pour les duels dont les 72 h sont écoulées. Le règlement verrouille le duel et ne s’exécute qu’une fois.
- À l’audit initial, aucun ordonnanceur n’était installé. La vérification horaire est maintenant active et des exécutions réussies sont enregistrées : le règlement ne dépend plus de l’ouverture de `DuelsPanel`.
- Cet appel partait avant l’envoi de la file locale des courses 1V1. Il pouvait donc régler le duel avant d’avoir envoyé la course sauvegardée sur ce téléphone.
- `recover_duel_attempt` récupère uniquement une activité déjà arrivée au serveur avec un lien explicite vers le duel. Le serveur ne peut pas lire les données d’un téléphone déconnecté.
- `finalize_duel_activity` peut enregistrer une tentative tardive après un règlement ; le duel déjà terminé n’est alors pas recalculé. Un simple changement de texte ne résout pas ce problème.

## Correction limitée appliquée

Avant chaque demande locale d’expiration, la file 1V1 du compte connecté est synchronisée. Si une course attend encore une confirmation avec le bon identifiant d’activité, la demande d’expiration n’est pas envoyée depuis ce téléphone. Cela ne remplace pas la protection serveur pour les courses de l’adversaire encore hors ligne.

## Règlement automatique appliqué

Le délai de participation reste de 72 h. Les tentatives déjà commencées ont 24 h supplémentaires pour être reçues ; aucun démarrage supplémentaire n’est permis après les 72 h. Le serveur horodate les réceptions et conserve une éligibilité financière distincte des statistiques de la course. Une course reçue après la clôture ou le délai ne change pas le paiement définitif, mais sa distance complète reste enregistrée.

L’automatisation récupère les activités déjà reçues, attend les tentatives ouvertes dans cette période de réception, puis règle atomiquement les duels. Elle passe chaque heure, avec jusqu’à une heure entre l’éligibilité et le règlement. Une absence de tentative ne prolonge pas le délai. Il reste impossible de compter une course qui n’arrive jamais au serveur.

## GPS Android — document joint

Le projet fourni est une application React dans le navigateur : aucun projet Android, configuration Capacitor ou service natif de localisation n’a été trouvé lors de l’audit initial. Le suivi repose sur `navigator.geolocation.watchPosition`, un verrouillage d’écran facultatif et des tentatives de relance JavaScript. Android peut suspendre ces mécanismes lorsque l’écran s’éteint ; le chronomètre mural continue au retour, mais les positions manquantes n’existent pas.

La course sauvegarde une trace, des points locaux et une file d’envoi hors ligne. La reprise ne doit pas inventer de kilomètres entre deux positions espacées. Un service Android au premier plan avec notification persistante nécessite une vraie version Android et des autorisations natives ; il ne peut pas être ajouté comme simple correctif de navigateur.

Après le choix Android natif : Capacitor et le projet Android sont ajoutés, avec un service de localisation au premier plan et un journal SQLite/WAL privé. Le moteur GPS existant rejoue les points récupérés ; les reprises remplacent le total calculé au lieu de l’ajouter. Les pauses et les trous de GPS restent des ruptures de trajet. Les points natifs ne sont effacés qu’après l’enregistrement durable dans la file UUID existante. Les versions distribuées utilisent les fichiers web intégrés ; le chargement de la prévisualisation distante est réservé aux tests en direct.

## Limites et étapes en attente

Tests réellement exécutés : 21 tests automatisés réussis (7 de synchronisation, 6 de présentation 1V1 et 8 GPS). Quatre scénarios SQL ont également réussi avec des participations absentes : un gagnant de chaque côté, une course sous le seuil et aucune course des deux côtés. Ils vérifient l’attente jusqu’à l’échéance, le coffre intégral de 10 FP, les remboursements de 5 FP et l’absence de double versement ou notification. Toutes les écritures de ces scénarios ont été annulées. Les appels serveur ont été testés directement, pas par une échéance réelle d’un ordonnanceur installé.

- Nouvelle validation : 26 tests JavaScript réussis, six scénarios SQL de réception et de règlement réussis, quatre fichiers Java analysés syntaxiquement (pas compilés). Les tests SQL incluent les appels authentifiés à la finalisation, la réception d’une course complète de 6,2 km pendant le délai, le seuil 5 km / 1651 s, la réception tardive sans changement du paiement, les répétitions et les remboursements.
- `0007_duel_offline_grace_24h.sql` ajoute les preuves de réception et l’éligibilité financière, adapte les fonctions existantes et installe la vérification horaire. Aucun historique réglé n’est recalculé.
- Fichiers Android/Capacitor, `nativeGps.ts`, `NativeRunRecovery.tsx` et la partie de suivi d’`ActivityScreen.tsx` préparés. Les procédures de compilation et de tests physiques sont dans `ANDROID.md`.
- Aucun APK ni téléphone Android physique disponible pour les tests demandés (écran éteint, verrouillage, autre application, coupure Internet).
- Aucun versement historique modifié, aucune course reconstruite sans preuve GPS.