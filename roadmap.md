# Tâches

- [x] Automatiser le règlement 1V1 avec 24 h de réception : six scénarios SQL réussis, vérification horaire active et exécutions réussies constatées.
- [x] Corriger l’ordre local : envoyer les courses 1V1 sauvegardées avant de demander l’expiration ; quatre cas d’inactivité testés côté serveur et 21 tests automatisés réussis.
- [x] Préparer la vraie application Android avec service GPS au premier plan, notification persistante, journal SQLite local et reprise via le moteur GPS existant ; 26 tests JavaScript réussis et syntaxe Java analysée.
- [ ] Compiler l’APK et vérifier les six scénarios GPS sur téléphone Android réel — bloqueurs : Java/SDK Android et téléphone non disponibles ici ; procédure dans ANDROID.md.

- [x] Ajuster uniquement la distribution du coffre 1V1 : trois règles, seuil GPS, égalité, attente/expiration, reprise différée et répétitions vérifiés côté serveur (8 règlements de test annulés) ; 9 tests de non-régression réussis.

- [ ] Auditer les données et fonctions serveur des événements et du 1V1.
- [ ] Fiabiliser le cumul événement par activité unique et l'enregistrement hors ligne.
- [ ] Corriger la cohérence GPS / activité complète / seuil 1V1 et les faux rejets.
- [ ] Exécuter les tests ciblés et documenter les limites de vérification.

- [x] Masquer pas, vitesse et points GPS des écrans de course sans modifier les calculs.
- [x] Rééquilibrer les statistiques visibles autour de distance, durée et allure.
- [x] Masquer le total de pas sur l'accueil et les profils sans toucher à son enregistrement.
- [x] Corriger la finalisation 1V1, le temps GPS au seuil et la reprise hors ligne.
- [ ] Vérifier une nouvelle course GPS 1V1 hors ligne jusqu'à synchronisation (nécessite une course réelle).
- [x] Corriger les cartes des duels terminés et le doublon photo/username ; résultats et actualisation vérifiés sur le compte connecté, six tests réussis.
- [x] Ajouter voir/importer/supprimer la photo de profil avec compression ; menu, aperçu, annulation et compression vérifiés, limite de stockage configurée.
- [ ] Vérifier remplacement et suppression effectifs sur un compte de test (ne pas remplacer la photo personnelle sans accord).
- [ ] Ajouter une photo personnelle recadrable au partage de fin de course, sans remplacer la carte actuelle.
- [ ] Ajouter capture/importation et partage/enregistrement Android et web ; vérifier le parcours photo et les données inchangées.
