# A. O. Smith

Chauffe-eau Wi-Fi A. O. Smith : température cible, mode, eau chaude, vacances. L'intégration passe par le **cloud** A. O. Smith (pas d'accès local), comme l'intégration Home Assistant qu'elle reproduit.

## Installation

1. Dans Gladys, ouvrez **Intégrations**, puis la boutique des intégrations externes.
2. Cherchez **A. O. Smith** et cliquez sur **Installer**.
3. Attendez le démarrage du conteneur : l'intégration apparaît dans la liste.

## Configuration

Ouvrez l'onglet **Configuration** et renseignez :

- **E-mail** et **Mot de passe** : le compte de l'application mobile A. O. Smith (les chauffe-eau doivent déjà y être enregistrés).
- **Unité de température** : Celsius ou Fahrenheit, telle qu'affichée dans Gladys.
- **Intervalle de rafraîchissement** : fréquence de lecture du cloud (300 s par défaut, une minute minimum). Tous les chauffe-eau sont lus en un seul appel.
- **Durée des vacances** : nombre de jours d'un mode vacances ou invités quand aucune durée n'est donnée (14 par défaut).

Enregistrez, puis utilisez **Tester la connexion** : le nombre de chauffe-eau trouvés s'affiche.

## Utilisation

Chaque chauffe-eau du compte apparaît dans l'onglet Découverte. Il propose :

- la **température cible** (modifiable) ;
- le **mode** (modifiable) : `0` électrique (standard), `1` pompe à chaleur (efficacité), `2` hybride, `3` vacances, `4` invités. Un chauffe-eau n'accepte que les modes qu'il propose ;
- l'**eau chaude restante**, en pourcentage (lecture seule).

Les vacances correspondent au mode `3`, pour le nombre de jours configuré. L'état de chauffe n'est pas fourni par le cloud.

## Scènes et tableaux de bord

Déclencheurs :

- **Mode modifié** : un chauffe-eau a changé de mode (filtre sur le chauffe-eau et le nouveau mode ; variables `mode` et `previous_mode`). Un changement fait depuis Gladys ne le déclenche pas.
- **Chauffe-eau hors ligne** : un chauffe-eau a perdu sa connexion au cloud.

Actions :

- **Régler la température cible**, **Changer le mode** (avec une durée en jours pour vacances et invités) et **Rafraîchir les chauffe-eau**.

Widget **Chauffe-eau** : température, eau chaude, mode et connexion de chaque chauffe-eau, avec un bouton de rafraîchissement.

## Aide

Une question ou un problème ? Demandez sur le [forum de la communauté Gladys](https://community.gladysassistant.com) ou ouvrez une issue sur le [dépôt GitHub](https://github.com/gboulvin/gladys-a-o-smith/issues).
