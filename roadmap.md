# Tâches

- [ ] Traiter les participants 1V1 inactifs automatiquement sans pénaliser les courses hors ligne : attente du délai supplémentaire choisi.
- [x] Corriger l’ordre local : envoyer les courses 1V1 sauvegardées avant de demander l’expiration ; quatre cas d’inactivité testés côté serveur et 21 tests automatisés réussis.
- [ ] Auditer le GPS Android du document joint et préparer le suivi écran éteint : attente du choix Android natif / navigateur ; tests sur téléphone réel non disponibles ici.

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