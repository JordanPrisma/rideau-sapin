// Animations intégrées au contrôleur, par [groupe, numéro, nombre d'images].
// Une seule image = motif fixe qu'on peut faire défiler ; plusieurs = animation.
// Identifiants repris de hello-fairy-universal (MIT), vérifiés là-bas sur firmware 4.7.2.
export const ANIMS = [
  { cat: "Noël", items: [
    ["Père Noël en traîneau", 1, 1, 2], ["Flocons", 1, 2, 2], ["Chaussette", 1, 3, 1],
    ["Père Noël", 1, 4, 1], ["Sapin", 1, 5, 1], ["Bougie", 1, 6, 4], ["Renne", 12, 4, 1],
  ]},
  { cat: "Lumières", items: [
    ["Flamme", 14, 6, 6], ["Feu d'artifice", 14, 2, 2], ["Feu d'artifice 2", 14, 3, 2],
    ["Feu d'artifice 3", 14, 4, 15], ["Salve", 14, 5, 4], ["RVB", 14, 7, 2], ["Huit couleurs", 14, 8, 2],
    ["Compte à rebours", 14, 1, 6],
  ]},
  { cat: "Motifs", items: [
    ["Chute colorée", 13, 7, 2], ["Dégradé vertical", 13, 6, 2], ["Couleurs aléatoires", 13, 9, 3],
    ["Répétition de couleurs", 13, 10, 3], ["Flash blanc", 13, 8, 2], ["Carte du ciel", 13, 25, 4],
    ["Carte du ciel 2", 13, 27, 6], ["Blocs qui tombent", 13, 23, 3], ["Colonnes", 13, 15, 3],
    ["Losanges colorés", 13, 22, 10], ["Moulin", 13, 26, 14], ["Demi-cercle", 13, 5, 2],
    ["Cercle", 13, 13, 3], ["Losange", 13, 12, 3], ["Triangle", 13, 16, 3], ["Rectangle", 13, 11, 4],
    ["Carré changeant", 13, 24, 6], ["Mouvement décalé", 13, 17, 3], ["Quatre intervalles", 13, 18, 2],
  ]},
];

// Sur le sapin : gauche/droite = le motif tourne autour du sapin.
export const DIRECTIONS = [["Fixe", 0], ["Monte", 1], ["Descend", 2], ["Tourne ←", 3], ["Tourne →", 4], ["Clignote", 5]];
